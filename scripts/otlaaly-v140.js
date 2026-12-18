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
