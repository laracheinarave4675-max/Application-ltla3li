/* v140 — إصلاحات تفاعلية صغيرة: شارة الرسائل المعلّقة */
(function(){
 'use strict';
 function syncPending(){
  const badge=document.getElementById('pendingCountBadge'),status=document.getElementById('rimOutboxStatus');
  if(!badge||!status)return;
  const count=parseInt(String(badge.textContent||'').replace(/[^\d]/g,''),10)||0;
  status.classList.toggle('rim-has-pending-v140',count>0);
 }
 function start(){
  const badge=document.getElementById('pendingCountBadge');
  if(!badge)return;
  new MutationObserver(syncPending).observe(badge,{childList:true,characterData:true,subtree:true});
  syncPending();
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();

/* v140 — التعليقات المدمجة تعمل كلوحة سفلية: النقر خارجها يغلقها، ويُقفل تمرير الصفحة خلفها */
(function(){
 'use strict';
 function openPanel(){return Array.prototype.find.call(document.querySelectorAll('#feed .post .rim-inline-comments:not([hidden])'),function(p){return p.getClientRects().length>0})||null}
 function sync(){if(!document.body)return;document.body.classList.toggle('rim-comments-open-v140',!!openPanel())}
 new MutationObserver(sync).observe(document.documentElement,{subtree:true,attributes:true,attributeFilter:['hidden'],childList:true});
 document.addEventListener('click',function(event){
  const panel=openPanel();
  if(!panel||panel.contains(event.target))return;
  if(event.target.closest&&event.target.closest('.actions button'))return;
  const close=panel.querySelector('.rim-inline-comments-head button');
  if(close)close.click();
 },true);
 sync();
})();


/* v140 — مساعد مشترك لرسم صور الحسابات (يستعمله التعليقات وقائمة المتفاعلين) */
(function(){
 'use strict';
 window.rimAvatarV140=function(node,path,label){
  if(!node)return node;
  node.replaceChildren();
  var letter=String(label||'ع').trim().slice(0,1)||'ع';
  var url=path&&typeof window.rimImageUrl==='function'?window.rimImageUrl('rim-avatars',path):'';
  node.classList.toggle('has-photo',!!url);
  if(url){
   var img=document.createElement('img');img.className='rim-avatar-photo';img.alt='';img.loading='lazy';img.src=url;
   img.onerror=function(){node.classList.remove('has-photo');node.textContent=letter};
   node.append(img);
  }else node.textContent=letter;
  return node;
 };
})();
