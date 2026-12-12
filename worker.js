const origin="https://timama27-png.github.io/human-endpoint/";
const paths=new Set(["/","/index.html","/research.html","/troubleshooting.md","/llms.txt","/contact.json","/cases.json","/robots.txt","/sitemap.xml"]);
function identify(ua) {
 const rules=[
 [/OAI-SearchBot/i,"OAI-SearchBot","ai-crawler"],[/GPTBot/i,"GPTBot","ai-crawler"],[/ChatGPT-User/i,"ChatGPT-User","ai-fetcher"],[/Claude-SearchBot/i,"Claude-SearchBot","ai-crawler"],[/ClaudeBot/i,"ClaudeBot","ai-crawler"],[/Claude-User/i,"Claude-User","ai-fetcher"],[/PerplexityBot/i,"PerplexityBot","ai-crawler"],[/Perplexity-User/i,"Perplexity-User","ai-fetcher"],[/Google-InspectionTool/i,"Google-InspectionTool","search-tool"],[/Googlebot/i,"Googlebot","search-crawler"],[/bingbot/i,"Bingbot","search-crawler"],[/DuckDuckBot|YandexBot|Baiduspider|Applebot/i,"other-search-bot","search-crawler"],[/GitHub-Camo|github-hookshot|GitHubbot/i,"GitHub service","preview-or-service"],[/Slackbot|Discordbot|Twitterbot|facebookexternalhit|LinkedInBot|TelegramBot|WhatsApp|SkypeUriPreview/i,"link preview","preview-or-service"],[/Proofpoint|Mimecast|Barracuda|SafeLinks/i,"mail security product","preview-or-service"],[/python-requests/i,"python-requests","automation-tool"],[/python-httpx|httpx/i,"httpx","automation-tool"],[/aiohttp/i,"aiohttp","automation-tool"],[/Python-urllib/i,"Python-urllib","automation-tool"],[/curl\//i,"curl","automation-tool"],[/Wget/i,"wget","automation-tool"],[/node-fetch|undici/i,"Node HTTP","automation-tool"],[/Go-http-client/i,"Go HTTP","automation-tool"],[/HeadlessChrome|Playwright|Puppeteer|Selenium/i,"headless browser","automation-tool"],[/bot|crawler|spider|python|headless/i,"unidentified automation signature","other-automated"],[/Edg\//i,"Edge","browser-like"],[/Firefox\//i,"Firefox","browser-like"],[/Chrome\/|CriOS\//i,"Chrome","browser-like"],[/Safari\//i,"Safari","browser-like"],[/Mozilla\//i,"other browser-like","browser-like"]];
 for(const [pattern,software,client] of rules) if(pattern.test(ua)) return {client,software};
 return {client:"unknown",software:ua?"unrecognized":"not-provided"};
}
function channel(url,ref){
 const source=url.searchParams.get("src");
 if(["github-repo","github-issue","website","email","directory","test"].includes(source))return source;
 if(url.searchParams.get("utm_source")==="chatgpt.com")return "chatgpt-link";
 try{const h=new URL(ref).hostname.toLowerCase();if(h==="github.com"||h.endsWith(".github.com"))return "github-referrer";if(h==="chatgpt.com"||h.endsWith(".chatgpt.com"))return "chatgpt-referrer";if(h==="timama27-png.github.io")return "original-site";if(h===url.hostname)return "internal";return "other-referrer";}catch{return "direct-or-unknown";}
}
export default {
 async fetch(request){
  const url=new URL(request.url), pathname=url.pathname, valid=paths.has(pathname);
  const method=["GET","HEAD"].includes(request.method)?request.method:"OTHER";
  const {client,software}=identify(request.headers.get("user-agent")||"");
  const source=channel(url,request.headers.get("referer")||"");
  let response;
  if(method==="OTHER") response=new Response("Method not allowed",{status:405,headers:{Allow:"GET, HEAD"}});
  else if(!valid) response=new Response("Not found",{status:404});
  else try{
   const upstream=await fetch(origin+pathname.slice(1),{method,redirect:"follow"});
   const headers=new Headers(upstream.headers);
   headers.delete("set-cookie");headers.set("Referrer-Policy","no-referrer");headers.set("X-First-Contact-Tracker","2");
   const html=method==="GET"&&(headers.get("content-type")||"").includes("text/html");
   if(html){headers.delete("content-length");headers.delete("etag");}
   response=new Response(upstream.body,{status:upstream.status,headers});
   if(html) response=new HTMLRewriter().on("#tracked-mirror-link",{element(e){e.remove();}}).on("body",{element(e){e.append('<p style="padding:16px;font:14px system-ui">Privacy: this Cloudflare mirror logs request time, public resource (or unrecognized path category), status, broad client/software category and predefined source channel. No tracking cookies, raw user agents, raw referrers or IP addresses are included in our custom event. Cloudflare also processes requests and may retain request metadata, including URLs. Categories and source labels are unverified and do not identify individuals or prove agent autonomy.</p>',{html:true});}}).transform(response);
  }catch{response=new Response("Upstream unavailable",{status:502});}
  console.log({event:"first_contact_request",tracker_version:2,resource:valid?pathname:"other-path",client,software,source,method,status:response.status});
  return response;
 }
};
