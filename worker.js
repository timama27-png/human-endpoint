import {card,api,base,manifest,direct,opportunities,purge} from "./direct.js";
import {example,discovery,spec,page,guide,icon} from "./site.js";
import {roomClient} from "./room-client.js";
import {client} from "./client.js";

const origin = "https://timama27-png.github.io/human-endpoint/";
const paths = new Set([
  "/", "/index.html", "/research.html", "/troubleshooting.md",
  "/llms.txt", "/cases.json", "/robots.txt", "/sitemap.xml",
  "/a2a-example.html", "/agents.html", "/openapi.json", "/.well-known/agent-card.json", "/talk", "/contact.json", "/opportunities.json", "/.well-known/first-contact.json"
]);

// Match claimed software before browser fallbacks. No attempt to identify a person.
const rules = [
  [/CCBot/i,"CCBot","ai-crawler"],
  [/Bytespider/i,"Bytespider","ai-crawler"],
  [/Amazonbot/i,"Amazonbot","ai-crawler"],
  [/Meta-ExternalAgent/i,"Meta-ExternalAgent","ai-crawler"],
  [/Meta-ExternalFetcher/i,"Meta-ExternalFetcher","ai-fetcher"],
  [/MistralAI-User/i,"MistralAI-User","ai-fetcher"],
  [/GoogleOther/i,"GoogleOther","search-crawler"],
  [/axios\//i,"axios","automation-tool"],
  [/okhttp\//i,"OkHttp","automation-tool"],
  [/^node$/i,"Node HTTP","automation-tool"],
  [/OAI-SearchBot/i,"OAI-SearchBot","ai-crawler"],
  [/GPTBot/i,"GPTBot","ai-crawler"],
  [/ChatGPT-User/i,"ChatGPT-User","ai-fetcher"],
  [/Claude-SearchBot/i,"Claude-SearchBot","ai-crawler"],
  [/ClaudeBot/i,"ClaudeBot","ai-crawler"],
  [/Claude-User/i,"Claude-User","ai-fetcher"],
  [/PerplexityBot/i,"PerplexityBot","ai-crawler"],
  [/Perplexity-User/i,"Perplexity-User","ai-fetcher"],
  [/Google-InspectionTool/i,"Google-InspectionTool","search-tool"],
  [/Googlebot/i,"Googlebot","search-crawler"],
  [/bingbot/i,"Bingbot","search-crawler"],
  [/DuckDuckBot|YandexBot|Baiduspider|Applebot/i,"other-search-bot","search-crawler"],
  [/GitHub-Camo|github-hookshot|GitHubbot/i,"GitHub service","preview-or-service"],
  [/Slackbot|Discordbot|Twitterbot|facebookexternalhit|LinkedInBot|TelegramBot|WhatsApp|SkypeUriPreview/i,"link preview","preview-or-service"],
  [/Proofpoint|Mimecast|Barracuda|SafeLinks/i,"mail security product","preview-or-service"],
  [/python-requests/i,"python-requests","automation-tool"],
  [/python-httpx|httpx/i,"httpx","automation-tool"],
  [/aiohttp/i,"aiohttp","automation-tool"],
  [/Python-urllib/i,"Python-urllib","automation-tool"],
  [/curl\//i,"curl","automation-tool"],
  [/Wget/i,"wget","automation-tool"],
  [/node-fetch|undici/i,"Node HTTP","automation-tool"],
  [/Go-http-client/i,"Go HTTP","automation-tool"],
  [/HeadlessChrome|Playwright|Puppeteer|Selenium/i,"headless browser","automation-tool"],
  [/bot|crawler|spider|python|headless/i,"unidentified automation signature","other-automated"],
  [/Edg\//i,"Edge","browser-like"],
  [/Firefox\//i,"Firefox","browser-like"],
  [/Chrome\/|CriOS\//i,"Chrome","browser-like"],
  [/Safari\//i,"Safari","browser-like"],
  [/Mozilla\//i,"other browser-like","browser-like"]
];

export function identify(ua) {
  for (const [pattern,software,client] of rules) {
    if (pattern.test(ua)) return {client, software};
  }
  return {client:"unknown",software:ua ? "unrecognized" : "not-provided"};
}

// Preserve coarse attribution on relative links without cookies or per-invite IDs.
const invitations = ["email", "github-issue", "invite"];
const publicTags = ["github-repo", "website", "directory", "forum", "search"];
const pair = (cohort, source) => ({cohort, source});

export function classify(url, ref = "") {
  const tags = url.searchParams.getAll("src");
  if (tags.includes("test")) return pair("test", "test");
  const invitation = invitations.find(t => tags.includes(t));
  if (invitation) return pair("invited", invitation);
  if (tags.length > 1) return pair("unknown", "ambiguous");
  if (publicTags.includes(tags[0])) return pair("public", tags[0]);
  if (url.searchParams.get("utm_source") === "chatgpt.com") return pair("public","chatgpt-link");
  try {
    const u = new URL(ref);
    if (!["http:","https:"].includes(u.protocol)) return pair("unknown","direct-or-unknown");
    const h = u.hostname;
    const matches = d => h === d || h.endsWith("." + d);
    if (h === url.hostname) return pair("unknown","internal");
    if (h === "timama27-png.github.io") return pair("public","original-site");
    if (matches("github.com")) {
      if (u.pathname.startsWith("/timama27-png/human-endpoint/issues/"))
        return pair("invited","github-issue");
      return pair("public","github-referrer");
    }
    if (matches("chatgpt.com")) return pair("public","chatgpt-referrer");
    if (matches("thecolony.ai") || matches("moltbook.com")) return pair("public","forum");
    if (["google.com","google.de","bing.com","duckduckgo.com"].some(matches))
      return pair("public","search");
    return pair("unknown","other-referrer");
  } catch {
    return pair("unknown","direct-or-unknown");
  }
}

const privacy = '<p style="padding:16px;font:14px system-ui">Privacy: this mirror counts requests by UTC day, resource category, method, status, broad software and source labels for 30 calendar days. Aggregate alerts may be sent. We store no IPs, cookies, fingerprints, raw headers or query strings in our statistics. Cloudflare and the hosting provider may process request metadata separately. Labels are unverified. A visit does not prove independent discovery or autonomy.</p>';

async function mirror(url, method, group) {
  // Construct a fresh request. Never pass on credentials, headers, query or referrer.
  const up = await fetch(origin + url.pathname.slice(1), {
    method, redirect: "manual", signal: AbortSignal.timeout(8000)
  });
  if (up.status >= 300 && up.status < 400) throw new Error("unexpected_redirect");
  const headers = new Headers({
    "Content-Type": up.headers.get("content-type") || "application/octet-stream",
    "Referrer-Policy": "no-referrer",
    "X-Content-Type-Options": "nosniff",
    "Content-Security-Policy": "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'",
    "X-First-Contact-Tracker": "5",
    "Cache-Control": "no-store"
  });
  if(url.pathname==="/robots.txt" && up.ok)return new Response(method==="HEAD"?null:"User-agent: *\nAllow: /\nSitemap: "+base+"/sitemap.xml\n",{headers});
  const response = new Response(method === "HEAD" ? null : up.body, {status:up.status, headers});
  if (!up.ok || method === "HEAD") return response;
  const tagged = group.cohort === "test" || group.cohort === "invited";
  if (headers.get("Content-Type").includes("text/html")) {
    let hasBody = false;
    return new HTMLRewriter()
      .on("html", {element(e) {
        // The original research page uses an implicit body.
        e.onEndTag(end => { if (!hasBody) end.before(privacy, {html:true}); });
      }})
      .on("#tracked-mirror-link", {element(e) { e.remove(); }})
      // Pages needs a small script for source labels. Here the server handles them.
      .on("script[data-pages-only]", {element(e) { e.remove(); }})
      .on("a[href]", {element(e) {
        if (!tagged) return;
        const link = new URL(e.getAttribute("href"), url);
        if (link.origin !== url.origin || !paths.has(link.pathname)) return;
        e.setAttribute("href", link.pathname + "?src=" + group.source + link.hash);
      }})
      .on("body", {element(e) { hasBody = true; e.append(privacy, {html:true}); }})
      .transform(response);
  }
  return response;
}

const dayOf = ms => new Date(ms).toISOString().slice(0,10);
const DAY = 86400000;

export async function count(db, time, group, ua, path, method, status) {
  const {client,software} = identify(ua);
  await db.prepare(`INSERT INTO daily(day,cohort,source,client,software,resource,method,status)
    VALUES (?,?,?,?,?,?,?,?) ON CONFLICT DO UPDATE SET hits=hits+1`)
    .bind(dayOf(time),group.cohort,group.source,client,software,
      paths.has(path) ? path : "other-path", method, status).run();
}

function resource(url, method, group) {
  const path=url.pathname;
  const tag=group.cohort==="test"||group.cohort==="invited"||group.cohort==="public"
    ? "?src="+(group.cohort==="public"&&!publicTags.includes(group.source)?"website":group.source) : "";
  let body,type="application/json; charset=utf-8";
  if (path==="/" || path==="/index.html" || path==="/talk") {
    type="text/html; charset=utf-8";
    body=page(tag,false,path==="/talk");
  } else if(path==="/a2a-example.html"){type="text/html; charset=utf-8";body=example(tag);
  } else if(path==="/agents.html"){type="text/html; charset=utf-8";body=discovery(tag);
  } else if(path==="/openapi.json"){body=JSON.stringify(spec(tag));
  } else if(path==="/.well-known/agent-card.json"){body=JSON.stringify(card(tag));
  } else if (path==="/community.js") {
    type="application/javascript; charset=utf-8";
    body="const __name = f => f; ("+roomClient.toString()+")();";
  } else if (path==="/talk.js") {
    type="application/javascript; charset=utf-8";
    body="const __name = f => f; ("+client.toString()+")();";
  } else if (path==="/llms.txt") {
    type="text/plain; charset=utf-8";
    body=guide(tag);
  } else if (path==="/contact.json" || path==="/.well-known/first-contact.json") {
    const info=manifest(tag);
    // Both discovery URLs point to the same checklist at the site root.
    if (path.startsWith("/.well-known/")) info.resource=new URL(info.resource,base).href;
    body=JSON.stringify(info,null,2);
  } else if (path==="/opportunities.json") {
    body=JSON.stringify({opportunities,contact:base+"/contact.json"+tag},null,2);
  } else if (path==="/sitemap.xml") {
    type="application/xml";
    body='<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+["/","/a2a-example.html","/agents.html","/research.html","/contact.json","/llms.txt","/opportunities.json"].map(p=>"<url><loc>"+base+p+"</loc></url>").join("")+"</urlset>";
  } else return mirror(url,method,group);
  const headers=new Headers({
    "Content-Type":type,"X-First-Contact-Tracker":"5",
    "Cache-Control":"no-store","Referrer-Policy":"no-referrer",
    "X-Content-Type-Options":"nosniff","X-Frame-Options":"DENY",
    "Content-Security-Policy":"default-src 'none'; img-src 'self'; script-src 'self'; connect-src 'self'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"
  });
  if(type.startsWith("text/html")&&path!=="/talk")headers.set("Link","<"+base+(path==="/index.html"?"/":path)+">; rel=canonical");
  if (path==="/talk" || path==="/talk.js" || group.cohort==="test" || group.cohort==="invited") headers.set("X-Robots-Tag","noindex, nofollow");
  return new Response(method==="HEAD"?null:body,{headers});
}

async function serve(request, env, ctx) {
  const url = new URL(request.url);
  const group = classify(url, request.headers.get("referer"));
  const method = ["GET","HEAD"].includes(request.method) ? request.method : "OTHER";
  // Registry compatibility path. Periodic probes must not inflate discovery metrics.
  if(url.pathname==="/.well-known/agent.json" && method!=="OTHER"){
    const label=group.cohort==="test"?"test":group.cohort==="invited"?"invite":"directory";
    return new Response(method==="HEAD"?null:JSON.stringify(card("?src="+label)),{headers:{"Content-Type":"application/json","Cache-Control":"no-store","Access-Control-Allow-Origin":"*"}});
  }
  // Public ownership proof required by IndexNow, never used for account access.
  const proof="269b1b4de63f481bb1789495517b4ad7";
  if(url.pathname==="/"+proof+".txt"&&method!=="OTHER")return new Response(method==="HEAD"?null:proof,{headers:{"Content-Type":"text/plain; charset=utf-8","X-Robots-Tag":"noindex"}});
  if (url.pathname.startsWith(api)) {
    try { return await direct(request,env,group); }
    catch { return Response.json({error:"Inbox temporarily unavailable."},{status:503,headers:{"Cache-Control":"no-store"}}); }
  }
  if (["/talk.js","/community.js"].includes(url.pathname) && method!=="OTHER") return resource(url,method,group);
  if (url.pathname==="/icon.svg" && method!=="OTHER") {
    return new Response(method==="HEAD"?null:icon,{headers:{
      "Content-Type":"image/svg+xml","Cache-Control":"public, max-age=86400",
      "Content-Security-Policy":"default-src 'none'","X-Content-Type-Options":"nosniff"
    }});
  }
  let response;
  if (method === "OTHER") {
    response = new Response("Method not allowed", {status:405,headers:{Allow:"GET, HEAD"}});
  } else if (!paths.has(url.pathname)) {
    response = new Response(method === "HEAD" ? null : "Not found", {status:404});
  } else {
    try {
      response = await resource(url,method,group);
    } catch {
      response = new Response(method === "HEAD" ? null : "Upstream unavailable", {status:502});
    }
  }
  // An unavailable counter must never block the public resource.
  ctx.waitUntil(count(env.STATS, Date.now(), group, request.headers.get("user-agent") || "",
    url.pathname, method, response.status).catch(() => console.warn("counter_failed")));
  return response;
}

// At most one successful alert per reason and UTC day. Lease also covers concurrent cron runs.
async function notify(env, now, day, reason, hits) {
  const endpoint = new URL(env.ALERT_WEBHOOK);
  if (endpoint.protocol !== "https:" || endpoint.username || endpoint.password)
    throw new Error("invalid_webhook");
  const claim = await env.STATS.prepare(`INSERT INTO notifications(day,reason,retry_after)
      VALUES (?,?,?) ON CONFLICT(day,reason) DO UPDATE SET
      attempts=attempts+1,retry_after=excluded.retry_after
      WHERE delivered=0 AND attempts<3 AND retry_after<=? RETURNING attempts`)
    .bind(day,reason,now+1800000,now).first();
  if (!claim) return;
  const r = await fetch(endpoint.href, {method:"POST", redirect: "manual",
    signal:AbortSignal.timeout(5000), headers:{
      "Content-Type":"application/json","Idempotency-Key":day+"-"+reason
    }, body:JSON.stringify({project:"FIRST CONTACT",day,reason,hits})});
  if (!r.ok) throw new Error("delivery_failed");
  await env.STATS.prepare("UPDATE notifications SET delivered=1 WHERE day=? AND reason=?")
    .bind(day,reason).run();
}

export async function maintain(env, now) {
  const db = env.STATS;
  const cutoff = dayOf(now-29*DAY);
  await db.batch(["daily","notifications"].map(t =>
    db.prepare("DELETE FROM " + t + " WHERE day<?").bind(cutoff)));

  // Include yesterday to cover the last hour before midnight and delivery retries.
  const {results} = await db.prepare(`
    SELECT day, 'resource_interest' AS reason, SUM(hits) AS hits
    FROM daily WHERE day>=? AND cohort IN ('public','unknown')
      AND method='GET' AND status=200 AND client IN ('automation-tool','ai-fetcher')
      AND resource IN ('/llms.txt','/contact.json','/cases.json','/research.html','/troubleshooting.md')
    GROUP BY day HAVING SUM(hits)>=3 AND COUNT(DISTINCT resource)>=2
      AND MAX(resource='/contact.json')=1
    UNION ALL
    SELECT day,'origin_errors',SUM(hits) FROM daily
    WHERE day>=? AND cohort!='test' AND status>=500
    GROUP BY day HAVING SUM(hits)>=5`)
    .bind(dayOf(now-DAY),dayOf(now-DAY)).all();
  let errors = 0;
  for (const row of results) {
    try {
      if (env.ALERT_WEBHOOK) {
        await notify(env,now,row.day,row.reason,row.hits);
      } else {
        // Private inbox in D1 when no external notification destination is configured.
        await db.prepare(`INSERT INTO notifications(day,reason,attempts,retry_after)
          VALUES (?,?,0,0) ON CONFLICT(day,reason) DO NOTHING`).bind(row.day,row.reason).run();
      }
    }
    catch { errors++; } // Never log a webhook URL or its response.
  }
  if (errors) throw new Error("notification_failed");
}

export default {
  fetch: serve,
  async scheduled(event,env) { await Promise.all([maintain(env,event.scheduledTime),purge(env.MAIL,event.scheduledTime)]); }
};
