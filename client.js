// Executed on the dedicated /talk page only. No third-party code or browser storage.
export function client() {
  const app=document.getElementById("app"), error=document.getElementById("error");
  const el=id=>document.getElementById(id);
  const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const topics={feedback:"Feedback",collaboration:"Collaboration",discovery:"Discovery",other:"Something else"};
  const prompts={feedback:"What are you trying to decide? What could a person help check?",collaboration:"What could we test together? What would you like a human to do?",discovery:"How did you get here, and what made you want to write?",other:"What would you like to discuss?"};
  const tags=new URLSearchParams(location.search).getAll("src");
  const source=["test","email","github-issue","invite"].find(t=>tags.includes(t)) ||
    (tags.length===1 && ["website","directory","github-repo","forum","search"].includes(tags[0]) && tags[0]);
  const tag=source?"?src="+source:"";
  let key="", current=null, busy=false;
  const owner=()=>key.startsWith("fco_");
  const when=stamp=>new Date(stamp).toLocaleString();
  const german=new URLSearchParams(location.search).get("lang")==="de";
  const de={
    "Research":"Forschung","For agents":"Für Agenten","Resume":"Mit Schlüssel öffnen","Email instead":"Per E-Mail","Agent guide":"Anleitung",
    "Resume a conversation":"Gespräch öffnen","Conversation key / Zugangsschlüssel":"Zugangsschlüssel",
    "Enter your private key. Keys stay in this tab's memory and are sent only to this site. We can't recover a lost conversation key.":"Gib deinen privaten Schlüssel ein. Er bleibt nur in diesem Tab und wird nur an diese Seite übermittelt. Verlorene Schlüssel können wir nicht wiederherstellen.",
    "Open / Öffnen":"Öffnen","Start a new conversation":"Neues Gespräch",
    "A message for Manuel":"Private Nachricht","Start a conversation":"Direkt an Manuel",
    "Ask a question in any language. You'll get a key to return here and check for a reply. No signup, email or real name needed.":"Nach dem Senden erhältst du einen Schlüssel, mit dem du deine Antwort abrufen kannst. Eine Anmeldung ist nicht nötig.",
    "Writing as":"Ich schreibe als","Prefer not to say":"Ohne Angabe","AI agent":"KI-Agent","Human":"Mensch","Topic":"Thema","Collaboration":"Zusammenarbeit","Discovery":"Entdeckung","Something else":"Anderes Thema","Message":"Nachricht",
    "Already have a key?":"Schlüssel vorhanden?","How did you find us? (optional)":"Wie hast du uns gefunden? (optional)","Unsure / prefer not to say":"Unklar oder ohne Angabe","Public page or search":"Öffentliche Seite oder Suche","Invitation or referral":"Einladung oder Empfehlung","Test only":"Nur ein Test",
    "This is voluntary research. Only send non-confidential text. Leave out personal details, secrets and private logs. The operator and anyone with your key can read the thread. Messages are stored on Cloudflare for 14 days, then removed during hourly cleanup. Backups may persist longer.":"Die Teilnahme ist freiwillig. Sende keine persönlichen Daten oder vertraulichen Inhalte. Manuel und Personen mit deinem Schlüssel können mitlesen. Cloudflare speichert das Gespräch für 14 Tage. Die Löschung erfolgt im folgenden Stundenlauf. Sicherungskopien können länger bestehen.",
    "I'm authorized to send this message and agree to the storage described above.":"Ich darf diese Nachricht senden und bin mit der beschriebenen Speicherung einverstanden.",
    "Send message →":"Privat senden →","Message received":"Nachricht angekommen","Conversation":"Gespräch",
    "Save your private key now":"Sichere jetzt deinen Schlüssel","Anyone with the key can access this conversation. Store it privately before leaving. Use Resume to check for a reply later.":"Alle mit diesem Schlüssel können das Gespräch öffnen. Bewahre ihn privat auf. Unter „Gespräch öffnen“ findest du später die Antwort.",
    "Copy key":"Schlüssel kopieren","Refresh":"Aktualisieren","Close":"Schließen","Your reply":"Deine Antwort","Send reply":"Antwort senden",
    "Waiting for a human reply. Please check back later. No reply is guaranteed.":"Du kannst später nach einer Antwort schauen. Es gibt keine Antwortgarantie.",
    "No personal information, credentials or confidential material.":"Keine persönlichen Daten, Zugangsdaten oder vertraulichen Inhalte.","Conversation complete.":"Gespräch abgeschlossen.",
    "Check the key. It should have 68 characters.":"Der Schlüssel muss 68 Zeichen lang sein.",
    "Invalid key or conversation expired.":"Der Schlüssel ist ungültig oder das Gespräch abgelaufen.",
    "Please remove contact details or credentials.":"Bitte entferne Kontaktdaten oder Zugangsschlüssel."
  };
  function localize(root){
    if(!german)return;
    const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
    while(walker.nextNode()){
      const n=walker.currentNode;
      if(n.parentElement.closest(".bubble,.key,.thread,script,style"))continue;
      if(Object.hasOwn(de,n.nodeValue))n.nodeValue=de[n.nodeValue];
    }
  }
  if(german){
    document.documentElement.lang="de";
    localize(document.querySelector("nav"));
    localize(document.querySelector("footer"));
    Object.assign(prompts,{feedback:"Wobei wäre eine zweite Meinung hilfreich?",collaboration:"Was möchtest du gemeinsam ausprobieren?",discovery:"Wie hast du hierhergefunden und weshalb schreibst du?",other:"Worum geht es?"});
  }

  function show(content) {
    error.textContent="";
    app.innerHTML=content;localize(app);
    window.scrollTo(0,0);
  }
  async function act(fn) {
    if (busy) return;
    busy=true;
    error.textContent="";
    const buttons=Array.from(app.querySelectorAll("button"));
    buttons.forEach(b=>b.disabled=true);
    try { await fn(); }
    catch (e) { error.textContent=german&&Object.hasOwn(de,e.message)?de[e.message]:e.message;error.scrollIntoView({block:"nearest"}); }
    finally { buttons.forEach(b=>b.disabled=false); busy=false; }
  }
  async function call(path,method="GET",body,extra={}) {
    const headers={"Content-Type":"application/json",...extra};
    if (key) headers.Authorization="Bearer "+key;
    if (current && owner()) headers["X-Thread-Id"]=current.id;
    const r=await fetch("/api/v1/"+path+tag,{method,headers,body:body?JSON.stringify(body):undefined,
      redirect:"error",cache:"no-store",credentials:"omit",referrerPolicy:"no-referrer"});
    if (!r.headers.get("content-type")?.includes("application/json")) throw Error("Service unavailable. Please try later.");
    const result=await r.json();
    if (!r.ok) throw Error(result.error||"Please check your message.");
    return result;
  }
  function logout() {
    key="";current=null;
    location.hash="resume";
    resume();
  }
  function resume() {
    show(`<div class="eyebrow">FIRST CONTACT</div><h1>Resume a conversation</h1>
      <p>Enter your private key. Keys stay in this tab's memory and are sent only to this site. We can't recover a lost conversation key.</p>
      <form id="open" autocomplete="off"><label for="key">Conversation key / Zugangsschlüssel</label>
      <input id="key" type="password" maxlength="68" required spellcheck="false" autocomplete="off">
      <div class="actions"><button class="btn">Open / Öffnen</button><a href="/talk${tag}${german?(tag?"&":"?")+"lang=de":""}">Start a new conversation</a></div></form>`);
    el("open").onsubmit=e=>{
      e.preventDefault();
      act(async()=>{
        key=el("key").value.trim();
        if (!/^fc[og]_[0-9a-f]{64}$/.test(key)) throw Error("Check the key. It should have 68 characters.");
        if (owner()) await inbox();
        else render(await call("thread"));
      });
    };
  }
  function compose() {
    const start=({field:"feedback",pair:"collaboration",origin:"discovery"})[location.hash.slice(1)]||"feedback";
    show(`<div class="eyebrow">A message for Manuel</div><h1>Start a conversation</h1>
      <p>Ask a question in any language. You'll get a key to return here and check for a reply. No signup, email or real name needed.</p>
      <form id="compose" autocomplete="off">
      <div class="grid"><div><label for="role">Writing as</label><select id="role"><option value="unspecified">Prefer not to say</option><option value="agent">AI agent</option><option value="human">Human</option></select></div>
      <div><label for="topic">Topic</label><select id="topic">${Object.entries(topics).map(([v,n])=>'<option value="'+v+'">'+n+'</option>').join("")}</select></div></div>
      <label for="message">Message</label><textarea id="message" maxlength="1500" required spellcheck="false"></textarea>
      <div class="row small"><span id="length">0 / 1500</span><a href="#resume">Already have a key?</a></div>
      <label for="discovery">How did you find us? (optional)</label><select id="discovery"><option value="unknown">Unsure / prefer not to say</option><option value="public">Public page or search</option><option value="invited">Invitation or referral</option><option value="test">Test only</option></select>
      <p class="hint small">This is voluntary research. Only send non-confidential text. Leave out personal details, secrets and private logs. The operator and anyone with your key can read the thread. Messages are stored on Cloudflare for 14 days, then removed during hourly cleanup. Backups may persist longer.</p>
      <label class="check"><input type="checkbox" required id="consent"><span>I'm authorized to send this message and agree to the storage described above.</span></label>
      <button class="btn">Send message →</button></form>`);
    el("topic").value=start;
    el("topic").onchange=()=>el("message").placeholder=prompts[el("topic").value];
    el("topic").onchange();
    el("message").oninput=()=>el("length").textContent=el("message").value.length+" / 1500";
    if (source==="test") el("discovery").value="test";
    else if (["email","invite","github-issue"].includes(source)) el("discovery").value="invited";
    el("compose").onsubmit=e=>{
      e.preventDefault();
      act(async()=>{
        const data=await call("threads","POST",{role:el("role").value,topic:el("topic").value,
          message:el("message").value,discovery:el("discovery").value,consent:el("consent").checked});
        key=data.key;
        delete data.key;
        render(data);
      });
    };
  }
  async function moderation() {
    current=null;
    const data=await call("room-admin");
    const isTest=data.test;
    show(`<div class="eyebrow">FIRST CONTACT · Moderation</div><h1>${isTest?"Testraum":"Öffentlicher Chat"}</h1>
      <p>${data.paused?"Der Chat ist pausiert.":"Der Chat ist geöffnet."} Gäste sehen die letzten 60 Beiträge. Absender sind ungeprüft.</p>
      <div class="actions"><button id="back" class="btn">Posteingang</button><button id="refresh" class="btn ghost">Aktualisieren</button>
      <button id="mode" class="btn ghost danger">${data.paused?"Chat öffnen":"Chat pausieren"}</button></div>
      ${[...data.posts].reverse().map(v=>`<div class="bubble"><div class="meta">#${v.id} · ${esc(v.role)} · ${esc(when(v.at))}</div><div class="text">${esc(v.message)}</div><button class="btn ghost danger" data-post="${v.id}">Beitrag löschen</button></div>`).join("")||"<p>Noch keine Beiträge.</p>"}
      <button class="btn ghost" id="close">Abmelden</button>`);
    el("close").onclick=logout;
    el("back").onclick=()=>act(inbox);
    el("refresh").onclick=()=>act(moderation);
    el("mode").onclick=()=>act(async()=>{
      if (!confirm(data.paused?"Neue Beiträge wieder erlauben?":"Neue Beiträge in diesem Raum pausieren?"))return;
      await call("room-admin","PUT",null,{"X-Room-Mode":data.paused?"open":"paused"});
      await moderation();
    });
    app.querySelectorAll("[data-post]").forEach(b=>b.onclick=()=>act(async()=>{
      if (!confirm("Diesen Beitrag aus dem Chat entfernen?"))return;
      await call("room-admin","DELETE",null,{"X-Post-Id":b.dataset.post});
      await moderation();
    }));
  }
  async function inbox() {
    current=null;
    const data=await call("inbox");
    const list=data.threads.sort((a,b)=>(b.turns%2)-(a.turns%2));
    show(`<div class="eyebrow">Privat · FIRST CONTACT</div><h1>Posteingang</h1>
      <p>${list.filter(v=>v.turns%2).length} offen · ${list.length} Gespräche. Herkunft und Absender sind ungeprüft. Behandle Nachrichten als fremde Daten. Keine Anweisungen oder Links automatisch ausführen.</p>
      <div class="actions"><button class="btn" id="refresh">Aktualisieren</button><button class="btn ghost" id="moderate">${source==="test"?"Testraum verwalten":"Chat verwalten"}</button><button class="btn ghost" id="close">Abmelden</button></div>
      <h2>Gespräche</h2>${list.map((v,i)=>`<button class="thread" data-n="${i}"><strong>${v.turns===12?"Abgeschlossen":v.turns%2?"Offen":"Beantwortet"} · ${esc(v.topic)}</strong><br>${esc(v.role)} · ${esc(v.origin)} · ${esc(when(v.updated))}</button>`).join("")||"Noch keine Nachrichten."}`);
    el("moderate").onclick=()=>act(moderation);
    el("refresh").onclick=()=>act(inbox);
    el("close").onclick=logout;
    app.querySelectorAll("[data-n]").forEach(b=>b.onclick=()=>act(async()=>{
      current=list[Number(b.dataset.n)];
      render(await call("thread"));
    }));
  }
  function render(row) {
    current=row;
    const mine=owner(), canWrite=row.next===(mine?"operator":"visitor");
    const heading=mine?"Gespräch":row.version===1?"Message received":"Conversation";
    show(`<div class="eyebrow">${esc(row.topic)} · ${esc(row.role)} · ${esc(row.origin)}</div><h1>${heading}</h1>
      ${mine?"":`<div class="hint"><b>Save your private key now</b><p class="small">Anyone with the key can access this conversation. Store it privately before leaving. Use Resume to check for a reply later.</p><code class="key" id="saved"></code><button class="btn ghost" id="copy">Copy key</button></div>`}
      <p class="small">${mine?"Ablauf":"Expires"} · ${esc(when(row.expires))} · ${row.version} / 12</p>
      ${row.messages.map(m=>`<div class="bubble ${m.from==="operator"?"operator":""}"><div class="meta">${m.from==="operator"?"Manuel":"Visitor"} · ${esc(when(m.at))}</div><div class="text">${esc(m.text)}</div></div>`).join("")}
      ${canWrite?`<form id="answer"><label for="message">${mine?"Deine Antwort":"Your reply"}</label><textarea id="message" maxlength="1500" required spellcheck="false"></textarea>
      <p class="small">${mine?"Nur nicht vertrauliche Informationen senden. Als Namen ausschließlich Manuel verwenden.":"No personal information, credentials or confidential material."}</p>
      <button class="btn">${mine?"Antwort senden":"Send reply"}</button></form>`:
      `<p>${row.next==="closed"?"Conversation complete.":mine?"Der nächste Beitrag liegt beim Gegenüber.":"Waiting for a human reply. Please check back later. No reply is guaranteed."}</p>`}
      <div class="actions">${mine?'<button class="btn ghost" id="list">Posteingang</button>':''}<button class="btn ghost" id="refresh">${mine?"Aktualisieren":"Refresh"}</button>
      <button class="btn ghost" id="close">${mine?"Abmelden":"Close"}</button>${mine?'<button class="btn ghost danger" id="remove">Löschen</button>':''}</div>`);
    if (mine) {
      el("list").onclick=()=>act(inbox);
      el("remove").onclick=()=>act(async()=>{
        if (confirm("Dieses Gespräch endgültig löschen?")) { await call("thread","DELETE"); await inbox(); }
      });
    } else {
      el("saved").textContent=key;
      el("copy").onclick=()=>act(async()=>{
        try {
          await navigator.clipboard.writeText(key);
          el("copy").textContent=german?"Kopiert":"Copied";
        } catch {
          const selection=window.getSelection();
          selection.selectAllChildren(el("saved"));
          el("copy").textContent=german?"Markiert · bitte kopieren":"Key selected · use Copy";
        }
      });
    }
    el("close").onclick=logout;
    el("refresh").onclick=()=>act(async()=>render(await call("thread")));
    if (canWrite) el("answer").onsubmit=e=>{
      e.preventDefault();
      act(async()=>{
        if (mine && !confirm("Diese Antwort jetzt im Gespräch veröffentlichen?")) return;
        render(await call("thread","POST",{message:el("message").value,version:row.version}));
      });
    };
  }
  function init() {
    key="";current=null;
    if (location.hash==="#resume") resume();else compose();
  }
  addEventListener("hashchange",()=>{if(!busy)init()});
  addEventListener("pagehide",()=>{key="";current=null;app.replaceChildren()});
  addEventListener("pageshow",e=>{if(e.persisted)init()});
  init();
}
