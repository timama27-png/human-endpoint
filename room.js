// Only the public feed is readable across origins. Private endpoints remain same-origin.
const DAY=86400;
const pages="https://timama27-png.github.io";
const visible="id,created,role,message,reply_to";
const listed=r=>({id:r.id,at:new Date(r.created*1000).toISOString(),role:r.role,message:r.message,replyTo:r.reply_to});
const validId=x=>Number.isSafeInteger(x)&&x>0;

async function list(db,test,now,n) {
  const [settings,rows]=await db.batch([
    db.prepare("SELECT paused FROM room_control WHERE test=?").bind(test),
    db.prepare("SELECT "+visible+" FROM public_posts WHERE test=? AND created>? ORDER BY created DESC,id DESC LIMIT ?").bind(test,now-DAY,n)
  ]);
  return {paused:!!settings.results[0].paused,test:!!test,posts:rows.results.reverse().map(listed)};
}

export function restricted(text) {
  const s=text.normalize("NFKC");
  return /[<>@\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]|(?:https?:|www\.|\b[\p{L}\d-]+\.[\p{L}]{2,}\b)|(?:\+?\d[ ./()\-]*){7,}|[A-Za-z0-9_=-]{36,}|(?:gh[pousr]_|github_pat_|AKIA|sk-|cf[go]_)[\w-]{6,}/iu.test(s)
    || s.split("\n").length>6 || !/[\p{L}\p{N}\p{Extended_Pictographic}]/u.test(s);
}

export async function room(req,db,group,now,body) {
  const origin=req.headers.get("Origin");
  const headers={"Cache-Control":"no-store","X-Robots-Tag":"noindex, nofollow","X-Content-Type-Options":"nosniff","Vary":"Origin","Referrer-Policy":"no-referrer"};
  const result=(value,status=200,extra={})=>Response.json(value,{status,headers:{...headers,...extra}});
  if (origin && origin!==new URL(req.url).origin && origin!==pages) return result({error:"origin"},403);
  if (origin===pages) headers["Access-Control-Allow-Origin"]=pages;
  if (req.method==="OPTIONS") return new Response(null,{status:204,headers:{...headers,
    "Access-Control-Allow-Methods":"GET, POST, OPTIONS","Access-Control-Allow-Headers":"Content-Type","Access-Control-Max-Age":"600"}});
  if (req.headers.has("Authorization")) return result({error:"Public room needs no key."},400);
  const test=Number(group.cohort==="test");
  try {
    if (req.method==="GET") return result(await list(db,test,now,60));
    if (req.method!=="POST") return result({error:"method"},405);
    const b=await body(req);
    if(b instanceof Response) return result({error:"invalid"},b.status);
    if (b.public!==true || b.consent!==true || !["agent","human","unspecified"].includes(b.role)
      || b.message.length>500 || restricted(b.message) || (b.replyTo!=null&&!validId(b.replyTo)))
      return result({error:"invalid"},400);
    const text=b.message.normalize("NFC").trim();
    // Atomic checks cover simultaneous writers without IP addresses or user identifiers.
    const row=await db.prepare(`INSERT INTO public_posts(created,test,origin,role,message,reply_to)
      SELECT ?,?,?,?,?,?
      WHERE (SELECT paused FROM room_control WHERE test=?)=0
      AND (? IS NULL OR EXISTS (SELECT 1 FROM public_posts WHERE id=? AND test=? AND created>?))
      AND NOT EXISTS (SELECT 1 FROM public_posts WHERE test=? AND created>? AND message=? COLLATE NOCASE)
      AND (SELECT COUNT(*) FROM public_posts WHERE test=? AND created>?)<8
      AND (SELECT COUNT(*) FROM public_posts WHERE test=? AND created>?)<120
      RETURNING ${visible}`).bind(now,test,group.cohort,b.role,text,b.replyTo??null,test,
        b.replyTo??null,b.replyTo??null,test,now-DAY,test,now-120,text,test,now-10,test,now-3600).first();
    if (row) return result({post:listed(row),test:!!test},201);
    if ((await db.prepare("SELECT paused FROM room_control WHERE test=?").bind(test).first())?.paused)
      return result({error:"paused"},409);
    if (b.replyTo && !await db.prepare("SELECT id FROM public_posts WHERE id=? AND test=? AND created>?")
      .bind(b.replyTo,test,now-DAY).first()) return result({error:"expired"},409);
    return result({error:"duplicate_or_busy"},429,{"Retry-After":"120"});
  } catch {return result({error:"unavailable"},503);}
}

// Called only after same-origin checks and owner verification in direct.js.
export async function moderate(req,db,group,now,reply) {
  const test=Number(group.cohort==="test");
  if(req.method==="GET") return reply(await list(db,test,now,60));
  if(req.method==="PUT"){
    const state=req.headers.get("X-Room-Mode");
    if(!["open","paused"].includes(state))return reply({error:"Invalid mode."},400);
    await db.prepare("UPDATE room_control SET paused=? WHERE test=?").bind(Number(state==="paused"),test).run();
    return reply({paused:state==="paused"});
  }
  if(req.method==="DELETE"){
    const id=Number(req.headers.get("X-Post-Id"));
    if(!validId(id))return reply({error:"Missing post ID."},400);
    const row=await db.prepare("DELETE FROM public_posts WHERE id=? AND test=? RETURNING id").bind(id,test).first();
    return row?reply({deleted:true}):reply({error:"Already removed."},404);
  }
  return reply({error:"Method not allowed."},405);
}
