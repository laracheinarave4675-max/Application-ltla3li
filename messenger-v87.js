/* Otla3li Messenger v87 — close-safe actions, emoji/sticker picker, call polish */
(function(){
 'use strict';
 if(window.__otla3liMessengerV87Loaded)return;
 window.__otla3liMessengerV87Loaded=true;
 const $=id=>document.getElementById(id);
 const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
 const asElement=t=>t?.nodeType===1?t:t?.parentElement||null;
 const closest=(t,s)=>asElement(t)?.closest?.(s)||null;
 const readArray=k=>{try{const v=JSON.parse(localStorage.getItem(k)||'null');return Array.isArray(v)?v:[]}catch{return[]}};
 const saveArray=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch{}};
 const toast=m=>{const n=$('toast');if(n){n.textContent=m;n.style.display='block'}else console.info('[messenger v87]',m)};

 // A dialog must be closable even when the older dialog fallback was used.
 function closeActions(){
  const d=$('rimChatActionsV50');if(!d)return;
  try{if(d.open)d.close('close')}catch{}
  d.removeAttribute('open');
  ['display','position','inset','margin','z-index','width','max-width','max-height','overflow','box-sizing'].forEach(k=>d.style.removeProperty(k));
  const backdrop=$('rimModalFallbackBackdropV77');
  if(backdrop?.dataset.forDialog==='rimChatActionsV50')backdrop.remove();
  if(!document.getElementById('rimModalFallbackBackdropV77'))document.body.style.removeProperty('overflow');
 }
 const actions=$('rimChatActionsV50');
 actions?.addEventListener('cancel',e=>{e.preventDefault();closeActions()});
 actions?.addEventListener('click',e=>{if(e.target===actions)closeActions()});
 actions?.addEventListener('close',()=>actions.removeAttribute('open'));
 document.addEventListener('click',e=>{
  const closer=closest(e.target,'#rimCloseActionsV50,#rimCloseActionsSecondaryV50');
  if(closer){e.preventDefault();e.stopImmediatePropagation();closeActions();return}
  const action=closest(e.target,'#rimOpenSettingsFromActionsV66,#rimOpenMembersFromActionsV66');
  if(action)closeActions();
 },true);
 document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&actions?.open){e.preventDefault();closeActions()}
 },true);

 // Emoji categories are bundled locally: no paid API, account, or remote catalogue.
 const cats=[
  {id:'recent',label:'الأخيرة',icon:'🕘',items:[]},
  {id:'faces',label:'الوجوه',icon:'😀',items:['😀','😃','😄','😁','😆','😅','😂','🤣','🥲','😊','😇','🙂','🙃','😉','😍','🥰','😘','😋','😛','😜','🤪','🤗','🤭','🫢','🤫','🤔','🫡','😐','😑','😏','😒','🙄','😬','😮','😲','🥱','😴','🤤','😪','😵','🤯','🥳','😎','🤓','😕','😟','🙁','😢','😭','😤','😠','😡','🤒','🤧','🥶','🥵','🤢','🤮','🤠','🤡','👻','💀','👽','🤖']},
  {id:'people',label:'الأشخاص',icon:'👋',items:['👋','🤚','🖐️','✋','🖖','👌','🤌','🤏','✌️','🤞','🫰','🤟','🤘','🤙','👈','👉','👆','👇','☝️','👍','👎','✊','👊','🤛','🤜','👏','🙌','🫶','👐','🤲','🙏','💪','🧠','👀','👁️','👅','👄','💋','🫂','👶','🧒','👦','👧','🧑','👨','👩','👴','👵','🧑‍💻','🧑‍🎓']},
  {id:'animals',label:'الحيوانات',icon:'🐻',items:['🐶','🐱','🐭','🐹','🐰','🦊','🐻','🐼','🐨','🐯','🦁','🐮','🐷','🐸','🐵','🙈','🙉','🙊','🐔','🐧','🐦','🦅','🦆','🦉','🦇','🐺','🐴','🦄','🐝','🦋','🐌','🐞','🐢','🐍','🦎','🦂','🐙','🦑','🦀','🐠','🐬','🐳','🦈','🐊','🐘','🦒','🦓','🦍','🐪','🦘']},
  {id:'food',label:'الطعام',icon:'🍉',items:['🍏','🍎','🍐','🍊','🍋','🍌','🍉','🍇','🍓','🫐','🍒','🍑','🥭','🍍','🥥','🥝','🍅','🥑','🥕','🌽','🌶️','🥒','🥬','🥦','🧄','🧅','🥔','🍞','🥐','🧀','🥚','🍳','🥞','🧇','🍗','🍖','🍔','🍟','🍕','🌭','🥪','🌮','🍝','🍜','🍣','🍤','🍦','🍰','🎂','🍫','🍿','☕','🧃','🥤','🫖']},
  {id:'activity',label:'الأنشطة',icon:'⚽',items:['⚽','🏀','🏈','⚾','🎾','🏐','🏉','🥏','🎱','🏓','🏸','🥊','🥋','⛳','⛸️','🎣','🤿','🎿','🛹','🧘','🎮','🕹️','🎲','🧩','🎯','🎨','🎭','🎤','🎧','🎼','🎹','🥁','🎷','🎸','🎺','🎻','🎬','🎟️','🎪','🎉','🎊','🎈','🏆','🥇','🥈','🥉']},
  {id:'travel',label:'السفر',icon:'🚗',items:['🚗','🚕','🚙','🚌','🚎','🏎️','🚓','🚑','🚒','🚲','🛵','🏍️','✈️','🛫','🛬','🚀','🛸','🚁','🚂','🚆','🚢','⛵','⚓','⛽','🗺️','🧭','🏖️','🏝️','🏜️','🏕️','⛰️','🌋','🏙️','🌃','🌅','🌄','🌇','🌉','🌌','🌍','🌙','⭐','🌟','☀️','🌈','☁️','🌧️','⛈️','❄️','🔥','🌊']},
  {id:'objects',label:'الأشياء',icon:'💡',items:['⌚','📱','💻','⌨️','🖥️','🖨️','📷','📸','📹','🎥','📺','📻','🎙️','🔋','💡','🔦','🕯️','🧯','🛒','🎁','🎀','📦','✉️','📩','📚','📖','📝','✏️','🖊️','📌','📎','🔒','🔑','🧸','🪄','🧿','💎','🪙','💰','🧳','🛏️','🪑','🚪','🪞','🧴','🧼','🪥','🧹','🧺','🪴']},
  {id:'symbols',label:'الرموز',icon:'❤️',items:['❤️','🩷','🧡','💛','💚','💙','🩵','💜','🤎','🖤','🩶','🤍','💔','❤️‍🔥','❤️‍🩹','💕','💞','💓','💗','💖','💘','💝','💟','☮️','♻️','✅','❌','⭕','🚫','⚠️','❗','❓','‼️','💯','🔝','🔞','🆗','🆕','🆙','🔴','🟠','🟡','🟢','🔵','🟣','⚫','⚪','🟤']}
 ];
 const names=new Map([
  ['😀','ابتسامة'],['😂','ضحك'],['😍','حب'],['🥰','قلوب'],['😭','بكاء'],['😡','غضب'],['🤔','تفكير'],['👍','إعجاب'],['🙏','شكراً دعاء'],['❤️','قلب حب'],['🔥','نار رائع'],['🎉','احتفال'],['🌹','وردة'],['😎','رائع']
 ]);
 const recent=readArray('otla3li:emoji-recent-v87');
 const favorites=new Set(readArray('otla3li:emoji-favorites-v87'));
 const tones=[['','الافتراضي'],['🏻','فاتح'],['🏼','فاتح متوسط'],['🏽','متوسط'],['🏾','داكن متوسط'],['🏿','داكن']];
 const toneEligible=new Set(['👋','🤚','🖐️','✋','🖖','👌','🤌','🤏','✌️','🤞','🫰','🤟','🤘','🤙','👈','👉','👆','👇','☝️','👍','👎','✊','👊','🤛','🤜','👏','🙌','🫶','👐','🤲','🙏','💪']);
 const stickerSet=['🥰','😂','🤣','😍','😘','🤗','😎','🥳','🤝','👏','👍','🙏','❤️','🔥','💯','🌹','🎉','✨','🙌','💪','😢','😭','😮','🤔','😴','🥱','👋','✅','💐','🌟','🫶','🤩'];
 let tone='',tab='emoji',category='recent';
 const picker=el('section','rim-picker-v87');picker.id='rimEmojiPickerV87';picker.hidden=true;picker.setAttribute('role','dialog');picker.setAttribute('aria-label','لوحة الإيموجي والملصقات');
 const head=el('div','rim-picker-head-v87');head.append(el('b','', 'التعبير في المحادثة'));
 const x=el('button','rim-picker-close-v87','×');x.type='button';x.setAttribute('aria-label','إغلاق');head.append(x);
 const tabs=el('div','rim-picker-tabs-v87'),tabBtns={};
 [['emoji','😊','إيموجي'],['sticker','🪄','ملصقات'],['gif','GIF','GIF']].forEach(([id,icon,label])=>{const b=el('button','rim-picker-tab-v87',icon+' '+label);b.type='button';b.dataset.tab=id;tabBtns[id]=b;tabs.append(b)});
 const searchWrap=el('div','rim-picker-search-wrap-v87'),search=el('input','rim-picker-search-v87');search.type='search';search.placeholder='ابحث عن إيموجي أو شعور…';search.autocomplete='off';search.setAttribute('aria-label','البحث');
 searchWrap.append(el('span','rim-picker-search-icon-v87','⌕'),search);
 const nav=el('nav','rim-picker-categories-v87');nav.setAttribute('aria-label','فئات الإيموجي');
 const grid=el('div','rim-picker-grid-v87');
 const note=el('p','rim-picker-note-v87','ملصقات سريعة من اطلعلي. اضغط لإرسال الملصق.');
 const gifPanel=el('div','rim-picker-gif-v87');
 gifPanel.append(el('div','rim-picker-gif-preview-v87','GIF'));
 const gifCopy=el('div','rim-picker-gif-copy-v87');gifCopy.append(el('b','', 'أرسل GIF من جهازك'),el('span','', 'اختر ملفاً متحركاً. لا نحتاج خدمة خارجية أو اشتراكاً مدفوعاً.'));
 const gifChoose=el('button','rim-picker-gif-choose-v87','اختيار ملف GIF');gifChoose.type='button';gifPanel.append(gifCopy,gifChoose);
 const tones=el('div','rim-picker-tones-v87');tones.append(el('span','', 'لون البشرة'));const toneBtns=[];
 tones.forEach?.(()=>{});
 for(const [value,label] of toneOptionsFallback()){}
 function toneOptionsFallback(){return tonesList}
 const toneOptions=tonesList;
 toneOptions.forEach?.(()=>{});
 const toneValues=[['','افتراضي'],['🏻','فاتح'],['🏼','فاتح متوسط'],['🏽','متوسط'],['🏾','داكن متوسط'],['🏿','داكن']];
 toneValues.forEach(([value,label])=>{const b=el('button','rim-picker-tone-v87',value||'●');b.type='button';b.title=label;b.dataset.tone=value;toneBtns.push(b);tones.append(b)});
 picker.append(head,tabs,searchWrap,nav,grid,note,gifPanel,tones);document.body.append(picker);
 const oldTray=$('rimStickerTrayV50');if(oldTray)oldTray.hidden=true;
 const normalize=s=>String(s||'').toLocaleLowerCase('ar');
 const toneEmoji=e=>tone&&toneEligible.has(e)?e+tone:e;
 function closePicker(){picker.hidden=true;$('rimStickerBtnV50')?.setAttribute('aria-expanded','false');search.value='';}
 function setTab(next){tab=next;Object.entries(tabBtns).forEach(([k,b])=>b.classList.toggle('active',k===next));searchWrap.hidden=next==='gif';nav.hidden=next!=='emoji';tones.hidden=next!=='emoji';grid.hidden=next==='gif';note.hidden=next!=='sticker';gifPanel.hidden=next!=='gif';search.placeholder=next==='sticker'?'ابحث عن ملصق…':'ابحث عن إيموجي أو شعور…';next==='emoji'?renderEmoji():next==='sticker'?renderStickers():null;}
 function openPicker(next='emoji'){picker.hidden=false;setTab(next);if(next!=='gif')search.focus({preventScroll:true});$('rimStickerBtnV50')?.setAttribute('aria-expanded','true');}
 function remember(e){const items=[e,...recent.filter(x=>x!==e)].slice(0,30);recent.splice(0,recent.length,...items);saveArray('otla3li:emoji-recent-v87',recent);}
 function insertEmoji(e){const input=$('messageDraft');if(!input)return;const a=Number.isInteger(input.selectionStart)?input.selectionStart:input.value.length,b=Number.isInteger(input.selectionEnd)?input.selectionEnd:input.value.length;input.value=input.value.slice(0,a)+e+input.value.slice(b);const end=a+e.length;input.focus();input.setSelectionRange(end,end);input.dispatchEvent(new Event('input',{bubbles:true}));remember(e);}
 function renderCategories(){nav.replaceChildren();cats.forEach(c=>{const b=el('button','rim-picker-category-v87',c.icon);b.type='button';b.title=c.label;b.setAttribute('aria-label',c.label);b.classList.toggle('active',category===c.id);b.addEventListener('click',()=>{category=c.id;renderCategories();renderEmoji()});nav.append(b)});}
 function renderEmoji(){
  nav.replaceChildren();renderCategories();grid.replaceChildren();const q=normalize(search.value.trim());
  let list=q?cats.flatMap(c=>c.items).filter(e=>normalize(names.get(e)||'').includes(q)||e.includes(q)):category==='recent'?recent.filter(e=>cats.some(c=>c.items.includes(e))):cats.find(c=>c.id===category)?.items||[];
  if(category==='recent'&&!q&&!list.length)list=cats.find(c=>c.id==='faces').items.slice(0,24);
  list.forEach(e=>{const cell=el('div','rim-picker-emoji-cell-v87');const b=el('button','rim-picker-emoji-v87',toneEmoji(e));b.type='button';b.title=names.get(e)||'';b.setAttribute('aria-label',names.get(e)||e);b.addEventListener('click',()=>insertEmoji(toneEmoji(e)));const f=el('button','rim-picker-fav-v87',favorites.has(e)?'★':'☆');f.type='button';f.classList.toggle('is-fav',favorites.has(e));f.title='إضافة أو إزالة من المفضلة';f.addEventListener('click',()=>{favorites.has(e)?favorites.delete(e):favorites.add(e);saveArray('otla3li:emoji-favorites-v87',[...favorites]);renderEmoji()});cell.append(b,f);grid.append(cell)});
  if(!list.length)grid.append(el('div','rim-picker-empty-v87','لا توجد نتائج. جرّب كلمة أخرى.'));
 }
 function renderStickers(){grid.replaceChildren();const q=normalize(search.value.trim());stickerSet.filter(e=>!q||normalize(names.get(e)||'').includes(q)||e.includes(q)).forEach(e=>{const b=el('button','rim-picker-sticker-v87');b.type='button';b.append(el('span','rim-picker-sticker-art-v87',e),el('small','',names.get(e)||'ملصق'));b.addEventListener('click',()=>{const send=window.rimSendStickerV86;if(typeof send!=='function'){toast('تعذر إرسال الملصق');return}Promise.resolve(send(e)).then(closePicker)});grid.append(b)});}
 tabBtns.emoji.addEventListener('click',()=>setTab('emoji'));tabBtns.sticker.addEventListener('click',()=>setTab('sticker'));tabBtns.gif.addEventListener('click',()=>setTab('gif'));
 search.addEventListener('input',()=>tab==='emoji'?renderEmoji():renderStickers());
 x.addEventListener('click',closePicker);picker.addEventListener('click',e=>{if(e.target===picker)closePicker()});
 toneBtns.forEach(b=>b.addEventListener('click',()=>{tone=b.dataset.tone;toneBtns.forEach(t=>t.classList.toggle('active',t===b));renderEmoji()}));
 gifChoose.addEventListener('click',()=>{$('rimGifFileV50')?.click()});
 $('rimGifFileV50')?.addEventListener('change',()=>{const f=$('rimGifFileV50')?.files?.[0];if(f)closePicker()});
 document.addEventListener('click',e=>{
  const sticker=closest(e.target,'#rimStickerBtnV50');if(sticker){e.preventDefault();e.stopImmediatePropagation();picker.hidden?openPicker('emoji'):closePicker();return}
  const gif=closest(e.target,'#rimGifBtnV50');if(gif){e.preventDefault();e.stopImmediatePropagation();openPicker('gif');return}
  if(!picker.hidden&&!picker.contains(e.target)&&!closest(e.target,'#rimStickerBtnV50,#rimGifBtnV50'))closePicker();
 },true);
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!picker.hidden){e.preventDefault();closePicker()}},true);
 document.addEventListener('click',e=>{if(closest(e.target,'#backChats,[data-tab]'))closePicker()},true);
 window.addEventListener('pagehide',closePicker);

 // Live status changes update the mode label and prompt under the call stage.
 function refreshCall(){
  const dialog=$('rimCallDialogV50');if(!dialog)return;
  const label=$('rimCallModeV87');if(label)label.textContent=dialog.dataset.mode==='video'?'مكالمة مرئية':'مكالمة صوتية';
  const hint=$('rimCallHintV87');if(hint){const state=$('rimCallStateV50')?.textContent||'';hint.textContent=/متصل/.test(state)?'يمكنك التحكم بالصوت والكاميرا من الأزرار أدناه':dialog.dataset.mode==='video'?'معاينة الكاميرا تظهر أثناء الرنين وبعد الرد':'سيظهر وقت المكالمة عند الرد';}
  dialog.dataset.state=/متصل/.test($('rimCallStateV50')?.textContent||'')?'connected':'ringing';
 }
 const callObserver=new MutationObserver(refreshCall);['rimCallStateV50','rimCallTitleV50'].forEach(id=>{if($(id))callObserver.observe($(id),{subtree:true,childList:true,characterData:true})});refreshCall();
 window.rimCloseActionsV87=closeActions;
})();