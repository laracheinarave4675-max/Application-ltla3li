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
const state={started:false,mode:'browse',controllers:new Map(),shelfLoaded:new Set(),shelfLoading:new Set(),allPage:1,allLoading:false,allHasMore:true,allIds:new Set(),books:new Map(),observer:null,shelfObserver:null};
function selectedLanguage(){const value=$('rimLibraryLanguage')?.value||'';return LANG[value]?value:''}
function langOf(values){
 const list=Array.isArray(values)?values:[values];
 for(const value of list){
  const raw=String(value||'').trim().toLowerCase();
  const normalized=raw.normalize?raw.normalize('NFD').replace(/[\u0300-\u036f]/g,''):raw;
  const code=({
   ara:'ar',ar:'ar',arabic:'ar',arabe:'ar','العربية':'ar','عربي':'ar',
   fre:'fr',fra:'fr',fr:'fr',french:'fr',francais:'fr','الفرنسية':'fr',
   eng:'en',en:'en',english:'en','الانجليزية':'en','الإنجليزية':'en'
  })[normalized];
  if(code)return code;
 }
 return '';
}
function normalizeBook(doc){
 if(!doc||typeof doc.identifier!=='string'||!/^[A-Za-z0-9._-]{1,120}$/.test(doc.identifier))return null;
 const language=langOf(doc.language);
 const wanted=selectedLanguage();
 if(wanted&&language!==wanted)return null;
 const creator=Array.isArray(doc.creator)?doc.creator.filter(Boolean).slice(0,3).join('، '):String(doc.creator||'');
 return {
  id:doc.identifier,
  title:String(doc.title||'بدون عنوان').slice(0,220),
  creator:creator.slice(0,150)||'مؤلف غير معروف',
  language,
  year:String(doc.year||doc.publicdate||'').slice(0,10),
  mediatype:String(doc.mediatype||'texts'),
  source:'Internet Archive'
 };
}
function paramsFor(topic,page,rows,sort){
 const p=new URLSearchParams();
 const bits=['mediatype:texts'];
 const language=LANG[selectedLanguage()];
 if(language)bits.push('language:'+language.query);
 if(topic)bits.push(topic);
 p.set('q',bits.join(' AND '));
 ['identifier','title','creator','language','year','publicdate','mediatype','downloads'].forEach(field=>p.append('fl[]',field));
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
 const img=document.createElement('img');img.loading='lazy';img.decoding='async';img.alt='غلاف '+book.title;img.src='https://archive.org/services/img/'+encodeURIComponent(book.id);
 const fallback=document.createElement('span');fallback.className='rl148-cover-fallback';fallback.textContent=(book.title||'ك').trim().slice(0,1)||'ك';
 img.addEventListener('error',()=>{img.hidden=true;cover.classList.add('is-fallback')},{once:true});
 cover.append(img,fallback);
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
function loadingCards(target,count){
 if(!target)return;target.replaceChildren();
 for(let i=0;i<count;i++){const item=document.createElement('div');item.className='rl148-skeleton';item.innerHTML='<span></span><i></i><i></i>';target.append(item)}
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
 if(select)select.addEventListener('change',()=>{if(state.mode==='browse')refreshBrowse()});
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
 const root=$('rl148Rail-'+item.id);if(!root)return;
 loadingCards(root,4);
 const controller=new AbortController();state.controllers.set(item.id,controller);
 try{
  let result=await requestBooks(item.topic,1,item.rows,item.sort,controller.signal);
  let books=result.books;
  if(!books.length&&item.topic){
   result=await requestBooks('',1,36,'downloads desc',controller.signal);books=result.books.slice(0,8);
  }
  renderBooks(root,books,false);
  if(!books.length){root.innerHTML='<div class="rl148-empty-shelf">لم تصل نتائج لهذا الرف بعد. جرّب موضوعاً آخر أو أعد المحاولة.</div>'}
  state.shelfLoaded.add(item.id);
 }catch(error){
  if(error?.name!=='AbortError')root.innerHTML='<div class="rl148-empty-shelf">تعذّر تحميل هذا الرف. <button type="button" data-rl148-retry="'+item.id+'">إعادة المحاولة</button></div>';
 }finally{state.shelfLoading.delete(item.id);state.controllers.delete(item.id)}
}
async function loadAllIfNeeded(force){
 if(state.allLoading||(!force&&state.allPage>1&&!state.allHasMore))return;
 state.allLoading=true;
 const root=$('rl148AllGrid'),sentinel=$('rl148AllSentinel');if(!root){state.allLoading=false;return}
 if(state.allPage===1)loadingCards(root,4);
 if(sentinel)sentinel.textContent='جارٍ تجهيز المزيد من الكتب…';
 const controller=new AbortController();state.controllers.set('all',controller);
 const page=state.allPage;
 try{
  const result=await requestBooks('',page,20,'publicdate desc',controller.signal);
  const fresh=result.books.filter(book=>!state.allIds.has(book.id));
  fresh.forEach(book=>state.allIds.add(book.id));
  renderBooks(root,fresh,true);
  state.allPage=page+1;state.allHasMore=result.rawCount===20&&fresh.length>0;
  if(sentinel)sentinel.textContent=state.allHasMore?'مرّر إلى الأسفل لتحميل دفعة أخرى':'وصلت إلى نهاية النتائج المتاحة حالياً.';
 }catch(error){
  if(error?.name!=='AbortError'&&sentinel)sentinel.innerHTML='تعذّر جلب الدفعة التالية. <button type="button" data-rl148-more>إعادة المحاولة</button>';
 }finally{state.allLoading=false;state.controllers.delete('all')}
}
function refreshBrowse(){
 state.controllers.forEach(c=>c.abort());state.controllers.clear();
 state.shelfLoaded.clear();state.shelfLoading.clear();state.allPage=1;state.allLoading=false;state.allHasMore=true;state.allIds.clear();
 shelves.forEach(item=>loadShelf(item,true));loadAllIfNeeded(true);
}
function startBrowse(){
 const host=$('rimLibraryCatalogView');if(!host||!$('rimLibrarySearchInput'))return;
 buildHome(host);
 showMode();
 if(state.started)return;
 state.started=true;
 ['popular','literature','history'].forEach(id=>{const item=shelves.find(x=>x.id===id);if(item)loadShelf(item)});
 loadAllIfNeeded();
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
function init(){bindGlobal()}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
window.rimLibraryDiscoveryV148={startBrowse,refreshBrowse,getState:()=>({...state,controllers:undefined,observer:undefined,shelfObserver:undefined})};
})();