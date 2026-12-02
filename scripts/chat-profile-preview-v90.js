/* Messenger Suite v100: profile details use the in-page Messenger side panel,
   never a modal dialog. The suite script registers the navigation callback. */
(function(){
  'use strict';
  const button=document.getElementById('rimChatProfile');
  if(!button)return;
  button.addEventListener('click',event=>{
    event.preventDefault();
    event.stopImmediatePropagation();
    if(typeof window.rimOpenMessengerProfileV100==='function'){
      window.rimOpenMessengerProfileV100();
    }
  },true);
})();
