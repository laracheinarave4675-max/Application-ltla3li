/* Otlaaly Library v122 — in-app catalogue and reader shell. */
(function(){
'use strict';
const $=id=>document.getElementById(id);
const state={page:1,query:'',language:'',loading:false,items:[],reader:null,localUrl:null};
const STORAGE_KEY='rim_library_saved_v122';
const IA_SEARCH='https://archive.org/advancedsearch.php';
const IA_ORIGIN='https://archive.org';
const escapeText=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function safeId(id){return typeof id==='string'&&/^[A-Za-z0-9._-]{1,120}$/.test(id)}
function normalize(doc){
 if(!doc||!safeId(doc.identifier))return null;
 const title=String(doc.title||'بدون عنوان').slice(0,240);
 const creator=Array.isArray(doc.creator)?doc.creator.join('، '):String(doc.creator||'مؤلف غير معروف');
 const langs=Array.isArray(doc.language)?doc.language:[doc.language||''];
 const language=langs.map(x=>String(x).toLowerCase()).find(x=>['ara','ar','fre','fra','fr','eng','en'].includes(x))||'';
 const lang=({ara:'ar',fre:'fr',fra:'fr',eng:'en'})[language]||language;
 return {id:doc.identifier,title,creator:creator.slice(0,180),language:lang,year:String(doc.year||doc.publicdate||'').slice(0,12),mediatype:String(doc.mediatype||''),source:'Internet Archive'};
}
function readSaved(){try{const x=JSON.parse(localStorage.getItem(STORAGE_KEY)||'[]');return Array.isArray(x)?x.filter(x=>x&&safeId(x.id)).slice(0,200):[]}catch(_){return[]}}
function saveSaved(items){try{localStorage.setItem(STORAGE_KEY,JSON.stringify(items.slice(0,200)));return true}catch(_){return false}}
function isSaved(id){return readSaved().some(x=>x.id===id)}
function toggleSaved(book){
 const all=readSaved(),i=all.findIndex(x=>x.id===book.id);
 if(i>=0)all.splice(i,1);else all.unshift({id:book.id,title:book.title,creator:book.creator,language:book.language});
 if(!saveSaved(all))status('تعذر حفظ القائمة على هذا الجهاز.');renderSaved();updateBookmark();
}
function status(s){const el=$('rimLibraryStatus');if(el)el.textContent=s}
function card(book){
 const el=document.createElement('article');el.className='rim-library-book';
 const cover=document.createElement('img');cover.loading='lazy';cover.alt='غلاف '+book.title;cover.src=IA_ORIGIN+'/services/img/'+encodeURIComponent(book.id);
 cover.onerror=()=>{cover.removeAttribute('src');cover.classList.add('rim-library-cover-empty');cover.alt='لا يتوفر غلاف'};
 const body=document.createElement('div');body.className='rim-library-book-body';
 const h=document.createElement('h4');h.textContent=book.title;
 const author=document.createElement('p');author.textContent=book.creator;
 const meta=document.createElement('small');meta.textContent=[book.language||'لغة غير محددة',book.year].filter(Boolean).join(' · ');
 const badge=document.createElement('span');badge.className='rim-library-availability';badge.textContent='تحقق من الإتاحة عند الفتح';
 const actions=document.createElement('div');actions.className='rim-library-book-actions';
 const open=document.createElement('button');open.type='button';open.className='primary';open.textContent='فتح داخل اطلعلي';open.addEventListener('click',()=>openArchive(book));
 const save=document.createElement('button');save.type='button';save.className='ghost';save.textContent=isSaved(book.id)?'★ محفوظ':'☆ حفظ';save.addEventListener('click',()=>toggleSaved(book));
 actions.append(open,save);body.append(h,author,meta,badge,actions);el.append(cover,body);return el;
}
function renderResults(items,append){
 const root=$('rimLibraryResults');if(!append)root.replaceChildren();
 if(!items.length&&!append){const p=document.createElement('p');p.className='muted';p.textContent='لا توجد نتائج مطابقة.';root.append(p);return}
 items.forEach(x=>root.append(card(x)));
}
function renderSaved(){
 const root=$('rimLibrarySaved');if(!root)return;root.replaceChildren();
 const items=readSaved();
 if(!items.length){root.textContent='لم تحفظ كتبًا بعد.';return}
 items.forEach(x=>root.append(card({...x,source:'محفوظ'})));
}
function updateBookmark(){const b=$('rimLibraryBookmark');if(b&&state.reader)b.textContent=isSaved(state.reader.id)?'★ إزالة من المحفوظات':'☆ حفظ الكتاب'}
async function search(reset){
 if(state.loading)return;
 const q=$('rimLibrarySearchInput').value.trim();
 if(q.length<2){status('اكتب حرفين على الأقل للبحث.');return}
 if(reset){state.page=1;state.items=[];state.query=q;state.language=$('rimLibraryLanguage').value;$('rimLibraryLoadMore').hidden=true}
 state.loading=true;$('rimLibrarySearchButton').disabled=true;$('rimLibraryLoadMore').disabled=true;status('جارٍ البحث في فهرس الكتب…');
 try{
  const params=new URLSearchParams();params.set('q','('+state.query.replace(/[+\-!(){}\[\]^"~*?:\\/]/g,' ') +') AND mediatype:texts');
  if(state.language)params.set('q',params.get('q')+' AND language:'+({ar:'(ara OR ar)',fr:'(fre OR fra OR fr)',en:'(eng OR en)'}[state.language]));
  ['identifier','title','creator','language','year','publicdate','mediatype'].forEach(f=>params.append('fl[]',f));
  params.set('rows','20');params.set('page',String(state.page));params.set('output','json');params.set('sort[]','downloads desc');
  const response=await fetch(IA_SEARCH+'?'+params.toString(),{headers:{'Accept':'application/json'}});
  if(!response.ok)throw new Error('HTTP '+response.status);
  const data=await response.json();const docs=data?.response?.docs;
  if(!Array.isArray(docs))throw new Error('صيغة نتائج غير متوقعة');
  const items=docs.map(normalize).filter(Boolean);
  state.items=reset?items:state.items.concat(items);renderResults(items,!reset);
  const total=Number(data.response.numFound)||0;status('عُثر على '+total.toLocaleString('ar')+' سجل. النتائج المعروضة لا تعني أن كل كتاب متاح بالكامل.');
  $('rimLibraryLoadMore').hidden=items.length<20;$('rimLibraryLoadMore').disabled=false;
 }catch(e){if(!reset)state.page=Math.max(1,state.page-1);status('تعذر الاتصال بفهرس الكتب الآن. حاول مجددًا لاحقًا.');console.warn('Library search failed',e)}
 finally{state.loading=false;$('rimLibrarySearchButton').disabled=false;$('rimLibraryLoadMore').disabled=false}
}
function validEmbedUrl(id){if(!safeId(id))return null;return IA_ORIGIN+'/embed/'+encodeURIComponent(id)+'?ui=embed'}
function openArchive(book){
 const url=validEmbedUrl(book.id);if(!url){status('معرّف الكتاب غير صالح.');return}
 state.reader={...book,kind:'archive'};
 $('rimLibraryCatalogView').hidden=true;$('rimLibraryReader').hidden=false;
 $('rimLibraryLocalPdfFrame').hidden=true;$('rimLibraryReaderFrame').hidden=false;
 $('rimLibraryReaderTitle').textContent=book.title;$('rimLibraryReaderAuthor').textContent=book.creator;
 $('rimLibraryProgress').textContent='قارئ Internet Archive داخل التطبيق. قد يتطلب بعض المحتوى تسجيلًا أو استعارة لدى المصدر.';
 $('rimLibraryReaderFrame').src=url;$('rimLibraryBookmark').hidden=false;updateBookmark();window.scrollTo({top:0,behavior:'instant'});
}
function closeReader(){
 $('rimLibraryReaderFrame').src='about:blank';$('rimLibraryLocalPdfFrame').src='about:blank';
 $('rimLibraryReader').hidden=true;$('rimLibraryCatalogView').hidden=false;
 if(state.localUrl){URL.revokeObjectURL(state.localUrl);state.localUrl=null}
 state.reader=null;updateBookmark();
}
function localPdfs(){
 let list=[];try{list=JSON.parse(localStorage.getItem('rim_pdfs')||'[]')}catch(_){}
 const root=$('pdfList');if(!root)return;root.replaceChildren();
 if(!Array.isArray(list)||!list.length){root.textContent='لم تضف ملفات PDF بعد.';return}
 list.forEach((p,i)=>{
  if(!p||typeof p.data!=='string'||!p.data.startsWith('data:application/pdf'))return;
  const row=document.createElement('div');row.className='rim-library-private-file';
  const name=document.createElement('span');name.textContent=String(p.name||'ملف PDF').slice(0,160);
  const open=document.createElement('button');open.type='button';open.className='primary';open.textContent='قراءة داخل التطبيق';
  open.addEventListener('click',()=>{
   closeReader();state.reader={id:'local-'+i,title:String(p.name||'ملف PDF'),creator:'ملفك الشخصي',kind:'local'};
   $('rimLibraryCatalogView').hidden=true;$('rimLibraryReader').hidden=false;$('rimLibraryReaderFrame').hidden=true;$('rimLibraryLocalPdfFrame').hidden=false;
   $('rimLibraryReaderTitle').textContent=state.reader.title;$('rimLibraryReaderAuthor').textContent='ملف خاص على هذا الجهاز';
   const raw=atob(p.data.split(',')[1]||'');const bytes=new Uint8Array(raw.length);for(let n=0;n<raw.length;n++)bytes[n]=raw.charCodeAt(n);
   state.localUrl=URL.createObjectURL(new Blob([bytes],{type:'application/pdf'}));$('rimLibraryLocalPdfFrame').src=state.localUrl;
   $('rimLibraryBookmark').hidden=true;$('rimLibraryProgress').textContent='يُعرض ملف PDF داخل شاشة اطلعلي. لا تتم مزامنته مع حسابك.';
  });
  row.append(name,open);root.append(row);
 });
}
function bind(){
 $('rimLibrarySearchButton').addEventListener('click',()=>search(true));
 $('rimLibrarySearchInput').addEventListener('keydown',e=>{if(e.key==='Enter')search(true)});
 $('rimLibraryLanguage').addEventListener('change',()=>{if($('rimLibrarySearchInput').value.trim().length>=2)search(true)});
 $('rimLibraryLoadMore').addEventListener('click',()=>{state.page++;search(false)});
 $('rimLibraryReaderBack').addEventListener('click',closeReader);
 $('rimLibraryBookmark').addEventListener('click',()=>{if(state.reader&&state.reader.kind==='archive')toggleSaved(state.reader)});
 // Re-render the legacy local PDF list with an in-app reader action.
 // The legacy show('library') handler also calls renderPdfs(), which replaces
 // #pdfList with download-only links. Reapply our reader controls after that
 // handler completes whenever the user enters the Library screen.
 localPdfs();
 document.addEventListener('click',e=>{
  const tab=e.target&&e.target.closest?e.target.closest('[data-tab="library"]'):null;
  if(tab)queueMicrotask(localPdfs);
 });
 const file=$('pdfFile');if(file){file.addEventListener('change',()=>setTimeout(localPdfs,0))}
 renderSaved();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',bind,{once:true});else bind();
window.rimLibraryV122={normalize,validEmbedUrl,safeId,readSaved};
})();