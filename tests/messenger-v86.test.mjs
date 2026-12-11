import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { readApplicationSource } from './helpers/read-application-source.mjs';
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
  const html = readApplicationSource(root);
  assert.ok(html.includes('window.__otla3liMessengerV86Gestures = true;'));
  assert.ok(html.includes('if(window.__otla3liMessengerV86Gestures){window.__rimMessageGesturesV78=true;return;}'));
  assert.ok(html.includes('window.rimOpenMessageMenuV86 = (id,x,y) =>'));
  assert.ok(html.includes('window.rimSendStickerV86 = (sticker) => sendSticker(sticker)'));
});

test('PWA v86 assets and application version are aligned', () => {
  const html = readApplicationSource(root);
  const worker = read('sw.js');
  assert.ok(html.includes('name="app-version" content="109"'));
  assert.ok(html.includes('href="/messenger-v86.css"'));
  assert.ok(html.includes('src="/messenger-v86.js"'));
  assert.ok(worker.includes("const CACHE_NAME='otlaaly-shell-v109'"));
  assert.ok(worker.includes("'/messenger-v86.css'"));
  assert.ok(worker.includes("'/messenger-v86.js'"));
});

test('Messenger v87 never forces a closed dialog to remain displayed', () => {
  const source = read('messenger-v86.js');
  assert.ok(source.includes('if(dialog.open)return;'));
  assert.ok(!source.includes("dialog.style.setProperty('display','block','important')"));
  assert.ok(source.includes('Never force [open] or display:block'));
  const html = readApplicationSource(root);
  assert.ok(html.includes("actions.addEventListener('close'"));
  assert.ok(html.includes("actions.addEventListener('cancel'"));
  assert.ok(html.includes("actions.addEventListener('cancel'"));
  assert.ok(html.includes('window.rimCloseMoreActionsV88'));
  assert.ok(!html.includes('rimChatActionsBackdropV88'));
});
test('Messenger v87 gives the options dialog readable colors and touch-friendly close controls', () => {
  const css = read('messenger-v86.css');
  assert.ok(css.includes('#rimChatActionsV50 .rim-privacy-head b{color:#f3fff7!important'));
  assert.ok(css.includes('#rimChatActionsV50 #rimCloseActionsV50'));
  assert.ok(css.includes('max-height:84dvh'));
});

test('Messenger v88 uses one native modal path for conversation options', () => {
  const html = readApplicationSource(root);
  const messenger = read('messenger-v86.js');
  assert.ok(html.includes('const openMoreActions=()=>'));
  assert.ok(html.includes('actions.showModal()'));
  assert.ok(html.includes('actions.addEventListener(\'close\''));
  assert.ok(html.includes('actions.addEventListener(\'cancel\''));
  assert.ok(!html.includes('rimChatActionsBackdropV88'));
  assert.ok(!html.includes('actions.show();'));
  assert.ok(!html.includes('actions.style.setProperty(\'display\',\'block\',\'important\')'));
  assert.ok(messenger.includes('window.rimOpenMoreActionsV86'));
  assert.ok(messenger.includes('dialog.showModal()'));
});

test('Messenger v88 prepares local media before waiting for the other caller', () => {
  const html = readApplicationSource(root);
  const start = html.indexOf('async function startCall(type)');
  const setup = html.indexOf('await setupPeerConnection(type);', start);
  const wait = html.indexOf('waitForCallPeer(35000)', start);
  const row = html.indexOf("from('call_sessions').insert", start);
  assert.ok(start >= 0 && setup > start && wait > setup && row > wait);
  assert.ok(html.includes("localVideo.srcObject=type==='video'?callLocal:null"));
  assert.ok(html.includes("await localVideo.play()"));
  assert.ok(html.includes("callDialog.dataset.remoteVideo='connected'") || html.includes("callDialog.dataset.remoteVideo='waiting'"));
});

test('Messenger v88 distinguishes audio/video call surfaces and camera controls', () => {
  const html = readApplicationSource(root);
  const css = read('messenger-v86.css');
  assert.ok(html.includes('rimCallModeV88'));
  assert.ok(html.includes('rimCallRemotePlaceholderV88'));
  assert.ok(html.includes('rimCallFlipV88'));
  assert.ok(html.includes('window.RTCPeerConnection'));
  assert.ok(html.includes("callDialog.dataset.mode=callType"));
  assert.ok(css.includes('[data-mode="video"][data-remote-video="waiting"] #rimLocalVideoV50'));
  assert.ok(css.includes('[data-mode="video"][data-remote-video="connected"] #rimRemoteVideoV50'));
  assert.ok(css.includes('[data-mode="audio"] #rimCallRemotePlaceholderV88'));
  assert.ok(css.includes('min-height:0!important'));
  assert.ok(css.includes('@media(max-width:600px)'));
});

test('call cleanup hides media after the call is ended or failed', () => {
  const html = readApplicationSource(root);
  assert.ok(html.includes("callDialog.dataset.mode='notice'"));
  assert.ok(html.includes("$('rimLocalVideoV50').hidden=true"));
  assert.ok(html.includes("$('rimRemoteVideoV50').hidden=true"));
});


test('v111 binds long press directly to each message bubble and bypasses duplicate delegation',()=>{
 const live=read('scripts/live-data-v90.js');
 const gesture=read('messenger-v86.js');
 assert.ok(live.includes("bubble.dataset.rimDirectLongPressV111='1'"));
 assert.ok(live.includes("bubble.addEventListener('touchstart'"));
 assert.ok(live.includes("bubble.addEventListener('pointerdown'"));
 assert.ok(live.includes("rimOpenMessageMenu(message,x,y)"));
 assert.ok(gesture.includes("bubble.dataset.rimDirectLongPressV111==='1'"));
 assert.doesNotThrow(()=>new Script(live,{filename:'live-data-v90.js'}));
 assert.doesNotThrow(()=>new Script(gesture,{filename:'messenger-v86.js'}));
});

test('message long-press menu builds its reaction row without an undefined global',()=>{
 const live=read('scripts/live-data-v90.js');
 const start=live.indexOf('function rimOpenMessageMenu(message,x,y)');
 const end=live.indexOf('window.rimOpenMessageMenuV86',start);
 assert.ok(start>=0&&end>start,'Message menu builder was not found');
 const menu=live.slice(start,end);
 assert.ok(menu.includes("['👍','❤️','😂','😮','😢','🙏'].forEach(emoji=>"));
 assert.ok(!menu.includes('rimReactionSet'));
 assert.doesNotThrow(()=>new Script(live,{filename:'live-data-v90.js'}));
});
