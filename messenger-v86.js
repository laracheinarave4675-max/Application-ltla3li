/* Otla3li Messenger v87 — robust dynamic controls, gestures, and dismissible dialogs */
(function(){
  'use strict';
  window.__otla3liMessengerV86Gestures = true;
  if(window.__otla3liMessengerV86Loaded)return;
  window.__otla3liMessengerV86Loaded=true;

  const icons={
    back:'<path d="m15 18-6-6 6-6"/><path d="M9 12h12"/>',
    phone:'<path d="M7.5 3.5h-3A1.5 1.5 0 0 0 3 5c0 8.84 7.16 16 16 16a1.5 1.5 0 0 0 1.5-1.5v-3l-4.1-1.2-2.1 2.1a14 14 0 0 1-5.7-5.7l2.1-2.1-1.2-4.1z"/>',
    video:'<rect x="3" y="6" width="13" height="12" rx="2"/><path d="m16 10 5-3v10l-5-3"/>',
    more:'<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>',
    attach:'<path d="m8 12.5 6.7-6.7a3.2 3.2 0 0 1 4.5 4.5l-8.8 8.8a5 5 0 0 1-7.1-7.1l8.5-8.5"/>',
    mic:'<rect x="9" y="2.5" width="6" height="12" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3M9 21h6"/>',
    smile:'<circle cx="12" cy="12" r="9"/><path d="M8 14s1.4 2 4 2 4-2 4-2M9 9h.01M15 9h.01"/>',
    send:'<path d="M12 19V5M6 11l6-6 6 6"/>'
  };
  const svg=(name)=>'<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">'+(icons[name]||'')+'</svg>';
  const byId=(id)=>document.getElementById(id);
  const asElement=(target)=>target?.nodeType===1?target:target?.parentElement||null;
  const closest=(target,selector)=>asElement(target)?.closest?.(selector)||null;

  function putIcon(id,name,label){
    const button=byId(id);
    if(!button)return;
    if(button.dataset.rimV86Icon!==name){
      button.replaceChildren();
      const holder=document.createElement('span');
      holder.className='rim-v86-icon';
      holder.innerHTML=svg(name);
      holder.setAttribute('aria-hidden','true');
      button.append(holder);
      button.dataset.rimV86Icon=name;
    }
    button.classList.add('rim-chat-icon-v85','rim-chat-icon-v86');
    button.setAttribute('aria-label',label);
    button.title=label;
    button.type='button';
  }
  function upgradeControls(){
    const heading=document.querySelector('#messages .rim-inbox-heading');
    if(heading&&!byId('rimNewChatV86')&&!byId('rimNewChatV85')){
      const button=document.createElement('button');
      button.id='rimNewChatV86';button.type='button';button.className='rim-new-chat-v85 rim-new-chat-v86';
      button.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';
      button.title='محادثة جديدة';button.setAttribute('aria-label','بدء محادثة جديدة');
      heading.append(button);
    }
    putIcon('backChats','back','العودة إلى المحادثات');
    putIcon('rimCallAudioV50','phone','مكالمة صوتية');
    putIcon('rimCallVideoV50','video','مكالمة فيديو');
    putIcon('rimChatMoreV50','more','المزيد من خيارات المحادثة');
    putIcon('attachMessage','attach','إرفاق ملف أو صورة');
    putIcon('voiceRecord','mic','تسجيل رسالة صوتية');
    putIcon('rimStickerBtnV50','smile','فتح الملصقات');
    putIcon('sendMessage','send','إرسال الرسالة');
    const draft=byId('messageDraft');
    if(draft){draft.setAttribute('aria-label','اكتب رسالة');draft.setAttribute('enterkeyhint','send');}
  }
  function ensureVisible(element){
    if(!element)return;
    element.style.setProperty('opacity','1','important');
    element.style.setProperty('visibility','visible','important');
    element.style.setProperty('pointer-events','auto','important');
    element.style.setProperty('filter','none','important');
  }
  function openActions(){
    const dialog=byId('rimChatActionsV50');
    if(!dialog)return;
    if(dialog.open)return;
    if(typeof window.rimOpenMoreActionsV86==='function'){
      try{window.rimOpenMoreActionsV86();}catch(error){console.error('[messenger v87] open actions failed',error);}
    }else{
      try{dialog.showModal();}catch(error){console.error('[messenger v87] native dialog open failed',error);}
    }
    // Never force [open] or display:block: both can survive close() and trap
    // the user behind an apparently unresponsive modal.
    if(dialog.open){
      dialog.style.removeProperty('display');
      dialog.style.removeProperty('position');
      dialog.style.removeProperty('inset');
      dialog.style.removeProperty('margin');
      dialog.style.removeProperty('z-index');
      ensureVisible(dialog);
    }
  }
  function toggleStickerTray(){
    const tray=byId('rimStickerTrayV50');
    if(!tray)return;
    tray.hidden=!tray.hidden;
    if(!tray.hidden){
      tray.style.setProperty('z-index','2147483500','important');
      const first=tray.querySelector('[data-sticker]');
      first?.focus({preventScroll:true});
    }
    const button=byId('rimStickerBtnV50');
    button?.setAttribute('aria-expanded',String(!tray.hidden));
  }
  function openGifPicker(){
    const input=byId('rimGifFileV50');
    if(input){input.click();return;}
    byId('messageFile')?.click();
  }
  function toast(message){
    const node=byId('toast');
    if(node){node.textContent=message;node.style.display='block';}
    else console.info('[messenger v86]',message);
  }

  upgradeControls();
  if(document.body){
    const observer=new MutationObserver(records=>{
      let needsUpgrade=false;
      for(const record of records){
        for(const node of record.addedNodes){
          if(node.nodeType===1){needsUpgrade=true;break;}
        }
        if(needsUpgrade)break;
      }
      if(needsUpgrade)requestAnimationFrame(upgradeControls);
    });
    observer.observe(document.body,{childList:true,subtree:true});
  }

  // Capture at document level so dynamically inserted controls remain operable.
  document.addEventListener('click',event=>{
    const more=closest(event.target,'#rimChatMoreV50');
    if(more){event.preventDefault();event.stopImmediatePropagation();openActions();return;}

    const audio=closest(event.target,'#rimCallAudioV50');
    if(audio){event.preventDefault();event.stopImmediatePropagation();if(typeof window.rimStartCallV86==='function')void window.rimStartCallV86('audio');else toast('تعذر تهيئة المكالمة الصوتية');return;}

    const video=closest(event.target,'#rimCallVideoV50');
    if(video){event.preventDefault();event.stopImmediatePropagation();if(typeof window.rimStartCallV86==='function')void window.rimStartCallV86('video');else toast('تعذر تهيئة مكالمة الفيديو');return;}

    const sticker=closest(event.target,'#rimStickerBtnV50');
    if(sticker){event.preventDefault();event.stopImmediatePropagation();if(typeof window.rimToggleEmojiPickerV88==='function')window.rimToggleEmojiPickerV88('emoji');else toggleStickerTray();return;}

    const gif=closest(event.target,'#rimGifBtnV50');
    if(gif){event.preventDefault();event.stopImmediatePropagation();if(typeof window.rimToggleEmojiPickerV88==='function')window.rimToggleEmojiPickerV88('gif');else openGifPicker();return;}

    const choice=closest(event.target,'#rimStickerTrayV50 [data-sticker]');
    if(choice){
      event.preventDefault();event.stopImmediatePropagation();
      if(typeof window.rimSendStickerV86==='function'){
        Promise.resolve(window.rimSendStickerV86(choice.dataset.sticker)).catch(error=>{console.error('[messenger v86] sticker send failed',error);toast('تعذر إرسال الملصق');});
      }else toast('تعذر تجهيز إرسال الملصقات. أعد تحميل الصفحة.');
      return;
    }

    const newChat=closest(event.target,'#rimNewChatV86');
    if(newChat){
      event.preventDefault();event.stopImmediatePropagation();
      if(typeof window.rimOpenNewConversation==='function')void window.rimOpenNewConversation();
      else byId('userSearchOpen')?.click();
    }
  },true);

  // One click-capture path opens the dialog. Avoid opening twice on pointerup + click.
  const findBubble=(target)=>closest(target,'#chatBody .bubble[data-message-id]');
  const ignored=(target)=>!!closest(target,'a,button,input,textarea,select,audio,video,[contenteditable="true"],.rim-reaction-chip');
  let activeGesture=null;
  let suppressClick=null;

  function openMessage(bubble,x,y){
    if(!bubble?.isConnected)return false;
    const id=bubble.dataset.messageId;
    const existing=byId('rimMessageMenu');
    if(existing?.dataset.messageId===id)return true;
    if(typeof window.rimOpenMessageMenuV86!=='function'){
      toast('تعذر فتح خيارات الرسالة. أعد تحميل المحادثة.');
      return false;
    }
    return window.rimOpenMessageMenuV86(id,x,y)===true;
  }
  function cancelGesture(gesture){
    if(!gesture)return;
    if(gesture.timer)clearTimeout(gesture.timer);
    gesture.bubble?.classList.remove('rim-v86-pressing');
    if(activeGesture===gesture)activeGesture=null;
  }
  function beginGesture(bubble,x,y,kind,pointerId){
    if(!bubble||ignored(bubble))return;
    if(activeGesture)cancelGesture(activeGesture);
    const gesture={pointerId,bubble,id:bubble.dataset.messageId,x,y,kind,opened:false,timer:null};
    activeGesture=gesture;
    gesture.timer=setTimeout(()=>{
      if(activeGesture!==gesture||!gesture.bubble.isConnected)return;
      gesture.opened=openMessage(gesture.bubble,gesture.x,gesture.y);
      gesture.bubble.classList.toggle('rim-v86-pressing',gesture.opened);
      gesture.timer=null;
    },450);
  }
  function finishGesture(kind,pointerId){
    const gesture=activeGesture;
    if(!gesture||gesture.kind!==kind||gesture.pointerId!==pointerId)return;
    if(gesture.timer)clearTimeout(gesture.timer);
    if(gesture.opened)suppressClick={bubble:gesture.bubble,expires:Date.now()+900};
    gesture.bubble?.classList.remove('rim-v86-pressing');
    activeGesture=null;
  }

  // Android/iOS use the native touch stream directly; this avoids depending on
  // browser PointerEvent.isPrimary behavior for a long press on a chat bubble.
  document.addEventListener('touchstart',event=>{
    if(event.touches?.length!==1)return;
    const bubble=findBubble(event.target);
    if(!bubble||bubble.dataset.rimDirectLongPressV111==='1'||ignored(event.target))return;
    const touch=event.touches[0];
    beginGesture(bubble,touch.clientX,touch.clientY,'touch',touch.identifier);
  },{capture:true,passive:true});
  document.addEventListener('touchmove',event=>{
    const gesture=activeGesture;if(!gesture||gesture.kind!=='touch')return;
    const touch=Array.from(event.touches||[]).find(item=>item.identifier===gesture.pointerId);
    if(!touch||Math.hypot(touch.clientX-gesture.x,touch.clientY-gesture.y)>22)cancelGesture(gesture);
  },{capture:true,passive:true});
  document.addEventListener('touchend',event=>{
    const gesture=activeGesture;if(!gesture||gesture.kind!=='touch')return;
    if(Array.from(event.changedTouches||[]).some(item=>item.identifier===gesture.pointerId))finishGesture('touch',gesture.pointerId);
  },{capture:true,passive:true});
  document.addEventListener('touchcancel',()=>{if(activeGesture?.kind==='touch')cancelGesture(activeGesture);},{capture:true,passive:true});

  // Mouse and stylus retain the Pointer Events path on desktop.
  document.addEventListener('pointerdown',event=>{
    if(event.pointerType==='touch'||event.button!==0)return;
    const bubble=findBubble(event.target);if(!bubble||bubble.dataset.rimDirectLongPressV111==='1'||ignored(event.target))return;
    beginGesture(bubble,event.clientX,event.clientY,'pointer',event.pointerId);
  },{capture:true,passive:true});
  document.addEventListener('pointermove',event=>{
    const gesture=activeGesture;if(!gesture||gesture.kind!=='pointer'||event.pointerId!==gesture.pointerId)return;
    if(Math.hypot(event.clientX-gesture.x,event.clientY-gesture.y)>22)cancelGesture(gesture);
  },{capture:true,passive:true});
  document.addEventListener('pointerup',event=>finishGesture('pointer',event.pointerId),{capture:true,passive:true});
  document.addEventListener('pointercancel',event=>{
    if(activeGesture?.kind==='pointer'&&event.pointerId===activeGesture.pointerId)cancelGesture(activeGesture);
  },{capture:true,passive:true});
  document.addEventListener('click',event=>{
    if(!suppressClick)return;
    const bubble=findBubble(event.target);
    if(bubble===suppressClick.bubble&&Date.now()<=suppressClick.expires){
      event.preventDefault();event.stopImmediatePropagation();suppressClick=null;
    }else if(Date.now()>suppressClick.expires)suppressClick=null;
  },true);
  document.addEventListener('contextmenu',event=>{
    const bubble=findBubble(event.target);
    if(!bubble||bubble.dataset.rimDirectLongPressV111==='1'||ignored(event.target))return;
    event.preventDefault();event.stopPropagation();
    openMessage(bubble,event.clientX,event.clientY);
  },true);
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden&&activeGesture)cancelGesture(activeGesture);
  });

  // Ensure menus and dialogs retain sufficient contrast above the chat view.
  document.addEventListener('keydown',event=>{
    if(event.key==='Escape'){byId('rimMessageMenu')?.remove();const tray=byId('rimStickerTrayV50');if(tray)tray.hidden=true;}
  });
})();