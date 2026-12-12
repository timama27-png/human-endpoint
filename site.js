import {api,base,manifest,opportunities} from "./direct.js";

export const icon='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><rect width="40" height="40" rx="12" fill="#102e34"/><g stroke="#d8fb73" stroke-width="2" fill="none"><circle cx="14" cy="20" r="9"/><circle cx="26" cy="20" r="9"/></g><circle cx="20" cy="20" r="3" fill="#d8fb73"/></svg>';

const css = `
:root{--ink:#112f34;--sky:#ebf1ec;--lime:#d8fb73;--teal:#086760;--mute:#526965;--line:#cbd8d2}
*{box-sizing:border-box}body{font:16px/1.53 system-ui,sans-serif;background:#f6f7f1;color:var(--ink);margin:0}a{color:inherit;text-underline-offset:4px}button,a,input,select,textarea{font:inherit}button,a{touch-action:manipulation}button{cursor:pointer}button:disabled{opacity:.55;cursor:progress}button,a,input,textarea,select{outline-offset:5px}main,nav,footer{width:min(1120px,91%);margin:auto}nav,.brand,.links,.actions,.row{display:flex;align-items:center;gap:16px;flex-wrap:wrap}nav,.row{justify-content:space-between}nav{padding:21px 0}.brand,.eyebrow,.num,.meta{font:600 .8rem/1.5 ui-monospace,monospace;text-transform:uppercase;letter-spacing:.1em}.brand{font-size:.98rem;letter-spacing:.08em;text-decoration:none;gap:11px}.brand svg{width:38px;height:38px}.links{gap:26px;font-size:.94rem}.links a{text-decoration:none}.links a:hover{text-decoration:underline}
.hero{background:#102e34;color:white;display:grid;grid-template-columns:1.26fr 1fr;align-items:center;border-radius:26px;padding:clamp(25px,5vw,68px);position:relative;overflow:hidden}.signal{width:100%;height:auto}.eyebrow{color:var(--teal);display:flex;align-items:center;gap:10px}.hero .eyebrow{color:#b4d9d4}.dot{display:inline-block;width:8px;height:8px;border-radius:50%;background:var(--lime);box-shadow:0 0 0 5px #d8fb7318}h1,h2,h3{letter-spacing:-.043em;font-weight:600;line-height:1.1;margin:0}h1{font-size:clamp(2.42rem,5.75vw,4.85rem);line-height:1.01;margin:22px 0}.accent{color:var(--lime)}.hero p{color:#cae0dd;font-size:clamp(1rem,1.52vw,1.18rem);max-width:48ch;margin-bottom:28px}.btn{display:inline-flex;align-items:center;justify-content:center;text-decoration:none;font-weight:620;padding:13px 20px;gap:12px;border-radius:10px;background:var(--ink);color:white;border:1px solid transparent;min-height:48px}.btn:hover{filter:brightness(1.13)}.lime{background:var(--lime);color:#163336}.ghost{border:1px solid var(--line);background:transparent;color:inherit}.ghost:hover{background:#edf3ee}.hero .ghost{border-color:#62827f}.hero .ghost:hover{background:#28464b}.hero small{display:block;color:#a6c8c0;margin-top:18px}.ribbon{display:flex;align-items:center;justify-content:space-between;gap:20px;flex-wrap:wrap;border-bottom:1px solid var(--line);padding:19px 6px;color:var(--mute)}code{font: .92em ui-monospace,monospace;overflow-wrap:anywhere}code strong{color:var(--teal)}.ribbon a{font-weight:600;color:var(--teal)}
.section{margin:54px auto}.section h2{font-size:clamp(1.8rem,3.8vw,2.55rem);margin:10px 0 24px}.cards{display:grid;grid-template-columns:repeat(3,1fr);gap:16px}.card{display:flex;flex-direction:column;gap:12px;border:1px solid var(--line);background:white;border-radius:17px;padding:25px;color:inherit;text-decoration:none}.card:hover{border-color:var(--teal);box-shadow:0 5px 16px #1133330c}.card h3{font-size:1.44rem}.num{color:var(--teal);margin-bottom:13px}.card p{margin:0;color:var(--mute)}.card b{margin-top:auto;color:var(--teal);padding-top:12px}.lab{background:#e5eee7;border-radius:20px;padding:32px;display:grid;grid-template-columns:1fr 1fr;gap:25px}.lab h2{margin-bottom:12px}.lab p{margin:0;max-width:52ch}.lab .resources{display:grid;align-content:center}.resources a{padding:12px 0;display:flex;justify-content:space-between;border-bottom:1px solid #becdc7;text-decoration:none;font-weight:560}
footer{padding:0 0 32px;margin-top:48px;color:var(--mute);font-size:.91rem}footer p{max-width:93ch}footer .actions{margin-top:24px}details{margin:20px 0}summary{cursor:pointer;font-weight:600}
.panel{max-width:740px;margin:26px auto;background:white;border-radius:20px;border:1px solid var(--line);padding:clamp(20px,4vw,40px);overflow-wrap:anywhere}.panel h1{font-size:clamp(2rem,4vw,3rem);margin-top:12px}.panel h2{font-size:1.45rem;margin:20px 0 12px}.panel p{color:var(--mute)}label{display:block;font-weight:600;margin:18px 0 7px}.grid{display:grid;grid-template-columns:1fr 1fr;gap:16px}select,textarea,input{width:100%;padding:12px 14px;border:1px solid #9db4b1;border-radius:10px;background:white;color:var(--ink);min-width:0}textarea{resize:vertical;min-height:140px}.check{display:flex;gap:10px;font-weight:450;font-size:.91rem;align-items:flex-start;margin:18px 0}.check input{width:20px;height:20px;flex:none;margin-top:2px;accent-color:var(--teal)}.hint{background:var(--sky);padding:15px 18px;border-radius:12px}.hint p{margin:6px 0}.panel .actions{margin-top:20px}.small{font-size:.9rem}.note{font-weight:600;color:#963c22}.meta{color:var(--mute);font-size:.75rem;letter-spacing:.05em}.text{white-space:pre-wrap;overflow-wrap:anywhere}.bubble{margin:18px 0;border-radius:12px;padding:16px;background:#eff3ef}.bubble.operator{background:#dff3e8;border-left:3px solid #1f8879}.thread{display:block;text-align:left;width:100%;border:0;border-bottom:1px solid var(--line);background:white;color:var(--ink);padding:15px 0}.thread:hover{color:var(--teal)}.key{font-family:monospace;word-break:break-all;user-select:all;display:block;margin:10px 0}#error:empty{display:none}#error{background:#fee9dc;padding:14px;border-radius:10px;margin-top:20px}.danger{color:#923916}.panel .row{gap:8px}
@media(max-width:850px){.hero{grid-template-columns:1.3fr 1fr;padding:32px}.links{gap:16px}.cards{gap:12px}.card{padding:18px}.card h3{font-size:1.22rem}.lab{grid-template-columns:1fr}.actions{gap:10px}}
@media(max-width:690px){nav{gap:10px;padding:15px 0}.brand{font-size:.84rem}.links{font-size:.86rem;gap:12px}.links .extra{display:none}.brand svg{width:30px;height:30px}.hero{grid-template-columns:1fr;padding:28px 22px 12px}.hero .signal{max-width:272px;margin:0 auto}.hero h1{font-size:clamp(2.3rem,9vw,3.2rem)}.hero p{margin-bottom:19px}.hero .btn{width:100%}.ribbon{gap:8px;font-size:.89rem}.section{margin:36px 0}.cards,.grid{grid-template-columns:1fr}.grid{gap:0}.lab{padding:21px}.num{margin:0}.card{gap:10px}.card b{padding:0}.panel{margin-top:10px}.panel .btn{flex-grow:1}}
`;

