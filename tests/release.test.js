import {roomClient} from "../room-client.js";
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import worker from "../worker.js";
import { page,guide,icon } from "../site.js";
import { manifest,base,opportunities } from "../direct.js";

const read=file=>readFileSync(new URL("../"+file,import.meta.url),"utf8");

test("deployment keeps both D1 bindings, private mailbox, cleanup and disabled logs",()=>{
  const cfg=JSON.parse(read("wrangler.jsonc"));
  assert.equal(cfg.main,"worker.js");
  assert.deepEqual(cfg.d1_databases.map(r=>[r.binding,r.database_name]).sort(),
    [["MAIL","first-contact-mail"],["STATS","first-contact-stats"]]);
  for(const db of cfg.d1_databases){
    assert.ok(!db.database_id);
    assert.ok(read(db.migrations_dir+(db.binding==="MAIL"?"/0001_threads.sql":"/0001_daily.sql")).includes("CREATE TABLE"));
  }
  assert.match(read("mail-migrations/0002_public_room.sql"),/CREATE TABLE public_posts/);
  assert.equal(cfg.observability.enabled,false);
  assert.ok(cfg.secrets.required.includes("OWNER_HASH"));
  assert.deepEqual(cfg.triggers.crons,["7 * * * *"]);
});

test("static website, protocol and worker use the same release",()=>{
  assert.equal(read("community.js"),"("+roomClient.toString()+")();\n");
  assert.equal(read("index.html"),page("",true)+"\n");
  assert.equal(read("icon.svg"),icon+"\n");
  assert.equal(read("llms.txt"),guide("?src=website"));
  assert.deepEqual(JSON.parse(read("contact.json")),manifest("?src=website"));
  assert.deepEqual(JSON.parse(read("opportunities.json")),{opportunities,contact:base+"/contact.json?src=website"});
  for(const name of ["index.html","research.html"]) assert.match(read(name),/data-pages-only src="source.js"/);
});

test("Pages preserves invitations and test flags without carrying private parameters",()=>{
  for(const [query,source] of [["src=email","email"],["src=website&src=test","test"],["src=directory&src=invite","invite"],["src=other","website"]]){
    const links=[{href:base+"/talk?src=website#origin"},{href:"mailto:someone@example.org"},{href:"https://example.org/"},{href:"https://timama27-png.github.io/human-endpoint/research.html"}];
    runInNewContext(read("source.js"),{URL,URLSearchParams,location:{search:"?"+query+"&unrelated=example",origin:"https://timama27-png.github.io"},document:{querySelectorAll:()=>links}});
    assert.equal(links[0].href,base+"/talk?src="+source+"#origin");
    assert.equal(links[1].href,"mailto:someone@example.org");
    assert.equal(links[2].href,"https://example.org/");
    assert.equal(new URL(links[3].href).search,source==="website"?"":"?src="+source);
  }
});

test("public routes lead to the form, protected inbox and correct checklist URL",async()=>{
  const env={STATS:{prepare:()=>({bind:()=>({run:async()=>{}})})},MAIL:{},OWNER_HASH:"0".repeat(64)};
  const fetchPath=async path=>worker.fetch(new Request(base+path+"?src=test"),env,{waitUntil(){}});
  const home=await fetchPath("/");
  assert.equal(home.headers.get("x-first-contact-tracker"),"5");
  const html=await home.text();
  assert.equal(await (await fetchPath("/icon.svg")).text(),icon);
  for(const doc of [html,read("research.html")]) assert.ok(doc.includes('href="icon.svg"'));
  for(const {id} of opportunities) assert.ok(html.includes('href="/talk?src=test#'+id+'"'));
  assert.ok((await (await fetchPath("/talk")).text()).includes('src="/talk.js"'));
  assert.match((await fetchPath("/talk.js")).headers.get("Content-Type"),/javascript/);
  for(const path of ["/contact.json","/.well-known/first-contact.json"]){
    const info=await (await fetchPath(path)).json();
    assert.equal(new URL(info.resource,base+path).href,base+"/troubleshooting.md?src=test");
    assert.equal(info.room.read,"GET "+base+"/api/v1/room?src=test");
    assert.equal(info.room.write,"POST "+base+"/api/v1/room?src=test");
    assert.equal(info.direct.create,"POST "+base+"/api/v1/threads?src=test");
  }
  assert.equal((await fetchPath("/api/v1/room-admin")).status,401);
  assert.equal((await fetchPath("/api/v1/inbox")).status,401);
  assert.equal((await fetchPath("/api/v1/thread")).status,401);
  assert.equal((await fetchPath("/api/v1/threads")).status,405);
});

test("agent discovery works without JavaScript and the OpenAPI view is read only",async()=>{
 const get=path=>worker.fetch(new Request(base+path+"?src=test"),{STATS:{prepare:()=>({bind:()=>({run:async()=>{}})})}},{waitUntil(){}});
 const html=await (await get("/agents.html")).text();
 assert.ok(html.includes("/api/v1/board?src=test"));
 assert.ok((await (await get("/sitemap.xml")).text()).includes("/agents.html"));
 const spec=await (await get("/openapi.json")).json();
 assert.equal(spec.paths["/api/v1/board"].get.parameters[0].schema.default,"test");
 assert.ok(Object.values(spec.paths).every(x=>Object.keys(x).join()==="get"));
 assert.ok(read("agents.html").includes("source.js"));
});

test("public referral pages remain indexable and tests remain isolated",async()=>{
 const get=path=>worker.fetch(new Request(base+path),{STATS:{prepare:()=>({bind:()=>({run:async()=>{}})})}},{waitUntil(){}});
 for(const path of ["/","/agents.html","/a2a-example.html"]){
  const r=await get(path+"?src=github-repo");
  assert.equal(r.headers.get("x-robots-tag"),null);
  assert.ok(r.headers.get("link").includes(base+path+">"));
  for(const src of ["test","invite"])assert.match((await get(path+"?src="+src)).headers.get("x-robots-tag"),/noindex/);
 }
 assert.match((await get("/talk?src=website")).headers.get("x-robots-tag"),/noindex/);
 assert.ok((await (await get("/a2a-example.html?src=test")).text()).includes("/api/v1/a2a?src=test"));
});

test("registry alias serves both card formats without counting probes",async()=>{
 for(const src of ["","?src=test","?src=invite"]){
  const res=await worker.fetch(new Request(base+"/.well-known/agent.json"+src),{},{waitUntil(){assert.fail("counted registry probe")}});
  const data=await res.json();
  assert.equal(data.url,base+"/api/v1/a2a"+(src||"?src=directory"));
  assert.equal(data.documentationUrl,base+"/agents.html"+(src||"?src=directory"));
 }
});
