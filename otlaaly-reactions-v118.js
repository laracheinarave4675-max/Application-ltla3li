/* اطلعلي v118: ست تفاعلات على المنشورات (إعجاب، حب، ضحك، دهشة، حزن، غضب).
   يعمل بعد تطبيق ملف الترحيل 20261214120000 فقط (العمود post_likes.reaction). قبل ذلك يبقى زر الإعجاب القديم كما هو.
   النقر السريع يضع «إعجاب» أو يزيله، والضغط المطوّل (أو المرور بالفأرة) يفتح شريط التفاعلات. */
(function(){
'use strict';
var sb=window.rimSupabase;
if(!sb)return;
var $=function(id){return document.getElementById(id)};
var T=function(ar,fr){return window.rimT?window.rimT(ar,fr):ar};
var ID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
var KINDS=[
 {k:'like',e:'👍',ar:'أعجبني',fr:'J’aime'},
 {k:'love',e:'❤️',ar:'أحببته',fr:'J’adore'},
 {k:'haha',e:'😂',ar:'أضحكني',fr:'Haha'},
 {k:'wow',e:'😮',ar:'أدهشني',fr:'Wow'},
 {k:'sad',e:'😢',ar:'أحزنني',fr:'Triste'},
 {k:'angry',e:'😡',ar:'أغضبني',fr:'Grrr'}
];
var BY={};KINDS.forEach(function(x){BY[x.k]=x});
function el(tag,cls,text){var e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e}
function toast(t){var n=$('toast');if(!n)return;n.textContent=t;n.style.display='block';clearTimeout(n._rxTimer);n._rxTimer=setTimeout(function(){n.style.display='none'},2800)}
function missing(e){return !!e&&(e.code==='42703'||e.code==='PGRST204'||e.code==='PGRST205'||/does not exist|schema cache|Could not find/i.test(e.message||''))}
var supported=null,uid=null,state=new Map();
async function hasReactions(){
 if(supported!==null)return supported;
 var r=await sb.from('post_likes').select('reaction').limit(1);
 if(!r.error){supported=true;return true}
 if(missing(r.error)){supported=false;return false}
 return false;
}
async function me(){
 if(uid)return uid;
 var s=await sb.auth.getSession();uid=s&&s.data&&s.data.session?s.data.session.user.id:null;return uid;
}
/* أحداث المصادقة تتكرر (تجديد الرمز، العودة إلى التبويب): لا نمسح الحالة إلا إذا تغيّر المستخدم فعلاً */
sb.auth.onAuthStateChange(function(_e,s){var nu=s&&s.user?s.user.id:null;if(nu!==uid){state.clear();supported=null}uid=nu});
function summary(st){
 var total=0,top=[];
 KINDS.forEach(function(x){var n=st.counts[x.k]||0;total+=n;if(n)top.push([x,n])});
 top.sort(function(a,b){return b[1]-a[1]});
 return {total:total,emojis:top.slice(0,3).map(function(t){return t[0].e}).join('')};
}
function paintCard(card){
 var id=card.dataset.postId,st=state.get(id);if(!st)return;
 var actions=card.querySelector('.actions');if(!actions)return;
 var btn=actions.querySelector('.o-react-btn');
 if(btn){
  var k=st.mine&&BY[st.mine];
  var label=k?k.e+' '+T(k.ar,k.fr):'♡ '+T('إعجاب','J’aime');
  if(btn.textContent!==label)btn.textContent=label;
  btn.className='o-react-btn'+(k?' on o-react-'+k.k:'');
  btn.setAttribute('aria-pressed',k?'true':'false');
 }
 var first=card.querySelector('.poststats > span');
 if(first){var s=summary(st),txt=s.total?(s.emojis+' '+s.total.toLocaleString('ar-MR')):T('0 إعجاب','0 J’aime');if(first.textContent!==txt)first.textContent=txt}
}
/* ---------- شريط التفاعلات ---------- */
var bar=null,barFor=null;
function closeBar(){if(bar){bar.remove();bar=null;barFor=null}}
function openBar(btn,id){
 closeBar();
 bar=el('div','o-react-bar');bar.setAttribute('role','menu');
 KINDS.forEach(function(x){
  var b=el('button','o-react-opt',x.e);b.type='button';b.setAttribute('role','menuitem');b.setAttribute('aria-label',T(x.ar,x.fr));b.title=T(x.ar,x.fr);
  b.addEventListener('click',function(e){e.stopPropagation();closeBar();react(id,x.k)});
  bar.append(b);
 });
 document.body.append(bar);
 var r=btn.getBoundingClientRect(),w=bar.offsetWidth||260;
 var left=Math.min(Math.max(8,r.left+r.width/2-w/2),window.innerWidth-w-8);
 bar.style.left=left+'px';bar.style.top=Math.max(8,r.top-bar.offsetHeight-8)+'px';
 barFor=id;
}
document.addEventListener('pointerdown',function(e){if(bar&&!bar.contains(e.target)&&!(e.target.closest&&e.target.closest('.o-react-btn')))closeBar()},true);
document.addEventListener('keydown',function(e){if(e.key==='Escape')closeBar()});
window.addEventListener('scroll',closeBar,{passive:true,capture:true});
/* عدّاد منشور واحد عندما تكون الحالة غير معروفة */
async function loadOne(id,u){
 var r=await sb.from('post_likes').select('post_id,user_id,actor_page_id,reaction').eq('post_id',id).limit(2000);
 if(r.error)return;
 var st={counts:{},mine:null};
 (r.data||[]).forEach(function(x){var k=BY[x.reaction]?x.reaction:'like';st.counts[k]=(st.counts[k]||0)+1;if(x.user_id===u&&!x.actor_page_id)st.mine=k});
 state.set(id,st);
}
/* ---------- التغيير في القاعدة مع واجهة فورية ---------- */
async function react(id,kind,quick){
 var u=await me();
 if(!u){var a=$('authOpen');if(a)a.click();return}
 var st=state.get(id);
 if(!st){await loadOne(id,u);st=state.get(id)||{counts:{},mine:null}}
 var before={counts:Object.assign({},st.counts),mine:st.mine};
 /* النقر السريع يزيل تفاعلي الحالي أياً كان؛ واختيار التفاعل نفسه من الشريط يزيله أيضاً */
 var now=(quick&&st.mine)||st.mine===kind?null:kind;
 if(st.mine)st.counts[st.mine]=Math.max(0,(st.counts[st.mine]||1)-1);
 if(now)st.counts[now]=(st.counts[now]||0)+1;
 st.mine=now;state.set(id,st);
 document.querySelectorAll('article.post[data-post-id="'+id+'"]').forEach(paintCard);
 var r;
 if(!now)r=await sb.from('post_likes').delete().eq('post_id',id).eq('user_id',u).is('actor_page_id',null);
 else if(before.mine)r=await sb.from('post_likes').update({reaction:now}).eq('post_id',id).eq('user_id',u).is('actor_page_id',null);
 else r=await sb.from('post_likes').insert({post_id:id,user_id:u,reaction:now});
 if(r.error){state.set(id,before);document.querySelectorAll('article.post[data-post-id="'+id+'"]').forEach(paintCard);toast(T('تعذر تسجيل التفاعل: ','Réaction impossible : ')+r.error.message)}
}
/* ---------- ربط البطاقات ---------- */
function wire(card){
 var actions=card.querySelector('.actions');if(!actions||actions.querySelector('.o-react-btn'))return;
 var old=actions.firstElementChild;if(!old||old.tagName!=='BUTTON')return;
 var id=card.dataset.postId;
 var btn=el('button','o-react-btn');btn.type='button';btn.setAttribute('aria-haspopup','menu');
 actions.replaceChild(btn,old);
 var timer=0,long=false;
 btn.addEventListener('pointerdown',function(e){if(e.pointerType==='mouse'&&e.button!==0)return;long=false;clearTimeout(timer);timer=setTimeout(function(){long=true;if(navigator.vibrate)try{navigator.vibrate(12)}catch(_){}openBar(btn,id)},420)});
 ['pointerup','pointerleave','pointercancel'].forEach(function(t){btn.addEventListener(t,function(){clearTimeout(timer)})});
 btn.addEventListener('contextmenu',function(e){e.preventDefault()});
 btn.addEventListener('click',function(){if(long){long=false;return}react(id,'like',true)});
 btn.addEventListener('mouseenter',function(){if(window.matchMedia&&window.matchMedia('(hover:hover)').matches){clearTimeout(btn._hover);btn._hover=setTimeout(function(){openBar(btn,id)},500)}});
 btn.addEventListener('mouseleave',function(){clearTimeout(btn._hover)});
 paintCard(card);
}
var busy=false,again=false;
async function refresh(feed){
 if(busy){again=true;return}
 busy=true;
 try{
  if(!(await hasReactions()))return;
  var u=await me();if(!u)return;
  var feeds=Array.isArray(feed)?feed:[feed];
  var cards=feeds.flatMap(function(host){return Array.prototype.slice.call(host.querySelectorAll('article.post[data-post-id]'))}).filter(function(c){return ID.test(c.dataset.postId)});
  if(!cards.length)return;
  var ids=cards.map(function(c){return c.dataset.postId});
  var r=await sb.from('post_likes').select('post_id,user_id,actor_page_id,reaction').in('post_id',ids).limit(5000);
  if(r.error)return;
  var fresh=new Map();ids.forEach(function(id){fresh.set(id,{counts:{},mine:null})});
  (r.data||[]).forEach(function(x){var st=fresh.get(x.post_id);if(!st)return;var k=BY[x.reaction]?x.reaction:'like';st.counts[k]=(st.counts[k]||0)+1;if(x.user_id===u&&!x.actor_page_id)st.mine=k});
  fresh.forEach(function(st,id){state.set(id,st)});
  feeds.forEach(function(host){Array.prototype.slice.call(host.querySelectorAll('article.post[data-post-id]')).forEach(function(card){wire(card);paintCard(card)})});
 }catch(e){}
 finally{busy=false;if(again){again=false;refresh(feed)}}
}
function start(){
 var feeds=[$('feed'),$('ghHub')].filter(Boolean);if(!feeds.length)return;
 refresh(feeds);
 var observer=new MutationObserver(function(muts){
  /* v140: لا نعيد الطلب إلا عند ظهور منشور جديد؛ رسم الأزرار نفسه كان يطلق المراقب في حلقة لا تنتهي */
  var added=muts.some(function(m){return Array.prototype.some.call(m.addedNodes,function(n){return n.nodeType===1&&((n.matches&&n.matches('article.post'))||(n.querySelector&&n.querySelector('article.post')))})});
  if(added)refresh(feeds);
 });
 feeds.forEach(function(feed){observer.observe(feed,{childList:true,subtree:true})});
}
window.rimReactionsV118={kinds:KINDS};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();