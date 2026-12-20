/* First-party Otlaaly PDF reader v142. */
(function(){
'use strict';
const IA='https://archive.org',ENGINE='/vendor/pdfjs/pdf.mjs',WORKER='/vendor/pdfjs/pdf.worker.mjs',MAX=100*1024*1024,$=id=>document.getElementById(id);
const ui={stage:$('rimLibraryPdfViewport'),canvas:$('rimLibraryPdfCanvas'),page:$('rimLibraryPageInput'),total:$('rimLibraryPageCount'),prev:$('rimLibraryPreviousPage'),next:$('rimLibraryNextPage'),out:$('rimLibraryZoomOut'),inn:$('rimLibraryZoomIn'),zoom:$('rimLibraryZoomValue'),fit:$('rimLibraryFitWidth'),loading:$('rimLibraryReaderLoading'),title:$('rimLibraryReaderLoadingTitle'),detail:$('rimLibraryReaderLoadingDetail'),retry:$('rimLibraryReaderRetry'),progress:$('rimLibraryProgress'),license:$('rimLibraryReaderLicense')};
const s={engine:null,task:null,doc:null,render:null,page:1,scale:1,book:null,kind:null,source:null,token:0,resize:null};
const tr=(a,f)=>String(window.rimLanguage||document.documentElement.lang||'ar').toLowerCase().startsWith('fr')?f:a;
function validId(id){return typeof id==='string'&&/^[A-Za-z0-9._-]{1,120}$/.test(id)}
function loading(a,b,error){if(ui.loading)ui.loading.hidden=false;if(ui.title)ui.title.textContent=a;if(ui.detail)ui.detail.textContent=b;if(ui.retry)ui.retry.hidden=!error;if(ui.loading)ui.loading.classList.toggle('is-error',!!error)}
function hideLoading(){if(ui.loading)ui.loading.hidden=true;if(ui.retry)ui.retry.hidden=true}
function fail(e,msg){loading(tr('تعذر فتح ملف PDF داخل اطلعلي','Impossible d’ouvrir le PDF dans Otlaaly'),msg||tr('قد لا يكون الملف متاحًا للقراءة العامة. لم نفتح أي موقع خارجي.','Le PDF n’est peut-être pas disponible en lecture publique. Aucun site externe n’a été ouvert.'),true);if(ui.progress)ui.progress.textContent=tr('تعذر فتح الكتاب.','Impossible d’ouvrir le livre.');console.warn('[Otlaaly PDF reader]',e)}
async function engine(){if(!s.engine)s.engine=import(ENGINE).then(lib=>{lib.GlobalWorkerOptions.workerSrc=WORKER;return lib}).catch(e=>{s.engine=null;throw e});return s.engine}
function licenseInfo(value){
 const raw=Array.isArray(value)?value[0]:value;if(typeof raw!=='string'||!raw.trim())return null;
 try{
  const u=new URL(raw.trim()),host=u.hostname.toLowerCase();if(!['https:','http:'].includes(u.protocol)||!['creativecommons.org','www.creativecommons.org'].includes(host))return null;
  const path=u.pathname.replace(/\/+$/,'').toLowerCase();
  if(path==='/publicdomain/zero/1.0')return {url:'https://creativecommons.org/publicdomain/zero/1.0/',label:'CC0'};
  if(path==='/publicdomain/mark/1.0')return {url:'https://creativecommons.org/publicdomain/mark/1.0/',label:'Public Domain Mark 1.0'};
  const match=path.match(/^\/licenses\/(by|by-sa|by-nd)\/(1\.0|2\.0|2\.5|3\.0|4\.0)$/);
  if(!match)return null;
  return {url:'https://creativecommons.org'+path+'/',label:'CC '+match[1].toUpperCase()+' '+match[2]};
 }catch(_){return null}
}
function permitted(m,files){
 m=m||{};const no=['access-restricted-item','access-restricted','is_dark','borrowable','printdisabled','no_preview'];
 const denied=v=>v===true||v===1||/^(true|1|yes)$/i.test(String(v||''));
 if(no.some(k=>denied(m[k])))return null;
 const collections=Array.isArray(m.collection)?m.collection:[m.collection||''];
 if(collections.some(v=>/^(inlibrary|printdisabled|private|dark)$/i.test(String(v))))return null;
 if(!licenseInfo(m.licenseurl)||!Array.isArray(files))return null;
 const candidates=files.filter(f=>{const n=String(f&&f.name||''),size=Number(f&&f.size);return n.toLowerCase().endsWith('.pdf')&&!n.includes('/')&&!n.includes('\\')&&!n.includes('..')&&Number.isFinite(size)&&size>0&&size<=MAX&&!denied(f&&f.private)});
 candidates.sort((a,b)=>Number(a.size)-Number(b.size));return candidates[0]||null
}
async function dispose(){if(s.render){try{s.render.cancel()}catch(_){}s.render=null}const task=s.task;s.task=null;s.doc=null;if(task&&task.destroy){try{await task.destroy()}catch(_){}}}
function pageEvent(){if(!s.doc||!s.book)return;window.dispatchEvent(new CustomEvent('rimLibraryPdfPageChanged',{detail:{kind:s.kind,bookId:s.book.id,page:s.page,totalPages:s.doc.numPages}}));if(ui.progress)ui.progress.textContent=tr('الصفحة '+s.page+' من '+s.doc.numPages,'Page '+s.page+' sur '+s.doc.numPages)}
function showLicense(book){if(!ui.license)return;const rights=licenseInfo(book&&book.licenseurl);if(!rights){ui.license.hidden=true;ui.license.removeAttribute('href');ui.license.textContent='';return}ui.license.href=rights.url;ui.license.textContent=tr('الترخيص: '+rights.label,'Licence : '+rights.label);ui.license.hidden=false}
function ready(){window.dispatchEvent(new CustomEvent('rimLibraryPdfDocumentReady',{detail:{kind:s.kind,book:Object.assign({},s.book),page:s.page,totalPages:s.doc?s.doc.numPages:0}}))}
function fitValue(page){const vp=page.getViewport({scale:1}),avail=Math.max(260,(ui.stage?ui.stage.clientWidth:innerWidth)-28);return Math.max(.45,Math.min(2.4,avail/vp.width))}
async function renderPage(){
 if(!s.doc||!ui.canvas)return;const token=s.token;if(s.render){try{s.render.cancel()}catch(_){}s.render=null}
 s.page=Math.max(1,Math.min(s.doc.numPages,Number(s.page)||1));const page=await s.doc.getPage(s.page);if(token!==s.token||!s.doc)return;
 const vp=page.getViewport({scale:s.scale}),ratio=Math.max(1,Math.min(2,Number(devicePixelRatio)||1)),canvas=ui.canvas,ctx=canvas.getContext('2d',{alpha:false});
 canvas.width=Math.ceil(vp.width*ratio);canvas.height=Math.ceil(vp.height*ratio);canvas.style.width=Math.ceil(vp.width)+'px';canvas.style.height=Math.ceil(vp.height)+'px';ctx.setTransform(ratio,0,0,ratio,0,0);ctx.fillStyle='#fff';ctx.fillRect(0,0,vp.width,vp.height);
 const task=page.render({canvas,canvasContext:ctx,viewport:vp});s.render=task;
 try{await task.promise}catch(e){if(!e||e.name!=='RenderingCancelledException')throw e}finally{if(s.render===task)s.render=null}
 if(token!==s.token)return;if(ui.page)ui.page.value=String(s.page);if(ui.total)ui.total.textContent=String(s.doc.numPages);if(ui.prev)ui.prev.disabled=s.page<=1;if(ui.next)ui.next.disabled=s.page>=s.doc.numPages;if(ui.zoom)ui.zoom.textContent=Math.round(s.scale*100)+'%';pageEvent()
}
async function gotoPage(n){if(!s.doc)return;s.page=Math.max(1,Math.min(s.doc.numPages,Number(n)||1));try{await renderPage()}catch(e){fail(e)}}
async function fit(){if(!s.doc)return;try{s.scale=fitValue(await s.doc.getPage(s.page));await renderPage()}catch(e){fail(e)}}
async function zoom(delta){if(!s.doc)return;s.scale=Math.max(.45,Math.min(3.2,Math.round((s.scale+delta)*100)/100));try{await renderPage()}catch(e){fail(e)}}
async function load(source,book,kind){
 const token=++s.token;s.book=book||null;s.kind=kind||'local';s.source=source;s.page=1;s.scale=1;
 loading(tr('جارٍ تجهيز قارئ PDF…','Préparation du lecteur PDF…'),tr('نحمّل الصفحات الأولى داخل اطلعلي.','Chargement des premières pages dans Otlaaly.'),false);
 await dispose();const lib=await engine();if(token!==s.token)return;
 const task=lib.getDocument(source);s.task=task;const doc=await task.promise;if(token!==s.token){try{await doc.destroy()}catch(_){}return}
 s.doc=doc;s.page=1;showLicense(s.book);await fit();if(token!==s.token)return;hideLoading();ready()
}
async function openArchive(book){
 if(!book||!validId(book.id)){fail(Error('Bad book ID'),tr('معرّف الكتاب غير صالح.','Identifiant invalide.'));return}
 s.book=book;s.kind='archive';s.source={type:'archive',book:Object.assign({},book)};
 try{
  loading(tr('جارٍ التحقق من الكتاب…','Vérification du livre…'),tr('نتحقق من إتاحة ملف PDF وترخيصه.','Vérification de la disponibilité et de la licence du PDF.'),false);
  const response=await fetch(IA+'/metadata/'+encodeURIComponent(book.id),{headers:{Accept:'application/json'},mode:'cors',credentials:'omit'});
  if(!response.ok)throw Error('metadata HTTP '+response.status);const record=await response.json(),file=permitted(record.metadata,record.files);
  if(!file){fail(Error('No publicly licensed PDF eligible for in-app reading'),tr('هذا الكتاب لا يوفّر ملف PDF عامًا بترخيص يسمح بعرضه هنا. الكتب المقيدة أو المتاحة للاستعارة فقط لن تُفتح في موقع خارجي.','Ce livre ne fournit pas de PDF public sous licence admissible. Les livres restreints ou empruntables ne seront pas ouverts sur un site externe.'));return}
  const url=IA+'/download/'+encodeURIComponent(book.id)+'/'+encodeURIComponent(file.name);
  const rights=licenseInfo(record.metadata&&record.metadata.licenseurl);
  const licensedBook=Object.assign({},book,{licenseurl:rights.url,licenseLabel:rights.label});
  await load({url,withCredentials:false,rangeChunkSize:65536},licensedBook,'archive')
 }catch(e){fail(e,tr('تعذر الوصول إلى ملف PDF العام أو رفض المصدر تحميله. أعد المحاولة لاحقًا.','Impossible d’accéder au PDF public ou le chargement a été refusé. Réessayez plus tard.'))}
}
async function openBlob(book,blob,kind){
 if(!(blob instanceof Blob)|| (blob.type&&blob.type!=='application/pdf')){fail(Error('Not a PDF blob'),tr('هذا الملف ليس PDF صالحًا.','Ce fichier PDF n’est pas valide.'));return}
 try{const bytes=await blob.arrayBuffer();await load({data:new Uint8Array(bytes)},book,kind||'local')}catch(e){fail(e)}
}
async function retry(){if(!s.source)return;const src=s.source;if(src.type==='archive')return openArchive(src.book);return load(src,s.book,s.kind)}
async function close(){s.token++;s.book=null;s.kind=null;s.source=null;if(ui.license){ui.license.hidden=true;ui.license.removeAttribute('href');ui.license.textContent=''}await dispose();if(ui.canvas){ui.canvas.width=0;ui.canvas.height=0;ui.canvas.style.width='';ui.canvas.style.height=''}}
function bind(){
 if(ui.prev)ui.prev.addEventListener('click',()=>gotoPage(s.page-1));if(ui.next)ui.next.addEventListener('click',()=>gotoPage(s.page+1));if(ui.out)ui.out.addEventListener('click',()=>zoom(-.15));if(ui.inn)ui.inn.addEventListener('click',()=>zoom(.15));if(ui.fit)ui.fit.addEventListener('click',fit);
 if(ui.page){ui.page.addEventListener('change',()=>gotoPage(ui.page.value));ui.page.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();gotoPage(ui.page.value);ui.page.blur()}})}
 if(ui.retry)ui.retry.addEventListener('click',retry);
 if(ui.stage&&typeof ResizeObserver!=='undefined'){const ro=new ResizeObserver(()=>{if(!s.doc)return;if(s.resize)clearTimeout(s.resize);s.resize=setTimeout(fit,180)});ro.observe(ui.stage)}
 document.addEventListener('keydown',e=>{const r=$('rimLibraryReader');if(!r||r.hidden||!s.doc||e.target&&/INPUT|TEXTAREA|SELECT/.test(e.target.tagName))return;if(e.key==='ArrowRight'||e.key==='PageDown'){e.preventDefault();gotoPage(s.page+1)}else if(e.key==='ArrowLeft'||e.key==='PageUp'){e.preventDefault();gotoPage(s.page-1)}})
}
bind();const api={openArchive,openBlob,retry,close,goToPage:gotoPage,getState:()=>({page:s.page,totalPages:s.doc?s.doc.numPages:0,kind:s.kind}),canReadLicense:value=>!!licenseInfo(value)};window.rimPdfReaderV143=api;window.rimPdfReaderV142=api;
})();