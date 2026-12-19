/* Messenger Suite v100: profile details use the in-page Messenger side panel,
   never a modal dialog. The suite script registers the navigation callback. */
(function(){
  'use strict';
  const button=document.getElementById('rimChatProfile');
  if(!button)return;
  button.addEventListener('click',event=>{
    event.preventDefault();
    event.stopImmediatePropagation();
    const id=window.rimActiveConversationPeerId||button.dataset.rimProfileId||'';
    if(id&&typeof window.rimOpenPublicProfile==='function'){
      window.rimOpenPublicProfile(id);
    }
  },true);
})();