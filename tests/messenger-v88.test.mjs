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

test('outgoing audio/video calls acquire local media before waiting for the peer',()=>{
  const html=readApplicationSource(root);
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
  const html=readApplicationSource(root);
  const start=html.indexOf('async function setupPeerConnection(type)');
  const end=html.indexOf('async function applyQueuedIce()',start);
  const source=html.slice(start,end);
  new Script(source);
  assert.ok(source.includes("getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true,channelCount:1},video:type==='video'?callVideoConstraints():false}"));
  assert.ok(source.includes("recordCallAudioSettings(callLocal,'direct')"));
  assert.ok(source.includes("localVideo.srcObject=type==='video'?callLocal:null"));
  assert.ok(source.includes('localVideo.muted=true'));
  assert.ok(source.includes('await localVideo.play()'));
  assert.ok(source.includes("throw new Error('لم يتم تشغيل الكاميرا')"));
});

test('audio and video calls have separate labels, status copy, and controls',()=>{
  const html=readApplicationSource(root);
  for(const token of [
    'rimCallModeV88','rimCallRemotePlaceholderV88','rimCallHintV88',
    'rimCallFlipV88','فيديو · الكاميرا والميكروفون','صوت · الميكروفون',
    'rimCallRemotePlaceholderV88'
  ])assert.ok(html.includes(token));
  assert.ok(html.includes("$('rimCallFlipV88').hidden=!(mediaReady&&callType==='video')"));
});

test('video tracks are distinguished from audio tracks before hiding the remote placeholder',()=>{
  const html=readApplicationSource(root);
  const p=html.indexOf('callPC.ontrack=async event=>');
  const end=html.indexOf('callPC.onicecandidate=',p);
  const source=html.slice(p,end);
  assert.ok(source.includes("event.track.kind==='video'"));
  assert.ok(source.includes("callRemote.getVideoTracks().length"));
  assert.ok(source.includes("remoteAudio.srcObject=callRemote"));
});

test('chat options use one native modal path with no competing manual backdrop',()=>{
  const js=read('messenger-v86.js');
  assert.ok(js.includes("const more=closest(event.target,'#rimChatMoreV50')"));
  assert.ok(js.includes("window.rimOpenMoreActionsV86"));
  const html=readApplicationSource(root);
  assert.ok(html.includes('const openMoreActions=()=>'));
  assert.ok(html.includes('actions.showModal()'));
  assert.ok(html.includes('window.rimOpenMoreActionsV86=openMoreActions'));
  assert.ok(html.includes('window.rimCloseMoreActionsV88=closeMoreActions'));
  assert.ok(html.includes("$('rimCloseActionsV50')?.addEventListener('click',closeMoreActions)"));
  assert.ok(html.includes("actions.addEventListener('close'"));
  assert.ok(!html.includes('rimChatActionsBackdropV88'));
  assert.ok(!html.includes('actions.show()'));
  assert.ok(!html.includes("actions.style.setProperty('display','block','important')"));
});


test('PWA shell and assets are versioned to v88',()=>{
  const html=readApplicationSource(root);
  const sw=read('sw.js');
  assertCurrentShellVersion(html, sw);
  assert.ok(html.includes('href="/messenger-v86.css"'));
  assert.ok(html.includes('src="/messenger-v86.js"'));
  assert.ok(sw.includes("'/messenger-v86.css'"));
  assert.ok(sw.includes("'/messenger-v86.js'"));
});

test('video call renders local camera full-size while waiting and swaps to remote video on track',()=>{
  const html=readApplicationSource(root);
  const css=read('messenger-v86.css');
  assert.ok(html.includes("callDialog.dataset.remoteVideo=type==='video'?'waiting':'none'"));
  assert.ok(html.includes("callDialog.dataset.remoteVideo='connected'"));
  assert.ok(css.includes('[data-mode="video"][data-remote-video="waiting"] #rimLocalVideoV50'));
  assert.ok(css.includes('[data-mode="video"][data-remote-video="connected"] #rimRemoteVideoV50'));
});
test('video camera is reset and tracks are cleaned after the call ends',()=>{
  const html=readApplicationSource(root);
  assert.ok(html.includes("callDialog.dataset.mode='notice'"));
  assert.ok(html.includes("$('rimLocalVideoV50').hidden=true"));
  assert.ok(html.includes("$('rimRemoteVideoV50').hidden=true"));
  assert.ok(html.includes("callLocal.getTracks().forEach(track=>{try{track.stop();}catch{}})"));
});