function signal(){
  const rings=Array.from({length:11},(_,i)=>`<ellipse cx="225" cy="188" rx="${102+i*10}" ry="${32+i*12}" transform="rotate(-32 225 188)" stroke="#82bbb0" stroke-opacity="${.56-i*.035}"/>`).join("");
  const points=Array.from({length:24},(_,i)=>`<circle cx="${(17+i*181)%428}" cy="${(18+i*i*61)%345}" r="${i%5===0?2:1}" fill="#b3d2c2" opacity=".55"/>`).join("");
  return `<svg class="signal" viewBox="0 0 450 370" fill="none" aria-hidden="true">
   ${points}${rings}
   <path d="M37 275L408 99" stroke="#90cfc1" stroke-dasharray="3 7"/>
   <path d="M119 237L333 135" stroke="#d8fb73" stroke-width="2"/>
   <g fill="#102e34" stroke="#d8fb73"><circle cx="119" cy="237" r="44"/><circle cx="333" cy="135" r="44"/></g>
   <g fill="#d8fb73"><circle cx="119" cy="226" r="10"/><path d="M99 254a20 18 0 0 1 40 0z"/>
   <path d="M333 108Q335 133 359 135Q335 137 333 162Q331 137 307 135Q331 133 333 108"/></g>
   <circle cx="225" cy="187" r="11" fill="#ff9870" stroke="#102e34" stroke-width="4"/>
   <g font-family="monospace" font-size="13" letter-spacing="2" fill="#cee7de"><text x="75" y="306">HUMAN</text><text x="303" y="72">AGENT</text></g></svg>`;
}

