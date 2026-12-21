import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
function makePdf(){
 const contents=['BT /F1 20 Tf 40 190 Td (Otlaaly PDF Page 1) Tj ET','BT /F1 20 Tf 40 190 Td (Otlaaly PDF Page 2) Tj ET'];
 const objects=[
 '<< /Type /Catalog /Pages 2 0 R >>',
 '<< /Type /Pages /Kids [3 0 R 6 0 R] /Count 2 >>',
 '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 300] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
 '<< /Length '+Buffer.byteLength(contents[0])+' >>\nstream\n'+contents[0]+'\nendstream',
 '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
 '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 300] /Contents 7 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
 '<< /Length '+Buffer.byteLength(contents[1])+' >>\nstream\n'+contents[1]+'\nendstream'
 ];
 let pdf='%PDF-1.4\n';const offsets=[0];objects.forEach((o,i)=>{offsets.push(Buffer.byteLength(pdf));pdf+=(i+1)+' 0 obj\n'+o+'\nendobj\n'});
 const xref=Buffer.byteLength(pdf);pdf+='xref\n0 '+(objects.length+1)+'\n0000000000 65535 f \n';
 offsets.slice(1).forEach(n=>{pdf+=String(n).padStart(10,'0')+' 00000 n \n'});
 pdf+='trailer\n<< /Size '+(objects.length+1)+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF';return Buffer.from(pdf,'binary')
}

async function swipe(page, selector, x0, x1, y0=220, y1=220){
 await page.locator(selector).evaluate((element,coords)=>{
  const event=(type,x,y)=>new PointerEvent(type,{bubbles:true,cancelable:true,pointerId:41,pointerType:'touch',isPrimary:true,button:0,buttons:type==='pointerup'?0:1,clientX:x,clientY:y});
  element.dispatchEvent(event('pointerdown',coords.x0,coords.y0));
  element.dispatchEvent(event('pointermove',coords.x1,coords.y1));
  element.dispatchEvent(event('pointerup',coords.x1,coords.y1));
 },{x0,x1,y0,y1});
}

