/* Otla3li Messenger v88 — local emoji, sticker and GIF picker */
(function(){
 'use strict';
 if(window.__rimEmojiPickerV88)return;
 window.__rimEmojiPickerV88=true;
 const $=id=>document.getElementById(id);
 const make=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
 const read=(key)=>{try{const value=JSON.parse(localStorage.getItem(key)||'[]');return Array.isArray(value)?value:[];}catch{return [];}};
 const save=(key,value)=>{try{localStorage.setItem(key,JSON.stringify(value));}catch{}};
 const normalize=value=>String(value||'').toLocaleLowerCase('ar').normalize('NFKC');

 const categoryMeta=[
 {id:'faces',icon:'😀',name:'الوجوه والمشاعر'},
 {id:'people',icon:'🧑',name:'الأشخاص والجسم'},
 {id:'animals',icon:'🐻',name:'الحيوانات والطبيعة'},
 {id:'food',icon:'🍉',name:'الطعام والشراب'},
 {id:'travel',icon:'🚗',name:'السفر والأماكن'},
 {id:'activity',icon:'⚽',name:'الأنشطة'},
 {id:'objects',icon:'💡',name:'الأشياء'},
 {id:'symbols',icon:'❤️',name:'الرموز'},
 {id:'flags',icon:'🏳️',name:'الأعلام'}
 ];
 const emojiRows=Array.isArray(window.RIM_EMOJI_DATA_V89)?window.RIM_EMOJI_DATA_V89:[];
 const categories=categoryMeta.map(meta=>({...meta,items:emojiRows.filter(row=>row[2]===meta.id).map(row=>row[0])}));

 const names={
  '😀':'ابتسامة','😃':'فرح','😄':'ضحك','😁':'سعادة','😆':'ضحك قوي','😅':'إحراج','😂':'ضحك ودموع','🤣':'قهقهة','🥲':'دمعة فرح','😊':'خجل','😍':'إعجاب وحب','🥰':'قلوب','😘':'قبلة','😎':'رائع','🤔':'تفكير','😢':'حزن','😭':'بكاء','👍':'إعجاب','👎':'عدم إعجاب','👏':'تصفيق','🙏':'شكراً ودعاء','❤️':'قلب أحمر','🔥':'نار','🎉':'احتفال','✅':'صحيح'
 };
 const toneOptions=[['','افتراضي'],['🏻','فاتح'],['🏼','فاتح متوسط'],['🏽','متوسط'],['🏾','داكن متوسط'],['🏿','داكن']];
 const toneEligible=new Set('👋 🤚 🖐️ ✋ 👌 🤌 🤏 ✌️ 🤞 🫰 🤟 🤘 🤙 👈 👉 👆 👇 ☝️ 👍 👎 ✊ 👊 🤛 🤜 👏 🙌 🫶 👐 🤲 🙏 💪'.split(' '));
 const stickerData=[['🥰','محبة'],['😂','ضحكة'],['🤣','ضحك كثير'],['😍','إعجاب'],['😘','قبلة'],['🤗','عناق'],['😎','رائع'],['🥳','مبروك'],['🤝','اتفاق'],['👏','أحسنت'],['👍','تمام'],['🙏','شكراً'],['❤️','أحببت'],['🔥','مذهل'],['💯','ممتاز'],['🌹','وردة'],['🎉','احتفال'],['✨','جميل'],['🙌','يا سلام'],['💪','قوة'],['😢','حزين'],['😭','دموع'],['😮','مندهش'],['🤔','أفكر'],['😴','نائم'],['👋','أهلاً'],['✅','تم'],['💐','زهور'],['🌟','نجمة'],['🫶','محبة']];
 const all=emojiRows.map(([emoji,label,category,arabic])=>({emoji,label:arabic||label,searchLabel:label,category}));
 let recent=read('otla3li:emoji-recent-v89').concat(read('otla3li:emoji-recent-v88')).filter((x,i,a)=>a.indexOf(x)===i).slice(0,48);
 let favorites=new Set(read('otla3li:emoji-favorites-v89').concat(read('otla3li:emoji-favorites-v88')));
 let tone='',activeTab='emoji',activeCategory='recent';

 const picker=make('section','rim-emoji-picker-v88');picker.id='rimEmojiPickerV88';picker.hidden=true;picker.setAttribute('role','dialog');picker.setAttribute('aria-label','لوحة التعبير');
 const top=make('header','rim-emoji-head-v88');
 const title=make('b','','التعبير في اطلعلي');
 const close=make('button','rim-emoji-close-v88','×');close.type='button';close.setAttribute('aria-label','إغلاق');
 top.append(title,close);
 const tabs=make('nav','rim-emoji-tabs-v88');
 const tabButtons={};
 [['emoji','😊','إيموجي'],['stickers','🪄','ملصقات'],['gif','GIF','GIF']].forEach(([id,icon,label])=>{const b=make('button','rim-emoji-tab-v88',icon+' '+label);b.type='button';b.dataset.tab=id;tabButtons[id]=b;tabs.append(b);});
 const searchWrap=make('label','rim-emoji-search-v88');
 const search=make('input','');search.type='search';search.placeholder='ابحث عن إيموجي…';search.autocomplete='off';search.setAttribute('aria-label','البحث عن إيموجي أو ملصق');
 searchWrap.append(make('span','','⌕'),search);
 const categoryBar=make('nav','rim-emoji-categories-v88');categoryBar.setAttribute('aria-label','فئات الإيموجي');
 const grid=make('div','rim-emoji-grid-v88');
 const toneBar=make('div','rim-emoji-tones-v88');toneBar.append(make('span','','لون البشرة'));
 const toneButtons=[];
 toneOptions.forEach(([value,label])=>{const b=make('button','rim-emoji-tone-v88',value||'●');b.type='button';b.dataset.tone=value;b.title=label;toneButtons.push(b);toneBar.append(b);});
 const stickerNote=make('p','rim-emoji-note-v88','ملصقات سريعة من اطلعلي — اضغط لإرسالها مباشرة.');
 const gifPanel=make('div','rim-emoji-gif-v88');
 gifPanel.append(make('div','rim-emoji-gif-art-v88','GIF'));
 const gifCopy=make('div','rim-emoji-gif-copy-v88');gifCopy.append(make('b','','اختر GIF من جهازك'),make('small','','لا نستخدم مكتبة خارجية أو اشتراكاً مدفوعاً.'));gifPanel.append(gifCopy);
 const gifChoose=make('button','rim-emoji-gif-choose-v88','اختيار ملف GIF');gifChoose.type='button';gifPanel.append(gifChoose);
 picker.append(top,tabs,searchWrap,categoryBar,grid,stickerNote,toneBar,gifPanel);
 document.body.append(picker);
 $('rimStickerTrayV50')?.setAttribute('hidden','');

 function applyTone(emoji){return tone&&toneEligible.has(emoji)?emoji+tone:emoji;}
 function setOpen(value){picker.hidden=!value;if(!value){search.value='';}if(value)render();}
 function setTab(id){activeTab=id;Object.entries(tabButtons).forEach(([k,b])=>b.classList.toggle('active',k===id));searchWrap.hidden=id==='gif';categoryBar.hidden=id!=='emoji';grid.hidden=id==='gif';toneBar.hidden=id!=='emoji';stickerNote.hidden=id!=='stickers';gifPanel.hidden=id!=='gif';search.placeholder=id==='stickers'?'ابحث عن ملصق…':'ابحث عن إيموجي…';render();}
 function storeRecent(emoji){recent=[emoji,...recent.filter(x=>x!==emoji)].slice(0,36);save('otla3li:emoji-recent-v89',recent);}
 function insertEmoji(emoji){
  const input=$('messageDraft');if(!input)return;
  const start=Number.isInteger(input.selectionStart)?input.selectionStart:input.value.length;
  const end=Number.isInteger(input.selectionEnd)?input.selectionEnd:input.value.length;
  input.value=input.value.slice(0,start)+emoji+input.value.slice(end);
  const cursor=start+emoji.length;input.focus();input.setSelectionRange(cursor,cursor);
  input.dispatchEvent(new Event('input',{bubbles:true}));storeRecent(emoji);
 }
 function sendSticker(emoji){
  if(typeof window.rimSendStickerV86!=='function')return;
  Promise.resolve(window.rimSendStickerV86(emoji)).then(()=>setOpen(false)).catch(()=>{});
 }
 function renderCategories(){
  categoryBar.replaceChildren();
  const categoriesForNav=[{id:'recent',icon:'🕘',name:'الأخيرة'},{id:'favorites',icon:'★',name:'المفضلة'},...categories];
  categoriesForNav.forEach(cat=>{const b=make('button','rim-emoji-category-v88',cat.icon);b.type='button';b.title=cat.name;b.setAttribute('aria-label',cat.name);b.classList.toggle('active',activeCategory===cat.id);b.addEventListener('click',()=>{activeCategory=cat.id;render();});categoryBar.append(b);});
 }
 function renderEmoji(){
  renderCategories();grid.replaceChildren();
  const query=normalize(search.value.trim());
  let source;
  if(query)source=all.filter(item=>normalize(item.label).includes(query)||normalize(item.searchLabel).includes(query)||normalize(item.emoji).includes(query));
  else if(activeCategory==='recent')source=recent.map(emoji=>all.find(item=>item.emoji===emoji)).filter(Boolean);
  else if(activeCategory==='favorites')source=[...favorites].map(emoji=>all.find(item=>item.emoji===emoji)).filter(Boolean);
  else source=all.filter(item=>item.category===activeCategory);
  if(!source.length&&!query&&activeCategory==='recent')source=categories[0].items.slice(0,32).map(emoji=>({emoji,label:names[emoji]||'رمز تعبيري'}));
  source.forEach(item=>{
   const cell=make('div','rim-emoji-cell-v88');
   const b=make('button','rim-emoji-choice-v88',applyTone(item.emoji));b.type='button';b.title=item.label;b.setAttribute('aria-label',item.label);b.addEventListener('click',()=>insertEmoji(applyTone(item.emoji)));
   const star=make('button','rim-emoji-star-v88',favorites.has(item.emoji)?'★':'☆');star.type='button';star.title=favorites.has(item.emoji)?'إزالة من المفضلة':'إضافة إلى المفضلة';star.classList.toggle('active',favorites.has(item.emoji));star.addEventListener('click',()=>{if(favorites.has(item.emoji))favorites.delete(item.emoji);else favorites.add(item.emoji);save('otla3li:emoji-favorites-v89',[...favorites]);renderEmoji();});
   cell.append(b,star);grid.append(cell);
  });
  if(!source.length)grid.append(make('p','rim-emoji-empty-v88','لا توجد نتائج. جرّب كلمة أخرى.'));
 }
 function renderStickers(){
  grid.replaceChildren();const q=normalize(search.value.trim());
  const rows=stickerData.filter(([emoji,label])=>!q||normalize(label).includes(q)||emoji.includes(q));
  rows.forEach(([emoji,label])=>{const b=make('button','rim-emoji-sticker-v88');b.type='button';b.append(make('span','',emoji),make('small','',label));b.addEventListener('click',()=>sendSticker(emoji));grid.append(b);});
  if(!rows.length)grid.append(make('p','rim-emoji-empty-v88','لا توجد ملصقات بهذه الكلمة.'));
 }
 function render(){if(activeTab==='emoji')renderEmoji();else if(activeTab==='stickers')renderStickers();}
 function open(tab){setOpen(true);setTab(tab||'emoji');if(tab!=='gif')search.focus({preventScroll:true});}
 window.rimToggleEmojiPickerV88=(tab)=>{if(picker.hidden)open(tab||'emoji');else setOpen(false);};
 Object.entries(tabButtons).forEach(([id,b])=>b.addEventListener('click',()=>setTab(id)));
 search.addEventListener('input',render);
 close.addEventListener('click',()=>setOpen(false));
 picker.addEventListener('click',event=>{if(event.target===picker)setOpen(false);});
 toneButtons.forEach(b=>b.addEventListener('click',()=>{tone=b.dataset.tone;toneButtons.forEach(x=>x.classList.toggle('active',x===b));renderEmoji();}));
 gifChoose.addEventListener('click',()=>{$('rimGifFileV50')?.click();});
 gifPanel.querySelector('.rim-emoji-gif-choose-v88')?.addEventListener('keydown',event=>{if(event.key==='Enter')$('rimGifFileV50')?.click();});
 document.addEventListener('click',event=>{
  const trigger=event.target?.closest?.('#rimStickerBtnV50,#rimGifBtnV50');
  if(!picker.hidden&&!picker.contains(event.target)&&!trigger)setOpen(false);
 },true);
 document.addEventListener('keydown',event=>{if(event.key==='Escape'&&!picker.hidden){event.preventDefault();setOpen(false);}});
 window.addEventListener('pagehide',()=>setOpen(false));
})();
