import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { Script } from 'node:vm';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (path) => readFileSync(resolve(root, path), 'utf8');

test('Messenger v86 script parses and replaces the legacy touch gesture handler', () => {
  const source = read('messenger-v86.js');
  assert.doesNotThrow(() => new Script(source, { filename: 'messenger-v86.js' }));
  assert.ok(source.includes('__otla3liMessengerV86Gestures'));
  assert.ok(source.includes('pointerdown'));
  assert.ok(source.includes('rimOpenMessageMenuV86'));
});

test('Messenger v86 centralizes dynamic menu, calls, stickers, and GIF actions', () => {
  const source = read('messenger-v86.js');
  for (const id of ['#rimChatMoreV50', '#rimStickerBtnV50', '#rimGifBtnV50', '#rimStickerTrayV50 [data-sticker]']) {
    assert.ok(source.includes(id), 'Missing delegated control ' + id);
  }
  assert.ok(source.includes('rimOpenMoreActionsV86'));
  assert.ok(source.includes('rimSendStickerV86'));
  assert.ok(source.includes('rimStartCallV86'));
});

test('Messenger v86 enforces contrast and visible mobile action targets', () => {
  const css = read('messenger-v86.css');
  assert.ok(css.includes('opacity:1!important'));
  assert.ok(css.includes('stroke:#075b3f!important'));
  assert.ok(css.includes('#rimChatActionsV50[open]'));
  assert.ok(css.includes('#rimMessageMenu'));
  assert.ok(css.includes('@media(max-width:760px)'));
});

test('the legacy long-press handler yields to v86 before registering duplicate listeners', () => {
  const html = read('index.html');
  assert.ok(html.includes('window.__otla3liMessengerV86Gestures = true;'));
  assert.ok(html.includes('if(window.__otla3liMessengerV86Gestures){window.__rimMessageGesturesV78=true;return;}'));
  assert.ok(html.includes('window.rimOpenMessageMenuV86 = (id,x,y) =>'));
  assert.ok(html.includes('window.rimSendStickerV86 = (sticker) => sendSticker(sticker)'));
});

test('PWA v86 assets and application version are aligned', () => {
  const html = read('index.html');
  const worker = read('sw.js');
  assert.ok(html.includes('name="app-version" content="86"'));
  assert.ok(html.includes('href="/messenger-v86.css"'));
  assert.ok(html.includes('src="/messenger-v86.js"'));
  assert.ok(worker.includes("const CACHE_NAME='otlaaly-shell-v86'"));
  assert.ok(worker.includes("'/messenger-v86.css'"));
  assert.ok(worker.includes("'/messenger-v86.js'"));
});
