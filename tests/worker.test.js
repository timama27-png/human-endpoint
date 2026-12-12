import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { setTimeout as delay } from "node:timers/promises";
import { Miniflare, convertV4MiniflareOptions, Response as MFResponse } from "miniflare";
import worker, { identify, classify, maintain, count } from "../worker.js";

const url = "https://mirror.example";
const migration = readFileSync("migrations/0001_daily.sql","utf8");
const time = Date.parse("2026-12-12T08:07:00Z");
const publicGroup = {cohort:"public",source:"directory"};

test("crawler, generic automation, download, preview and browser precedence", () => {
  for (const [ua,kind] of [
    ["Mozilla/5.0 (compatible; GPTBot/1.1)","ai-crawler"],
    ["Mozilla/5.0 (compatible; Claude-User/1.0)","ai-fetcher"],
    ["Mozilla/5.0 (compatible; Googlebot/2.1)","search-crawler"],
    ["Mozilla/5.0 Chrome/133.0 HeadlessChrome/124","automation-tool"],
    ["Mozilla/5.0 Chrome/127.0 Safari/1","browser-like"],
    ["Slackbot-LinkExpanding 1","preview-or-service"],
    ["python-httpx/1.0","automation-tool"],["curl/8","automation-tool"],
    ["odd-bot/2","other-automated"],["","unknown"]
  ]) assert.equal(identify(ua).client,kind,ua);
});

test("source ambiguity and invitation precedence", () => {
  const c = (search="",ref="") => classify(new URL(url+search),ref);
  assert.equal(c("?src=test&src=email").cohort,"test");
  assert.equal(c("?src=directory&src=email").cohort,"invited");
  assert.equal(c("?src=invite").cohort,"invited");
  assert.equal(c("?src=github-issue").cohort,"invited");
  assert.equal(c("?src=github-repo").cohort,"public");
  assert.equal(c("?src=bogus","javascript:bad").cohort,"unknown");
  assert.equal(c("","https://github.com.evil.example").cohort,"unknown");
  assert.equal(c("","https://github.com/timama27-png/human-endpoint/issues/1").cohort,"invited");
  assert.equal(c("","https://www.bing.com").source,"search");
  assert.equal(c("","https://thecolony.ai").source,"forum");
  assert.equal(c().cohort,"unknown");
});

async function runtime(t) {
  const calls = [];
  const mf = new Miniflare(convertV4MiniflareOptions({cf:false,
    modules:["worker.js","site.js","client.js","direct.js","home.js","room.js","room-client.js"].map(path=>({path,type:"ESModule"})),compatibilityDate:"2026-01-01",
    d1Databases:["STATS"], outboundService:async request => {
      calls.push(request);
      const path = new URL(request.url).pathname.split("/").pop() || "index.html";
      if (path === "robots.txt") return MFResponse.redirect("https://elsewhere.invalid");
      const file = path === "research.html"
        ? readFileSync(path,"utf8").replace("<body>","").replace("</body>","")
        : readFileSync(path);
      return new MFResponse(request.method === "HEAD" ? null : file,{
        headers:{"Content-Type":path.endsWith("html")?"text/html":"text/plain",
          "Set-Cookie":"bad=1","ETag":"stale"}
      });
    }
  }));
  t.after(() => mf.dispose());
  const db = await mf.getD1Database("STATS");
  for (const sql of migration.split(";").filter(s=>s.trim())) await db.prepare(sql).run();
  return {mf,db,calls};
}

