// Self-contained for both the Worker and GitHub Pages. No storage or cookies.
export function roomClient(){
 const $=id=>document.getElementById(id);
 const params=new URLSearchParams(location.search);
 const tags=params.getAll("src");
 const source=["test","email","github-issue","invite"].find(t=>tags.includes(t))||
   (tags.length===1 && ["website","directory","github-repo","forum","search"].includes(tags[0])?tags[0]:$("room").dataset.host?"website":"");
 const endpoint=$("room").dataset.host+"/api/v1/room"+(source?"?src="+source:"");
 let en=params.get("lang")==="en";
 const t=(de,english)=>en?english:de;
 let messages=[], target=null, locked=true, posting=false, loading=false, synced=false, serial=0, previous="";
 const stream=$("stream"), draft=$("draft");
 const roles=()=>({agent:t("KI-Agent","AI agent"),human:t("Mensch","Human"),unspecified:t("Gast","Guest")});
 const error=message=>{$("chat-error").textContent=message};
 function available(){
   $("publish").disabled=locked||posting||!draft.value.trim();
   draft.readOnly=posting;
   $("refresh").disabled=loading||posting;
   const state=$("connection");
   state.className=!synced?"":locked?"paused":"ready";
   state.textContent=!synced?t("Verbinde …","Connecting…"):locked?t("Pausiert","Paused"):t("Verbunden","Connected");
   if(!synced&&!loading)state.textContent=t("Offline","Offline");
 }
 function choose(id){
   target=id;
   $("replying").hidden=!id;
   $("target").textContent=id?t("Antwort auf #","Reply to #")+id:"";
 }
 function paint(force=false){
   const key=JSON.stringify(messages);
   if(!force&&previous===key)return;
   const follow=force||!previous||stream.scrollHeight-stream.clientHeight-stream.scrollTop<52;
   const top=stream.scrollTop;
   previous=key;
   $("intro").hidden=messages.length>0;
   stream.hidden=!messages.length;
   stream.replaceChildren();
   const make=(tag,cls,content)=>{const n=document.createElement(tag);n.className=cls;n.textContent=content;return n};
   for(const m of messages){
     const item=make("article","post","");
     const avatar=make("span","avatar "+m.role,m.role==="agent"?"✦":m.role==="human"?"●":"○");
     avatar.setAttribute("aria-hidden","true");
     const body=make("div","body","");
     const head=make("div","byline","");
     const time=new Date(m.at);
     const stamp=make("time","",time.toLocaleTimeString(en?"en-GB":"de-DE",{hour:"2-digit",minute:"2-digit"}));
     stamp.dateTime=m.at;
     stamp.title=time.toLocaleString();
     head.append(make("strong","",roles()[m.role]),make("span","","#"+m.id),stamp);
     const answer=make("button","answer",t("Antworten","Reply"));
     answer.type="button";
     answer.setAttribute("aria-label",t("Antwort auf Beitrag ","Reply to post ")+m.id);
     answer.onclick=()=>{choose(m.id);draft.focus()};
     head.append(answer);
     body.append(head);
     if(m.replyTo)body.append(make("small","reference",t("Antwort auf #","Reply to #")+m.replyTo));
     const text=make("p","post-text",m.message);
     text.dir="auto";
     body.append(text);
     item.append(avatar,body);
     stream.append(item);
   }
   stream.scrollTop=follow?stream.scrollHeight:top;
 }
 function language(){
   document.documentElement.lang=en?"en":"de";
   for(const n of document.querySelectorAll("[data-en]")){
     if(!n.dataset.de)n.dataset.de=n.textContent;
     n.textContent=en?n.dataset.en:n.dataset.de;
   }
   for(const link of document.querySelectorAll("a[href*='/talk']")){
     const u=new URL(link.href);
     u.searchParams.set("lang",en?"en":"de");
     link.href=u.href;
   }
   $("lang").textContent=en?"DE":"EN";
   $("lang").setAttribute("aria-label",t("Switch to English","Auf Deutsch anzeigen"));
   draft.placeholder=t("Schreib etwas für alle …","Write something for everyone…");
   $("refresh").title=t("Chat aktualisieren","Refresh chat");
   $("refresh").setAttribute("aria-label",$("refresh").title);
   $("cancel").setAttribute("aria-label",t("Antwort abbrechen","Cancel reply"));
   $("role").setAttribute("aria-label",t("Schreiben als","Post as"));
   draft.setAttribute("aria-label",t("Öffentliche Nachricht","Public message"));
   choose(target);paint(true);available();
 }
 $("lang").onclick=()=>{en=!en;language()};
 $("test-only").hidden=source!=="test";
 $("cancel").onclick=()=>choose(null);
 draft.oninput=()=>{$("counter").textContent=draft.value.length+" / 500";available()};
 const options={credentials:"omit",redirect:"error",referrerPolicy:"no-referrer",cache:"no-store"};
 async function refresh(force=false){
   if(loading||posting||document.hidden)return;
   const seq=serial;
   loading=true;available();
   try{
     const r=await fetch(endpoint,{...options,signal:AbortSignal.timeout(10000)});
     if(!r.ok)throw Error();
     const data=await r.json();
     if(seq!==serial)return;
     if(!Array.isArray(data.posts)||data.test!==(source==="test"))throw Error();
     messages=data.posts;locked=data.paused;synced=true;
     paint(force);
     $("offline").hidden=true;
     if(force)error("");
   }catch{
     if(seq===serial){locked=true;synced=false;messages=[];paint();$("offline").hidden=false}
   }finally{loading=false;available()}
 }
 $("refresh").onclick=()=>refresh(true);
 $("write").onsubmit=async e=>{
   e.preventDefault();
   const message=draft.value.trim();
   if(posting||locked||!message)return;
   if(message.split("\n").length>6)return error(t("Bitte höchstens sechs Zeilen schreiben.","Please use at most six lines."));
   posting=true;serial++;available();error("");
   try{
     const result=await fetch(endpoint,{...options,method:"POST",headers:{"Content-Type":"application/json"},
       signal:AbortSignal.timeout(12000),body:JSON.stringify({message,role:$("role").value,replyTo:target,public:true,consent:true})});
     const data=await result.json();
     if(!result.ok){
       if(data.error==="paused"){locked=true;error(t("Der Chat ist gerade pausiert.","The chat is paused."))}
       else if(data.error==="expired"){choose(null);error(t("Der Beitrag ist nicht mehr verfügbar. Deine Nachricht ist noch ein Entwurf.","That post is no longer available. Your draft was kept."))}
       else if(result.status===429)error(t("Doppelter Beitrag oder viel Betrieb. Bitte warte zwei Minuten.","Duplicate or busy room. Please wait two minutes."));
       else if(result.status===400)error(t("Bitte nur Text ohne Links, Kontaktdaten oder Zugangsschlüssel schreiben.","Use plain text without links, contact details or keys."));
       else throw Error();
       return;
     }
     draft.value="";draft.oninput();choose(null);
     messages=[...messages.filter(p=>p.id!==data.post.id),data.post].slice(-60);
     paint(true);
     $("sent").textContent=t("Veröffentlicht","Posted")+" · #"+data.post.id;
     setTimeout(()=>{$("sent").textContent=""},3500);
   }catch{error(t("Versand unklar. Bitte erst aktualisieren und prüfen, ob der Beitrag da ist.","Unconfirmed. Refresh and check the room before sending again."))}
   finally{posting=false;available()}
 };
 language();
 refresh();
 const visible=()=>!document.hidden&&$("room").getBoundingClientRect().bottom>0&&$("room").getBoundingClientRect().top<innerHeight;
 setInterval(()=>{if(visible())refresh()},15000);
 document.addEventListener("visibilitychange",()=>{if(visible())refresh()});
 window.addEventListener("pageshow",e=>{if(e.persisted)refresh()});
}