test('catalogue and personal PDFs use the first-party canvas reader with navigation and bookmarks',async()=>{
 const browser=await chromium.launch({headless:true}),context=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block'}),page=await context.newPage(),pdf=makePdf(),data='data:application/pdf;base64,'+pdf.toString('base64'),browserErrors=[],failedRequests=[];
 page.on('pageerror',error=>browserErrors.push(error.message));page.on('requestfailed',request=>failedRequests.push({url:request.url(),error:request.failure()?.errorText}));
 try{
  await page.addInitScript(value=>localStorage.setItem('rim_pdfs',JSON.stringify([{name:'Local PDF QA Sample.pdf',data:value}])),data);
  const archiveQueries=[],openLibraryQueries=[];
  await page.route('https://archive.org/advancedsearch.php**',async r=>{
   const query=new URL(r.request().url()).searchParams.get('q')||'';archiveQueries.push(query);
   const french=/language:\([^)]*fre/i.test(query)||/language:fre/i.test(query);
   const docs=french?[
    {identifier:'otlaaly-french-only-smoke-book',title:'Un livre écrit en français',creator:'Auteur français',language:['fre'],year:2024,mediatype:'texts'},
    {identifier:'otlaaly-french-arabic-mixed-smoke-book',title:'Édition bilingue français arabe',creator:'Auteur bilingue',language:['fre','ara'],year:2023,mediatype:'texts'},
    {identifier:'otlaaly-arabic-translation-smoke-book',title:'ترجمة عربية لكتاب فرنسي',creator:'مؤلف',language:['ara'],year:2022,mediatype:'texts'},
    {identifier:'otlaaly-french-index-arabic-content',title:'French index but Arabic contents',creator:'QA Author',language:['fre'],year:2021,mediatype:'texts'}
   ]:[
    {identifier:'otlaaly-browser-smoke-book',title:'Otlaaly Browser Smoke Test Book',creator:'QA Author',language:['ara'],year:2024,mediatype:'texts'},
    {identifier:'otlaaly-image-reader-smoke-book',title:'Otlaaly Image Reader Smoke Test Book',creator:'Archive QA Author',language:['ara'],year:2023,mediatype:'texts'},
    {identifier:'otlaaly-sequential-reader-smoke-book',title:'Otlaaly Sequential Reader Smoke Test Book',creator:'Archive QA Author',language:['ara'],year:2022,mediatype:'texts'}
   ];
   await r.fulfill({status:200,contentType:'application/json',body:JSON.stringify({response:{numFound:docs.length,docs}})});
  });
  await page.route('https://openlibrary.org/search.json**',async r=>{
   openLibraryQueries.push(new URL(r.request().url()).searchParams.get('q')||'');
   await r.fulfill({status:200,contentType:'application/json',body:'{"docs":[]}'});
  });
  await page.route('https://archive.org/metadata/otlaaly-browser-smoke-book',r=>r.fulfill({status:200,contentType:'application/json',body:JSON.stringify({metadata:{identifier:'otlaaly-browser-smoke-book',title:'Otlaaly Browser Smoke Test Book',creator:'QA Author',language:['ara'],licenseurl:'https://creativecommons.org/licenses/by/4.0/'},files:[{name:'__ia_thumb.jpg',size:'4096',format:'JPEG Thumb'},{name:'qa-sample.pdf',size:String(pdf.length),format:'Text PDF'}]})}));
  await page.route('https://archive.org/download/otlaaly-browser-smoke-book/qa-sample.pdf',r=>r.fulfill({status:200,headers:{'access-control-allow-origin':'*','access-control-expose-headers':'accept-ranges,content-length,content-range','accept-ranges':'bytes','content-type':'application/pdf','content-length':String(pdf.length)},body:pdf}));
  await page.route('https://archive.org/metadata/otlaaly-image-reader-smoke-book',r=>r.fulfill({status:200,contentType:'application/json',body:JSON.stringify({metadata:{identifier:'otlaaly-image-reader-smoke-book',title:'Otlaaly Image Reader Smoke Test Book',creator:'Archive QA Author',language:['ara']},files:[{name:'__ia_thumb.jpg',size:'4096',format:'JPEG Thumb'},{name:'otlaaly-image-reader-smoke-book_scandata.xml',size:'1200',format:'Metadata'}]})}));
  await page.route('https://archive.org/download/otlaaly-image-reader-smoke-book/otlaaly-image-reader-smoke-book_scandata.xml',r=>r.fulfill({status:200,contentType:'application/xml',body:'<?xml version="1.0"?><book><pageData><page leafNum="0"><addToAccessFormats>false</addToAccessFormats></page><page leafNum="1"><addToAccessFormats>true</addToAccessFormats></page><page leafNum="2"><addToAccessFormats>true</addToAccessFormats></page><page leafNum="3"><addToAccessFormats>true</addToAccessFormats></page></pageData></book>'}));
  const pageImage=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/WQAAAABJRU5ErkJggg==','base64');
  await page.route('https://archive.org/download/otlaaly-image-reader-smoke-book/page/leaf*.jpg',r=>r.fulfill({status:200,contentType:'image/png',body:pageImage}));
  await page.route('https://archive.org/download/otlaaly-image-reader-smoke-book/page/n*.jpg',r=>r.fulfill({status:200,contentType:'image/png',body:pageImage}));
  await page.route('https://archive.org/metadata/otlaaly-sequential-reader-smoke-book',r=>r.fulfill({status:200,contentType:'application/json',body:JSON.stringify({metadata:{identifier:'otlaaly-sequential-reader-smoke-book',title:'Otlaaly Sequential Reader Smoke Test Book',creator:'Archive QA Author',language:['ara']},files:[{name:'__ia_thumb.jpg',size:'4096',format:'JPEG Thumb'}]})}));
  await page.route('https://archive.org/metadata/otlaaly-french-only-smoke-book',r=>r.fulfill({status:200,contentType:'application/json',body:JSON.stringify({metadata:{identifier:'otlaaly-french-only-smoke-book',title:'Un livre écrit en français',creator:'Auteur français',language:['fre']},files:[{name:'__ia_thumb.jpg',size:'4096',format:'JPEG Thumb'}]})}));
  await page.route('https://archive.org/metadata/otlaaly-french-arabic-mixed-smoke-book',r=>r.fulfill({status:200,contentType:'application/json',body:JSON.stringify({metadata:{identifier:'otlaaly-french-arabic-mixed-smoke-book',title:'Édition bilingue français arabe',creator:'Auteur bilingue',language:['fre','ara']},files:[{name:'__ia_thumb.jpg',size:'4096',format:'JPEG Thumb'}]})}));
  await page.route('https://archive.org/metadata/otlaaly-arabic-translation-smoke-book',r=>r.fulfill({status:200,contentType:'application/json',body:JSON.stringify({metadata:{identifier:'otlaaly-arabic-translation-smoke-book',title:'ترجمة عربية لكتاب فرنسي',creator:'مؤلف',language:['ara']},files:[{name:'__ia_thumb.jpg',size:'4096',format:'JPEG Thumb'}]})}));
  await page.route('https://archive.org/metadata/otlaaly-french-index-arabic-content',r=>r.fulfill({status:200,contentType:'application/json',body:JSON.stringify({metadata:{identifier:'otlaaly-french-index-arabic-content',title:'French index but Arabic contents',creator:'QA Author',language:['ara']},files:[{name:'__ia_thumb.jpg',size:'4096',format:'JPEG Thumb'}]})}));
  await page.route('https://archive.org/download/otlaaly-sequential-reader-smoke-book/page/n0.jpg',r=>r.fulfill({status:200,contentType:'image/png',body:pageImage}));
  await page.route('https://archive.org/download/otlaaly-sequential-reader-smoke-book/page/n1.jpg',r=>r.fulfill({status:200,contentType:'image/png',body:pageImage}));
  await page.route('https://archive.org/download/otlaaly-sequential-reader-smoke-book/page/n2.jpg',r=>r.fulfill({status:404,body:'not found'}));
  await page.route('https://archive.org/services/img/**',r=>r.fulfill({status:200,contentType:'image/png',body:pageImage}));
  await page.goto('http://127.0.0.1:4173/',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>!!window.rimPdfReaderV146,{timeout:8000}).catch(()=>{});
  const readerDiagnostics=await page.evaluate(()=>({native:!!window.rimPdfReaderV146,pdf:!!window.rimPdfReaderV143,readerScripts:Array.from(document.scripts).map(s=>s.src).filter(s=>s.includes('reader'))}));
  assert.ok(readerDiagnostics.native,'native reader v145 did not initialize: '+JSON.stringify({readerDiagnostics,browserErrors,failedRequests}));
  assert.deepEqual(await page.evaluate(()=>['https://creativecommons.org/licenses/by/4.0/','https://creativecommons.org/licenses/by-sa/4.0/','https://creativecommons.org/licenses/by-nd/4.0/','https://creativecommons.org/publicdomain/zero/1.0/'].map(x=>window.rimPdfReaderV146.canReadLicense(x))),[true,true,true,true]);
  assert.equal(await page.evaluate(()=>window.rimPdfReaderV146.canReadLicense('https://creativecommons.org/licenses/by-nc/4.0/')),false);
  assert.equal(await page.evaluate(()=>window.rimPdfReaderV146.canReadLicense('ftp://creativecommons.org/licenses/by/4.0/')),false);
  await page.addStyleTag({content:'html{scroll-behavior:auto!important}*,*:before,*:after{animation:none!important;transition:none!important}'});
  await page.waitForFunction(()=>window.rimLibraryDiscoveryV153?.getState().started===true,null,{timeout:20000});
  await page.waitForFunction(()=>window.rimLibraryDiscoveryV153?.getState().cacheWrites>0,null,{timeout:25000});
  assert.equal(await page.locator('#rimLibraryExploreHomeV148').count(),1,'discovery should be prepared before the user opens the library');
  await page.locator('#bottomNav button[data-tab="library"]').click();await page.locator('#rimLibrarySearchInput').waitFor({state:'visible'});
  await page.locator('#rimLibraryExploreHomeV148').waitFor({state:'visible',timeout:8000});
  await page.waitForFunction(()=>document.querySelectorAll('#rimLibraryExploreHomeV148 .rl148-book-card').length>0,null,{timeout:10000});
  assert.match(await page.locator('#rimLibraryExploreHomeV148').innerText(),/الأكثر رواجاً/);
  await page.locator('#rimLibraryMenuButton').click();
  await page.locator('#rimLibraryMenuPanel').waitFor({state:'visible'});
  assert.equal(await page.locator('#rimLibraryRecentView').isVisible(),true);
  for (const shelf of ['rimLibrarySaved','rimLibraryBookmarks','rimLibraryOffline','rimLibraryRecent']) {
   await page.locator('#rimLibraryMenuPanel [data-library-shelf="'+shelf+'"]').click();
   assert.equal(await page.locator('#rimLibraryMenuPanel').isVisible(),true,'selecting a shelf must not close the panel');
   assert.equal(await page.locator('#'+shelf+'View').isVisible(),true,'selected shelf view should be visible');
   assert.equal(await page.locator('#rimLibraryMenuPanel [data-library-shelf="'+shelf+'"]').getAttribute('aria-selected'),'true');
  }
  await page.locator('#rimLibraryMenuClose').click();
  assert.equal(await page.locator('#rimLibraryMenuPanel').isVisible(),false);
  assert.equal(await page.locator('#rimLibraryMenuButton').getAttribute('aria-expanded'),'false');

  await page.evaluate(()=>{document.documentElement.dataset.theme='dark'});
  await page.locator('#rimLibrarySearchInput').fill('اختبار');const result=page.locator('#rimLibraryResults .rim-library-book').first();await result.waitFor({state:'visible',timeout:10000});
  assert.match(await result.innerText(),/Otlaaly Browser Smoke Test Book/);
  await result.locator('button.ghost').evaluate(b=>b.click());
  await page.waitForFunction(()=>document.querySelector('#rimLibrarySaved h4')?.textContent.includes('Otlaaly Browser Smoke Test Book'));
  await result.locator('button.primary').evaluate(b=>b.click());
  await page.locator('#rimLibraryReader').waitFor({state:'visible'});await page.locator('#rimLibraryReaderLoading').waitFor({state:'hidden',timeout:20000});
  assert.match(await page.locator('#rimLibraryReaderLicense').innerText(),/CC BY 4.0/);
  assert.equal(await page.locator('#rimLibraryPdfCanvas').evaluate(c=>c.width>0&&c.height>0),true);
  assert.equal(await page.locator('#rimLibraryPageCount').innerText(),'2');
  assert.equal(new URL(page.url()).origin,'http://127.0.0.1:4173');
  assert.equal(await page.locator('#rimLibraryReader iframe').count(),0);
  await swipe(page,'#rimLibraryPdfCanvas',310,220);
  await page.waitForFunction(()=>document.getElementById('rimLibraryPageInput').value==='2',{timeout:5000}).catch(async()=>{
   const debug=await page.evaluate(()=>({swipe:document.getElementById('rimLibraryPdfViewport')?.dataset.rimSwipeState,reader:window.rimPdfReaderV146?.getState(),page:document.getElementById('rimLibraryPageInput')?.value}));
   throw new Error('Swipe next did not change PDF page: '+JSON.stringify(debug));
  });
  await swipe(page,'#rimLibraryPdfCanvas',220,310);
  await page.waitForFunction(()=>document.getElementById('rimLibraryPageInput').value==='1');
  await swipe(page,'#rimLibraryPdfCanvas',260,260,210,290);
  await page.waitForFunction(()=>document.getElementById('rimLibraryPageInput').value==='1');
  await page.locator('#rimLibraryNextPage').click();await page.waitForFunction(()=>document.getElementById('rimLibraryPageInput').value==='2');
  await page.locator('#rimLibraryAddBookmark').click();await page.waitForFunction(()=>document.querySelector('#rimLibraryBookmarks').textContent.includes('موضع'));
  const before=await page.locator('#rimLibraryPdfCanvas').evaluate(c=>c.width);await page.locator('#rimLibraryZoomIn').click();await page.waitForFunction(w=>document.getElementById('rimLibraryPdfCanvas').width>w,before);
  await page.waitForFunction(()=>Number.parseFloat(getComputedStyle(document.querySelector('#rimLibraryReader .rim-library-reader-head')).opacity)<.1,null,{timeout:7000});
  await page.locator('#rimLibraryReaderReveal').click();await page.waitForFunction(()=>Number.parseFloat(getComputedStyle(document.querySelector('#rimLibraryReader .rim-library-reader-head')).opacity)>.9);
  await page.locator('#rimLibraryReaderBack').click();assert.equal(await page.locator('#rimLibraryCatalogView').isVisible(),true);
  const imageBook=page.locator('#rimLibraryResults .rim-library-book').nth(1);
  await imageBook.locator('button.primary').evaluate(b=>b.click());
  await page.locator('#rimLibraryReader').waitFor({state:'visible'});
  await page.locator('#rimLibraryBookPageImage').waitFor({state:'visible'});
  await page.waitForFunction(()=>document.getElementById('rimLibraryBookPageImage').naturalWidth>0);
  assert.equal(await page.locator('#rimLibraryPageCount').innerText(),'3');
  assert.equal(await page.locator('#rimLibraryPdfCanvas').evaluate(c=>c.hidden),true);
  assert.equal(await page.locator('#rimLibraryReader iframe').count(),0);
  await swipe(page,'#rimLibraryBookPageImage',310,220);
  await page.waitForFunction(()=>document.getElementById('rimLibraryPageInput').value==='2');
  await swipe(page,'#rimLibraryBookPageImage',220,310);
  await page.waitForFunction(()=>document.getElementById('rimLibraryPageInput').value==='1');
  await page.locator('#rimLibraryNextPage').click();
  await page.waitForFunction(()=>document.getElementById('rimLibraryPageInput').value==='2');
  const pageWidth=await page.locator('#rimLibraryBookPageImage').evaluate(img=>parseFloat(img.style.width));
  await page.locator('#rimLibraryZoomIn').click();
  await page.waitForFunction(w=>parseFloat(document.getElementById('rimLibraryBookPageImage').style.width)>w,pageWidth);
  await page.locator('#rimLibraryAddBookmark').click();
  await page.waitForFunction(()=>document.querySelector('#rimLibraryBookmarks').textContent.includes('موضع'));
  await page.locator('#rimLibraryReaderBack').click();
  const sequentialBook=page.locator('#rimLibraryResults .rim-library-book').nth(2);
  await sequentialBook.locator('button.primary').evaluate(b=>b.click());
  await page.locator('#rimLibraryReader').waitFor({state:'visible'});
  await page.waitForFunction(()=>document.getElementById('rimLibraryBookPageImage').naturalWidth>0);
  assert.equal(await page.locator('#rimLibraryPageCount').innerText(),'—');
  assert.equal(await page.locator('#rimLibraryReader iframe').count(),0);
  await swipe(page,'#rimLibraryBookPageImage',310,220);
  await page.waitForFunction(()=>document.getElementById('rimLibraryPageInput').value==='2');
  await page.waitForFunction(()=>document.getElementById('rimLibraryNextPage').disabled===true);
  assert.equal(await page.locator('#rimLibraryPageCount').innerText(),'2');
  assert.equal(await page.locator('#rimLibraryPageInput').inputValue(),'2');
  await page.locator('#rimLibraryReaderBack').click();
  await page.locator('#pdfList').getByRole('button',{name:'قراءة'}).click();await page.locator('#rimLibraryReader').waitFor({state:'visible'});await page.locator('#rimLibraryReaderLoading').waitFor({state:'hidden',timeout:20000});
  assert.equal(await page.locator('#rimLibraryPdfCanvas').evaluate(c=>c.width>0&&c.height>0),true);assert.equal(await page.locator('#rimLibraryReader iframe').count(),0);
  await page.locator('#rimLibraryReaderBack').click();
  await page.locator('#rimLibraryLanguage').selectOption('fr');
  await page.locator('#rimLibrarySearchInput').fill('');
  await page.waitForFunction(()=>document.querySelectorAll('#rl148Rail-popular .rl148-book-card h4').length===1&&document.querySelector('#rl148Rail-popular .rl148-book-card h4')?.textContent==='Un livre écrit en français',null,{timeout:15000});
  const frenchShelfTitles=await page.locator('#rl148Rail-popular .rl148-book-card h4').allTextContents();
  assert.deepEqual(frenchShelfTitles,['Un livre écrit en français'],'French discovery must exclude bilingual, Arabic, and incorrectly tagged records');
  assert.ok(archiveQueries.some(q=>q.includes('language:')&&q.includes('fre')),'discovery must send a French language filter to Internet Archive');
  const frenchOpenLibraryResponse=page.waitForResponse(response=>{
   try{const url=new URL(response.url());return url.origin==='https://openlibrary.org'&&url.pathname==='/search.json'&&(url.searchParams.get('q')||'').includes('language:fre')}
   catch(_){return false}
  },{timeout:15000});
  await page.locator('#rimLibrarySearchInput').fill('livre');
  await frenchOpenLibraryResponse;
  await page.waitForFunction(()=>document.querySelectorAll('#rimLibraryResults .rim-library-book h4').length===1&&document.querySelector('#rimLibraryResults .rim-library-book h4')?.textContent==='Un livre écrit en français',null,{timeout:15000});
  const frenchSearchTitles=await page.locator('#rimLibraryResults .rim-library-book h4').allTextContents();
  assert.deepEqual(frenchSearchTitles,['Un livre écrit en français'],'French search must reject Arabic translations and mixed-language records');
  assert.ok(archiveQueries.some(q=>q.includes('language:')&&q.includes('fre')),'search must send a French language filter to Internet Archive');
  assert.ok(openLibraryQueries.some(q=>q.includes('language:fre')),'Open Library search must filter to French editions, not just prefer French');
  await page.locator('#rimLibrarySearchInput').fill('');
 }finally{await context.close();await browser.close()}
});
