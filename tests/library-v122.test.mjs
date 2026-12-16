import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Script } from 'node:vm';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('library v122 module parses as classic JavaScript',()=>{
 const source=read('otlaaly-library-v122.js');
 assert.doesNotThrow(()=>new Script(source,{filename:'otlaaly-library-v122.js'}));
});
test('library v122 embeds only the official Internet Archive reader origin',()=>{
 const source=read('otlaaly-library-v122.js');
 assert.match(source,/const IA_ORIGIN='https:\/\/archive\.org'/);
 assert.match(source,/return IA_ORIGIN\+'\/embed\/'/);
 assert.doesNotMatch(source,/window\.location\s*=|location\.href\s*=/);
});
test('library v122 rejects malformed identifiers before building reader URLs',()=>{
 const source=read('otlaaly-library-v122.js');
 assert.match(source,/function safeId\(id\)\{return typeof id==='string'&&\/\^\[A-Za-z0-9\.\_-\]\{1,120\}\$\//);
 assert.match(source,/if\(!safeId\(id\)\)return null/);
});
test('library keeps personal PDFs in existing local storage and does not change Supabase policies',()=>{
 const source=read('otlaaly-library-v122.js');
 assert.match(source,/localStorage\.getItem\('rim_pdfs'\)/);
 assert.doesNotMatch(source,/SUPABASE_SERVICE_ROLE_KEY|service_role/i);
});

test('library pagination can be retried after a failed archive request',()=>{
 const source=read('otlaaly-library-v122.js');
 assert.match(source,/if\(reset\)\{state\.page=1;state\.items=\[\];state\.query=q;state\.language=\$\('rimLibraryLanguage'\)\.value;\$\('rimLibraryLoadMore'\)\.hidden=true\}/);
 assert.match(source,/catch\(e\)\{if\(!reset\)state\.page=Math\.max\(1,state\.page-1\)/);
 assert.match(source,/finally\{state\.loading=false;\$\('rimLibrarySearchButton'\)\.disabled=false;\$\('rimLibraryLoadMore'\)\.disabled=false\}/);
});

test('library v122 is linked after Supabase bootstrap and precached in the v123 PWA shell',()=>{
 const html=read('index.html');
 const sw=read('sw.js');
 const registration=read('scripts/legacy-local-shell-v90.js');
 assert.match(html,/<meta name="app-version" content="123">/);
 assert.ok(html.includes('href="/otlaaly-library-v122.css?v=123"'));
 assert.ok(html.includes('src="/otlaaly-library-v122.js?v=123"'));
 assert.ok(sw.includes("const CACHE_NAME='otlaaly-shell-v123'"));
 assert.ok(sw.includes("'/otlaaly-library-v122.js'"));
 assert.ok(sw.includes("'/otlaaly-library-v122.css'"));
 assert.ok(registration.includes("serviceWorker.register('/sw.js?v=123'"));
 assert.ok(html.indexOf('supabase-bootstrap-v90.js') < html.indexOf('otlaaly-library-v122.js'));
});
