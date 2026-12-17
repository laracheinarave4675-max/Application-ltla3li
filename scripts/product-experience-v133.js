/* Otla3li product experience bridge v133 */
(()=>{
 'use strict';
 function install(){
  const heading=document.querySelector('#messages .rim-inbox-heading');
  if(!heading||document.getElementById('rimNewGroupChatV133'))return;
  const button=document.createElement('button');
  button.id='rimNewGroupChatV133';button.type='button';
  button.className='rim-new-group-chat-v133';button.title='إنشاء مجموعة محادثة';
  button.setAttribute('aria-label','إنشاء مجموعة محادثة');
  button.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8" r="3.2"></circle><path d="M3 19c.5-3 2.4-4.6 6-4.6 2.1 0 3.7.6 4.7 1.8M17 8v6M14 11h6"></path></svg>';
  button.addEventListener('click',()=>{
   if(typeof window.rimOpenGroupCreator==='function'){window.rimOpenGroupCreator('messages');return}
   document.getElementById('authOpen')?.click();
  });
  const direct=document.getElementById('rimNewChatV85')||document.getElementById('rimNewChatV86');
  if(direct&&direct.parentElement===heading)heading.insertBefore(button,direct);else heading.append(button);
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',install,{once:true});else install();
})();
