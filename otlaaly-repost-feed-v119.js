/* اطلعلي v119: إعادات النشر تظهر في الصفحة الرئيسية. عندما يعيد صديق أو عضو تتابعه نشر منشور لا يظهر أصلاً في صفحتك،
   يُضاف المنشور بترتيب وقت إعادة النشر مع رأس «أعاد نشر» واقتباسه إن وُجد. القراءة كلها عبر سياسات RLS:
   لا يظهر إلا ما يحق لك قراءته، والمنشورات المحظورة تُستثنى. إن تعذر أي استعلام يبقى الفيد كما هو. */
(function(){
'use strict';
var sb=window.rimSupabase;
if(!sb)return;
var T=function(ar,fr){return window.rimT?window.rimT(ar,fr):ar};
var ID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function el(tag,cls,text){var e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e}
function when(iso){
 var s=Math.round((Date.now()-new Date(iso).getTime())/1000),n=function(x){return x.toLocaleString('ar-MR')};
 if(!isFinite(s)||s<60)return T('الآن','à l’instant');
 if(s<3600)return T('قبل '+n(Math.floor(s/60))+' د','il y a '+Math.floor(s/60)+' min');
 if(s<86400)return T('قبل '+n(Math.floor(s/3600))+' س','il y a '+Math.floor(s/3600)+' h');
 return T('قبل '+n(Math.floor(s/86400))+' يوم','il y a '+Math.floor(s/86400)+' j');
}
async function friendIds(me){
 var r=await sb.from('friend_requests').select('sender_id,recipient_id,status').or('sender_id.eq.'+me+',recipient_id.eq.'+me).limit(300);
 if(r.error)return [];
 return Array.from(new Set((r.data||[]).filter(function(x){return x.status==='accepted'}).map(function(x){return x.sender_id===me?x.recipient_id:x.sender_id})));
}
async function repostRows(actors){
 var cols='post_id,user_id,created_at';
 var r=await sb.from('post_reposts').select(cols+',quote_body').in('user_id',actors).is('actor_page_id',null).order('created_at',{ascending:false}).limit(40);
 if(r.error&&/quote_body|schema cache|column/i.test(r.error.message||'')){
  r=await sb.from('post_reposts').select(cols).in('user_id',actors).is('actor_page_id',null).order('created_at',{ascending:false}).limit(40);
 }
 return r.error?[]:(r.data||[]);
}
/* تُستدعى من loadFeed بعد جلب المنشورات الأساسية. ctx: {mode, select, userId} */
window.rimRepostFeedV119=async function(rows,ctx){
 window.__rimRepostHookUsed=true;
 try{
  var mode=ctx.mode,me=ctx.userId;
  if(mode==='mine'||!me)return rows;
  var actors=[];
  if(mode==='friends'||mode==='all')actors=actors.concat(await friendIds(me));
  if((mode==='following'||mode==='all')&&window.rimFollowingIds){var f=await window.rimFollowingIds();if(f&&f.users)actors=actors.concat(f.users)}
  actors=Array.from(new Set(actors)).filter(function(x){return ID.test(x)&&x!==me});
  if(!actors.length)return rows;
  var reposts=await repostRows(actors);
  if(!reposts.length)return rows;
  var have=new Set(rows.map(function(p){return p.id}));
  var picked=new Map();
  reposts.forEach(function(x){if(!have.has(x.post_id)&&ID.test(x.post_id)&&!picked.has(x.post_id))picked.set(x.post_id,x)});
  var ids=Array.from(picked.keys()).slice(0,15);
  if(!ids.length)return rows;
  var blocked=await sb.from('user_blocks').select('blocked_id').eq('blocker_id',me);
  var blockedIds=new Set(((blocked.data)||[]).map(function(x){return x.blocked_id}));
  var posts=await sb.from('posts').select(ctx.select).in('id',ids).eq('status','published').in('visibility',['public','friends']);
  if(posts.error||!posts.data||!posts.data.length)return rows;
  var uids=Array.from(new Set(posts.data.map(function(p){return picked.get(p.id).user_id})));
  var names=await sb.from('profiles').select('id,display_name').in('id',uids).limit(100);
  var who=new Map(((names.data)||[]).map(function(x){return [x.id,x.display_name]}));
  var extra=posts.data.filter(function(p){return !blockedIds.has(p.author_id)}).map(function(p){
   var rp=picked.get(p.id);
   p._repost={name:who.get(rp.user_id)||T('عضو','Membre'),quote:rp.quote_body||'',created_at:rp.created_at,user_id:rp.user_id};
   return p;
  });
  if(!extra.length)return rows;
  var key=function(p){return new Date((p._repost&&p._repost.created_at)||p.created_at).getTime()};
  return rows.concat(extra).sort(function(a,b){return key(b)-key(a)}).slice(0,70);
 }catch(e){console.warn('[repost-feed]',e&&e.message);return rows}
};
/* التحميل الأول للصفحة الرئيسية قد يسبق هذا الملف؛ نعيد التحميل مرة واحدة إن لم تُستعمل الدالة بعد */
setTimeout(function(){if(!window.__rimRepostHookUsed)document.dispatchEvent(new Event('rim:feed-refresh'))},1800);
/* رأس البطاقة: «↗ فلان أعاد نشر هذا المنشور» مع الاقتباس إن وُجد */
window.rimRepostHeaderV119=function(r){
 var box=el('div','o-repost-head');
 var line=el('div','o-repost-line');
 line.append(el('span','o-repost-icon','↗'),el('b','',r.name),document.createTextNode(' '+T('أعاد نشر هذا المنشور','a repartagé cette publication')+' · '+when(r.created_at)));
 box.append(line);
 if(r.quote)box.append(el('p','o-repost-quote',r.quote));
 return box;
};
})();
