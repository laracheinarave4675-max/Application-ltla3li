/* Otlaaly native book-page reader v146. Adds touch swipe navigation for PDF and scanned pages. */
(function(){
'use strict';
const base=window.rimPdfReaderV143;
if(!base)return;
const $=id=>document.getElementById(id);
const IA='https://archive.org';
const ui={stage:$('rimLibraryPdfViewport'),canvas:$('rimLibraryPdfCanvas'),image:$('rimLibraryBookPageImage'),page:$('rimLibraryPageInput'),total:$('rimLibraryPageCount'),prev:$('rimLibraryPreviousPage'),next:$('rimLibraryNextPage'),zoomOut:$('rimLibraryZoomOut'),zoomIn:$('rimLibraryZoomIn'),zoom:$('rimLibraryZoomValue'),fit:$('rimLibraryFitWidth'),loading:$('rimLibraryReaderLoading'),loadingTitle:$('rimLibraryReaderLoadingTitle'),loadingDetail:$('rimLibraryReaderLoadingDetail'),retry:$('rimLibraryReaderRetry'),progress:$('rimLibraryProgress'),offline:$('rimLibraryOfflineSave'),license:$('rimLibraryReaderLicense')};
const state={mode:'idle',book:null,pages:[],manifest:null,index:0,totalPages:0,endReached:false,scale:1,token:0,readySent:false,currentUrl:null};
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
function parseScanData(xml){
 const doc=new DOMParser().parseFromString(String(xml||''),'application/xml');
 if(doc.getElementsByTagName('parsererror').length)throw Error('Invalid Archive scandata XML');
 const nodes=Array.from(doc.getElementsByTagName('*')).filter(n=>String(n.localName||n.nodeName).toLowerCase()==='page');
 const pages=[],seen=new Set();
 for(const node of nodes){
  const leaf=String(node.getAttribute('leafNum')||node.getAttribute('leafnum')||'').trim();
  if(!/^\d{1,8}$/.test(leaf)||seen.has(leaf))continue;
  const access=Array.from(node.children||[]).find(el=>String(el.localName||el.nodeName).toLowerCase()==='addtoaccessformats');
  if(access&&/^false$/i.test(String(access.textContent||'').trim()))continue;
  seen.add(leaf);pages.push({leaf,index:pages.length});
  if(pages.length>=20000)break;
 }
 return pages;
}
async function textFile(url){
 const r=await fetch(url,{headers:{Accept:'application/xml,text/xml,*/*'},mode:'cors',credentials:'omit'});
 if(!r.ok)throw Error('Archive scan data HTTP '+r.status);
 return r.text();
}
function scandataFile(files){
 if(!Array.isArray(files))return null;
 const candidates=files.filter(f=>{
  const name=String(f&&f.name||'').toLowerCase();
  return (name==='scandata.xml'||name.endsWith('_scandata.xml'))&&!yes(f&&f.private)&&!name.includes('..')&&!name.startsWith('/');
 });
 candidates.sort((a,b)=>Number(!String(a.name||'').toLowerCase().endsWith('_scandata.xml'))-Number(!String(b.name||'').toLowerCase().endsWith('_scandata.xml')));
 return candidates[0]||null;
}
function pageUrl(id,page,legacy){
 const index=Number(page&&page.index)||0,leaf=String(page&&page.leaf||'');
 const spec=leaf?(legacy?'n'+index:'leaf'+leaf):'n'+index;
 return IA+'/download/'+encodeURIComponent(id)+'/page/'+spec+'.jpg';
}
function syncControls(){
 const n=state.mode==='pages'?state.pages.length:state.totalPages,p=state.index+1;
 if(ui.page){ui.page.min='1';if(n)ui.page.max=String(n);else ui.page.removeAttribute('max');ui.page.value=String(p)}
 if(ui.total)ui.total.textContent=n?String(n):'—';
 if(ui.prev)ui.prev.disabled=p<=1;
 if(ui.next)ui.next.disabled=state.endReached||(n>0&&p>=n);
 if(ui.zoom)ui.zoom.textContent=Math.round(state.scale*100)+'%';
 if(ui.offline)ui.offline.hidden=true;
}
function firePage(){
 if(!state.book)return;
 const p=state.index+1,total=state.mode==='pages'?state.pages.length:state.totalPages;
 window.dispatchEvent(new CustomEvent('rimLibraryPdfPageChanged',{detail:{kind:'archive',bookId:state.book.id,page:p,totalPages:total||0}}));
 if(ui.progress)ui.progress.textContent=total?tr('الصفحة '+p+' من '+total,'Page '+p+' sur '+total):tr('الصفحة '+p,'Page '+p);
}
function fireReady(){
 if(state.readySent)return;
 state.readySent=true;
 const total=state.mode==='pages'?state.pages.length:state.totalPages;
 window.dispatchEvent(new CustomEvent('rimLibraryPdfDocumentReady',{detail:{kind:'archive',book:Object.assign({},state.book),page:state.index+1,totalPages:total||0}}));
}
function preloadNext(){
 if(!state.book||state.endReached)return;
 if(state.mode==='pages'){
  const next=state.pages[state.index+1];if(!next)return;
  const img=new Image();img.src=pageUrl(state.book.id,next,false);return;
 }
 if(state.mode==='sequential'){
  const checkedIndex=state.index+1,token=state.token,id=state.book.id;
  const img=new Image();
  img.onload=()=>{};
  img.onerror=()=>{
   if(state.mode!=='sequential'||state.token!==token||!state.book||state.book.id!==id||state.index+1!==checkedIndex)return;
   state.endReached=true;state.totalPages=checkedIndex;syncControls();firePage();
  };
  img.src=pageUrl(id,{leaf:null,index:checkedIndex},false);
 }
}
function renderPage(){
 if(!['pages','sequential'].includes(state.mode)||!state.book||!ui.image)return;
 if(state.mode==='pages'){
  if(!state.pages.length)return;
  state.index=Math.max(0,Math.min(state.pages.length-1,state.index));
 }else{
  state.index=Math.max(0,Number(state.index)||0);
  if(state.totalPages)state.index=Math.min(state.totalPages-1,state.index);
 }
 const token=++state.token,page=state.mode==='pages'?state.pages[state.index]:{leaf:null,index:state.index},id=state.book.id;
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
 const noPage=()=>{
  if(token!==state.token)return;
  if(state.mode==='sequential'&&state.index>0){
   state.endReached=true;state.totalPages=state.index;state.index=Math.max(0,state.index-1);renderPage();return;
  }
  showError(tr('مصدر الكتاب لم يوفّر صورة هذه الصفحة. أعد المحاولة أو جرّب صفحة أخرى.','La source ne fournit pas cette page. Réessayez ou choisissez une autre page.'));
 };
 ui.image.onload=done;
 ui.image.onerror=()=>{
  if(token!==state.token)return;
  if(page.leaf&&!usedFallback){fallback();return}
  if(state.mode==='sequential'){noPage();return}
  showError(tr('مصدر الكتاب لم يوفّر صورة هذه الصفحة. أعد المحاولة أو جرّب صفحة أخرى.','La source ne fournit pas cette page. Réessayez ou choisissez une autre page.'));
 };
 ui.image.src=pageUrl(id,page,false);
}
async function openPages(book,meta,files,token){
 let pages=[];
 const scan=scandataFile(files);
 if(scan){
  try{
   const name=String(scan.name||'');
   const xml=await textFile(IA+'/download/'+encodeURIComponent(book.id)+'/'+encodeURIComponent(name));
   if(token!==state.token)return;
   pages=parseScanData(xml);
  }catch(error){console.info('[Otlaaly reader] scandata unavailable; using public sequential pages',error)}
 }
 if(token!==state.token)return;
 state.book=Object.assign({},book,{licenseurl:meta&&meta.licenseurl||null});
 state.index=0;state.totalPages=0;state.endReached=false;state.scale=1;state.readySent=false;state.manifest=null;
 if(pages.length){state.mode='pages';state.pages=pages;state.totalPages=pages.length}
 else{state.mode='sequential';state.pages=[]}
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
 state.book=book;state.mode='opening';state.pages=[];state.index=0;state.totalPages=0;state.endReached=false;state.scale=1;state.readySent=false;
 await base.close();
 if(ui.canvas)ui.canvas.hidden=false;
 if(ui.image){ui.image.hidden=true;ui.image.removeAttribute('src')}
 showLoading(tr('جارٍ تجهيز قارئ الكتاب…','Préparation du lecteur…'),tr('نتحقق من إتاحة الكتاب ثم نفتح صفحاته داخل اطلعلي.','Nous vérifions l’accès au livre avant d’ouvrir ses pages dans Otlaaly.'),false);
 try{
  const metadataResponse=await fetch(IA+'/metadata/'+encodeURIComponent(book.id),{headers:{Accept:'application/json'},mode:'cors',credentials:'omit'});
  if(!metadataResponse.ok)throw Error('Archive metadata HTTP '+metadataResponse.status);
  const record=await metadataResponse.json();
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
  await openPages(book,meta,files,token);
 }catch(error){
  if(token!==state.token)return;
  console.warn('[Otlaaly native book reader]',error);
  if(state.mode==='opening')showError(tr('تعذر جلب صفحات هذا الكتاب من مصدره. تحقق من الاتصال ثم أعد المحاولة.','Impossible de récupérer les pages de ce livre depuis la source. Vérifiez la connexion puis réessayez.'));
 }
}
function goToPage(n){
 if(state.mode==='pages'||state.mode==='sequential'){
  const p=Number(n);if(!Number.isFinite(p))return;
  const target=Math.max(0,Math.round(p)-1);
  state.index=state.mode==='pages'?Math.min(state.pages.length-1,target):state.totalPages?Math.min(state.totalPages-1,target):target;
  renderPage();return;
 }
 base.goToPage(n);
}
function close(){
 state.token++;state.mode='idle';state.book=null;state.pages=[];state.manifest=null;state.index=0;state.totalPages=0;state.endReached=false;state.readySent=false;
 if(ui.image){ui.image.onload=null;ui.image.onerror=null;ui.image.hidden=true;ui.image.removeAttribute('src');ui.image.style.width='';}
 if(ui.canvas)ui.canvas.hidden=false;
 return base.close();
}
function retry(){
 if(state.mode==='pages'||state.mode==='sequential'){renderPage();return}
 if(state.mode==='opening'||state.mode==='idle'){if(state.book)return openArchive(state.book)}
 return base.retry();
}
function openBlob(book,blob,kind){
 state.token++;state.mode='pdf';state.book=book||null;state.pages=[];state.manifest=null;state.index=0;state.totalPages=0;state.endReached=false;
 if(ui.image){ui.image.hidden=true;ui.image.removeAttribute('src')}
 if(ui.canvas)ui.canvas.hidden=false;
 return base.openBlob(book,blob,kind);
}
function zoom(delta){
 if(!['pages','sequential'].includes(state.mode))return;
 state.scale=Math.max(.55,Math.min(3.2,Math.round((state.scale+delta)*100)/100));renderPage();
}
function fit(){
 if(!['pages','sequential'].includes(state.mode))return;
 state.scale=1;if(ui.stage)ui.stage.scrollTo({top:0,left:0,behavior:'smooth'});renderPage();
}

const swipe={pointerId:null,x:0,y:0,lastX:0,lastY:0,startedAt:0};
function markSwipe(value){if(ui.stage)ui.stage.dataset.rimSwipeState=value}
function resetSwipe(){swipe.pointerId=null;swipe.x=0;swipe.y=0;swipe.lastX=0;swipe.lastY=0;swipe.startedAt=0}
function turnBySwipe(delta){
 const api=window.rimPdfReaderV146;if(!api){markSwipe('no-api');return}
 const info=api.getState()||{},page=Math.max(1,Number(info.page)||1),total=Math.max(0,Number(info.totalPages)||0);
 if(delta>0&&total>0&&page>=total){markSwipe('end:'+page+'/'+total);return}
 if(delta<0&&page<=1){markSwipe('start:'+page);return}
 markSwipe('turn:'+page+'->'+(page+delta)+'/'+total);api.goToPage(page+delta);
}
function bindSwipe(){
 if(!ui.stage)return;
 ui.stage.addEventListener('pointerdown',event=>{
  if((event.pointerType==='mouse'&&event.button!==0)||swipe.pointerId!==null){markSwipe('down-ignored');return}
  if(event.target!==ui.canvas&&event.target!==ui.image){markSwipe('wrong-target:'+String(event.target&&event.target.id));return}
  if(state.mode==='idle'){markSwipe('idle');return}
  swipe.pointerId=event.pointerId;swipe.x=swipe.lastX=event.clientX;swipe.y=swipe.lastY=event.clientY;swipe.startedAt=Date.now();
  markSwipe('down:'+state.mode+':'+event.pointerId);
 },{passive:true});
 ui.stage.addEventListener('pointermove',event=>{
  if(swipe.pointerId===null||event.pointerId!==swipe.pointerId)return;
  swipe.lastX=event.clientX;swipe.lastY=event.clientY;
  const dx=swipe.lastX-swipe.x,dy=swipe.lastY-swipe.y;markSwipe('move:'+Math.round(dx)+','+Math.round(dy));
  if(Math.abs(dx)>14&&Math.abs(dx)>Math.abs(dy)*1.2&&event.cancelable)event.preventDefault();
 },{passive:false});
 ui.stage.addEventListener('pointerup',event=>{
  if(swipe.pointerId===null||event.pointerId!==swipe.pointerId){markSwipe('up-unmatched');return}
  const dx=event.clientX-swipe.x,dy=event.clientY-swipe.y,duration=Date.now()-swipe.startedAt;
  const threshold=Math.max(46,Math.min(82,(ui.stage.clientWidth||innerWidth)*.14));
  const isHorizontal=Math.abs(dx)>=threshold&&Math.abs(dx)>Math.abs(dy)*1.2&&duration<=1400;
  markSwipe('up:'+Math.round(dx)+','+Math.round(dy)+':threshold='+Math.round(threshold)+':'+isHorizontal+':'+duration);
  resetSwipe();
  if(isHorizontal)turnBySwipe(dx<0?1:-1);
 },{passive:true});
 ui.stage.addEventListener('pointercancel',event=>{if(swipe.pointerId===event.pointerId)resetSwipe()},{passive:true});
 ui.stage.addEventListener('lostpointercapture',event=>{if(swipe.pointerId===event.pointerId)resetSwipe()},{passive:true});
}
function bind(){
 if(ui.prev)ui.prev.addEventListener('click',()=>{if(['pages','sequential'].includes(state.mode))goToPage(state.index)});
 if(ui.next)ui.next.addEventListener('click',()=>{if(['pages','sequential'].includes(state.mode))goToPage(state.index+2)});
 if(ui.page){ui.page.addEventListener('change',()=>{if(['pages','sequential'].includes(state.mode))goToPage(ui.page.value)});ui.page.addEventListener('keydown',e=>{if(['pages','sequential'].includes(state.mode)&&e.key==='Enter'){e.preventDefault();goToPage(ui.page.value)}})}
 if(ui.zoomIn)ui.zoomIn.addEventListener('click',()=>zoom(.15));
 if(ui.zoomOut)ui.zoomOut.addEventListener('click',()=>zoom(-.15));
 if(ui.fit)ui.fit.addEventListener('click',fit);
 if(ui.retry)ui.retry.addEventListener('click',retry);
 if(ui.image)ui.image.addEventListener('dblclick',()=>zoom(state.scale<1.5?.25:-.25));
}
bind();
bindSwipe();
const api={openArchive,openBlob,close,retry,goToPage,getState:()=>['pages','sequential'].includes(state.mode)?({page:state.index+1,totalPages:state.mode==='pages'?state.pages.length:state.totalPages,kind:'archive',reader:state.mode}):base.getState(),canReadLicense:value=>base.canReadLicense(value)};
window.rimPdfReaderV146=api;
})();
