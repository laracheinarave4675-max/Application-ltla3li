import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { Script } from 'node:vm';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const read=path=>readFileSync(resolve(root,path),'utf8');

test('outgoing audio/video calls acquire local media before waiting for the peer',()=>{
  const html=read('index.html');
  const start=html.indexOf('async function startCall(type)');
  const end=html.indexOf('async function acceptCall()',start);
  assert.ok(start>=0&&end>start);
  const source=html.slice(start,end);
  new Script(source);
  const setup=source.indexOf('await setupPeerConnection(type)');
  const peer=source.indexOf('await activePeer()');
  const channel=source.indexOf('await joinCallChannel(requestedConversation)');
  const wait=source.indexOf('waitForCallPeer(35000)');
  assert.ok(setup>=0&&peer>setup&&channel>peer&&wait>channel);
});

test('local camera preview is bound to a muted video element and actively played',()=>{
  const html=read('index.html');
  const start=html.indexOf('async function setupPeerConnection(type)');
  const end=html.indexOf('async function applyQueuedIce()',start);
  const source=html.slice(start,end);
  new Script(source);
  assert.ok(source.includes("getUserMedia({audio:true,video:type==='video'})"));
  assert.ok(source.includes("localVideo.srcObject=type==='video'?callLocal:null"));
  assert.ok(source.includes('localVideo.muted=true'));
  assert.ok(source.includes('await localVideo.play()'));
  assert.ok(source.includes("throw new Error('لم يتم تشغيل الكاميرا')"));
});

test('audio and video calls have separate labels, status copy, and controls',()=>{
  const html=read('index.html');
  for(const token of [
    'rimCallModeV88','rimCallRemotePlaceholderV88','rimCallHintV88',
    'rimCallFlipV88','فيديو · الكاميرا والميكروفون','صوت · الميكروفون',
    'rimCallRemotePlaceholderV88'
  ])assert.ok(html.includes(token));
  assert.ok(html.includes("$('rimCallFlipV88').hidden=!(mediaReady&&callType==='video')"));
});

test('video tracks are distinguished from audio tracks before hiding the remote placeholder',()=>{
  const html=read('index.html');
  const p=html.indexOf('callPC.ontrack=async event=>');
  const end=html.indexOf('callPC.onicecandidate=',p);
  const source=html.slice(p,end);
  assert.ok(source.includes("event.track.kind==='video'"));
  assert.ok(source.includes("callRemote.getVideoTracks().length"));
  assert.ok(source.includes("remoteAudio.srcObject=callRemote"));
});

test('chat options use one click path, a visible backdrop, and explicit close handling',()=>{
  const js=read('messenger-v86.js');
  assert.ok(js.includes("const more=closest(event.target,'#rimChatMoreV50')"));
  assert.ok(!js.includes("if(closest(event.target,'#rimChatMoreV50'))openActions()"));
  const html=read('index.html');
  assert.ok(html.includes("actionsBackdrop.id='rimChatActionsBackdropV88'"));
  assert.ok(html.includes('actions.show()'));
  assert.ok(html.includes('window.rimCloseMoreActionsV88=closeMoreActions'));
  assert.ok(html.includes("actionsBackdrop.addEventListener('click',closeMoreActions)"));
  assert.ok(html.includes("$('rimCloseActionsV50')?.addEventListener('click',closeMoreActions)"));
  assert.ok(html.includes("actions.addEventListener('close'"));
  assert.ok(!html.includes("document.addEventListener('pointerup',event=>{\n    const more=event.target.closest('#rimChatMoreV50')"));
});

test('PWA shell and assets are versioned to v88',()=>{
  const html=read('index.html');
  const sw=read('sw.js');
  assert.ok(html.includes('name="app-version" content="88"'));
  assert.ok(sw.includes("const CACHE_NAME='otlaaly-shell-v88'"));
  assert.ok(html.includes('href="/messenger-v86.css"'));
  assert.ok(html.includes('src="/messenger-v86.js"'));
  assert.ok(sw.includes("'/messenger-v86.css'"));
  assert.ok(sw.includes("'/messenger-v86.js'"));
});
