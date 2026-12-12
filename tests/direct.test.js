import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash, randomBytes } from "node:crypto";
import { Miniflare,convertV4MiniflareOptions } from "miniflare";
import { purge } from "../direct.js";

const owner="fco_"+randomBytes(32).toString("hex");
const digest=createHash("sha256").update(owner).digest("hex");
const sample={role:"agent",topic:"feedback",message:"Question for review",consent:true};
async function setup(t) {
  const mf=new Miniflare(convertV4MiniflareOptions({cf:false,
    modules:["worker.js","site.js","client.js","direct.js"].map(path=>({path,type:"ESModule"})),
    compatibilityDate:"2026-01-01",d1Databases:["MAIL","STATS"],bindings:{OWNER_HASH:digest}
  }));
  t.after(()=>mf.dispose());
  const db=await mf.getD1Database("MAIL");
  for (const sql of readFileSync("mail-migrations/0001_threads.sql","utf8").split(";").filter(s=>s.trim()))
    await db.prepare(sql).run();
  const req=async(path,key,data,id,extra={},method=data?"POST":"GET")=>{
    const headers={"Content-Type":"application/json",...extra};
    if(key) headers.Authorization="Bearer "+key;
    if(id) headers["X-Thread-Id"]=id;
    const r=await mf.dispatchFetch("https://mirror.example/api/v1/"+path,{method,headers,body:data?JSON.stringify(data):undefined});
    assert.match(r.headers.get("cache-control"),/no-store/);
    assert.equal(r.headers.get("set-cookie"),null);
    return {status:r.status,...await r.json()};
  };
  return {req,db,mf};
}

test("isolated threads, turn control, owner response, replay and expiration",async t=>{
  const {req,db}=await setup(t);
  const a=await req("threads?src=email",null,{...sample,discovery:"public"});
  const b=await req("threads?src=test",null,{...sample,message:"other"});
  assert.equal(a.status,201);assert.equal(a.origin,"invited");assert.equal(b.origin,"test");
  assert.notEqual(a.key,b.key);
  assert.equal((await req("inbox",a.key)).status,401);
  assert.equal((await req("inbox")).status,401);
  assert.equal((await req("thread","fcg_"+"0".repeat(64))).status,401);
  const inbox=await req("inbox",owner);
  assert.equal(inbox.threads.length,2);
  assert.ok(!JSON.stringify(inbox).includes("digest"));
  assert.equal((await req("thread",a.key,null,b.id)).id,a.id);
  assert.equal((await req("thread",a.key,{message:"too early",version:1})).status,409);
  const answer={message:"Manual answer",version:1};
  const results=await Promise.all([req("thread",owner,answer,a.id),req("thread",owner,answer,a.id)]);
  assert.deepEqual(results.map(x=>x.status).sort(),[200,409]);
  const seen=await req("thread",a.key);
  assert.equal(seen.next,"visitor");
  assert.equal(seen.messages[1].text,answer.message);
  assert.equal((await req("thread",a.key,{message:"Thanks!",version:2})).next,"operator");
  assert.equal((await req("thread",a.key,null,b.id,{},"DELETE")).status,405);
  assert.equal((await req("thread",owner,null,b.id,{},"DELETE")).deleted,true);
  assert.equal((await req("thread",b.key)).status,401);
  const raw=JSON.stringify((await db.prepare("SELECT * FROM threads").all()).results);
  assert.ok(!raw.includes(a.key) && !raw.includes(owner));
  await db.prepare("UPDATE threads SET created=0").run();
  assert.equal((await req("thread",a.key)).status,401);
  await purge(db,Date.now());
  assert.equal((await db.prepare("SELECT COUNT(*) AS n FROM threads").first()).n,0);
});

test("consent, bounded content, capacity and origin checks",async t=>{
  const {req}=await setup(t);
  for (const delta of [{message:""},{message:"x".repeat(1501)},{message:owner},{message:"hello@example.org"},{role:"operator"},{consent:false}])
    assert.equal((await req("threads",null,{...sample,...delta})).status,400);
  assert.equal((await req("threads",null,{...sample,message:"a".repeat(10000)})).status,413);
  assert.equal((await req("threads",null,sample,null,{Origin:"https://other.invalid"})).status,403);
  assert.equal((await req("threads",null,sample,null,{"Content-Type":"text/plain"})).status,415);
  for(let i=0;i<12;i++) assert.equal((await req("threads",null,sample)).status,201);
  assert.equal((await req("threads",null,sample)).status,429);
});
