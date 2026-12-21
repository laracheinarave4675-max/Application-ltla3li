/* Otlaaly Library — live discovery and immersive in-app reader. */
(function(){
'use strict';
const $=id=>document.getElementById(id);
const state={page:1,query:'',language:'',discovery:false,loading:false,items:[],reader:null,readerUrl:null,readerLoadToken:0,readerLoadTimer:null,readerSettleTimer:null,localUrl:null,controller:null,requestId:0,debounceTimer:null,chromeTimer:null,previousScroll:0,languageCache:new Map()};
let ACTIVE_LIBRARY_USER='guest';
let discoveryObserver=null;
const STORAGE_KEY='rim_library_saved_v122';
const scopedStorageKey=()=>STORAGE_KEY+'_v126_'+ACTIVE_LIBRARY_USER;
function setLibraryUserScope(userId){ACTIVE_LIBRARY_USER=userId&&typeof userId==='string'?userId:'guest';try{const key='rim_library_saved_v122_migrated_v126';if(!localStorage.getItem(key)){const old=JSON.parse(localStorage.getItem(STORAGE_KEY)||'[]');if(Array.isArray(old)&&old.length&&!localStorage.getItem(scopedStorageKey()))localStorage.setItem(scopedStorageKey(),JSON.stringify(old.slice(0,200)));localStorage.setItem(key,'1')}}catch(_){}}
const IA_SEARCH='https://archive.org/advancedsearch.php';
const IA_ORIGIN='https://archive.org';
const escapeText=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function safeId(id){return typeof id==='string'&&/^[A-Za-z0-9._-]{1,120}$/.test(id)}
function languageCodes(values){
 const input=Array.isArray(values)?values:[values],codes=[],map={
  ara:'ar',ar:'ar',arabic:'ar',arabe:'ar','العربية':'ar','عربي':'ar',
  fre:'fr',fra:'fr',fr:'fr',french:'fr',francais:'fr','الفرنسية':'fr',
  eng:'en',en:'en',english:'en',anglais:'en','الانجليزية':'en'
 };
 for(const value of input){
  if(value===null||value===undefined||String(value).trim()==='')continue;
  for(const part of String(value).split(/[;,|]/).map(x=>x.trim()).filter(Boolean)){
   const raw=part.toLowerCase(),normalized=raw.normalize?raw.normalize('NFD').replace(/[\u0300-\u036f]/g,''):raw;
   const key=normalized.replace(/\s+/g,' ').trim();
   let code=map[key]||'';
   if(!code){const match=key.match(/^(ara|ar|fre|fra|fr|eng|en)(?:[-_][a-z]{2,4})?$/);if(match)code=map[match[1]]||''}
   if(!code)return null;
   codes.push(code);
  }
 }
 return codes.length?[...new Set(codes)]:null;
}
function exactLanguage(values,expected){
 const codes=languageCodes(values);
 if(!codes||!codes.length)return '';
 if(expected)return codes.every(code=>code===expected)?expected:'';
 return codes.length===1?codes[0]:'';
}
function hasLanguage(values,expected){
 const codes=languageCodes(values);
 return !!codes&&codes.includes(expected);
}
async function archiveItemHasLanguage(id,expected,signal){
 if(!safeId(id)||!expected)return false;
 const cacheKey=id+'|'+expected;
 if(state.languageCache.has(cacheKey))return state.languageCache.get(cacheKey);
 const pending=(async()=>{
  const response=await fetch(IA_ORIGIN+'/metadata/'+encodeURIComponent(id),{headers:{Accept:'application/json'},signal});
  if(!response.ok)return false;
  const data=await response.json();
  return !!(data&&data.metadata&&data.metadata.identifier===id&&exactLanguage(data.metadata.language,expected)===expected);
 })();
 state.languageCache.set(cacheKey,pending);
 try{return await pending}catch(error){state.languageCache.delete(cacheKey);if(error&&error.name==='AbortError')throw error;return false}
}
async function verifyArchiveItems(items,expected,signal){
 const source=Array.isArray(items)?items:[],accepted=[];
 let cursor=0;
 const workers=Array.from({length:Math.min(5,source.length)},async()=>{
  while(cursor<source.length){
   const index=cursor++,item=source[index];
   if(await archiveItemHasLanguage(item.id,expected,signal))accepted[index]=item;
  }
 });
 await Promise.all(workers);
 return accepted.filter(Boolean);
}
function normalize(doc){
 if(!doc||!safeId(doc.identifier))return null;
 const expected=state.language||readerLanguage();
 const language=exactLanguage(doc.language,expected);
 if(!language)return null;
 const title=String(doc.title||'بدون عنوان').slice(0,240);
 const creator=Array.isArray(doc.creator)?doc.creator.join('، '):String(doc.creator||'مؤلف غير معروف');
 return {id:doc.identifier,title,creator:creator.slice(0,180),language,year:String(doc.year||doc.publicdate||'').slice(0,12),mediatype:String(doc.mediatype||''),source:'Internet Archive'};
}
function readSaved(){try{const x=JSON.parse(localStorage.getItem(scopedStorageKey())||'[]');return Array.isArray(x)?x.filter(x=>x&&safeId(x.id)).slice(0,200):[]}catch(_){return[]}}
function saveSaved(items){try{localStorage.setItem(scopedStorageKey(),JSON.stringify(items.slice(0,200)));return true}catch(_){return false}}
function hydrateSaved(items){const safe=Array.isArray(items)?items.filter(x=>x&&safeId(x.id)).slice(0,200):[];saveSaved(safe);renderSaved();updateBookmark()}
function isSaved(id){return readSaved().some(x=>x.id===id)}
function status(message,kind){
 const el=$('rimLibraryStatus');if(!el)return;
 el.textContent=message;el.dataset.state=kind||'info';
}
function toggleSaved(book){const all=readSaved(),i=all.findIndex(x=>x.id===book.id);let saved=false;if(i>=0)all.splice(i,1);else{all.unshift({id:book.id,title:book.title,creator:book.creator,language:book.language});saved=true}if(!saveSaved(all))status('تعذر حفظ القائمة على هذا الجهاز.','error');renderSaved();updateBookmark();window.dispatchEvent(new CustomEvent('rimLibrarySavedChanged',{detail:{book,saved}}))}
function coverFor(book){
 const wrap=document.createElement('div');wrap.className='rim-library-cover';
 const fallback=document.createElement('span');fallback.className='rim-library-cover-fallback';fallback.textContent=(book.title||'ك').trim().slice(0,1)||'ك';
 const img=document.createElement('img');img.loading='lazy';img.alt='غلاف '+book.title;img.src=Number.isInteger(book.coverId)&&book.coverId>0?'https://covers.openlibrary.org/b/id/'+book.coverId+'-M.jpg':IA_ORIGIN+'/services/img/'+encodeURIComponent(book.id);
 img.onerror=()=>{img.remove();wrap.classList.add('is-placeholder')};
 wrap.append(fallback,img);return wrap;
}
function card(book){
 const el=document.createElement('article');el.className='rim-library-book';
 const cover=coverFor(book);
 const body=document.createElement('div');body.className='rim-library-book-body';
 const h=document.createElement('h4');h.textContent=book.title;
 const author=document.createElement('p');author.className='rim-library-book-author';author.textContent=book.creator;
 const meta=document.createElement('small');meta.className='rim-library-book-meta';meta.textContent=[({ar:'العربية',fr:'الفرنسية',en:'الإنجليزية'})[book.language]||'لغة غير محددة',book.year].filter(Boolean).join(' · ');
 const badge=document.createElement('span');badge.className='rim-library-availability';badge.textContent='الإتاحة تُحدّد عند الفتح';
 const actions=document.createElement('div');actions.className='rim-library-book-actions';
 const open=document.createElement('button');open.type='button';open.className='primary';open.textContent='فتح داخل اطلعلي';open.addEventListener('click',()=>openArchive(book));
 const save=document.createElement('button');save.type='button';save.className='ghost';save.textContent=isSaved(book.id)?'★ محفوظ':'☆ حفظ';save.setAttribute('aria-label',isSaved(book.id)?'إزالة من الكتب المحفوظة':'حفظ الكتاب');save.addEventListener('click',()=>toggleSaved(book));
 actions.append(open,save);body.append(h,author,meta,badge,actions);el.append(cover,body);return el;
}
function renderResults(items,append){
 const root=$('rimLibraryResults');if(!root)return;
 if(!append)root.replaceChildren();
 if(!items.length&&!append){
  const empty=document.createElement('div');empty.className='rim-library-empty';
  empty.innerHTML='<span class="rim-library-empty-icon" aria-hidden="true">⌕</span><strong>لا توجد نتائج مطابقة</strong><small>جرّب عنوانًا آخر أو غيّر لغة البحث.</small>';
  root.append(empty);return;
 }
 items.forEach(item=>root.append(card(item)));
}
function renderLoading(){
 const root=$('rimLibraryResults');if(!root)return;root.replaceChildren();
 for(let i=0;i<4;i++){const skeleton=document.createElement('div');skeleton.className='rim-library-skeleton';skeleton.innerHTML='<span></span><i></i><i></i><b></b>';root.append(skeleton)}
}
function renderSaved(){
 const root=$('rimLibrarySaved');if(!root)return;root.replaceChildren();
 const items=readSaved();
 if(!items.length){const empty=document.createElement('div');empty.className='rim-library-saved-empty';empty.textContent='كتبك التي تحفظها ستظهر هنا لتعود إليها بسهولة.';root.append(empty);return}
 items.forEach(item=>root.append(card({...item,source:'محفوظ'})));
}
function updateBookmark(){
 const b=$('rimLibraryBookmark');if(!b||!state.reader)return;
 b.textContent=isSaved(state.reader.id)?'★':'☆';
 b.setAttribute('aria-label',isSaved(state.reader.id)?'إزالة من المحفوظات':'حفظ الكتاب');
}
function setResultMeta(message){const el=$('rimLibraryResultMeta');if(el)el.textContent=message}
function readerLanguage(){
 let lang=window.rimLanguage;
 if(!lang){try{lang=localStorage.getItem('rim_language')}catch(_){}}
 if(!lang)lang=document.documentElement.lang||'ar';
 return String(lang).toLowerCase().startsWith('fr')?'fr':'ar';
}
function setReaderLoading(phase){
 const panel=$('rimLibraryReaderLoading');if(!panel)return;
 const title=$('rimLibraryReaderLoadingTitle'),detail=$('rimLibraryReaderLoadingDetail'),retry=$('rimLibraryReaderRetry');
 if(phase==='hidden'){
  panel.hidden=true;panel.dataset.phase='hidden';
  if(retry)retry.hidden=true;
  return;
 }
 const fr=readerLanguage()==='fr';
 const copy={
  loading:fr
   ?['Chargement du livre…','Préparation du lecteur et des premières pages. Cela peut prendre quelques instants.']
   :['جارٍ تحميل الكتاب…','نجهّز القارئ والصفحات الأولى. قد يستغرق ذلك لحظات.'],
  settling:fr
   ?['Le lecteur est ouvert','Nous préparons les premières pages…']
   :['تم فتح القارئ','ننتظر تجهيز الصفحات الأولى…'],
  timeout:fr
   ?['Le chargement prend plus de temps que prévu','La source répond lentement. Vous pouvez réessayer ou revenir à la bibliothèque.']
   :['يستغرق التحميل وقتًا أطول من المعتاد','يبدو أن مصدر الكتاب يستجيب ببطء. يمكنك إعادة المحاولة أو العودة إلى المكتبة.']
 }[phase]||['',''];
 panel.hidden=false;panel.dataset.phase=phase;panel.classList.toggle('is-error',phase==='timeout');
 if(title)title.textContent=copy[0];
 if(detail)detail.textContent=copy[1];
 if(retry){retry.hidden=phase!=='timeout';retry.textContent=fr?'Réessayer':'إعادة المحاولة';retry.setAttribute('aria-label',retry.textContent)}
}
function clearReaderLoadTimers(){
 if(state.readerLoadTimer){clearTimeout(state.readerLoadTimer);state.readerLoadTimer=null}
 if(state.readerSettleTimer){clearTimeout(state.readerSettleTimer);state.readerSettleTimer=null}
}
function retryReader(){if(!state.reader||!window.rimPdfReaderV146)return;clearReaderLoadTimers();setReaderLoading('loading');window.rimPdfReaderV146.retry()}
function cancelPendingSearch(){
 if(state.debounceTimer){clearTimeout(state.debounceTimer);state.debounceTimer=null}
 if(state.controller){state.controller.abort();state.controller=null}
 state.requestId++;state.loading=false;
 const button=$('rimLibrarySearchButton'),more=$('rimLibraryLoadMore');
 if(button)button.disabled=false;if(more)more.disabled=false;
}
function scheduleSearch(){
 if(state.debounceTimer)clearTimeout(state.debounceTimer);
 const query=$('rimLibrarySearchInput').value.trim();
 if(!query){
  cancelPendingSearch();state.discovery=true;search(true);return;
 }
 if(query.length<2){
  cancelPendingSearch();$('rimLibraryLoadMore').hidden=true;setResultMeta('اكتب حرفين على الأقل');
  status('اكتب حرفين على الأقل للبحث، أو امسح العبارة لاستكشاف الكتب.','info');
  $('rimLibraryResults').replaceChildren();return;
 }
 if(state.controller){state.controller.abort();state.controller=null}
 state.requestId++;state.loading=false;
 $('rimLibrarySearchButton').disabled=false;
 status('نبحث عن «'+query+'» عند اكتمال كتابة العبارة…','loading');
 setResultMeta('بحث مباشر');
 state.debounceTimer=setTimeout(()=>search(true),460);
}
async function search(reset){
 if(reset){
  if(state.debounceTimer){clearTimeout(state.debounceTimer);state.debounceTimer=null}
  if(state.controller){state.controller.abort();state.controller=null}
 }else if(state.loading)return;
 const q=$('rimLibrarySearchInput').value.trim();
 if(q.length<2&&!state.discovery){status('اكتب حرفين على الأقل للبحث.','info');return}
 if(reset){state.page=1;state.items=[];state.query=q;state.language=$('rimLibraryLanguage').value||readerLanguage();state.discovery=!q;$('rimLibraryLoadMore').hidden=true;renderLoading()}
 const requestId=++state.requestId,controller=new AbortController();state.controller=controller;
 state.loading=true;$('rimLibrarySearchButton').disabled=true;$('rimLibraryLoadMore').disabled=true;
 status('جارٍ البحث عن «'+state.query+'» في فهرس الكتب…','loading');setResultMeta('جارٍ تحميل النتائج');
 try{
  const params=new URLSearchParams();
  params.set('q',(state.discovery?'mediatype:texts':'('+state.query.replace(/[+\-!(){}\[\]^"~*?:\/\\]/g,' ') +') AND mediatype:texts'));
  if(state.language)params.set('q',params.get('q')+' AND language:'+({ar:'(ara OR ar OR Arabic)',fr:'(fre OR fra OR fr OR French)',en:'(eng OR en OR English)'}[state.language]));
  ['identifier','title','creator','language','year','publicdate','mediatype'].forEach(f=>params.append('fl[]',f));
  params.set('rows','20');params.set('page',String(state.page));params.set('output','json');params.set('sort[]','downloads desc');
  const response=await fetch(IA_SEARCH+'?'+params.toString(),{headers:{'Accept':'application/json'},signal:controller.signal});
  if(!response.ok)throw new Error('HTTP '+response.status);
  const data=await response.json();const docs=data?.response?.docs;
  if(!Array.isArray(docs))throw new Error('صيغة نتائج غير متوقعة');
  if(requestId!==state.requestId)return;
  let items=docs.map(normalize).filter(Boolean);
   items=await verifyArchiveItems(items,state.language||readerLanguage(),controller.signal);
   if(requestId!==state.requestId)return;
   // Open Library language:XX filters editions; the linked Archive item is checked independently.
   if(items.length<20&&!state.discovery){
    try{
     const expected=state.language||readerLanguage(),olCode=({ar:'ara',fr:'fre',en:'eng'})[expected]||'';
     const olParams=new URLSearchParams();olParams.set('q',state.query+(olCode?' AND language:'+olCode:''));olParams.set('fields','title,author_name,first_publish_year,language,ia,cover_i');olParams.set('limit','20');olParams.set('page',String(state.page));
     const olResponse=await fetch('https://openlibrary.org/search.json?'+olParams.toString(),{headers:{'Accept':'application/json'},signal:controller.signal});
     if(olResponse.ok){
      const olData=await olResponse.json(),seen=new Set(items.map(x=>x.id)),candidates=[];
      (Array.isArray(olData.docs)?olData.docs:[]).forEach(doc=>{
       if(!hasLanguage(doc.language,expected))return;
       const rawIds=Array.isArray(doc.ia)?doc.ia:[doc.ia];
       rawIds.slice(0,3).forEach(rawId=>{
        if(!safeId(rawId)||seen.has(rawId))return;
        candidates.push({id:rawId,title:String(doc.title||'بدون عنوان').slice(0,240),creator:Array.isArray(doc.author_name)?doc.author_name.slice(0,3).join('، ').slice(0,180):'مؤلف غير معروف',language:expected,year:String(doc.first_publish_year||'').slice(0,12),mediatype:'texts',source:'Open Library metadata',coverId:Number.isInteger(doc.cover_i)&&doc.cover_i>0?doc.cover_i:null});
       });
      });
      const verifiedOpenLibrary=await verifyArchiveItems(candidates,expected,controller.signal);
      verifiedOpenLibrary.forEach(item=>{if(!seen.has(item.id)){seen.add(item.id);items.push(item)}});
     }
    }catch(olError){if(olError&&olError.name==='AbortError')throw olError;console.info('[Library] Open Library discovery unavailable',olError)}
   }
   const strictItems=items.filter(item=>item.language===(state.language||readerLanguage()));
   state.items=reset?strictItems:state.items.concat(strictItems);renderResults(strictItems,!reset);
   const total=Number(data.response.numFound)||0;
  setResultMeta(strictItems.length.toLocaleString('ar')+' نتيجة في هذه الصفحة');
  status(strictItems.length?(state.discovery?'تصفح الكتب المتاحة باللغة المختارة. حمّل المزيد بالتمرير إلى أسفل.':'عُثر على '+strictItems.length.toLocaleString('ar')+' نتيجة باللغة المختارة.'):'لا توجد نتائج بهذه اللغة في هذه الصفحة. جرّب موضوعًا آخر.',strictItems.length?'success':'empty');
  $('rimLibraryLoadMore').hidden=docs.length<20;$('rimLibraryLoadMore').disabled=false;
 }catch(error){
  if(error&&error.name==='AbortError')return;
  if(requestId!==state.requestId)return;
  if(!reset)state.page=Math.max(1,state.page-1);
  renderResults([],false);status('تعذر الاتصال بفهرس الكتب الآن. تحقق من اتصالك ثم أعد المحاولة.','error');setResultMeta('لم تكتمل عملية البحث');
  console.warn('Library search failed',error);
 }finally{
  if(requestId===state.requestId){state.loading=false;state.controller=null;$('rimLibrarySearchButton').disabled=false;$('rimLibraryLoadMore').disabled=false;if(discoveryObserver&&!$('rimLibraryLoadMore').hidden){discoveryObserver.unobserve($('rimLibraryLoadMore'));discoveryObserver.observe($('rimLibraryLoadMore'));}}
 }
}

function setReaderChrome(visible){
 const reader=$('rimLibraryReader');if(!reader)return;
 reader.classList.toggle('rim-library-chrome-hidden',!visible);
 if(state.chromeTimer){clearTimeout(state.chromeTimer);state.chromeTimer=null}
 if(visible)state.chromeTimer=setTimeout(()=>setReaderChrome(false),2800);
}
function validEmbedUrl(){return null}
function readerActivity(){if(state.reader)setReaderChrome(true)}
function enterReader(book,kind,url){
 state.previousScroll=window.scrollY||0;state.reader={...book,kind};
 const reader=$('rimLibraryReader');$('rimLibraryCatalogView').hidden=true;reader.hidden=false;reader.dataset.kind=kind;
 $('rimLibraryReaderTitle').textContent=book.title||'كتاب';$('rimLibraryReaderAuthor').textContent=book.creator||'';
 $('rimLibraryProgress').textContent=kind==='local'?'ملف PDF خاص على هذا الجهاز.':kind==='offline'?'نسخة متاحة دون اتصال محفوظة على هذا الجهاز.':'قارئ PDF المدمج في اطلعلي.';
 $('rimLibraryBookmark').hidden=kind==='local';$('rimLibraryReaderReveal').hidden=false;
 const marker=$('rimLibraryAddBookmark'),offline=$('rimLibraryOfflineSave');if(marker)marker.hidden=kind!=='archive'&&kind!=='offline';if(offline)offline.hidden=kind!=='archive';
 startReaderDocument(kind,url);
 document.documentElement.classList.add('rim-library-reading');document.body.classList.add('rim-library-reading');
 window.scrollTo(0,0);setReaderChrome(true);updateBookmark();window.dispatchEvent(new CustomEvent('rimLibraryBookOpened',{detail:{book:{...book},kind}}));
}
function openArchive(book){
 if(!safeId(book&&book.id)){status('معرّف الكتاب غير صالح.','error');return}
 enterReader(book,'archive',null);
}
function startReaderDocument(kind,source){clearReaderLoadTimers();state.readerLoadToken++;state.readerUrl=null;if(!window.rimPdfReaderV146){setReaderLoading('timeout');return}setReaderLoading('loading');if(kind==='archive')window.rimPdfReaderV146.openArchive(state.reader);else window.rimPdfReaderV146.openBlob(state.reader,source,kind)}
function closeReader(){
 if(state.chromeTimer){clearTimeout(state.chromeTimer);state.chromeTimer=null}
 clearReaderLoadTimers();state.readerLoadToken++;setReaderLoading('hidden');
 if(window.rimPdfReaderV146)window.rimPdfReaderV146.close();
 $('rimLibraryReader').hidden=true;$('rimLibraryCatalogView').hidden=false;
 $('rimLibraryReader').classList.remove('rim-library-chrome-hidden');
 state.reader=null;
 document.documentElement.classList.remove('rim-library-reading');document.body.classList.remove('rim-library-reading');
 window.scrollTo(0,state.previousScroll||0);updateBookmark();
}
function openLocalPdf(p,i){
 try{
  const raw=atob(p.data.split(',')[1]||''),bytes=new Uint8Array(raw.length);
  for(let n=0;n<raw.length;n++)bytes[n]=raw.charCodeAt(n);
  if(state.localUrl){URL.revokeObjectURL(state.localUrl);state.localUrl=null}
  const blob=new Blob([bytes],{type:'application/pdf'});
  enterReader({id:'local-'+i,title:String(p.name||'ملف PDF'),creator:'ملفاتي'},'local',blob);
 }catch(error){status('تعذر فتح هذا الملف. قد يكون ملف PDF تالفًا.','error')}
}
function localPdfs(){
 let list=[];try{list=JSON.parse(localStorage.getItem('rim_pdfs')||'[]')}catch(_){}
 const root=$('pdfList');if(!root)return;root.replaceChildren();
 if(!Array.isArray(list)||!list.length){const empty=document.createElement('div');empty.className='rim-library-saved-empty';empty.textContent='لم تضف ملفات PDF شخصية بعد.';root.append(empty);return}
 list.forEach((p,i)=>{
  if(!p||typeof p.data!=='string'||!p.data.startsWith('data:application/pdf'))return;
  const row=document.createElement('div');row.className='rim-library-private-file';
  const details=document.createElement('div');details.className='rim-library-private-details';
  const name=document.createElement('strong');name.textContent=String(p.name||'ملف PDF').slice(0,160);
  const kind=document.createElement('small');kind.textContent='ملف محفوظ على هذا الجهاز';
  details.append(name,kind);
  const open=document.createElement('button');open.type='button';open.className='primary';open.textContent='قراءة';
  open.addEventListener('click',()=>openLocalPdf(p,i));
  row.append(details,open);root.append(row);
 });
}
function openOfflineBlob(book,blob){if(!(blob instanceof Blob)){status('النسخة غير متاحة دون اتصال.','error');return false}enterReader({...book},'offline',blob);return true}
function getState(){return state}
function bind(){
 $('rimLibrarySearchButton').addEventListener('click',()=>search(true));
 $('rimLibrarySearchInput').addEventListener('input',scheduleSearch);
 $('rimLibrarySearchInput').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();search(true)}});
 $('rimLibraryLanguage').value=readerLanguage();
 $('rimLibraryLanguage').addEventListener('change',()=>{state.discovery=!$('rimLibrarySearchInput').value.trim();search(true)});
 $('rimLibraryLoadMore').addEventListener('click',()=>{state.page++;search(false)});
 discoveryObserver=typeof IntersectionObserver==='function'?new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)&&state.discovery&&!state.loading&&!$('rimLibraryLoadMore').hidden){state.page++;search(false)}},{rootMargin:'500px 0px'}):null;if(discoveryObserver)discoveryObserver.observe($('rimLibraryLoadMore'));
 $('rimLibraryReaderBack').addEventListener('click',closeReader);
 $('rimLibraryReaderRetry').addEventListener('click',retryReader);
 $('rimLibraryReaderReveal').addEventListener('click',readerActivity);
 $('rimLibraryReader').addEventListener('pointermove',readerActivity,{passive:true});
 $('rimLibraryReader').addEventListener('pointerdown',readerActivity,{passive:true});
 document.addEventListener('keydown',e=>{if(!state.reader)return;if(e.key==='Escape'){e.preventDefault();closeReader()}else readerActivity()},true);
 $('rimLibraryBookmark').addEventListener('click',()=>{if(state.reader&&(state.reader.kind==='archive'||state.reader.kind==='offline'))toggleSaved(state.reader)});
 document.querySelectorAll('[data-library-query]').forEach(button=>button.addEventListener('click',()=>{
  const input=$('rimLibrarySearchInput');input.value=button.getAttribute('data-library-query')||'';search(true);
 }));
 localPdfs();
 const libraryTab=document.querySelector('[data-tab="library"]');if(libraryTab)libraryTab.addEventListener('click',()=>{if(!state.items.length&&!state.loading){state.discovery=true;search(true)}},{passive:true});
 const libraryMenuButton=document.getElementById('rimLibraryMenuButton'),libraryMenu=document.getElementById('rimLibraryMenuPanel'),libraryMenuClose=document.getElementById('rimLibraryMenuClose');
 if(libraryMenuButton&&libraryMenu){
  const selectShelf=id=>{
   const valid=['rimLibraryRecent','rimLibrarySaved','rimLibraryBookmarks','rimLibraryOffline'];
   const active=valid.includes(id)?id:'rimLibraryRecent';
   libraryMenu.dataset.activeShelf=active;
   libraryMenu.querySelectorAll('[data-library-shelf]').forEach(button=>{
    const selected=button.dataset.libraryShelf===active;
    button.classList.toggle('active',selected);button.setAttribute('aria-selected',String(selected));
   });
   libraryMenu.querySelectorAll('[data-library-shelf-view]').forEach(view=>{
    const selected=view.dataset.libraryShelfView===active;
    view.hidden=!selected;view.classList.toggle('active',selected);
   });
  };
  libraryMenuButton.addEventListener('click',()=>{
   libraryMenu.hidden=!libraryMenu.hidden;libraryMenuButton.setAttribute('aria-expanded',String(!libraryMenu.hidden));
   if(!libraryMenu.hidden)selectShelf(libraryMenu.dataset.activeShelf||'rimLibraryRecent');
  });
  if(libraryMenuClose)libraryMenuClose.addEventListener('click',()=>{
   libraryMenu.hidden=true;libraryMenuButton.setAttribute('aria-expanded','false');libraryMenuButton.focus();
  });
  document.addEventListener('pointerdown',event=>{
   if(!libraryMenu.hidden&&!libraryMenu.contains(event.target)&&!libraryMenuButton.contains(event.target)){
    libraryMenu.hidden=true;libraryMenuButton.setAttribute('aria-expanded','false');
   }
  });
  libraryMenu.querySelectorAll('[data-library-shelf]').forEach(button=>button.addEventListener('click',()=>{
   selectShelf(button.dataset.libraryShelf);
   const view=libraryMenu.querySelector('[data-library-shelf-view="'+button.dataset.libraryShelf+'"]');
   if(view)view.scrollIntoView({behavior:'smooth',block:'nearest'});
  }));
 }
 document.addEventListener('click',e=>{
  const tab=e.target&&e.target.closest?e.target.closest('[data-tab="library"]'):null;
  if(tab)queueMicrotask(localPdfs);
 });
 const file=$('pdfFile');if(file)file.addEventListener('change',()=>setTimeout(localPdfs,0));
 renderSaved();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',bind,{once:true});else bind();
window.rimLibraryV122={normalize,validEmbedUrl,safeId,readSaved,scheduleSearch,closeReader,retryReader,setReaderLoading,openArchive,toggleSaved,hydrateSaved,setLibraryUserScope,openOfflineBlob,getState,languageCodes,exactLanguage,hasLanguage};
window.rimLibraryV124=window.rimLibraryV122;
})();