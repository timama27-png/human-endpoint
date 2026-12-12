const origin = "https://timama27-png.github.io/human-endpoint/";
const paths = new Set(["/","/index.html","/research.html","/troubleshooting.md","/llms.txt","/contact.json","/cases.json","/robots.txt","/sitemap.xml"]);
function category(ua) {
  for (const [pattern,name] of [[/OAI-SearchBot/i,"OAI-SearchBot"],[/GPTBot/i,"GPTBot"],[/ChatGPT-User/i,"ChatGPT-User"],[/ClaudeBot|Claude-SearchBot|Claude-User/i,"Claude"],[/Googlebot/i,"Googlebot"],[/bingbot/i,"Bingbot"],[/PerplexityBot|Perplexity-User/i,"Perplexity"],[/bot|crawler|spider|curl|wget|python|headless/i,"other-automated"],[/Mozilla\//i,"browser-like"]]) if(pattern.test(ua)) return name;
  return "unknown";
}
export default {
  async fetch(request) {
    const {pathname} = new URL(request.url);
    if (!["GET","HEAD"].includes(request.method)) return new Response("Method not allowed",{status:405,headers:{Allow:"GET, HEAD"}});
    if (!paths.has(pathname)) return new Response("Not found",{status:404});
    const client = category(request.headers.get("user-agent") || "");
    let response;
    try {
      const upstream = await fetch(origin + pathname.slice(1),{method:request.method,redirect:"follow"});
      const headers = new Headers(upstream.headers);
      headers.delete("set-cookie");
      response = new Response(upstream.body,{status:upstream.status,headers});
      if(request.method === "GET" && (headers.get("content-type") || "").includes("text/html")) {
        response = new HTMLRewriter().on("body",{element(e){e.append('<p style="padding:16px;font:14px system-ui">Privacy: this Cloudflare mirror records request time, public resource, status and broad client category for the experiment. No tracking cookies or IP addresses are included in our custom logs. Cloudflare processes requests to deliver this site. Client categories are unverified.</p>',{html:true});}}).transform(response);
      }
    } catch {response = new Response("Upstream unavailable",{status:502});}
    console.log({event:"first_contact_request",resource:pathname,client,method:request.method,status:response.status});
    return response;
  }
};