/* Otla3li Messenger v85 — accessible controls and message gestures */
(function(){
  'use strict';
  if(window.__otla3liMessengerV85)return;
  window.__otla3liMessengerV85=true;

  const paths={
    plus:'<path d="M12 5v14M5 12h14"/>',
    back:'<path d="m15 18-6-6 6-6"/><path d="M9 12h12"/>',
    phone:'<path d="M7.5 3.5h-3A1.5 1.5 0 0 0 3 5c0 8.84 7.16 16 16 16a1.5 1.5 0 0 0 1.5-1.5v-3l-4.1-1.2-2.1 2.1a14 14 0 0 1-5.7-5.7l2.1-2.1-1.2-4.1z"/>',
    video:'<rect x="3" y="6" width="13" height="12" rx="2"/><path d="m16 10 5-3v10l-5-3"/>',
    more:'<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
    attach:'<path d="m8 12.5 6.7-6.7a3.2 3.2 0 0 1 4.5 4.5l-8.8 8.8a5 5 0 0 1-7.1-7.1l8.5-8.5"/>',
    mic:'<rect x="9" y="2.5" width="6" height="12" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3M9 21h6"/>',
    smile:'<circle cx="12" cy="12" r="9"/><path d="M8 14s1.4 2 4 2 4-2 4-2M9 9h.01M15 9h.01"/>',
    send:'<path d="M12 19V5M6 11l6-6 6 6"/>',
    reply:'<path d="m9 17-5-5 5-5"/><path d="M4 12h10a6 6 0 0 1 6 6"/>',
    copy:'<rect x="8" y="8" width="12" height="13" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/>',
    forward:'<path d="m14 5 7 7-7 7"/><path d="M21 12H9a6 6 0 0 0-6 6"/>',
    edit:'<path d="m4 16.5-.8 4.3 4.3-.8L19 8.5 15.5 5z"/><path d="m13.8 6.7 3.5 3.5"/>',
    trash:'<path d="M4 7h16M10 11v6M14 11v6M6 7l1 14h10l1-14M9 7V4h6v3"/>'
  };
  const icon=(name)=>'<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">'+(paths[name]||paths.plus)+'</svg>';
  function setIcon(element,name,label){
    if(!element||element.dataset.rimV85Icon===name)return;
    element.innerHTML=icon(name);
    element.dataset.rimV85Icon=name;
    element.classList.add('rim-chat-icon-v85');
    element.setAttribute('aria-label',label);
    element.title=label;
  }
  function upgrade(){
    const heading=document.querySelector('#messages .rim-inbox-heading');
    if(heading&&!document.getElementById('rimNewChatV85')){
      const button=document.createElement('button');
      button.id='rimNewChatV85';button.type='button';button.className='rim-new-chat-v85';
      button.innerHTML=icon('plus');button.title='محادثة جديدة';button.setAttribute('aria-label','بدء محادثة جديدة');
      button.addEventListener('click',()=>{
        if(typeof window.rimOpenNewConversation==='function')void window.rimOpenNewConversation();
        else document.getElementById('userSearchOpen')?.click();
      });
      heading.append(button);
    }
    setIcon(document.getElementById('backChats'),'back','العودة إلى المحادثات');
    setIcon(document.getElementById('rimCallAudioV50'),'phone','مكالمة صوتية');
    setIcon(document.getElementById('rimCallVideoV50'),'video','مكالمة فيديو');
    setIcon(document.getElementById('rimChatMoreV50'),'more','المزيد من خيارات المحادثة');
    setIcon(document.getElementById('attachMessage'),'attach','إرفاق ملف أو صورة');
    setIcon(document.getElementById('voiceRecord'),'mic','تسجيل رسالة صوتية');
    setIcon(document.getElementById('rimStickerBtnV50'),'smile','فتح الملصقات');
    setIcon(document.getElementById('sendMessage'),'send','إرسال الرسالة');
    const draft=document.getElementById('messageDraft');
    if(draft){draft.setAttribute('aria-label','اكتب رسالة');draft.setAttribute('enterkeyhint','send');}
  }
  function decorateMenu(menu){
    if(!menu||menu.dataset.rimV85Decorated==='1')return;
    const choices=[
      {match:/رد على الرسالة/,name:'reply'},
      {match:/نسخ النص/,name:'copy'},
      {match:/إعادة توجيه/,name:'forward'},
      {match:/تعديل الرسالة/,name:'edit'},
      {match:/حذف الرسالة/,name:'trash'}
    ];
    menu.querySelectorAll('.rim-message-menu-item').forEach(button=>{
      if(button.querySelector('.rim-message-menu-icon-v85'))return;
      const item=choices.find(entry=>entry.match.test(button.textContent||''));
      if(!item)return;
      const holder=document.createElement('span');holder.className='rim-message-menu-icon-v85';holder.innerHTML=icon(item.name);
      holder.setAttribute('aria-hidden','true');button.prepend(holder);
    });
    menu.dataset.rimV85Decorated='1';
  }
  upgrade();
  document.addEventListener('DOMContentLoaded',upgrade,{once:true});
  const menuObserver=new MutationObserver(records=>{
    for(const record of records){
      for(const node of record.addedNodes){
        if(node.nodeType!==1)continue;
        if(node.id==='rimMessageMenu')requestAnimationFrame(()=>decorateMenu(node));
        else if(node.querySelector?.('#rimMessageMenu'))requestAnimationFrame(()=>decorateMenu(node.querySelector('#rimMessageMenu')));
      }
    }
  });
  if(document.body)menuObserver.observe(document.body,{childList:true,subtree:true});

  // Swipe right on a message to reply (RTL-friendly and touch-only).
  let gesture=null,lastTap=null;
  const findBubble=target=>target?.nodeType===1?target.closest('#chatBody .bubble[data-message-id]'):target?.parentElement?.closest('#chatBody .bubble[data-message-id]');
  const ignored=target=>target?.closest?.('button,a,input,textarea,select,[contenteditable="true"]');
  document.addEventListener('pointerdown',event=>{
    if(event.pointerType!=='touch'&&event.pointerType!=='pen')return;
    const bubble=findBubble(event.target);
    if(!bubble||ignored(event.target))return;
    gesture={pointerId:event.pointerId,bubble,id:bubble.dataset.messageId,x:event.clientX,y:event.clientY,started:performance.now(),dx:0,dy:0,cancelled:false,swiping:false};
  },true);
  document.addEventListener('pointermove',event=>{
    if(!gesture||event.pointerId!==gesture.pointerId||gesture.cancelled)return;
    gesture.dx=event.clientX-gesture.x;gesture.dy=event.clientY-gesture.y;
    if(Math.abs(gesture.dy)>18&&Math.abs(gesture.dy)>Math.abs(gesture.dx)*1.2){
      gesture.cancelled=true;gesture.bubble.classList.remove('rim-swipe-ready-v85');return;
    }
    if(gesture.dx>=54&&Math.abs(gesture.dx)>Math.abs(gesture.dy)*1.35){
      gesture.swiping=true;gesture.bubble.classList.add('rim-swipe-ready-v85');
    }else{
      gesture.swiping=false;gesture.bubble.classList.remove('rim-swipe-ready-v85');
    }
  },true);
  document.addEventListener('pointerup',event=>{
    if(!gesture||event.pointerId!==gesture.pointerId)return;
    const current=gesture;gesture=null;
    current.bubble.classList.remove('rim-swipe-ready-v85');
    const elapsed=performance.now()-current.started;
    if(current.swiping&&current.dx>=72&&Math.abs(current.dy)<48&&elapsed<750){
      const message=window.rimV78MessageById?.get(current.id);
      if(message&&typeof window.rimSetReplyV85==='function'){
        window.rimSetReplyV85(message);
        current.bubble.animate?.([{transform:'translateX(12px)'},{transform:'translateX(0)'}],{duration:180});
      }
      lastTap=null;return;
    }
    if(event.pointerType==='touch'&&!current.cancelled&&elapsed<350&&Math.hypot(current.dx,current.dy)<12){
      const now=Date.now();
      if(lastTap&&lastTap.id===current.id&&now-lastTap.time<330){
        lastTap=null;
        const message=window.rimV78MessageById?.get(current.id);
        if(message&&typeof window.rimToggleReactionV85==='function')void window.rimToggleReactionV85(message.id,'❤️');
      }else lastTap={id:current.id,time:now};
    }
  },true);
  document.addEventListener('pointercancel',event=>{
    if(gesture&&event.pointerId===gesture.pointerId){
      gesture.bubble.classList.remove('rim-swipe-ready-v85');gesture=null;
    }
  },true);
  document.addEventListener('dblclick',event=>{
    const bubble=findBubble(event.target);
    if(!bubble||ignored(event.target))return;
    const message=window.rimV78MessageById?.get(bubble.dataset.messageId);
    if(message&&typeof window.rimToggleReactionV85==='function'){
      event.preventDefault();void window.rimToggleReactionV85(message.id,'❤️');
    }
  },true);
})();