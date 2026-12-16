import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Script } from 'node:vm';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');

test('library reader module parses as classic JavaScript',()=>{
 const source=read('otlaaly-library-v122.js');
 assert.doesNotThrow(()=>new Script(source,{filename:'otlaaly-library-v122.js'}));
});

test('library embeds only the official Internet Archive reader origin',()=>{
 const source=read('otlaaly-library-v122.js');
 assert.match(source,/const IA_ORIGIN='https:\/\/archive\.org'/);
 assert.match(source,/return IA_ORIGIN\+'\/embed\/'/);
 assert.doesNotMatch(source,/window\.location\s*=|location\.href\s*=/);
});

test('library rejects malformed identifiers before building reader URLs',()=>{
 const source=read('otlaaly-library-v122.js');
 assert.match(source,/function safeId\(id\)\{return typeof id==='string'&&\/\^\[A-Za-z0-9\.\_-\]\{1,120\}\$\//);
 assert.match(source,/if\(!safeId\(id\)\)return null/);
});

test('library keeps personal PDFs in existing local storage and does not change Supabase policies',()=>{
 const source=read('otlaaly-library-v122.js');
 assert.match(source,/localStorage\.getItem\('rim_pdfs'\)/);
 assert.match(source,/URL\.createObjectURL\(new Blob\(\[bytes\],\{type:'application\/pdf'\}\)\)/);
 assert.doesNotMatch(source,/SUPABASE_SERVICE_ROLE_KEY|service_role/i);
});

test('library pagination can be retried after a failed archive request',()=>{
 const source=read('otlaaly-library-v122.js');
 assert.match(source,/if\(reset\)\{state\.page=1;state\.items=\[\];state\.query=q;state\.language=\$\('rimLibraryLanguage'\)\.value;\$\('rimLibraryLoadMore'\)\.hidden=true;renderLoading\(\)\}/);
 assert.match(source,/catch\(error\)\{[\s\S]*?if\(!reset\)state\.page=Math\.max\(1,state\.page-1\)/);
 assert.match(source,/if\(requestId===state\.requestId\)\{state\.loading=false;state\.controller=null;\$\('rimLibrarySearchButton'\)\.disabled=false/);
});

test('library performs debounced live search and cancels stale requests',()=>{
 const source=read('otlaaly-library-v122.js');
 assert.match(source,/addEventListener\('input',scheduleSearch\)/);
 assert.match(source,/state\.debounceTimer=setTimeout\(\(\)=>search\(true\),460\)/);
 assert.match(source,/state\.controller\.abort\(\)/);
 assert.match(source,/signal:controller\.signal/);
});

test('reader fills the viewport and provides auto-hiding controls',()=>{
 const source=read('otlaaly-library-v122.js');
 const css=read('otlaaly-library-v122.css');
 const html=read('index.html');
 assert.match(source,/setTimeout\(\(\)=>setReaderChrome\(false\),2800\)/);
 assert.ok(html.includes('id="rimLibraryReaderReveal"'));
 assert.match(css,/#library \.rim-library-reader\{[\s\S]*?position:fixed;inset:0/);
 assert.match(css,/rim-library-reader\.rim-library-chrome-hidden \.rim-library-reader-head/);
});

test('library screens and fields use the dark app theme instead of fixed white surfaces',()=>{
 const css=read('otlaaly-library-v122.css');
 assert.match(css,/html\[data-theme="dark"\] #library/);
 assert.match(css,/html\[data-theme="dark"\] #library #rimLibrarySearchInput[\s\S]*?background:#121d17!important/);
 assert.match(css,/html\[data-theme="dark"\] #library \.rim-library-reader-frame/);
});

test('library v126 is linked after Supabase bootstrap and precached in the v126 PWA shell',()=>{
 const html=read('index.html');
 const sw=read('sw.js');
 const registration=read('scripts/legacy-local-shell-v90.js');
 assert.match(html,/<meta name="app-version" content="126">/);
 assert.ok(html.includes('href="/otlaaly-library-v122.css?v=126"'));
 assert.ok(html.includes('src="/otlaaly-library-v122.js?v=126"'));
 assert.ok(sw.includes("const CACHE_NAME='otlaaly-shell-v126'"));
 assert.ok(sw.includes("'/otlaaly-library-v122.js'"));
 assert.ok(sw.includes("'/otlaaly-library-v122.css'"));
 assert.ok(sw.includes("'/otlaaly-library-state-v126.js'"));
 assert.ok(registration.includes("serviceWorker.register('/sw.js?v=126'"));
 assert.ok(html.indexOf('supabase-bootstrap-v90.js') < html.indexOf('otlaaly-library-v122.js'));
});

// v124 release checks cover adaptive theming, live discovery, and immersive reader chrome.


test('reader shows a localized loading state, a timeout recovery action, and a retry path',()=>{
 const source=read('otlaaly-library-v122.js');
 const html=read('index.html');
 const css=read('otlaaly-library-v122.css');
 assert.ok(html.includes('id="rimLibraryReaderLoading"'));
 assert.ok(html.includes('id="rimLibraryReaderRetry"'));
 assert.match(source,/window\.rimLanguage/);
 assert.match(source,/Chargement du livre/);
 assert.match(source,/جارٍ تحميل الكتاب/);
 assert.match(source,/setTimeout\(\(\)=>\{[\s\S]*?setReaderLoading\('timeout'\)[\s\S]*?\},25000\)/);
 assert.match(source,/addEventListener\('click',retryReader\)/);
 assert.match(css,/rim-library-reader-spinner/);
 assert.match(css,/rim-library-reader-loading\[hidden\]/);
});

test('library v126 state source validates BookReader frame messages, sync tables and no service-role key',()=>{
 const source=read('otlaaly-library-state-v126.js');
 assert.doesNotThrow(()=>new Script(source,{filename:'otlaaly-library-state-v126.js'}));
 assert.match(source,/event\.origin!==IA/);
 assert.match(source,/event\.source!==frame\.contentWindow/);
 assert.match(source,/bookReaderFragmentChange/);
 for(const table of ['library_reading_progress','library_bookmarks','library_reading_history','library_saved_books'])assert.ok(source.includes(table));
 assert.doesNotMatch(source,/service_role|SUPABASE_SERVICE_ROLE_KEY/i);
});
test('offline storage is opt-in and limited to item-level CC0 public PDFs within the size cap',()=>{
 const source=read('otlaaly-library-state-v126.js');
 assert.match(source,/CC0='\/publicdomain\/zero\/1\.0\/'/);
 assert.match(source,/function choosePdf|function cc0/);
 assert.match(source,/f\.format/);
 assert.match(source,/f\.private/);
 assert.match(source,/MAX=25\*1024\*1024/);
 assert.match(source,/indexedDB\.open/);
 assert.match(source,/access-restricted-item/);
});
test('Open Library contributes catalogue metadata only when a valid Internet Archive identifier exists',()=>{
 const source=read('otlaaly-library-v122.js');
 assert.match(source,/https:\/\/openlibrary\.org\/search\.json/);
 assert.match(source,/if\(!safeId\(rawId\)\|\|seen\.has\(rawId\)\)return/);
 assert.match(source,/Open Library metadata/);
});

test('versioned PWA requests can reuse unversioned pre-cached shell assets while offline',()=>{
 const sw=read('sw.js');
 assert.match(sw,/c\.match\(q\)\|\|await c\.match\(u\.pathname\)/);
 assert.ok(sw.includes("'/otlaaly-library-state-v126.js'"));
});
