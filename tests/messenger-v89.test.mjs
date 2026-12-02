import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { readApplicationSource } from './helpers/read-application-source.mjs';
import { Script } from 'node:vm';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const read=path=>readFileSync(resolve(root,path),'utf8');
test('caller and callee set distinct call roles',()=>{
 const html=readApplicationSource(root);
 assert.ok(html.includes("callDialog.dataset.callRole='outgoing'"));
 assert.ok(html.includes("callDialog.dataset.callRole='incoming'"));
 assert.ok(html.includes("callDialog.dataset.callRole='active'"));
 assert.ok(html.includes("callDialog.dataset.callRole='notice'"));
});
test('incoming call alone shows accept/reject and media controls are hidden until answer',()=>{
 const css=read('messenger-emoji-v88.css'),html=readApplicationSource(root);
 assert.ok(css.includes('.rim-call-dialog-v50 .rim-call-actions-v66 button[hidden]{display:none!important'));
 assert.ok(css.includes('[data-call-role="outgoing"] #rimCallAcceptV50'));
 assert.ok(css.includes('[data-call-role="incoming"] #rimCallMuteV66'));
 assert.ok(html.includes('callButtons(true,true,false)'));
 assert.ok(html.includes('callButtons(false,false,true)'));
});
test('permission failures are translated and shown as notice, not an incoming call',()=>{
 const html=readApplicationSource(root);
 assert.ok(html.includes('لم تسمح أذونات المتصفح باستخدام'));
 assert.ok(html.includes("callDialog.dataset.callRole='notice'"));
});
test('Unicode emoji dataset is complete from fully-qualified Unicode 17 records',()=>{
 const source=read('messenger-emoji-data-v89.js');
 assert.doesNotThrow(()=>new Script(source));
 const rows=source.match(/window\.RIM_EMOJI_DATA_V89=(\[[\s\S]*\]);/);
 assert.ok(rows);
 const data=JSON.parse(rows[1]);
 assert.ok(data.length>3000);
 assert.ok(data.filter(row=>row[3]).length>1400,'Arabic CLDR names should be populated');
 const categories=new Set(data.map(row=>row[2]));
 for(const name of ['faces','people','animals','food','travel','activity','objects','symbols','flags'])assert.ok(categories.has(name));
 assert.ok(data.some(row=>row[0].includes('\u200d')),'ZWJ sequences should be included');
 assert.ok(data.some(row=>Array.from(row[0]).some(char=>{const cp=char.codePointAt(0);return cp>=0x1F1E6&&cp<=0x1F1FF;})),'flag sequences should be included');
});
test('picker consumes full dataset and keeps local recent/favorite storage',()=>{
 const source=read('messenger-emoji-v88.js');
 assert.ok(source.includes('window.RIM_EMOJI_DATA_V89'));
 assert.ok(source.includes('emojiRows.map(([emoji,label,category,arabic])'));
 assert.ok(source.includes('otla3li:emoji-recent-v89'));
 assert.ok(source.includes('otla3li:emoji-favorites-v89'));
 const html=readApplicationSource(root),sw=read('sw.js');
 assert.ok(html.includes('src="/messenger-emoji-data-v89.js"'));
 assert.ok(sw.includes("'/messenger-emoji-data-v89.js'"));
});
