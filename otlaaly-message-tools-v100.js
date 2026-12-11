/* اطلعلي v100: أدوات الرسائل — حفظ بنجمة، تثبيت مع شريط للمثبّتات، بحث داخل المحادثة، وشاشة الرسائل المميزة.
   وحدة معزولة: لا تغيّر رسم الفقاعات ولا قائمة الرسالة، بل تُضيف إليها عبر عقدتها الحالية (#rimMessageMenu وdata-message-id). */
(function(){
'use strict';
var sb=window.rimSupabase;
var $=function(id){return document.getElementById(id)};
if(!sb)return;
var NS='http://www.w3.org/2000/svg';
var ICONS={
 pin:'M9 3h6l-1 6 3 3v2H7v-2l3-3-1-6zM12 14v7',
 star:'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9L12 3z',
 search:'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM21 21l-4.3-4.3',
 eyeoff:'M3 3l18 18M10.6 6.2A9 9 0 0 1 21 12a14 14 0 0 1-3 4M6.5 6.5A14 14 0 0 0 3 12s3.5 7 9 7a9 9 0 0 0 3-.5'
};
var uid=null,pins=[],timer=null,pinsSeq=0,hiddenIds=new Set();
function el(tag,cls,text){var e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e}
function icon(name){var s=document.createElementNS(NS,'svg');s.setAttribute('viewBox','0 0 24 24');s.setAttribute('aria-hidden','true');var p=document.createElementNS(NS,'path');p.setAttribute('d',ICONS[name]);s.append(p);return s}
function toast(t){var n=$('toast');if(!n)return;n.textContent=t;n.style.display='block';clearTimeout(n._mtTimer);n._mtTimer=setTimeout(function(){n.style.display='none'},3000)}
function norm(s){return String(s||'').normalize('NFKD').replace(/[\u064B-\u065F\u0670\u0640]/g,'').toLowerCase()}
function excerpt(m){var t=(m.body||'').trim();if(!t)t=m.attachment_type?'مرفق':'رسالة';return t.length>90?t.slice(0,90)+'…':t}
function when(iso){try{return new Date(iso).toLocaleString('ar-MR',{day:'numeric',month:'long',hour:'2-digit',minute:'2-digit'})}catch(e){return ''}}
async function session(){
 if(uid)return uid;
 var s=await sb.auth.getSession();
 uid=s&&s.data&&s.data.session?s.data.session.user.id:null;
 return uid;
}
/* ---------- قائمة الرسالة: نجمة وتثبيت ---------- */
function menuItem(menu,name,label){
 var b=el('button','rim-message-menu-item');b.type='button';
 var ic=el('span','rim-message-menu-icon-v85');ic.setAttribute('aria-hidden','true');ic.append(icon(name));
 var tx=el('span','',label);b.append(ic,tx);menu.append(b);return {button:b,text:tx};
}
async function augment(menu){
 if(menu.dataset.rimToolsV100==='1')return;
 var id=menu.dataset.messageId;if(!id)return;
 menu.dataset.rimToolsV100='1';
 if(!await session())return;
 var star=menuItem(menu,'star','حفظ بنجمة'),pin=menuItem(menu,'pin','تثبيت الرسالة');
 var starred=false,pinned=false;
 var hideMe=menuItem(menu,'eyeoff','حذف عندي فقط');
 hideMe.button.addEventListener('click',async function(){
  menu.remove();
  var ok=window.rimConfirm?await window.rimConfirm('سيُحذف من حسابك فقط، ولن يتأثر الطرف الآخر.','حذف عندي'):false;
  if(!ok)return;
  var r=await sb.from('message_hidden_for_users').insert({message_id:id,user_id:uid});
  if(r&&r.error){toast('تعذر الحذف: '+r.error.message);return}
  hiddenIds.add(id);applyHidden();toast('حُذفت الرسالة من حسابك فقط');
 });
 star.button.disabled=pin.button.disabled=true;
 var out=await Promise.all([
  sb.from('saved_messages').select('message_id').eq('message_id',id).eq('user_id',uid).maybeSingle(),
  sb.from('message_pins').select('message_id').eq('message_id',id).maybeSingle()
 ]);
 starred=!!(out[0]&&out[0].data);pinned=!!(out[1]&&out[1].data);
 star.text.textContent=starred?'إزالة النجمة':'حفظ بنجمة';pin.text.textContent=pinned?'إلغاء التثبيت':'تثبيت الرسالة';
 star.button.disabled=pin.button.disabled=false;
 star.button.addEventListener('click',async function(){
  menu.remove();
  var r=starred?await sb.from('saved_messages').delete().eq('message_id',id).eq('user_id',uid):await sb.from('saved_messages').insert({message_id:id,user_id:uid});
  if(r&&r.error){toast('تعذر تحديث النجمة: '+r.error.message);return}
  toast(starred?'أُزيلت النجمة':'حُفظت الرسالة بنجمة');
 });
 pin.button.addEventListener('click',async function(){
  menu.remove();
  var r=pinned?await sb.from('message_pins').delete().eq('message_id',id):await sb.from('message_pins').insert({message_id:id,pinned_by:uid});
  if(r&&r.error){toast('تعذر تحديث التثبيت: '+r.error.message);return}
  toast(pinned?'أُلغي التثبيت':'ثُبّتت الرسالة');refreshPins();
 });
}
new MutationObserver(function(records){
 records.forEach(function(r){r.addedNodes.forEach(function(n){if(n.nodeType===1&&n.id==='rimMessageMenu')augment(n)})});
}).observe(document.body,{childList:true});
/* ---------- شريط الرسائل المثبّتة ---------- */
var chatView=$('chatView'),chatBody=$('chatBody'),activity=$('chatActivityStatus');
var bar=null,listPanel=null;
function buildBar(){
 if(bar||!chatView||!activity)return;
 bar=el('div','o-pinbar');bar.hidden=true;
 var head=el('button','o-pinbar-head');head.type='button';head.setAttribute('aria-expanded','false');
 head.append(icon('pin'),el('span','o-pinbar-text'),el('span','o-pinbar-count'));
 listPanel=el('div','o-pinlist');listPanel.hidden=true;
 head.addEventListener('click',function(){var open=listPanel.hidden;listPanel.hidden=!open;head.setAttribute('aria-expanded',open?'true':'false')});
 bar.append(head,listPanel);
 activity.parentNode.insertBefore(bar,activity);
}
function jump(id){
 var b=chatBody&&chatBody.querySelector('.bubble[data-message-id="'+id+'"]');
 if(!b){toast('الرسالة خارج الرسائل المحمّلة حالياً');return}
 b.scrollIntoView({block:'center',behavior:'smooth'});b.classList.add('o-flash');setTimeout(function(){b.classList.remove('o-flash')},1600);
}
async function refreshPins(){
 buildBar();if(!bar)return;
 var my=++pinsSeq,conv=window.rimActiveConversationId;
 if(!conv||!await session()){bar.hidden=true;return}
 var p=await sb.from('message_pins').select('message_id,pinned_at').order('pinned_at',{ascending:false}).limit(50);
 if(my!==pinsSeq)return;
 if(p.error||!(p.data||[]).length){bar.hidden=true;pins=[];return}
 var m=await sb.from('messages').select('id,body,attachment_type,created_at').in('id',p.data.map(function(x){return x.message_id})).eq('conversation_id',conv);
 if(my!==pinsSeq)return;
 if(m.error){bar.hidden=true;return}
 var byId={};(m.data||[]).forEach(function(x){byId[x.id]=x});
 pins=p.data.filter(function(x){return byId[x.message_id]}).map(function(x){return byId[x.message_id]});
 if(!pins.length){bar.hidden=true;return}
 bar.hidden=false;
 bar.querySelector('.o-pinbar-text').textContent=excerpt(pins[0]);
 bar.querySelector('.o-pinbar-count').textContent=pins.length>1?pins.length.toLocaleString('ar-MR')+' مثبّتة':'مثبّتة';
 listPanel.replaceChildren();
 pins.forEach(function(x){
  var row=el('div','o-pinrow');
  var open=el('button','o-pinrow-open');open.type='button';open.append(el('span','',excerpt(x)),el('small','',when(x.created_at)));
  open.addEventListener('click',function(){jump(x.id)});
  var un=el('button','ghost o-pinrow-un','إلغاء');un.type='button';un.setAttribute('aria-label','إلغاء تثبيت هذه الرسالة');
  un.addEventListener('click',async function(){var r=await sb.from('message_pins').delete().eq('message_id',x.id);if(r&&r.error){toast('تعذر إلغاء التثبيت: '+r.error.message);return}toast('أُلغي التثبيت');refreshPins()});
  row.append(open,un);listPanel.append(row);
 });
}
/* ---------- بحث داخل المحادثة (ضمن الرسائل المحمّلة) ---------- */
var searchBox=null,searchInput=null,searchCount=null;
function applySearch(){
 if(!chatBody)return;
 var q=searchInput?norm(searchInput.value.trim()):'';
 var bubbles=chatBody.querySelectorAll('.bubble'),hits=0;
 Array.prototype.forEach.call(bubbles,function(b){
  var ok=!q||norm(b.textContent).indexOf(q)>-1;
  b.classList.toggle('o-hide',!ok);if(ok&&q)hits++;
 });
 if(searchCount)searchCount.textContent=q?(hits?hits.toLocaleString('ar-MR')+' نتيجة':'لا نتائج'):'';
}
function buildSearch(){
 var tools=chatView&&chatView.querySelector('.rim-chat-tools');
 if(!tools||!activity||$('rimChatSearchV100'))return;
 var open=el('button','ghost o-chat-search-btn');open.type='button';open.hidden=true;open.id='rimChatSearchV100';open.title='بحث في المحادثة';open.setAttribute('aria-label','بحث في المحادثة');open.append(icon('search'));
 tools.prepend(open);
 searchBox=el('div','o-chat-search');searchBox.hidden=true;
 searchInput=el('input');searchInput.type='search';searchInput.placeholder='ابحث في الرسائل المحمّلة...';searchInput.setAttribute('aria-label','بحث في المحادثة');searchInput.autocomplete='off';
 searchCount=el('span','o-chat-search-count');
 var close=el('button','ghost','إغلاق');close.type='button';
 searchBox.append(searchInput,searchCount,close);
 activity.parentNode.insertBefore(searchBox,activity);
 function toggle(show){searchBox.hidden=!show;if(show)searchInput.focus();else{searchInput.value='';applySearch()}}
 open.addEventListener('click',function(){toggle(searchBox.hidden)});
 window.rimOpenChatSearch=function(){if(searchBox.hidden)toggle(true);else searchInput.focus()};
 close.addEventListener('click',function(){toggle(false)});
 searchInput.addEventListener('input',applySearch);
}
/* ---------- الرسائل المحذوفة عندي فقط ---------- */
function applyHidden(){
 if(!chatBody)return;
 Array.prototype.forEach.call(chatBody.querySelectorAll('.bubble[data-message-id]'),function(b){b.classList.toggle('o-hide-me',hiddenIds.has(b.dataset.messageId))});
}
async function loadHidden(){
 if(!chatBody||!await session())return;
 var ids=Array.prototype.map.call(chatBody.querySelectorAll('.bubble[data-message-id]'),function(b){return b.dataset.messageId});
 if(!ids.length)return;
 var r=await sb.from('message_hidden_for_users').select('message_id').in('message_id',ids);
 if(r.error)return;
 (r.data||[]).forEach(function(x){hiddenIds.add(x.message_id)});applyHidden();
}
/* ---------- الرسائل المميزة ---------- */
async function loadStarred(){
 var host=$('starredList');if(!host)return;
 if(window.rimSkeleton)window.rimSkeleton(host,3);
 if(!await session()){host.replaceChildren(el('div','empty','سجّل الدخول لعرض رسائلك المميزة.'));return}
 var s=await sb.from('saved_messages').select('message_id,saved_at').eq('user_id',uid).order('saved_at',{ascending:false}).limit(50);
 if(s.error){host.replaceChildren(el('div','empty','تعذر تحميل الرسائل المميزة الآن.'));return}
 var ids=(s.data||[]).map(function(x){return x.message_id});
 if(!ids.length){host.replaceChildren(el('div','empty','لم تحفظ أي رسالة بعد. اضغط مطولاً على رسالة واختر «حفظ بنجمة».'));return}
 var m=await sb.from('messages').select('id,body,attachment_type,created_at').in('id',ids);
 if(m.error){host.replaceChildren(el('div','empty','تعذر تحميل الرسائل المميزة الآن.'));return}
 var byId={};(m.data||[]).forEach(function(x){byId[x.id]=x});
 host.replaceChildren();
 var shown=0;
 ids.forEach(function(id){
  var x=byId[id];if(!x)return;shown++;
  var c=el('article','gh-card');
  c.append(el('small','gh-meta',when(x.created_at)),el('p','posttext',(x.body||'').trim()||'مرفق'));
  var rm=el('button','ghost','إزالة النجمة');rm.type='button';
  rm.addEventListener('click',async function(){rm.disabled=true;var r=await sb.from('saved_messages').delete().eq('message_id',id).eq('user_id',uid);if(r&&r.error){toast('تعذر الإزالة: '+r.error.message);rm.disabled=false;return}c.remove();if(!host.children.length)loadStarred()});
  c.append(rm);host.append(c);
 });
 if(!shown)host.replaceChildren(el('div','empty','الرسائل المحفوظة لم تعد متاحة.'));
}
document.addEventListener('click',function(e){if(e.target.closest('[data-tab="starred"]'))setTimeout(loadStarred,0)});
/* ---------- ربط بالمحادثة ---------- */
function onChatChange(){clearTimeout(timer);timer=setTimeout(function(){buildSearch();refreshPins();applySearch();loadHidden()},350)}
if(chatBody)new MutationObserver(onChatChange).observe(chatBody,{childList:true});
buildSearch();
sb.auth.onAuthStateChange(function(_e,s){uid=s&&s.user?s.user.id:null;pins=[];if(bar)bar.hidden=true});
})();
