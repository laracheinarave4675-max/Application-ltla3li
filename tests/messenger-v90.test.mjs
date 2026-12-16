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
test('hangup responds on pointerdown and suppresses the delayed click duplicate',()=>{
 const html=readApplicationSource(root);
 const start=html.indexOf("addEventListener('pointerdown',event=>",html.indexOf('rimHangupPointerHandledAt'));
 const end=html.indexOf("addEventListener('click',event=>",start);
 assert.ok(start>=0&&end>start);
 const pointer=html.slice(start,end);
 assert.ok(pointer.includes("void closeCall(true,'ended')"));
 assert.ok(pointer.includes('event.preventDefault()'));
 assert.ok(html.includes('Date.now()-rimHangupPointerHandledAt<1000'));
});
test('closeCall tears down local media before network cleanup and does not await signaling',()=>{
 const html=readApplicationSource(root);
 const start=html.indexOf('async function closeCall(');
 const end=html.indexOf('async function setupPeerConnection(',start);
 const fn=html.slice(start,end);
 assert.ok(fn.indexOf('callPC.close()')<fn.indexOf('channelToRemove.send('));
 assert.ok(fn.indexOf("track.stop()")<fn.indexOf("sb.from('call_sessions').update"));
 assert.ok(!fn.includes('await channelToRemove.send'));
 assert.ok(!fn.includes('await sb.from(\'call_sessions\').update'));
});
test('camera flip chooses the opposite camera and has a release-and-retry fallback',()=>{
 const html=readApplicationSource(root);
 const start=html.indexOf('async function rimSwitchCameraV90()');
 const end=html.indexOf("rimCallFlipV88')?.addEventListener('click'",start);
 const fn=html.slice(start,end);
 assert.ok(fn.includes('enumerateDevices?.()'));
 assert.ok(fn.includes('facingMode:{exact:nextFacing}'));
 assert.ok(fn.includes('oldTrack.stop()'));
 assert.ok(fn.includes('sender.replaceTrack(nextTrack)'));
 assert.ok(fn.includes('restoreConstraints'));
});
test('chat options hide group-only and individual-only actions correctly',()=>{
 const html=readApplicationSource(root);
 const start=html.indexOf('const syncChatActionsForConversation=()=>');
 const end=html.indexOf('const openMoreActions=()=>',start);
 const fn=html.slice(start,end);
 assert.ok(fn.includes('setVisible(members,group)'));
 assert.ok(fn.includes('setVisible(profile,!group)'));
 assert.ok(fn.includes('setVisible(report,!group)'));
 assert.ok(fn.includes('setVisible(block,!group)'));
 assert.ok(fn.includes("button.style.setProperty('display','none','important')"));
 assert.ok(fn.includes('actions.dataset.conversationType'));
});
test('app assets and service worker are versioned at v90',()=>{
 const html=readApplicationSource(root),sw=read('sw.js');
 assertCurrentShellVersion(html, sw);
});

test('rejection sends its signal without waiting for the server, then cleans up the channel',()=>{
 const html=readApplicationSource(root);
 assert.ok(html.includes('rejectIncomingCallImmediately'));
 assert.ok(html.includes('signalPromise:rejectSignalPromise'));
 assert.ok(html.includes('const channelSignalPromise=options.signalPromise||hangupSignalPromise'));
 assert.ok(html.includes('Promise.race([channelSignalPromise,sendWindow])'));
});
test('chat actions use inline hidden display so important menu styles cannot expose wrong items',()=>{
 const html=readApplicationSource(root);
 assert.ok(html.includes("button.style.setProperty('display','none','important')"));
 assert.ok(html.includes("button.style.removeProperty('display')"));
 assert.ok(html.includes('setVisible(members,group)'));
 assert.ok(html.includes('setVisible(report,!group)'));
});
