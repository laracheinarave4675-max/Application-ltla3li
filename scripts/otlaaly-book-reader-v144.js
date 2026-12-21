/* Otlaaly native book-page reader v144. Renders archive pages in the app shell. */
(function(){
'use strict';
const base=window.rimPdfReaderV143;
if(!base)return;
const $=id=>document.getElementById(id);
const IA='https://archive.org';
const ui={stage:$('rimLibraryPdfViewport'),canvas:$('rimLibraryPdfCanvas'),image:$('rimLibraryBookPageImage'),page:$('rimLibraryPageInput'),total:$('rimLibraryPageCount'),prev:$('rimLibraryPreviousPage'),next:$('rimLibraryNextPage'),zoomOut:$('rimLibraryZoomOut'),zoomIn:$('rimLibraryZoomIn'),zoom:$('rimLibraryZoomValue'),fit:$('rimLibraryFitWidth'),loading:$('rimLibraryReaderLoading'),loadingTitle:$('rimLibraryReaderLoadingTitle'),loadingDetail:$('rimLibraryReaderLoadingDetail'),retry:$('rimLibraryReaderRetry'),progress:$('rimLibraryProgress'),offline:$('rimLibraryOfflineSave'),license:$('rimLibraryReaderLicense')};
const state={mode:'idle',book:null,pages:[],manifest:null,index:0,scale:1,token:0,readySent:false,currentUrl:null};
const tr=(ar,fr)=>String(window.rimLanguage||document.documentElement.lang||'ar').toLowerCase().startsWith('fr')?fr:ar;
function safeId(id){return typeof id==='string'&&/^[A-Za-z0-9._-]{1,120}$/.test(id)}
function yes(v){return v===true||v===1||/^(true|1|yes)$/i.test(String(v||''))}
function isNonCommercial(meta){
 const u=String(meta&&meta.licenseurl||'').toLowerCase();
 return /creativecommons\.org\/licenses\/by(?:-sa|-nd)?-nc(?:-sa|-nd)?\//.test(u)||/\/licenses\/by-nc(?:-sa|-nd)?\//.test(u);
}
function restricted(meta,files){
 const keys=['access-restricted-item','access-restricted','borrowable','printdisabled','no_preview','is_dark'];
 if(keys.some(k=>yes(meta&&meta[k])))return tr('المصدر يعلن أن هذا الكتاب مقيّد أو متاح للاستعارة فقط.','La source indique que ce livre est restreint ou disponible uniquement en prêt.');
 if(isNonCommercial(meta))return tr('ترخيص هذا الكتاب يمنع الاستخدام التجاري، لذلك لا يمكن عرضه ضمن قارئ اطلعلي.','La licence de ce livre interdit l’usage commercial ; il ne peut donc pas être affiché dans le lecteur Otlaaly.');
 return '';
}
function showLoading(title,detail,error){
 if(ui.loading)ui.loading.hidden=false;
 if(ui.loadingTitle)ui.loadingTitle.textContent=title;
 if(ui.loadingDetail)ui.loadingDetail.textContent=detail;
 if(ui.loading)ui.loading.classList.toggle('is-error',!!error);
 if(ui.retry)ui.retry.hidden=!error;
}
function hideLoading(){if(ui.loading)ui.loading.hidden=true;if(ui.retry)ui.retry.hidden=true;if(ui.loading)ui.loading.classList.remove('is-error')}
function showError(detail){
 showLoading(tr('تعذر فتح الكتاب داخل اطلعلي','Impossible d’ouvrir le livre dans Otlaaly'),detail,true);
 if(ui.progress)ui.progress.textContent=tr('تعذر تحميل صفحات الكتاب.','Impossible de charger les pages du livre.');
}
function parsePages(data){
 let raw=Array.isArray(data)?data:null;
 if(!raw&&data&&typeof data==='object'){
  for(const k of ['leafNums','leaf_nums','pages','pageNumbers','page_numbers','results','data'])if(Array.isArray(data[k])){raw=data[k];break}
  if(!raw&&Array.isArray(data.pageWidths))raw=Array.from({length:data.pageWidths.length},(_,i)=>i+1);
  if(!raw&&Number.isInteger(Number(data.numPages||data.num_pages))){const n=Math.min(20000,Number(data.numPages||data.num_pages));raw=Array.from({length:n},(_,i)=>i+1)}
 }
 if(!raw)return [];
 const out=[],seen=new Set();
 for(let i=0;i<raw.length;i++){
  const item=raw[i];let value=item;
  if(item&&typeof item==='object')value=item.leafNum??item.leaf_num??item.leaf??item.page??item.pageNumber??item.page_number??item.index??item.id;
  const page=String(value??'').trim();
  if(!/^[A-Za-z0-9._-]{1,40}$/.test(page)||seen.has(page))continue;
  seen.add(page);out.push(page);
  if(out.length>=20000)break;
 }
 return out;
}
async function json(url,signal){
 const r=await fetch(url,{headers:{Accept:'application/json'},mode:'cors',credentials:'omit',signal});
 if(!r.ok)throw Error('HTTP '+r.status+' from book service');
 return r.json();
}
function pageUrl(id,page,legacy){
 if(legacy)return IA+'/download/'+encodeURIComponent(id)+'/page/'+encodeURIComponent(page);
 const m=state.manifest||{},server=String(m.server||''),zip=String(m.zip||''),prefix=String(m.subPrefix||id),format=String(m.imageFormat||'jpg').replace(/^\./,'').toLowerCase();
 if(!/^[a-z0-9.-]+\.archive\.org$/i.test(server)||!/^\/(?:\d+\/)?items\//.test(zip)||!zip.includes('/items/'+id+'/')||!/^(jpg|jpeg|jp2|png)$/i.test(format))return IA+'/download/'+encodeURIComponent(id)+'/page/'+encodeURIComponent(page);
 const leaf=String(page).padStart(4,'0'),folder=prefix+'_'+format,file=folder+'/'+prefix+'_'+leaf+'.'+format;
 const params=new URLSearchParams({zip,file,scale:state.scale>=1.65?'1':'2',rotate:'0'});
 return 'https://'+server+'/BookReader/BookReaderImages.php?'+params.toString();
}
function syncControls(){
 const n=state.pages.length,p=state.index+1;
 if(ui.page){ui.page.min='1';ui.page.max=String(n);ui.page.value=String(p)}
 if(ui.total)ui.total.textContent=String(n);
 if(ui.prev)ui.prev.disabled=p<=1;
 if(ui.next)ui.next.disabled=p>=n;
 if(ui.zoom)ui.zoom.textContent=Math.round(state.scale*100)+'%';
 if(ui.offline)ui.offline.hidden=true;
}
function firePage(){
 if(!state.book||!state.pages.length)return;
 const p=state.index+1;
 window.dispatchEvent(new CustomEvent('rimLibraryPdfPageChanged',{detail:{kind:'archive',bookId:state.book.id,page:p,totalPages:state.pages.length}}));
 if(ui.progress)ui.progress.textContent=tr('الصفحة '+p+' من '+state.pages.length,'Page '+p+' sur '+state.pages.length);
}
function fireReady(){
 if(state.readySent)return;
 state.readySent=true;
 window.dispatchEvent(new CustomEvent('rimLibraryPdfDocumentReady',{detail:{kind:'archive',book:Object.assign({},state.book),page:state.index+1,totalPages:state.pages.length}}));
}
function preloadNext(){
 const next=state.pages[state.index+1];if(!next||!state.book)return;
 const img=new Image();img.src=pageUrl(state.book.id,next,false);
}
function renderPage(){
 if(state.mode!=='pages'||!state.book||!ui.image||!state.pages.length)return;
 state.index=Math.max(0,Math.min(state.pages.length-1,state.index));
 const token=++state.token,page=state.pages[state.index],id=state.book.id;
 ui.image.hidden=false;ui.image.alt=(state.book.title||tr('صفحة من الكتاب','Page du livre'))+' — '+(state.index+1);
 ui.image.style.width=Math.round(state.scale*100)+'%';
 ui.image.style.maxWidth='none';
 syncControls();showLoading(tr('جارٍ تحميل صفحة الكتاب…','Chargement de la page…'),tr('نحمّل الصفحة مباشرة داخل قارئ اطلعلي.','La page est chargée directement dans le lecteur Otlaaly.'),false);
 let usedFallback=false;
 const done=()=>{
  if(token!==state.token)return;
  hideLoading();firePage();fireReady();preloadNext();
 };
 const fallback=()=>{
  if(token!==state.token||usedFallback)return;
  usedFallback=true;ui.image.src=pageUrl(id,page,true);
 };
 ui.image.onload=done;
 ui.image.onerror=()=>{
  if(token!==state.token)return;
  if(!usedFallback){fallback();return}
  showError(tr('مصدر الكتاب لم يوفّر صورة هذه الصفحة. أعد المحاولة أو جرّب صفحة أخرى.','La source ne fournit pas cette page. Réessayez ou choisissez une autre page.'));
 };
 ui.image.src=pageUrl(id,page,false);
}
async function openPages(book,meta,record,token){
 const server=String(record.d1||record.d2||record.server||'').trim(),itemPath=String(record.dir||'').trim();
 if(!/^[a-z0-9.-]+\.archive\.org$/i.test(server)||!itemPath.includes('/items/'+book.id))throw Error('Archive metadata is missing a valid book data node');
 const params=new URLSearchParams({itemPath,itemId:book.id,server});
 const manifestUrl='https://'+server+'/BookReader/BookReaderJSON.php?'+params.toString();
 const data=await json(manifestUrl);
 if(token!==state.token)return;
 const manifest=Object.assign({},data,{server:data.server||server,itemPath:data.itemPath||itemPath});
 const pages=parsePages(manifest);
 if(!pages.length)throw Error('BookReader manifest did not list readable page leaves');
 if(!manifest.zip||!manifest.subPrefix||!manifest.imageFormat)throw Error('BookReader manifest is missing image archive details');
 state.mode='pages';state.book=Object.assign({},book,{licenseurl:meta&&meta.licenseurl||null});
 state.manifest=manifest;state.pages=pages;state.index=0;state.scale=1;state.readySent=false;
 if(ui.canvas)ui.canvas.hidden=true;
 if(ui.image)ui.image.hidden=false;
 if(ui.license){
  const licence=String(meta&&meta.licenseurl||'').trim();
  if(licence&&/^https?:\/\/(www\.)?creativecommons\.org\//i.test(licence)){ui.license.href=licence;ui.license.textContent=tr('الترخيص لدى المصدر','Licence indiquée par la source');ui.license.hidden=false}
  else{ui.license.hidden=true;ui.license.removeAttribute('href');ui.license.textContent=''}
 }
 if(ui.offline)ui.offline.hidden=true;
 renderPage();
}
async function openArchive(book){
 if(!book||!safeId(book.id)){showError(tr('معرّف الكتاب غير صالح.','Identifiant invalide.'));return}
 const token=++state.token;
 state.book=book;state.mode='opening';state.pages=[];state.index=0;state.scale=1;state.readySent=false;
 await base.close();
 if(ui.canvas)ui.canvas.hidden=false;
 if(ui.image){ui.image.hidden=true;ui.image.removeAttribute('src')}
 showLoading(tr('جارٍ تجهيز قارئ الكتاب…','Préparation du lecteur…'),tr('نتحقق من إتاحة الكتاب ثم نفتح صفحاته داخل اطلعلي.','Nous vérifions l’accès au livre avant d’ouvrir ses pages dans Otlaaly.'),false);
 try{
  const record=await json(IA+'/metadata/'+encodeURIComponent(book.id));
  if(token!==state.token)return;
  const meta=record.metadata||{},files=Array.isArray(record.files)?record.files:[];
  const reason=restricted(meta,files);
  if(reason){showError(reason);return}
  const canPdf=base.canReadLicense(meta.licenseurl);
  const pdfs=files.filter(f=>{
   const name=String(f&&f.name||''),size=Number(f&&f.size);
   return name.toLowerCase().endsWith('.pdf')&&!name.includes('/')&&!name.includes('\\')&&!name.includes('..')&&!yes(f&&f.private)&&Number.isFinite(size)&&size>0&&size<=100*1024*1024;
  }).sort((a,b)=>Number(a.size)-Number(b.size));
  if(canPdf&&pdfs.length){
   await base.openArchive(book);
   if(token!==state.token)return;
   const info=base.getState();
   if(info&&info.totalPages>0){state.mode='pdf';state.book=book;return}
   await base.close();
  }
  await openPages(book,meta,record,token);
 }catch(error){
  if(token!==state.token)return;
  console.warn('[Otlaaly native book reader]',error);
  if(state.mode==='opening')showError(tr('تعذر جلب صفحات هذا الكتاب من مصدره. تحقق من الاتصال ثم أعد المحاولة.','Impossible de récupérer les pages de ce livre depuis la source. Vérifiez la connexion puis réessayez.'));
 }
}
function goToPage(n){
 if(state.mode==='pages'){
  const p=Number(n);if(!Number.isFinite(p))return;
  state.index=Math.max(0,Math.min(state.pages.length-1,Math.round(p)-1));renderPage();return;
 }
 base.goToPage(n);
}
function close(){
 state.token++;state.mode='idle';state.book=null;state.pages=[];state.manifest=null;state.index=0;state.readySent=false;
 if(ui.image){ui.image.onload=null;ui.image.onerror=null;ui.image.hidden=true;ui.image.removeAttribute('src');ui.image.style.width='';}
 if(ui.canvas)ui.canvas.hidden=false;
 return base.close();
}
function retry(){
 if(state.mode==='pages'){renderPage();return}
 if(state.mode==='opening'||state.mode==='idle'){if(state.book)return openArchive(state.book)}
 return base.retry();
}
function openBlob(book,blob,kind){
 state.token++;state.mode='pdf';state.book=book||null;state.pages=[];state.manifest=null;state.index=0;
 if(ui.image){ui.image.hidden=true;ui.image.removeAttribute('src')}
 if(ui.canvas)ui.canvas.hidden=false;
 return base.openBlob(book,blob,kind);
}
function zoom(delta){
 if(state.mode!=='pages')return;
 state.scale=Math.max(.55,Math.min(3.2,Math.round((state.scale+delta)*100)/100));renderPage();
}
function fit(){
 if(state.mode!=='pages')return;
 state.scale=1;if(ui.stage)ui.stage.scrollTo({top:0,left:0,behavior:'smooth'});renderPage();
}
function bind(){
 if(ui.prev)ui.prev.addEventListener('click',()=>{if(state.mode==='pages')goToPage(state.index)});
 if(ui.next)ui.next.addEventListener('click',()=>{if(state.mode==='pages')goToPage(state.index+2)});
 if(ui.page){ui.page.addEventListener('change',()=>{if(state.mode==='pages')goToPage(ui.page.value)});ui.page.addEventListener('keydown',e=>{if(state.mode==='pages'&&e.key==='Enter'){e.preventDefault();goToPage(ui.page.value)}})}
 if(ui.zoomIn)ui.zoomIn.addEventListener('click',()=>zoom(.15));
 if(ui.zoomOut)ui.zoomOut.addEventListener('click',()=>zoom(-.15));
 if(ui.fit)ui.fit.addEventListener('click',fit);
 if(ui.retry)ui.retry.addEventListener('click',retry);
 if(ui.image)ui.image.addEventListener('dblclick',()=>zoom(state.scale<1.5?.25:-.25));
}
bind();
const api={openArchive,openBlob,close,retry,goToPage,getState:()=>state.mode==='pages'?({page:state.index+1,totalPages:state.pages.length,kind:'archive',reader:'pages'}):base.getState(),canReadLicense:value=>base.canReadLicense(value)};
window.rimPdfReaderV144=api;
})();