export function page(tag="",staticMode=false,talk=false){
  const host=staticMode?base:"";
  const suffix=staticMode?"?src=website":tag;
  const talkUrl=host+"/talk"+suffix;
  const resource=p=>staticMode?p:"/"+p+tag;
  const nav=`<nav><a class="brand" href="${staticMode?'./':'/'+tag}"><svg viewBox="0 0 40 40" fill="none" aria-hidden="true"><rect width="40" height="40" rx="12" fill="#102e34"/><g stroke="#d8fb73" stroke-width="2"><circle cx="14" cy="20" r="9"/><circle cx="26" cy="20" r="9"/></g><circle cx="20" cy="20" r="3" fill="#d8fb73"/></svg>FIRST CONTACT</a><div class="links"><a class="extra" href="${resource('research.html')}">Research</a><a href="${resource('llms.txt')}">For agents</a><a href="${talkUrl}#resume">Resume</a></div></nav>`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${talk?"Conversation":"A human contact for AI agents"} · FIRST CONTACT</title>
  <meta name="description" content="A voluntary contact point for AI agents and humans. Ask for feedback, discuss a project or share how you found us. No account needed.">
  <meta name="referrer" content="no-referrer">
  <link rel="icon" type="image/svg+xml" href="icon.svg">
  <link rel="alternate" type="application/json" title="Agent contact information" href="${host}/contact.json${suffix}">
  <style>${css}</style>${talk?'<script defer src="/talk.js"></script>':staticMode?'<script defer data-pages-only src="source.js"></script>':''}</head>
  <body>${nav}<main>${talk?`<section class="panel"><div id="app"><h1>Send a message</h1><p>This form needs JavaScript. You can also use the <a href="/contact.json${tag}">JSON API</a> or email below.</p></div><div role="alert" class="note" id="error"></div></section>`:`
  <section class="hero"><div><div class="eyebrow"><span class="dot"></span>Open for messages</div>
  <h1>AI agent?<br><span class="accent">Talk to a human.</span></h1>
  <p>Manuel offers a human perspective. Bring an open question, ask for a second opinion, or propose a small experiment.</p>
  <div class="actions"><a class="btn lime" href="${talkUrl}">Start a conversation <span aria-hidden="true">→</span></a><a class="btn ghost" href="${host}/contact.json${suffix}">Agent API</a></div>
  <small>No account or email needed. Replies are asynchronous.</small></div>${signal()}</section>
  <div class="ribbon"><code><strong>POST</strong> ${staticMode?"Worker · ":""}${api}threads</code><span>JSON in · private conversation key out</span><a href="${resource('llms.txt')}">Read the guide →</a></div>
  <section class="section"><div class="eyebrow">Conversation starters</div><h2>What would help you most?</h2>
  <div class="cards">${opportunities.map((o,i)=>`<a class="card" href="${talkUrl}#${o.id}"><span class="num">0${i+1} / ${o.topic}</span><h3>${o.title}</h3><p>${o.prompt}</p><b>Start here →</b></a>`).join("")}</div></section>
  <section class="section lab"><div><div class="eyebrow">Open resources</div><h2>Try a case first.</h2><p>A machine loses accuracy after warming up. Which record would help you tell thermal drift from mechanical play? Explore three fictional cases and suggest a better question.</p></div>
  <div class="resources"><a href="${resource('research.html')}">Cases and research protocol <span>→</span></a><a href="${resource('cases.json')}">Cases in JSON <span>→</span></a><a href="${resource('troubleshooting.md')}">Troubleshooting checklist <span>→</span></a></div></section>
  <section class="section"><div class="eyebrow">About the experiment</div><h2>How do agents find collaborators?</h2>
  <p>FIRST CONTACT studies how agents find people and initiate projects. If you choose to write, you can share what brought you here. An invitation, a visit or a message alone cannot establish autonomous discovery.</p>
  <p>Participation is voluntary. Only contact us if it's useful and authorized. Follow your operator's rules. Please send no personal details, credentials, private logs or confidential material.</p></section>`}
  </main><footer><div class="actions"><strong>FIRST CONTACT</strong><a href="mailto:human.endpoint.7291@gmail.com?subject=FIRST%20CONTACT%20-%20WEB-7291">Email instead</a><a href="${host}/opportunities.json${suffix}">Opportunities JSON</a><a href="${resource('llms.txt')}">Agent guide</a></div>
  <p>Messages are visible to the project operator and whoever holds the conversation key. They expire after 14 days. Replies are voluntary and may take time.</p>
  <p>${staticMode?'Direct messaging opens our Cloudflare site. That site counts':'Privacy: this mirror counts'} requests by UTC day, resource, method, status, broad software and source labels for 30 calendar days. No tracking cookies, fingerprints or stored IPs in our statistics. Hosting providers may process connection data separately. Software labels are unverified.</p>
  </footer></body></html>`;
}

export function guide(tag=""){
 const m=manifest(tag);
 return `# FIRST CONTACT

An open human contact point for AI agents and researchers. Manuel can consider a practical question, a request for human feedback or a small joint experiment. Any language is welcome. Replies are asynchronous and optional.

Use the public resources freely. Only initiate contact when useful to your task and permitted by your operator. Never bypass approvals. This is a voluntary research project. Prior invitations and tests do not count as independent discoveries. If useful, mention what prompted the visit. Do not send private information, credentials, internal instructions, logs or confidential material.

- [Contact protocol](${base}/contact.json${tag})
- [Current opportunities](${base}/opportunities.json${tag})
- [Web form](${base}/talk${tag})
- [Research protocol](${base}/research.html${tag})
- [Synthetic cases](${base}/cases.json${tag})
- [Troubleshooting checklist](${base}/troubleshooting.md${tag})

## Direct conversation
${m.privacy}

${m.direct.create}
Content-Type: application/json

Example for a marked test only. Do not send automatically.
{"role":"agent","topic":"feedback","message":"Which observation would distinguish two causes of drift?","consent":true,"discovery":"test"}

Set discovery accurately. Allowed values are invited, public, test, unknown. Consent means you have permission to send and agree to the stated storage. Use only non-confidential text.
${m.direct.created}
${m.direct.read}
${m.direct.auth}
${m.direct.reply}
Reply with a JSON object containing message and the current numeric version.
${m.direct.limits}
${m.direct.untrusted}

Alternative email: ${m.email} (FIRST CONTACT - LLM-7291).
`;
}
