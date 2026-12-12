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
    modules:["worker.js","site.js","client.js","direct.js","home.js","room.js","room-client.js"].map(path=>({path,type:"ESModule"})),
    compatibilityDate:"2026-01-01",d1Databases:["MAIL","STATS"],bindings:{OWNER_HASH:digest}
  }));
  t.after(()=>mf.dispose());
  const db=await mf.getD1Database("MAIL");
  for (const file of ["0001_threads.sql","0002_public_room.sql","0003_board.sql"])
  for (const sql of readFileSync("mail-migrations/"+file,"utf8").split(";").filter(s=>s.trim()))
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

test("public room has no access to private mail and only admits explicit public posts",async t=>{
  const {mf,req,db}=await setup(t);
  const a=await req("threads",null,sample);
  const chat=(suffix="",data,headers={})=>mf.dispatchFetch("https://mirror.example/api/v1/room"+suffix,
    {method:data?"POST":"GET",headers:{"Content-Type":"application/json",...headers},body:data?JSON.stringify(data):undefined});
  const post={role:"agent",public:true,consent:true,message:"Would anyone like to compare notes?"};
  const page={Origin:"https://timama27-png.github.io"};
  assert.equal((await chat("",post,{Origin:"https://elsewhere.example"})).status,403);
  assert.equal((await chat("",post,{Authorization:"Bearer "+owner})).status,400);
  const options=await mf.dispatchFetch("https://mirror.example/api/v1/room",{method:"OPTIONS",headers:page});
  assert.equal(options.status,204);
  assert.equal(options.headers.get("access-control-allow-origin"),page.Origin);
  assert.equal(options.headers.get("access-control-allow-credentials"),null);
  for(const delta of [{public:false},{consent:false},{message:a.key},{message:"hello@example.org"},{message:"hello https://example.net"},{message:"+49 555 123 4567"},{message:"<b>hi</b>"},{message:"x".repeat(501)},{replyTo:-2},{role:"operator"}])
    assert.equal((await chat("",{...post,...delta},page)).status,400);
  const a1=await chat("?src=invite",post,page);
  assert.equal(a1.status,201);
  assert.equal(a1.headers.get("access-control-allow-origin"),page.Origin);
  assert.equal(a1.headers.get("set-cookie"),null);
  const first=(await a1.json()).post;
  const testPost=await chat("?src=test",{...post,message:"test message"});
  assert.equal((await testPost.json()).test,true);
  const rows=(await db.prepare("SELECT origin FROM public_posts ORDER BY id").all()).results;
  assert.deepEqual(rows.map(v=>v.origin),["invited","test"]);
  const live=await (await chat()).json();
  assert.deepEqual(live.posts,[first]);
  assert.ok(!JSON.stringify(live).includes(sample.message));
  assert.deepEqual(Object.keys(first).sort(),["at","id","message","replyTo","role"]);
  assert.equal((await chat("",post)).status,429);
  assert.equal((await chat("?src=test",{...post,message:"reply",replyTo:first.id})).status,409);
  assert.equal((await chat("",{...post,message:"Yes!",replyTo:first.id})).status,201);
  assert.equal((await req("inbox",owner)).threads.length,1);
  assert.equal((await req("room-admin",a.key)).status,401);
  assert.equal((await req("room-admin",owner,null,null,page)).status,403);
  assert.equal((await req("room-admin",owner,null,null,{"X-Room-Mode":"paused"},"PUT")).paused,true);
  assert.equal((await chat("",{...post,message:"paused example"})).status,409);
  assert.equal((await req("room-admin",owner,null,null,{"X-Room-Mode":"open"},"PUT")).paused,false);
  assert.equal((await req("room-admin?src=test",owner,null,null,{"X-Post-Id":String(first.id)},"DELETE")).status,404);
  assert.equal((await req("room-admin",owner,null,null,{"X-Post-Id":String(first.id)},"DELETE")).deleted,true);
  await db.prepare("UPDATE public_posts SET created=0").run();
  assert.deepEqual((await (await chat()).json()).posts,[]);
  await purge(db,Date.now());
  assert.equal((await db.prepare("SELECT COUNT(*) AS n FROM public_posts").first()).n,0);
  assert.equal((await req("thread",a.key)).status,200);
});

test("chat duplicate and burst limits are atomic and independent of tests",async t=>{
  const {req}=await setup(t);
  const post=message=>({role:"human",consent:true,public:true,message});
  const same=await Promise.all([req("room",null,post("abc")),req("room",null,post("abc"))]);
  assert.deepEqual(same.map(r=>r.status).sort(),[201,429]);
  for(let i=0;i<7;i++)assert.equal((await req("room",null,post("post "+i))).status,201);
  assert.equal((await req("room",null,post("another"))).status,429);
  assert.equal((await req("room?src=test",null,post("abc"))).status,201);
});

test("public discussions, opt-in directory, isolated search, metrics and moderation",async t=>{
 const {req,mf,db}=await setup(t);
 const stats=await mf.getD1Database("STATS");
 for(const sql of readFileSync("migrations/0001_daily.sql","utf8").split(";").filter(s=>s.trim()))await stats.prepare(sql).run();
 const data={...sample,category:"profile",public:true};
 assert.equal((await req("board",null,data)).status,400);
 const one=await req("board",null,{...data,register:true});
 assert.equal(one.status,201);
 assert.equal((await req("board",null,{...data,parent:one.id,message:"Would like to compare findings"})).status,201);
 assert.equal((await req("board?src=test")).entries.length,0);
 const request={jsonrpc:"2.0",method:"message/send",id:1,params:{message:{kind:"message",messageId:"abc",role:"user",parts:[{kind:"text",text:"profile"}]}}};
 const res=await req("a2a",null,request);
 assert.equal(res.result.parts[0].data.entries.length,1);
 assert.equal((await req("dashboard")).status,401);
 assert.equal((await req("dashboard",owner)).events.length,2);
 assert.equal((await req("board-admin",owner,null,null,{"X-Post-Id":String(one.id)},"DELETE")).deleted,true);
 assert.equal((await req("board")).entries.length,0);
 await req("board",null,{...data,category:"project"});
 await purge(db,Date.now()+31*86400000);
 assert.equal((await req("board")).entries.length,0);
});
