import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { Script } from 'node:vm';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = path => readFileSync(resolve(root, path), 'utf8');

test('direct calls generate caller ringback and callee ringing, then stop on answer or hangup', () => {
  const tone = read('scripts/call-tone-v131.js');
  const calls = read('scripts/live-data-v90.js');
  assert.doesNotThrow(() => new Script(tone, { filename: 'call-tone-v131.js' }));
  assert.ok(tone.includes('window.rimCallToneV131={start,stop,unlock}'));
  assert.ok(calls.includes("window.rimCallToneV131?.start('outgoing')"));
  assert.ok(calls.includes("window.rimCallToneV131?.start('incoming')"));
  assert.ok(calls.includes("window.rimCallToneV131?.stop()"));
  assert.ok(calls.includes("window.rimCallToneV131?.unlock()"));
  assert.ok(calls.includes("callStatus('يرن · تم إشعار الطرف الآخر، ننتظر قبوله…')"));
  assert.ok(calls.includes("if(p.kind==='answer'&&callPC&&callState==='outgoing')"));
});

test('video calls use one remote audio output to avoid doubled audio and echo', () => {
  const calls = read('scripts/live-data-v90.js');
  assert.ok(calls.includes('remoteVideo.muted=true'));
  assert.ok(calls.includes('remoteAudio.muted=callSpeakerMuted'));
  assert.ok(calls.includes('remoteAudio.srcObject=callRemote'));
  assert.ok(calls.includes('echoCancellation:true,noiseSuppression:true,autoGainControl:true,channelCount:1'));
  assert.ok(calls.includes('getSettings()'));
  assert.ok(calls.includes('getCapabilities()'));
  assert.ok(calls.includes('window.rimCallAudioProcessingV131=snapshot'));
});

test('call push notifications carry the call identity and short TTL', () => {
  const push = read('supabase/functions/rim-push/index.ts');
  const worker = read('sw.js');
  const client = read('otlaaly-push-v121.js');
  assert.ok(push.includes('kind: "call"'));
  assert.ok(push.includes('kind: "group_call"'));
  assert.ok(push.includes('entity_id: entityId'));
  assert.ok(push.includes('ttl = 45'));
  assert.ok(push.includes('ttl = 90'));
  assert.ok(worker.includes('requireInteraction:isCall'));
  assert.ok(worker.includes('vibrate:isCall'));
  assert.ok(worker.includes('rim-incoming-group-call'));
  assert.ok(client.includes("k==='call'"));
  assert.ok(client.includes("k==='group_call'"));
  assert.ok(client.includes('rimOpenCallFromNotificationV131'));
});

test('database triggers dispatch direct and group call invites through existing push notifications', () => {
  const migration = read('supabase/migrations/20261217111747_call_push_notifications_v131.sql');
  assert.ok(migration.includes('call_sessions_push_v131'));
  assert.ok(migration.includes("'call'"));
  assert.ok(migration.includes('rim_notify_group_call_v131'));
  assert.ok(migration.includes("private.is_conversation_member(p_conversation_id)"));
  assert.ok(migration.includes('consume_auth_rate_limit'));
  const kinds = read('supabase/migrations/20261217113007_extend_notification_kinds_call_v131.sql');
  assert.ok(kinds.includes("'call'::text"));
  assert.ok(kinds.includes("'group_call'::text"));
  assert.ok(kinds.includes('notifications_kind_check'));
});

test('v131 group-call interface exposes core WhatsApp-like controls and reactions', () => {
  const group = read('scripts/group-calls-v131.js');
  assert.doesNotThrow(() => new Script(group, { filename: 'group-calls-v131.js' }));
  for (const token of [
    'rimGroupCallMuteV130',
    'rimGroupCallCameraV130',
    'rimGroupCallSpeakerV131',
    'rimGroupCallFlipV131',
    'rimGroupCallHandV131',
    'rimGroupCallLeaveV130',
    'rimGroupCallEndV130',
    'rimGroupCallMinimizeV131',
    'syncTileCameraState',
    'rim-gc-reaction',
    'sendSignal(\'reaction\'',
    'MAX_PARTICIPANTS = 4'
  ]) assert.ok(group.includes(token), 'missing group call UI feature: ' + token);
});

test('v131 shell, worker and service-worker registration all use the same release version', () => {
  const html = read('index.html');
  const worker = read('sw.js');
  const registration = read('scripts/legacy-local-shell-v90.js');
  assert.match(html, /<meta name="app-version" content="131">/);
  assert.match(worker, /CACHE_NAME='otlaaly-shell-v131'/);
  assert.match(registration, /serviceWorker\.register\('\/sw\.js\?v=131'/);
  assert.ok(html.includes('id="rim-call-tone-v131"'));
  assert.ok(html.includes('id="rim-group-calls-v131"'));
});
