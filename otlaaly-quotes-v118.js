/* اطلعلي v118: إعادة النشر مع اقتباس اختياري، وعرض الاقتباسات تحت المنشور.
   يعمل بعد تطبيق ملف الترحيل 20261215120140 فقط (العمود post_reposts.quote_body). قبل ذلك تبقى إعادة النشر السريعة كما هي. */
(function(){
'use strict';
var sb=window.rimSupabase;
if(!sb)return;
var $=function(id){return document.getElementById(id)};
var T=function(ar,fr){return window.rimT?window.rimT(ar,fr):ar};
var ID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function el(tag,cls,text){var e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e}
function toast(t){var n=$('toast');if(!n)return;n.textContent=t;n.style.display='block';clearTimeout(n._qtTimer);n._qtTimer=setTimeout(function(){n.style.display='none'},2800)}
function missing(e){return !!e&&(e.code==='42703'||e.code==='PGRST204'||e.code==='PGRST205'||/does not exist|schema cache|Could not find/i.test(e.message||''))}
var supported=null,uid=null;
async function hasQuotes(){
 if(supported!==null)return supported;
 var r=await sb.from('post_reposts').select('quote_body').limit(1);
 if(!r.error){supported=true;return true}
 if(missing(r.error)){supported=false;return false}
 return false;
}
async function me(){if(uid)return uid;var s=await sb.auth.getSession();uid=s&&s.data&&s.data.session?s.data.session.user.id:null;return uid}
sb.auth.onAuthStateChange(function(_e,s){uid=s&&s.user?s.user.id:null;supported=null});
/* ---------- نافذة إعادة النشر ---------- */
function openSheet(id){
 var modal=window.rimModal;
 if(!modal)return false;
 var m=modal(T('إعادة النشر','Repartager'));
 m.body.append(el('p','o-muted',T('أعد نشر هذا المنشور لمتابعيك وأصدقائك. يمكنك إضافة رأيك (اختياري).','Repartagez cette publication. Vous pouvez ajouter un commentaire (facultatif).')));
 var ta=el('textarea','o-gtext');ta.maxLength=500;ta.rows=4;ta.placeholder=T('اكتب رأيك هنا…','Ajoutez votre commentaire…');
 var count=el('small','o-muted','0/500');ta.addEventListener('input',function(){count.textContent=ta.value.length.toLocaleString('ar-MR')+'/500'});
 var send=el('button','primary',T('إعادة النشر','Repartager'));send.type='button';
 send.addEventListener('click',async function(){
  send.disabled=true;
  var u=await me();if(!u){send.disabled=false;toast(T('سجّل الدخول أولاً','Connectez-vous d’abord'));return}
  var quote=ta.value.trim();
  var row={post_id:id,user_id:u};if(quote)row.quote_body=quote;
  var r=await sb.from('post_reposts').insert(row);
  if(r.error){send.disabled=false;toast(r.error.code==='23505'?T('أعدت نشر هذا المنشور من قبل','Vous avez déjà repartagé cette publication'):T('تعذرت إعادة النشر: ','Partage impossible : ')+r.error.message);return}
  m.close();toast(quote?T('أُعيد نشر المنشور مع اقتباسك','Publication repartagée avec votre commentaire'):T('أعدت نشر المنشور','Publication repartagée'));
  document.dispatchEvent(new Event('rim:feed-refresh'));
 });
 m.body.append(ta,count,send);ta.focus();
 return true;
}
/* نعترض النقرة قبل مستمع otlaaly-repost-v96 فقط عندما لا يكون المنشور معاد نشره من قبل */
document.addEventListener('click',async function(e){
 var b=e.target.closest&&e.target.closest('.o-repost');
 if(!b||b.getAttribute('aria-pressed')==='true'||b.dataset.qtPass==='1')return;
 if(!window.rimModal)return;
 e.stopImmediatePropagation();e.preventDefault();
 if(!(await hasQuotes())){b.dataset.qtPass='1';b.click();delete b.dataset.qtPass;return}
 var id=b.getAttribute('data-rp-id');if(!ID.test(id))return;
 if(!(await me())){var a=$('authOpen');if(a)a.click();return}
 openSheet(id);
},true);
/* ---------- عرض الاقتباسات تحت المنشور ---------- */
var busy=false,again=false;
async function refresh(feed){
 if(busy){again=true;return}
 busy=true;
 try{
  if(!(await hasQuotes()))return;
  var cards=Array.prototype.slice.call(feed.querySelectorAll('article.post[data-post-id]')).filter(function(c){return ID.test(c.dataset.postId)});
  if(!cards.length)return;
  var ids=cards.map(function(c){return c.dataset.postId});
  var r=await sb.from('post_reposts').select('post_id,user_id,quote_body,created_at').in('post_id',ids).not('quote_body','is',null).order('created_at',{ascending:false}).limit(200);
  if(r.error)return;
  var rows=r.data||[];
  var who=new Map(),uids=Array.from(new Set(rows.map(function(x){return x.user_id}))).filter(function(x){return ID.test(x)});
  if(uids.length){var p=await sb.from('profiles').select('id,display_name').in('id',uids).limit(200);(p.data||[]).forEach(function(x){who.set(x.id,x.display_name)})}
  var byPost=new Map();rows.forEach(function(x){(byPost.get(x.post_id)||byPost.set(x.post_id,[]).get(x.post_id)).push(x)});
  Array.prototype.slice.call(feed.querySelectorAll('article.post[data-post-id]')).forEach(function(card){
   var old=card.querySelector('.o-quotes');if(old)old.remove();
   var list=byPost.get(card.dataset.postId);if(!list||!list.length)return;
   var headQuote=((card.querySelector('.o-repost-quote')||{}).textContent)||'';
   if(headQuote)list=list.filter(function(q){return q.quote_body!==headQuote});
   if(!list.length)return;
   var box=el('div','o-quotes');
   list.forEach(function(q,i){
    var line=el('p','o-quote');if(i>=2)line.hidden=true;
    line.append(el('b','',(who.get(q.user_id)||T('عضو','Membre'))+' '),document.createTextNode('↗ '+q.quote_body));
    box.append(line);
   });
   if(list.length>2){
    var more=el('button','o-quote-more',T('عرض كل الاقتباسات','Voir tous')+' ('+list.length.toLocaleString('ar-MR')+')');more.type='button';
    more.addEventListener('click',function(){box.querySelectorAll('.o-quote[hidden]').forEach(function(l){l.hidden=false});more.remove()});
    box.append(more);
   }
   var actions=card.querySelector('.actions');
   if(actions)card.insertBefore(box,actions);else card.append(box);
  });
 }catch(e){}
 finally{busy=false;if(again){again=false;refresh(feed)}}
}
function start(){
 var feed=$('feed');if(!feed)return;
 refresh(feed);
 new MutationObserver(function(){refresh(feed)}).observe(feed,{childList:true});
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();
