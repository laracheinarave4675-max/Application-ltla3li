import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Script } from 'node:vm';
import { assertCurrentShellVersion } from './helpers/assert-shell-version.mjs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('library and PDF reader modules parse',()=>{
 assert.doesNotThrow(()=>new Script(read('otlaaly-library-v122.js')));
 assert.doesNotThrow(()=>new Script(read('scripts/otlaaly-pdf-reader-v143.js')));
 assert.doesNotThrow(()=>new Script(read('scripts/otlaaly-book-reader-v146.js')));
});
test('the book reader is a same-origin PDF canvas, not a third-party iframe',()=>{
 const source=read('otlaaly-library-v122.js'),html=read('index.html'),reader=read('scripts/otlaaly-pdf-reader-v143.js'),native=read('scripts/otlaaly-book-reader-v146.js');
 assert.match(source,/function openArchive\(book\)[\s\S]*?enterReader\(book,'archive',null\)/);
 assert.doesNotMatch(source,/rimLibraryReaderFrame|rimLibraryLocalPdfFrame|\/embed\//);
 assert.doesNotMatch(html,/<iframe[^>]+rimLibraryReader|id="rimLibraryReaderFrame"|id="rimLibraryLocalPdfFrame"/i);
 assert.ok(html.includes('id="rimLibraryPdfCanvas"'));assert.ok(html.includes('id="rimLibraryBookPageImage"'));
 assert.ok(native.includes('scandata.xml'));assert.ok(native.includes('addtoaccessformats'));assert.ok(native.includes('function parseScanData('));assert.ok(native.includes("'/page/'+spec+'.jpg"));assert.ok(native.includes('function openArchive('));assert.ok(native.includes('function bindSwipe('));assert.ok(native.includes('window.rimPdfReaderV146=api'));assert.ok(native.includes("addEventListener('pointerdown'"));assert.ok(native.includes("addEventListener('pointerup'"));assert.ok(native.includes('bindSwipe();'));
 assert.doesNotMatch(native,/iframe|rimLibraryReaderFrame/);
 assert.ok(reader.includes("ENGINE='/vendor/pdfjs/pdf.mjs'"));
 assert.ok(reader.includes("WORKER='/vendor/pdfjs/pdf.worker.mjs'"));
 assert.ok(reader.includes('lib.GlobalWorkerOptions.workerSrc=WORKER'));
});
test('public books accept shareable Creative Commons licences and reject restricted lending records',()=>{
 const reader=read('scripts/otlaaly-pdf-reader-v143.js');
 assert.match(reader,/function permitted\(m,files\)/);assert.match(reader,/function licenseInfo\(value\)/);
 for(const flag of ['access-restricted-item','access-restricted','borrowable','printdisabled','no_preview'])assert.ok(reader.includes(flag));
 assert.match(reader,/by|by-sa|by-nd/);assert.ok(reader.includes('publicdomain/mark/1.0'));
});
test('personal and offline PDFs open through Blob data in PDF.js',()=>{
 const source=read('otlaaly-library-v122.js'),reader=read('scripts/otlaaly-pdf-reader-v143.js');
 assert.match(source,/new Blob\(\[bytes\],\{type:'application\/pdf'\}\)/);
 assert.match(source,/enterReader\(\{\.\.\.book\},'offline',blob\)/);
 assert.match(reader,/async function openBlob\(book,blob,kind\)/);
 assert.doesNotMatch(source,/rimLibraryLocalPdfFrame|URL\.createObjectURL/);
});
test('the canvas reader exposes page controls, zoom, fit width and progress events',()=>{
 const html=read('index.html'),reader=read('scripts/otlaaly-pdf-reader-v143.js');
 for(const id of ['rimLibraryPreviousPage','rimLibraryNextPage','rimLibraryPageInput','rimLibraryZoomOut','rimLibraryZoomIn','rimLibraryFitWidth'])assert.ok(html.includes('id="'+id+'"'));
 assert.match(reader,/rimLibraryPdfPageChanged/);assert.match(reader,/rimLibraryPdfDocumentReady/);assert.match(reader,/function fit\(/);assert.match(reader,/function zoom\(/);
});
test('auto-hide controls and the original three-dot reveal interaction remain',()=>{
 const source=read('otlaaly-library-v122.js'),html=read('index.html'),css=read('otlaaly-pdf-reader-v143.css'),base=read('otlaaly-library-v122.css');
 assert.match(source,/setTimeout\(\(\)=>setReaderChrome\(false\),2800\)/);
 assert.ok(html.includes('id="rimLibraryReaderReveal"'));
 assert.match(base,/#library \.rim-library-reader\{[\s\S]*?position:fixed;inset:0/);
 assert.match(css,/rim-library-chrome-hidden \.rim-library-pdf-toolbar/);
});
test('PDF reader styling supports dark mode and narrow screens',()=>{
 const css=read('otlaaly-pdf-reader-v143.css');
 assert.match(css,/html\[data-theme="dark"\] #library #rimLibraryPdfViewport/);
 assert.match(css,/@media\(max-width:390px\)/);
});
test('the v146 assets are linked and cached by the PWA service worker',()=>{
 const html=read('index.html'),sw=read('sw.js'),reg=read('scripts/legacy-local-shell-v90.js'),native=read('scripts/otlaaly-book-reader-v146.js'),swipeCss=read('otlaaly-book-reader-v146.css');
 assertCurrentShellVersion(html,sw,reg);
 assert.ok(html.includes('href="/otlaaly-pdf-reader-v143.css?v=146"'));
 assert.ok(html.includes('src="/scripts/otlaaly-pdf-reader-v143.js?v=146"'));
 assert.ok(html.includes('src="/scripts/otlaaly-book-reader-v146.js?v=146"'));
 assert.ok(html.includes('href="/otlaaly-book-reader-v146.css?v=146"'));
 assert.ok(sw.includes("'/scripts/otlaaly-pdf-reader-v143.js'"));
 assert.ok(sw.includes("'/otlaaly-pdf-reader-v143.css'"));
 assert.ok(sw.includes("'/scripts/otlaaly-book-reader-v146.js'"));assert.ok(sw.includes("'/otlaaly-book-reader-v146.css'"));
 assert.ok(native.includes("const IA='https://archive.org'"));assert.ok(swipeCss.includes('touch-action:pan-y pinch-zoom'));
 assert.match(sw,/u\.pathname\.startsWith\('\/vendor\/pdfjs\/'\)/);
});
test('public build pins and copies PDF.js into the same-origin public assets',()=>{
 const build=read('tools/build_public.mjs'),ignore=read('.gitignore');
 assert.match(build,/PDFJS_VERSION = '6\.5\.438'/);
 assert.match(build,/pdf\.worker\.mjs/);
 assert.ok(ignore.includes('.build-deps/'));
});
test('library state persists reading page numbers and bookmarks without cross-frame messages',()=>{
 const source=read('otlaaly-library-state-v126.js');
 assert.doesNotThrow(()=>new Script(source));
 assert.match(source,/rimLibraryPdfPageChanged/);assert.match(source,/rimLibraryPdfDocumentReady/);
 assert.doesNotMatch(source,/rimLibraryReaderFrame|bookReaderFragmentChange|event\.origin!==IA/);
 for(const table of ['library_reading_progress','library_bookmarks','library_reading_history','library_saved_books'])assert.ok(source.includes(table));
 assert.doesNotMatch(source,/service_role|SUPABASE_SERVICE_ROLE_KEY/i);
});
test('offline saving uses the same open-licence policy and retains the local storage cap',()=>{
 const source=read('otlaaly-library-state-v126.js');
 assert.match(source,/function allowedLicense\(value\)/);assert.match(source,/function choosePdf/);
 assert.ok(source.includes('f&&f.private'));assert.ok(source.includes('MAX=25*1024*1024'));
 assert.ok(source.includes('indexedDB.open'));assert.ok(source.includes('access-restricted-item'));assert.ok(source.includes('by-sa')||source.includes('by-nd'));
});
test('library discovery is infinite-scroll, language-strict, and shelves live in the menu',()=>{
 const source=read('otlaaly-library-v152.js'),discovery=read('scripts/otlaaly-library-discovery-v153.js'),html=read('index.html');
 assert.ok(source.includes('state.discovery'));
 assert.ok(source.includes('new IntersectionObserver'));
 assert.ok(source.includes('function exactLanguage(values,expected)'));
 assert.ok(source.includes('verifyArchiveItems(items,state.language||readerLanguage()'));
 assert.ok(source.includes("olParams.set('q',state.query+(olCode?' AND language:'+olCode:''))"));
 assert.ok(discovery.includes('function exactLanguage(values,expected)'));
 assert.ok(discovery.includes('exactLanguage(metadata.language,selectedLanguage()||book.language)'));
 assert.ok(discovery.includes('codes.every(code=>code===expected)'));
 assert.ok(discovery.includes("const CACHE_DB='otlaaly-library-discovery-v153'"));
 assert.ok(discovery.includes("const CACHE_TTL=12*60*60*1000"));
 assert.ok(discovery.includes('function openCacheDb()'));
 assert.ok(discovery.includes('async function readCache(key)'));
 assert.ok(discovery.includes('async function writeCache(record)'));
 assert.ok(discovery.includes('function scheduleStartupWarmup()'));
 assert.ok(discovery.includes('scheduleStartupWarmup()'));
 assert.ok(discovery.includes('cacheIsFresh(cached)'));
 assert.ok(discovery.includes('acceptedCount<target'));
 assert.ok(discovery.includes('canPrefetchAtStartup()'));
 assert.ok(discovery.includes('connection.saveData'));
 assert.ok(html.includes('id="rimLibraryMenuButton"')&&html.includes('id="rimLibraryMenuPanel"'));
 assert.ok(html.includes('data-library-shelf="rimLibraryRecent"'));
});
test('v150 personal shelves have working tab navigation, close control, live counts and PWA caching',()=>{
 const html=read('index.html'),library=read('otlaaly-library-v152.js'),shelves=read('scripts/otlaaly-library-shelves-v150.js'),css=read('otlaaly-library-shelves-v150.css'),sw=read('sw.js'),registration=read('scripts/legacy-local-shell-v90.js');
 assert.doesNotThrow(()=>new Script(shelves));
 for(const id of ['rimLibraryRecent','rimLibrarySaved','rimLibraryBookmarks','rimLibraryOffline'])assert.ok(html.includes('data-library-shelf="'+id+'"'));
 for(const id of ['rimLibraryRecentView','rimLibrarySavedView','rimLibraryBookmarksView','rimLibraryOfflineView'])assert.ok(html.includes('id="'+id+'"'));
 for(const id of ['rimLibraryRecentCount','rimLibrarySavedCount','rimLibraryBookmarksCount','rimLibraryOfflineCount','rimLibraryTotalCount'])assert.ok(html.includes('id="'+id+'"'));
 assert.ok(html.includes('id="rimLibraryMenuClose"'));
 assert.ok(library.includes('selectShelf(button.dataset.libraryShelf)'));
 assert.ok(library.includes("view.hidden=!selected"));
 assert.ok(!library.includes("document.getElementById(button.dataset.libraryShelf)?.scrollIntoView({behavior:'smooth',block:'start'});libraryMenu.hidden=true"));
 assert.ok(css.includes('.rl150-shelf-tabs')&&css.includes('.rl150-shelf-view[hidden]'));
 assert.ok(sw.includes("const CACHE_NAME='otlaaly-shell-v153'"));
 assert.ok(sw.includes("'/scripts/otlaaly-library-shelves-v150.js'"));
 assert.ok(sw.includes("'/otlaaly-library-shelves-v150.css'"));
 assert.ok(registration.includes("register('/sw.js?v=153'"));
});
test('v153 discovery only displays records with real titles, verified covers and exact language',()=>{
 const source=read('scripts/otlaaly-library-discovery-v153.js'),css=read('otlaaly-library-discovery-v151.css'),html=read('index.html'),sw=read('sw.js'),registration=read('scripts/legacy-local-shell-v90.js');
 assert.doesNotThrow(()=>new Script(source));
 assert.ok(source.includes("title:[* TO *]"));
 assert.ok(source.includes("imagecount:[1 TO *]"));
 assert.ok(source.includes("__ia_thumb"));
 assert.ok(source.includes("async function verifyBooks"));
 assert.ok(source.includes("if(!validTitle(title,book.id))return null"));
 assert.ok(source.includes("state.allPage=page"));
 assert.ok(!source.includes("if(state.allPage===1)loadingCards(root,4)"));
 assert.ok(html.includes('name="app-version" content="153"'));
 assert.ok(html.includes('/scripts/otlaaly-library-discovery-v153.js?v=153'));
 assert.ok(html.includes('/otlaaly-library-discovery-v151.css?v=151'));
 assert.ok(sw.includes("const CACHE_NAME='otlaaly-shell-v153'"));
 assert.ok(sw.includes("'/scripts/otlaaly-library-discovery-v153.js'"));
 assert.ok(sw.includes("'/otlaaly-library-discovery-v151.css'"));
 assert.ok(registration.includes("register('/sw.js?v=153'"));
 assert.ok(css.includes('.rl148-sentinel.is-loading')&&css.includes('.rl148-loading-note'));
});
test('v153 preloads at startup and keeps verified library data in persistent IndexedDB cache',()=>{
 const source=read('scripts/otlaaly-library-discovery-v153.js'),html=read('index.html'),sw=read('sw.js'),registration=read('scripts/legacy-local-shell-v90.js');
 assert.doesNotThrow(()=>new Script(source));
 assert.ok(source.includes("const CACHE_DB='otlaaly-library-discovery-v153'"));
 assert.ok(source.includes("const CACHE_TTL=12*60*60*1000"));
 assert.ok(source.includes("window.indexedDB.open(CACHE_DB,1)"));
 assert.ok(source.includes("function scheduleStartupWarmup()"));
 assert.ok(source.includes("if(document.hidden||!canPrefetchAtStartup())return"));
 assert.ok(source.includes("renderBooks(root,cachedBooks.slice(0,8),false)"));
 assert.ok(source.includes("acceptedCount<target"));
 assert.ok(html.includes('name="app-version" content="153"'));
 assert.ok(html.includes('/scripts/otlaaly-library-discovery-v153.js?v=153'));
 assert.ok(sw.includes("const CACHE_NAME='otlaaly-shell-v153'"));
 assert.ok(sw.includes("'/scripts/otlaaly-library-discovery-v153.js'"));
 assert.ok(registration.includes("register('/sw.js?v=153'"));
});
test('Open Library language filtering is edition-specific and linked Archive identifiers are revalidated',()=>{
 const source=read('otlaaly-library-v152.js');
 assert.match(source,/https:\/\/openlibrary\.org\/search\.json/);
 assert.match(source,/language:'\+olCode/);
 assert.match(source,/verifyArchiveItems\(candidates,expected,controller\.signal\)/);
 assert.match(source,/exactLanguage\(data\.metadata\.language,expected\)===expected/);
});


test('v153 library discovery builds curated shelves and enforces the exact selected language',()=>{
 const discovery=read('scripts/otlaaly-library-discovery-v153.js'),css=read('otlaaly-library-discovery-v148.css'),html=read('index.html'),sw=read('sw.js'),registration=read('scripts/legacy-local-shell-v90.js');
 assert.doesNotThrow(()=>new Script(discovery));
 assert.ok(discovery.includes('function exactLanguage(values,expected)'));
 assert.ok(discovery.includes('const language=exactLanguage(doc.language,wanted)'));
 assert.ok(discovery.includes('exactLanguage(metadata.language,selectedLanguage()||book.language)'));
 for(const id of ['popular','literature','history','science','ideas','new'])assert.ok(discovery.includes("id:'"+id+"'"));
 assert.ok(discovery.includes("document.addEventListener('click'"));
 assert.ok(discovery.includes("closest?.('[data-tab=\"library\"]')"));
 assert.ok(discovery.includes('startBrowse()'));
 assert.ok(discovery.includes('new IntersectionObserver'));
 assert.ok(discovery.includes('rl148AllSentinel'));
 assert.ok(html.includes('app-version\" content=\"153\"'));
 assert.ok(html.includes('/scripts/otlaaly-library-discovery-v153.js?v=153'));
 assert.ok(html.includes('/otlaaly-library-discovery-v151.css?v=151'));
 assert.ok(sw.includes("const CACHE_NAME='otlaaly-shell-v153'"));
 assert.ok(sw.includes("'/scripts/otlaaly-library-discovery-v153.js'"));
 assert.ok(sw.includes("'/otlaaly-library-discovery-v151.css'"));
 assert.ok(registration.includes("register('/sw.js?v=153'"));
 assert.ok(css.includes('.rl148-rail')&&css.includes('.rl148-all-grid'));
});
