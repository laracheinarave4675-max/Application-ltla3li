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