test("workerd mirrors only allowed files and D1 keeps only aggregate categories", async t => {
  const {mf,db,calls} = await runtime(t);
  const headers = {"User-Agent":"curl/8 hidden-private","Referer":"https://unrelated.example/hidden-private",
    "Cookie":"id=hidden-private","Authorization":"Bearer hidden-private","X-Forwarded-For":"203.0.113.12"};
  const req = (path,method="GET") => mf.dispatchFetch(url+path,{method,headers});
  for (let i=0;i<2;i++) {
    const r = await req("/?src=email&personal=hidden-private");
    assert.equal(r.status,200);
    assert.equal(r.headers.get("x-first-contact-tracker"),"5");
    for (const h of ["etag","set-cookie"]) assert.equal(r.headers.get(h),null);
    const html = await r.text();
    assert.match(html,/Privacy: this mirror/);
    assert.match(html,/research\.html\?src=email/);
    assert.doesNotMatch(html,/tracked-mirror-link|hidden-private/);
    assert.match(html,/mailto:human\.endpoint\.7291@gmail\.com\?subject/);
  }
  const legacy=await (await req("/research.html?src=test")).text();
  assert.match(legacy,/cases.json\?src=test/);
  assert.match(legacy,/Privacy: this mirror/);
  assert.equal(calls[0].url,"https://timama27-png.github.io/human-endpoint/research.html");
  for (const h of ["cookie","authorization","referer"]) assert.equal(calls[0].headers.get(h),null);
  assert.doesNotMatch(calls[0].headers.get("user-agent") || "",/hidden-private/);

  assert.match(await (await req("/llms.txt?src=invite")).text(),/contact.json\?src=invite/);
  assert.equal((await (await req("/contact.json?src=test")).json()).resource,"troubleshooting.md?src=test");
  assert.equal(await (await req("/","HEAD")).text(),"");
  assert.equal((await req("/robots.txt")).status,502);
  const n = calls.length;
  for (const p of ["/admin","/stats","/hidden-private","/worker.js","/.env"])
    assert.equal((await req(p)).status,404);
  assert.equal((await req("/","POST")).status,405);
  assert.equal(calls.length,n);
  let rows;
  for(let i=0;i<80;i++) {
    rows=(await db.prepare("SELECT * FROM daily").all()).results;
    if (rows.reduce((s,r)=>s+r.hits,0)===13) break;
    await delay(25);
  }
  assert.equal(rows.reduce((s,r)=>s+r.hits,0),13);
  assert.equal(rows.find(r=>r.cohort==="invited" && r.resource==="/").hits,2);
  assert.doesNotMatch(JSON.stringify(rows),/hidden-private|203\.0\.113|unrelated\.example/);
  assert.equal(rows.find(r=>r.resource==="other-path").hits,5);
});

test("no D1 binding still serves a controlled response", async t => {
  const warnings=t.mock.method(console,"warn",()=>{});
  const tasks=[];
  const r=await worker.fetch(new Request(url+"/no"),{}, {waitUntil:p=>tasks.push(p)});
  assert.equal(r.status,404);
  await Promise.all(tasks);
  assert.deepEqual(warnings.mock.calls[0].arguments,["counter_failed"]);
});

test("daily alerts separate tests, invites, previews, errors and retries without leaking raw data", async t => {
  const {db}=await runtime(t);
  const env={STATS:db,ALERT_WEBHOOK:"https://hook.example/secret"};
  const sent=[];
  let fail=false;
  t.mock.method(globalThis,"fetch",async (address,opts)=>{
    assert.equal(address,env.ALERT_WEBHOOK);
    assert.equal(opts.redirect,"manual");
    sent.push(JSON.parse(opts.body));
    return new Response(null,{status:fail?503:204});
  });
  const put=(group=publicGroup,path="/contact.json",status=200,ua="curl/8",at=time)=>
    count(db,at,group,ua,path,"GET",status);
  const day=86400000;
  await put(publicGroup,"/",200,"test",time-30*day);
  await put(publicGroup,"/",200,"test",time-29*day);
  for(const src of ["email","test","github-issue"]) {
    for(const p of ["/llms.txt","/contact.json","/contact.json"])
      await put(classify(new URL(url+"?src="+src)),p);
  }
  await put(); await put();
  for(const ua of ["GPTBot","Slackbot","Mozilla/5.0"]) await put(publicGroup,"/llms.txt",200,ua);
  await maintain(env,time);
  assert.equal(sent.length,0);
  assert.equal((await db.prepare("SELECT MIN(day) as d FROM daily").first()).d,"2026-11-13");
  await put(publicGroup,"/cases.json");
  await maintain({STATS:db},time);
  assert.equal((await db.prepare("SELECT attempts FROM notifications").first()).attempts,0);
  assert.equal(sent.length,0);
  await Promise.all([maintain(env,time),maintain(env,time)]);
  assert.deepEqual(sent,[{project:"FIRST CONTACT",day:"2026-12-12",reason:"resource_interest",hits:3}]);
  for(let i=0;i<5;i++) await put(publicGroup,"/",502);
  fail=true;
  await assert.rejects(maintain(env,time),/notification_failed/);
  await maintain(env,time+100);
  assert.equal(sent.length,2);
  fail=false;
  await maintain(env,time+day);
  await maintain(env,time+day+3600000);
  assert.equal(sent.length,3);
  assert.equal(sent[2].reason,"origin_errors");
  assert.equal(sent[2].hits,5);
  await maintain(env,time+30*day);
  assert.equal((await db.prepare("SELECT COUNT(*) AS n FROM notifications").first()).n,0);
});
