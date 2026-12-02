import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const read=path=>readFileSync(resolve(root,path),'utf8');

test('historical v87 assets are not loaded beside the current v90 messenger',()=>{
 const html=read('index.html'),sw=read('sw.js');
 assert.ok(html.includes('name="app-version" content="90"'));
 assert.ok(sw.includes("const CACHE_NAME='otlaaly-shell-v90'"));
 assert.ok(!html.includes('src="/messenger-v87.js"'));
 assert.ok(!html.includes('href="/messenger-v87.css"'));
 assert.ok(!sw.includes("'/messenger-v87.js'"));
});
test('the active call UI uses current call roles and expression picker',()=>{
 const html=read('index.html'),picker=read('messenger-emoji-v88.js');
 assert.ok(html.includes("callDialog.dataset.callRole='outgoing'"));
 assert.ok(html.includes("callDialog.dataset.callRole='incoming'"));
 assert.ok(picker.includes('rimEmojiPickerV88'));
 assert.ok(picker.includes('window.RIM_EMOJI_DATA_V89'));
});
