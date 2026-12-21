/* Otlaaly Library Discovery v148 — curated shelves and true browse-on-open. */
(function(){
'use strict';
const $=id=>document.getElementById(id);
const API='https://archive.org/advancedsearch.php';
const LANG={
 ar:{query:'(ara OR ar OR Arabic)',label:'العربية'},
 fr:{query:'(fre OR fra OR fr OR French)',label:'Français'},
 en:{query:'(eng OR en OR English)',label:'English'}
};
const SEARCH_TERMS={
 popular:{ar:'كتب',fr:'livres',en:'books'},
 literature:{ar:'روايات',fr:'romans',en:'fiction'},
 history:{ar:'تاريخ',fr:'histoire',en:'history'},
 science:{ar:'علوم',fr:'sciences',en:'science'},
 ideas:{ar:'فلسفة',fr:'philosophie',en:'philosophy'},
 new:{ar:'كتب جديدة',fr:'nouveautés',en:'new books'},
 biography:{ar:'سيرة',fr:'biographie',en:'biography'},
 poetry:{ar:'شعر',fr:'poésie',en:'poetry'}
};
const shelves=[
 {id:'popular',title:'الأكثر رواجاً',subtitle:'كتب يكثر الوصول إليها في فهرس الكتب',topic:'',sort:'downloads desc',rows:10},
 {id:'literature',title:'الأدب والروايات',subtitle:'روايات وأعمال أدبية من عصور مختلفة',topic:'(subject:fiction OR subject:literature OR subject:novel OR subject:poetry)',sort:'downloads desc',rows:10},
 {id:'history',title:'التاريخ والحضارات',subtitle:'تاريخ الشعوب والسير والحضارات',topic:'(subject:history OR subject:biography OR subject:civilization)',sort:'downloads desc',rows:10},
 {id:'science',title:'العلوم والمعرفة',subtitle:'علوم وطبيعة وتقنية وتعليم',topic:'(subject:science OR subject:technology OR subject:mathematics OR subject:education)',sort:'downloads desc',rows:10},
 {id:'ideas',title:'الفلسفة والأفكار',subtitle:'الفكر وعلم النفس والمجتمع',topic:'(subject:philosophy OR subject:psychology OR subject:sociology)',sort:'downloads desc',rows:10},
 {id:'new',title:'إضافات حديثة إلى الفهرس',subtitle:'عناوين أضيفت حديثاً إلى مجموعة الكتب',topic:'',sort:'publicdate desc',rows:10}
];
const state={started:false,mode:'browse',controllers:new Map(),shelfLoaded:new Set(),shelfLoading:new Set(),allPage:1,allLoading:false,allHasMore:true,allIds:new Set(),allCacheBooks:new Map(),allCacheRead:false,books:new Map(),metadata:new Map(),observer:null,shelfObserver:null,cacheDbPromise:null,cacheWrites:0,cacheReads:0,startupWarmup:false};

const CACHE_DB='otlaaly-library-discovery-v153';
const CACHE_STORE='entries';
const CACHE_TTL=12*60*60*1000;
function cacheLanguage(){return selectedLanguage()||'multi'}
function cacheKey(kind,id){return kind+'|'+cacheLanguage()+'|'+String(id||'default')}
function openCacheDb(){
 if(!('indexedDB'in window))return Promise.resolve(null);
 if(state.cacheDbPromise)return state.cacheDbPromise;
 state.cacheDbPromise=new Promise(resolve=>{
  let settled=false;
  const done=db=>{if(settled)return;settled=true;resolve(db||null)};
  try{
   const request=window.indexedDB.open(CACHE_DB,1);
   request.onupgradeneeded=()=>{const db=request.result;if(!db.objectStoreNames.contains(CACHE_STORE))db.createObjectStore(CACHE_STORE,{keyPath:'key'})};
   request.onsuccess=()=>{const db=request.result;db.onversionchange=()=>db.close();done(db)};
   request.onerror=()=>done(null);
   request.onblocked=()=>done(null);
  }catch(_){done(null)}
 });
 return state.cacheDbPromise;
}
async function readCache(key){
 const db=await openCacheDb();if(!db)return null;
 return new Promise(resolve=>{
  let settled=false;const done=value=>{if(settled)return;settled=true;resolve(value||null)};
  try{
   const tx=db.transaction(CACHE_STORE,'readonly'),request=tx.objectStore(CACHE_STORE).get(key);
   request.onsuccess=()=>{state.cacheReads++;done(request.result||null)};
   request.onerror=()=>done(null);tx.onerror=()=>done(null);tx.onabort=()=>done(null);
  }catch(_){done(null)}
 });
}
async function writeCache(record){
 const db=await openCacheDb();if(!db)return false;
 return new Promise(resolve=>{
  let settled=false;const done=ok=>{if(settled)return;settled=true;if(ok)state.cacheWrites++;resolve(!!ok)};
  try{
   const tx=db.transaction(CACHE_STORE,'readwrite');
   tx.objectStore(CACHE_STORE).put(record);
   tx.oncomplete=()=>done(true);tx.onerror=()=>done(false);tx.onabort=()=>done(false);
  }catch(_){done(false)}
 });
}
function cacheIsFresh(record){return !!record&&Number.isFinite(Number(record.updatedAt))&&(Date.now()-Number(record.updatedAt))<CACHE_TTL}
function validCachedBooks(books,language){
 return (Array.isArray(books)?books:[]).filter(book=>
  book&&typeof book.id==='string'&&validTitle(book.title,book.id)&&
  typeof book.coverUrl==='string'&&book.coverUrl.startsWith('https://archive.org/services/img/')&&
  ['ar','fr','en'].includes(book.language)&&(!language||language==='multi'||book.language===language)
 );
}
function scheduleIdle(task,timeout){
 const wait=Number.isFinite(timeout)?timeout:2500;
 if(typeof window.requestIdleCallback==='function'){window.requestIdleCallback(()=>task(),{timeout:wait});return}
 window.setTimeout(task,Math.min(wait,1800));
}
function canPrefetchAtStartup(){
 const connection=navigator.connection||navigator.mozConnection||navigator.webkitConnection;
 if(connection&&(connection.saveData||/^(slow-2g|2g)$/.test(connection.effectiveType||'')))return false;
 return true;
}
function selectedLanguage(){const value=$('rimLibraryLanguage')?.value||'';return LANG[value]?value:''}
function languageCodes(values){
 const input=Array.isArray(values)?values:[values],codes=[];
 const map={
  ara:'ar',ar:'ar',arabic:'ar',arabe:'ar','العربية':'ar','عربي':'ar',
  fre:'fr',fra:'fr',fr:'fr',french:'fr',francais:'fr','الفرنسية':'fr',
  eng:'en',en:'en',english:'en',anglais:'en','الانجليزية':'en'
 };
 for(const value of input){
  if(value===null||value===undefined||String(value).trim()==='')continue;
  const parts=String(value).split(/[;,|]/).map(x=>x.trim()).filter(Boolean);
  for(const part of parts){
   const raw=part.toLowerCase(),normalized=raw.normalize?raw.normalize('NFD').replace(/[\u0300-\u036f]/g,''):raw;
   const key=normalized.replace(/\s+/g,' ').trim();
   let code=map[key]||'';
   if(!code){
    const match=key.match(/^(ara|ar|fre|fra|fr|eng|en)(?:[-_][a-z]{2,4})?$/);
    if(match)code=map[match[1]]||'';
   }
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
function cleanText(value){
 const item=Array.isArray(value)?value.find(x=>typeof x==='string'&&x.trim()):value;
 return typeof item==='string'?item.replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim():'';
}
function validTitle(title,id){
 const value=cleanText(title);
 if(value.length<3||value.length>220)return false;
 if(value.toLowerCase()===String(id||'').toLowerCase())return false;
 if(/^[a-z0-9._-]{9,}$/i.test(value))return false;
 if(/^(untitled|unknown title|no title|بدون عنوان|غير معروف|n\/?a)$/i.test(value))return false;
 return true;
}
function normalizeBook(doc){
 if(!doc||typeof doc.identifier!=='string'||!/^[A-Za-z0-9._-]{1,120}$/.test(doc.identifier))return null;
 const wanted=selectedLanguage();
 const language=exactLanguage(doc.language,wanted);
 if(!language)return null;
 const title=cleanText(doc.title);
 if(!validTitle(title,doc.identifier))return null;
 const creator=Array.isArray(doc.creator)?doc.creator.filter(Boolean).slice(0,3).join('، '):String(doc.creator||'');
 return {
  id:doc.identifier,
  title:title.slice(0,220),
  creator:cleanText(creator).slice(0,150)||'مؤلف غير معروف',
  language,
  year:String(doc.year||doc.publicdate||'').slice(0,10),
  mediatype:String(doc.mediatype||'texts'),
  coverUrl:'',
  source:'Internet Archive'
 };
}
async function metadataFor(id,signal){
 if(state.metadata.has(id))return state.metadata.get(id);
 const task=(async()=>{
  const response=await fetch('https://archive.org/metadata/'+encodeURIComponent(id),{headers:{Accept:'application/json'},signal});
  if(!response.ok)throw new Error('Book metadata '+response.status);
  const data=await response.json();
  if(!data||!data.metadata||data.metadata.identifier!==id||!Array.isArray(data.files))return null;
  return data;
 })();
 state.metadata.set(id,task);
 try{return await task}catch(error){state.metadata.delete(id);throw error}
}
async function verifyBook(book,signal){
 try{
  const data=await metadataFor(book.id,signal);
  if(!data)return null;
  const metadata=data.metadata||{};
  const title=cleanText(metadata.title)||book.title;
  if(!validTitle(title,book.id))return null;
  const thumb=(data.files||[]).find(file=>file&&/^__ia_thumb\.(?:jpe?g|png|webp)$/i.test(String(file.name||''))&&(!Number(file.size)||Number(file.size)>=700));
  if(!thumb)return null;
  const creator=cleanText(metadata.creator)||book.creator;
  const language=exactLanguage(metadata.language,selectedLanguage()||book.language);
  if(!language||language!==book.language)return null;
  if(selectedLanguage()&&language!==selectedLanguage())return null;
  return {...book,title:title.slice(0,220),creator:creator.slice(0,150)||'مؤلف غير معروف',language,coverUrl:'https://archive.org/services/img/'+encodeURIComponent(book.id),coverFile:thumb.name};
 }catch(error){if(error&&error.name==='AbortError')throw error;return null}
}
async function verifyBooks(books,signal,limit,requiredCount){
 const source=Array.isArray(books)?books:[],accepted=[];
 let cursor=0,acceptedCount=0;
 const target=Math.max(1,Number(requiredCount)||6);
 const workers=Array.from({length:Math.min(limit||6,source.length)},async()=>{
  while(cursor<source.length&&acceptedCount<target){
   const index=cursor++,verified=await verifyBook(source[index],signal);
   if(verified){accepted[index]=verified;acceptedCount++}
  }
 });
 await Promise.all(workers);
 return accepted.filter(Boolean);
}

function paramsFor(topic,page,rows,sort){
 const p=new URLSearchParams();
 const bits=['mediatype:texts','title:[* TO *]','imagecount:[1 TO *]'];
 const language=LANG[selectedLanguage()];
 if(language)bits.push('language:'+language.query);
 if(topic)bits.push(topic);
 p.set('q',bits.join(' AND '));
 ['identifier','title','creator','language','year','publicdate','mediatype','downloads','imagecount'].forEach(field=>p.append('fl[]',field));
 p.set('rows',String(rows));p.set('page',String(page));p.set('output','json');p.append('sort[]',sort);
 return p;
}
async function requestBooks(topic,page,rows,sort,signal){
 const response=await fetch(API+'?'+paramsFor(topic,page,rows,sort).toString(),{headers:{Accept:'application/json'},signal});
 if(!response.ok)throw new Error('Archive search '+response.status);
 const data=await response.json();
 const docs=data?.response?.docs;
 if(!Array.isArray(docs))throw new Error('Archive returned an invalid book list');
 return {books:docs.map(normalizeBook).filter(Boolean),rawCount:docs.length,total:Number(data.response.numFound)||0};
}
function card(book){
 const article=document.createElement('article');article.className='rl148-book-card';
 const cover=document.createElement('div');cover.className='rl148-cover';
 const img=document.createElement('img');img.loading='lazy';img.decoding='async';img.alt='غلاف '+book.title;img.src=book.coverUrl;
 img.addEventListener('error',()=>{state.books.delete(book.id);article.remove()},{once:true});
 cover.append(img);
 const body=document.createElement('div');body.className='rl148-book-copy';
 const title=document.createElement('h4');title.textContent=book.title;
 const author=document.createElement('p');author.textContent=book.creator;
 const meta=document.createElement('small');meta.textContent=[LANG[book.language]?.label||'لغة غير محددة',book.year].filter(Boolean).join(' · ');
 const actions=document.createElement('div');actions.className='rl148-book-actions';
 const open=document.createElement('button');open.type='button';open.className='rl148-open';open.textContent='قراءة';
 open.addEventListener('click',()=>window.rimLibraryV122?.openArchive(book));
 const save=document.createElement('button');save.type='button';save.className='rl148-save';save.textContent='☆';
 save.title='حفظ في رفوفي';save.setAttribute('aria-label','حفظ الكتاب في رفوفي');
 save.addEventListener('click',()=>{window.rimLibraryV122?.toggleSaved(book);save.textContent='★';save.classList.add('is-saved')});
 actions.append(open,save);body.append(title,author,meta,actions);article.append(cover,body);
 state.books.set(book.id,book);return article;
}
function renderBooks(target,books,append){
 if(!target)return;if(!append)target.replaceChildren();
 books.forEach(book=>target.append(card(book)));
}
function loadingCards(target){
 if(!target)return;
 target.replaceChildren();
 const note=document.createElement('div');note.className='rl148-loading-note';note.textContent='ننتقي كتباً لها عناوين وأغلفة حقيقية…';target.append(note);
}
function sectionMarkup(item){
 return '<section class="rl148-shelf" id="rl148Shelf-'+item.id+'" data-rl148-shelf="'+item.id+'">'+
  '<div class="rl148-section-head"><div><h3>'+item.title+'</h3><p>'+item.subtitle+'</p></div><button type="button" data-rl148-search-key="'+item.id+'">اكتشف</button></div>'+
  '<div class="rl148-rail" id="rl148Rail-'+item.id+'"><div class="rl148-loading-note">نجهّز هذا الرف…</div></div></section>';
}
function buildHome(host,searchWrap){
 if($('rimLibraryExploreHomeV148'))return;
 const home=document.createElement('div');home.id='rimLibraryExploreHomeV148';home.className='rl148-home';
 home.innerHTML=
  '<section class="rl148-hero">'+
   '<div class="rl148-hero-copy"><span class="rl148-kicker">مكتبة اطلعلي · اكتشف واقرأ</span><h2>كل كتاب يفتح لك عالماً جديداً</h2><p>تصفّح رفوفاً متنوعة، اكتشف عناوين جديدة، وافتح الكتب المتاحة داخل اطلعلي.</p><button type="button" data-rl148-scroll="#rl148AllBooks">ابدأ الاستكشاف <span aria-hidden="true">←</span></button></div>'+
   '<div class="rl148-hero-art" aria-hidden="true"><i class="rl148-book-one"></i><i class="rl148-book-two"></i><i class="rl148-book-three"></i><span>اقرأ<br>واكتشف</span></div>'+
  '</section>'+
  '<nav class="rl148-category-nav" aria-label="موضوعات المكتبة">'+
   '<button class="active" type="button" data-rl148-search-key="all">الكل</button>'+
   '<button type="button" data-rl148-search-key="literature">روايات وأدب</button>'+
   '<button type="button" data-rl148-search-key="history">تاريخ</button>'+
   '<button type="button" data-rl148-search-key="ideas">فلسفة</button>'+
   '<button type="button" data-rl148-search-key="science">علوم</button>'+
   '<button type="button" data-rl148-search-key="biography">سير وشخصيات</button>'+
   '<button type="button" data-rl148-search-key="poetry">شعر</button>'+
  '</nav>'+
  '<div class="rl148-editorial"><span>دليلك إلى المعرفة</span><strong>من الروايات الخالدة إلى أحدث ما أضيف للفهرس</strong><small>رفوف متنوعة تتجدد مع كل زيارة.</small></div>'+
  shelves.map(sectionMarkup).join('')+
  '<section class="rl148-all-books" id="rl148AllBooks"><div class="rl148-section-head"><div><h3>واصل الاكتشاف</h3><p>مجموعة واسعة من العناوين من فهرس الكتب</p></div><span class="rl148-live-mark">تصفح متواصل</span></div><div class="rl148-all-grid" id="rl148AllGrid"></div><div id="rl148AllSentinel" class="rl148-sentinel" aria-live="polite">جارٍ تجهيز المزيد من الكتب…</div></section>';
 const resultHeading=$('rimLibraryResultMeta')?.closest('.rim-library-section-head');
 const resultList=$('rimLibraryResults');const loadMore=$('rimLibraryLoadMore');
 if(resultHeading&&resultList&&loadMore){
  const results=document.createElement('section');results.id='rimLibraryLiveSearchV148';results.className='rl148-live-search';results.hidden=true;
  const originalParent=resultHeading.parentNode;
  if(!originalParent)throw new Error('Library result heading is detached');
  originalParent.insertBefore(results,resultHeading);
  results.append(resultHeading,resultList,loadMore);
  searchWrap=results;
 }
 const discovery=$('rimLibraryStatus')?.closest('.rim-library-discovery');
 if(discovery)discovery.after(home);else host.prepend(home);
 state.searchWrap=searchWrap||$('rimLibraryLiveSearchV148');
 bindHomeEvents(home);
 observeShelves(home);
}
function showMode(){
 const input=$('rimLibrarySearchInput'),query=input?.value.trim()||'';
 const searching=query.length>=2;
 state.mode=searching?'search':'browse';
 const home=$('rimLibraryExploreHomeV148'),results=$('rimLibraryLiveSearchV148');
 if(home)home.hidden=searching;
 if(results)results.hidden=!searching;
 const status=$('rimLibraryStatus');
 if(status&&!searching)status.textContent='استكشف رفوف المكتبة، واختر موضوعاً أو اكتب عنواناً للبحث.';
 if(!searching&&state.started)loadAllIfNeeded();
}
function searchFor(key){
 const input=$('rimLibrarySearchInput');if(!input)return;
 const language=selectedLanguage()||(window.rimLanguage==='fr'?'fr':window.rimLanguage==='en'?'en':'ar');
 const query=Object.prototype.hasOwnProperty.call(SEARCH_TERMS,key)?(SEARCH_TERMS[key][language]||SEARCH_TERMS[key].en||''):String(key||'');
 input.value=query;showMode();window.rimLibraryV122?.scheduleSearch();
}
function bindHomeEvents(home){
 home.addEventListener('click',event=>{
  const search=event.target.closest('[data-rl148-search-key]');
  if(search){searchFor(search.getAttribute('data-rl148-search-key')||'');return}
  const jump=event.target.closest('[data-rl148-scroll]');
  if(jump){document.querySelector(jump.getAttribute('data-rl148-scroll'))?.scrollIntoView({behavior:'smooth',block:'start'});return}
 });
 const select=$('rimLibraryLanguage');
 if(select)select.addEventListener('change',()=>refreshBrowse());
}
function observeShelves(home){
 if(typeof IntersectionObserver==='undefined'){
  shelves.slice(2).forEach(s=>loadShelf(s));loadAllIfNeeded();return;
 }
 state.shelfObserver=new IntersectionObserver(entries=>{
  entries.forEach(entry=>{if(!entry.isIntersecting)return;const id=entry.target.getAttribute('data-rl148-shelf'),item=shelves.find(s=>s.id===id);if(item)loadShelf(item);state.shelfObserver.unobserve(entry.target)});
 },{rootMargin:'520px 0px'});
 shelves.forEach(item=>{const node=$('rl148Shelf-'+item.id);if(node)state.shelfObserver.observe(node)});
 state.observer=new IntersectionObserver(entries=>{
  if(entries.some(e=>e.isIntersecting))loadAllIfNeeded();
 },{rootMargin:'650px 0px'});
 const sentinel=$('rl148AllSentinel');if(sentinel)state.observer.observe(sentinel);
}
async function loadShelf(item,force){
 if(state.shelfLoading.has(item.id)||(!force&&state.shelfLoaded.has(item.id)))return;
 state.shelfLoading.add(item.id);
 const root=$('rl148Rail-'+item.id);if(!root){state.shelfLoading.delete(item.id);return}
 const language=selectedLanguage(),key=cacheKey('shelf',item.id);
 const controller=new AbortController();state.controllers.set(item.id,controller);
 try{
  const cached=await readCache(key);
  const cachedBooks=validCachedBooks(cached?.books,language);
  if(cachedBooks.length)renderBooks(root,cachedBooks.slice(0,8),false);
  else loadingCards(root);
  if(cachedBooks.length&&cacheIsFresh(cached)&&!force){
   state.shelfLoaded.add(item.id);
   return;
  }
  let collected=[],page=1,rawCount=0;
  while(page<=4&&collected.length<6){
   const result=await requestBooks(item.topic,page,24,item.sort,controller.signal);rawCount=result.rawCount;
   const verified=await verifyBooks(result.books,controller.signal,6,6-collected.length);
   verified.forEach(book=>{if(!collected.some(x=>x.id===book.id))collected.push(book)});
   if(rawCount<24)break;
   page++;
  }
  const finalBooks=collected.slice(0,8);
  if(finalBooks.length){
   renderBooks(root,finalBooks,false);
   await writeCache({key,kind:'shelf',shelfId:item.id,language:language||'multi',books:finalBooks,updatedAt:Date.now()});
  }else if(!cachedBooks.length){
   root.innerHTML='<div class="rl148-empty-shelf">لم نعثر بعد على كتب لهذا الرف بأغلفة موثّقة. <button type="button" data-rl148-retry="'+item.id+'">إعادة المحاولة</button></div>';
  }
  state.shelfLoaded.add(item.id);
 }catch(error){
  if(error?.name!=='AbortError'&&!root.children.length)root.innerHTML='<div class="rl148-empty-shelf">تعذّر تحميل هذا الرف. <button type="button" data-rl148-retry="'+item.id+'">إعادة المحاولة</button></div>';
 }finally{state.shelfLoading.delete(item.id);state.controllers.delete(item.id)}
}

async function loadAllIfNeeded(force){
 if(state.allLoading||(!force&&state.allPage>1&&!state.allHasMore))return;
 state.allLoading=true;
 const root=$('rl148AllGrid'),sentinel=$('rl148AllSentinel');if(!root){state.allLoading=false;return}
 if(sentinel){sentinel.classList.add('is-loading');sentinel.textContent='نبحث عن كتب بعناوين وأغلفة موثّقة…'}
 const controller=new AbortController();state.controllers.set('all',controller);
 let page=state.allPage,scanned=0,added=0,rawCount=0;
 try{
  if(!state.allCacheRead){
   state.allCacheRead=true;
   const cached=await readCache(cacheKey('all','catalogue'));
   const cachedBooks=validCachedBooks(cached?.books,selectedLanguage());
   if(cachedBooks.length){
    cachedBooks.forEach(book=>{state.allIds.add(book.id);state.allCacheBooks.set(book.id,book)});
    renderBooks(root,cachedBooks,false);
    state.allHasMore=cached.hasMore!==false;
    state.allPage=cacheIsFresh(cached)?Math.max(1,Number(cached.nextPage)||1):1;
    page=state.allPage;
   }
  }
  while(scanned<2&&added<10){
   const result=await requestBooks('',page,30,'downloads desc',controller.signal);rawCount=result.rawCount;
   const fresh=result.books.filter(book=>!state.allIds.has(book.id));
   const verified=await verifyBooks(fresh,controller.signal,6,Math.max(1,Math.min(8,10-added)));
   const unique=verified.filter(book=>!state.allIds.has(book.id));
   unique.forEach(book=>{state.allIds.add(book.id);state.allCacheBooks.set(book.id,book)});
   renderBooks(root,unique,true);added+=unique.length;
   scanned++;page++;
   if(rawCount<30){state.allHasMore=false;break}
  }
  state.allPage=page;
  if(state.allCacheBooks.size){
   const books=[...state.allCacheBooks.values()].slice(-60);
   await writeCache({key:cacheKey('all','catalogue'),kind:'all',language:cacheLanguage(),books,nextPage:page,hasMore:state.allHasMore,updatedAt:Date.now()});
  }
  if(added===0&&root.children.length===0)root.innerHTML='<div class="rl148-empty-shelf">لم نعثر في هذه الدفعة على كتب ذات عنوان وغلاف موثّق. سنحاول في الدفعة التالية.</div>';
  if(sentinel){
   sentinel.classList.remove('is-loading');
   if(state.allHasMore)sentinel.textContent=added?'اكتُشفت كتب جديدة، وستُحمّل دفعات أخرى تلقائياً.':'لم تظهر عناوين مناسبة في هذه الدفعة. سنحاول مجدداً.';
   else sentinel.textContent='وصلت إلى نهاية العناوين المتاحة حالياً.';
  }
 }catch(error){
  if(error?.name!=='AbortError'){
   if(root.children.length===0)root.innerHTML='<div class="rl148-empty-shelf">تعذّر تحميل الكتب الآن.</div>';
   if(sentinel){sentinel.classList.remove('is-loading');sentinel.innerHTML='تعذّر تحميل الدفعة. <button type="button" data-rl148-more>إعادة المحاولة</button>';}
  }
 }finally{state.allLoading=false;state.controllers.delete('all')}
}

function refreshBrowse(){
 state.controllers.forEach(c=>c.abort());state.controllers.clear();
 state.shelfLoaded.clear();state.shelfLoading.clear();state.allPage=1;state.allLoading=false;state.allHasMore=true;state.allIds.clear();state.allCacheBooks.clear();state.allCacheRead=false;state.metadata.clear();
 $('rl148AllGrid')?.replaceChildren();
 const sentinel=$('rl148AllSentinel');if(sentinel){sentinel.classList.remove('is-loading');sentinel.textContent='نبحث عن كتب باللغة المختارة…'}
 shelves.forEach(item=>loadShelf(item,true));loadAllIfNeeded(true);
}
function startBrowse(){
 const host=$('rimLibraryCatalogView');if(!host||!$('rimLibrarySearchInput'))return;
 buildHome(host);
 showMode();
 if(state.started)return;
 state.started=true;
 const priority=['popular','literature','history','science','ideas','new'];
 let cursor=0;
 const nextShelf=()=>{
  if(cursor>=priority.length)return;
  const item=shelves.find(s=>s.id===priority[cursor++]);if(!item){scheduleIdle(nextShelf,500);return}
  Promise.resolve(loadShelf(item)).finally(()=>{
   if(cursor===1)scheduleIdle(()=>loadAllIfNeeded(),900);
   if(cursor<priority.length)scheduleIdle(nextShelf,cursor<3?650:1500);
  });
 };
 nextShelf();
 if(state.allCacheRead===false){
  scheduleIdle(()=>{if(!state.allLoading)loadAllIfNeeded()},2500);
 }
}
function scheduleStartupWarmup(){
 if(state.startupWarmup)return;
 state.startupWarmup=true;
 const launch=()=>{
  scheduleIdle(()=>{
   if(document.hidden||!canPrefetchAtStartup())return;
   startBrowse();
  },5000);
 };
 if(document.readyState==='complete')window.setTimeout(launch,1100);
 else window.addEventListener('load',()=>window.setTimeout(launch,1100),{once:true});
 document.addEventListener('visibilitychange',()=>{
  if(!document.hidden&&!state.started&&canPrefetchAtStartup())scheduleIdle(startBrowse,1800);
 });
}

function bindGlobal(){
 const input=$('rimLibrarySearchInput');
 if(input)input.addEventListener('input',showMode);
 const searchBtn=$('rimLibrarySearchButton');if(searchBtn)searchBtn.addEventListener('click',showMode);
 document.addEventListener('click',event=>{
  const tab=event.target?.closest?.('[data-tab="library"]');
  if(tab)queueMicrotask(()=>{if($('library')?.classList.contains('active'))startBrowse()});
  const retry=event.target?.closest?.('[data-rl148-retry]');
  if(retry){const item=shelves.find(s=>s.id===retry.getAttribute('data-rl148-retry'));if(item)loadShelf(item,true)}
  if(event.target?.closest?.('[data-rl148-more]'))loadAllIfNeeded(true);
 });
}
function init(){bindGlobal();scheduleStartupWarmup()}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
window.rimLibraryDiscoveryV153={startBrowse,refreshBrowse,getState:()=>({...state,controllers:undefined,observer:undefined,shelfObserver:undefined,cacheDbPromise:undefined,metadata:undefined,allCacheBooks:undefined})};
})();