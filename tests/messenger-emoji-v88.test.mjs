import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { readApplicationSource } from './helpers/read-application-source.mjs';
import { Script } from 'node:vm';

import { assertCurrentShellVersion } from './helpers/assert-shell-version.mjs';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const read=path=>readFileSync(resolve(root,path),'utf8');

test('emoji picker script parses and the three modes are available',()=>{
 const source=read('messenger-emoji-v88.js');
 assert.doesNotThrow(()=>new Script(source,{filename:'messenger-emoji-v88.js'}));
 for(const token of ['emoji','stickers','gif','rimEmojiPickerV88','rimToggleEmojiPickerV88'])assert.ok(source.includes(token));
});

test('emoji picker supports categories, search, recent and favorites locally',()=>{
 const source=read('messenger-emoji-v88.js');
 for(const token of ['categories','search.addEventListener(\'input\',render)','otla3li:emoji-recent-v88','otla3li:emoji-favorites-v88',"activeCategory==='recent'","activeCategory==='favorites'"])assert.ok(source.includes(token));
 assert.ok(!source.includes('fetch('));
});

test('emoji picker supports skin tone selection and inserts at the draft cursor',()=>{
 const source=read('messenger-emoji-v88.js');
 assert.ok(source.includes('toneEligible'));
 assert.ok(source.includes('toneButtons'));
 assert.ok(source.includes('input.selectionStart'));
 assert.ok(source.includes("input.dispatchEvent(new Event('input',{bubbles:true}))"));
});

test('sticker sending reuses the existing in-app message route; GIF uses local file input',()=>{
 const source=read('messenger-emoji-v88.js');
 assert.ok(source.includes('window.rimSendStickerV86'));
 assert.ok(source.includes("$('rimGifFileV50')?.click()"));
 const core=read('messenger-v86.js');
 assert.ok(core.includes("window.rimToggleEmojiPickerV88('emoji')"));
 assert.ok(core.includes("window.rimToggleEmojiPickerV88('gif')"));
});

test('PWA loads and caches the expression picker on app version 88',()=>{
 const html=readApplicationSource(root),sw=read('sw.js');
 assertCurrentShellVersion(html, sw);
 assert.ok(html.includes('href="/messenger-emoji-v88.css"'));
 assert.ok(html.includes('src="/messenger-emoji-v88.js"'));
 assert.ok(sw.includes("'/messenger-emoji-v88.css'"));
 assert.ok(sw.includes("'/messenger-emoji-v88.js'"));
});

test('emoji picker styles preserve mobile and dark themes',()=>{
 const css=read('messenger-emoji-v88.css');
 assert.ok(css.includes('@media(max-width:600px)'));
 assert.ok(css.includes('html[data-theme="dark"]'));
 assert.ok(css.includes('grid-template-columns:repeat(7'));
});
