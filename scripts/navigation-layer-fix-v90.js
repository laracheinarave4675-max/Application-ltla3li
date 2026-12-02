
(function(){
'use strict';
function closeOne(dialog,reason){
 if(!dialog)return;
 if(dialog.id==='newChatDialog'&&typeof window.rimCloseNewChatSearch==='function'){
  window.rimCloseNewChatSearch(reason);return;
 }
 try{if(dialog.open)dialog.close(reason);else dialog.removeAttribute('open');}
 catch{dialog.removeAttribute('open');}
 dialog.removeAttribute('open');
}
window.rimDismissTransientLayers=function(reason='navigation'){
 const search=document.getElementById('newChatDialog');
 if(search?.open&&typeof window.rimCloseNewChatSearch==='function'){
  window.rimCloseNewChatSearch(reason);
 }
 document.querySelectorAll('dialog[open]').forEach(dialog=>closeOne(dialog,reason));
 // Recover from stale fallback layers left by older app builds.
 document.getElementById('rimModalFallbackBackdropV77')?.remove();
 window.__rimModalFallbackActive=null;
 document.body?.style.removeProperty('overflow');
 document.getElementById('rimMessageMenu')?.remove();
 document.getElementById('rimStickerTrayV50')?.setAttribute('hidden','');
};
document.addEventListener('click',event=>{
 const target=event.target?.closest?.(
  '[data-tab],#profileBtn,#authOpen,#settingsMessages,#settingsNotifications,'+
  '#settingsEditProfile,#openAccountSettings,#myOutbox,#mySaved'
 );
 if(!target)return;
 window.rimDismissTransientLayers('navigation');
},true);
})();
