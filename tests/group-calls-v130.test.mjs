import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { Script } from 'node:vm';
import { assertCurrentShellVersion } from './helpers/assert-shell-version.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = path => readFileSync(resolve(root, path), 'utf8');

test('current app shell loads and caches the group-call module', () => {
  const html = read('index.html');
  const sw = read('sw.js');
  const registration = read('scripts/legacy-local-shell-v90.js');
  assertCurrentShellVersion(html, sw, registration);
  assert.ok(html.includes('id="rim-group-calls-v132" src="/scripts/group-calls-v131.js?v=132"'));
  assert.ok(sw.includes("'/scripts/group-calls-v131.js'"));
});

test('group-call client parses and uses authenticated private Presence and Broadcast', () => {
  const source = read('scripts/group-calls-v131.js');
  assert.doesNotThrow(() => new Script(source, { filename: 'group-calls-v131.js' }));
  assert.ok(source.includes("const MAX_PARTICIPANTS = 4"));
  assert.ok(source.includes("TOPIC_PREFIX = 'rim-group-call:'"));
  assert.ok(source.includes("private: true"));
  assert.ok(source.includes(".on('presence', { event: 'sync' }"));
  assert.ok(source.includes(".on('broadcast', { event: 'signal' }"));
  assert.ok(source.includes('new RTCPeerConnection({ iceServers'));
  assert.ok(source.includes('rimGroupCallSpeakerV131'));
  assert.ok(source.includes('rimGroupCallFlipV131'));
  assert.ok(source.includes('rimGroupCallHandV131'));
  assert.ok(source.includes('rimGroupCallMinimizeV131'));
  assert.ok(source.includes("sendSignal('reaction'"));
  assert.ok(source.includes("rim_notify_group_call_v131"));
  assert.ok(source.includes("sendSignal('participant-joined'"));
  assert.ok(source.includes("sendSignal('participant-left'"));
  assert.ok(source.includes("sendSignal('call-ended'"));
  assert.ok(!source.includes('new MutationObserver'));
  assert.ok(!source.includes("from('call_sessions')"));
});

test('existing call buttons route only group conversations to the new mesh implementation', () => {
  const source = read('scripts/live-data-v90.js');
  assert.ok(source.includes("window.rimStartGroupCallV130==='function'"));
  assert.ok(source.includes('await window.rimStartGroupCallV130(type)'));
  assert.ok(source.includes('window.rimLoadCallIceServersV130 = loadCallIceServers'));
  assert.ok(!source.includes('iceTransportPolicy'));
});

test('group call Realtime policies restrict private topics to group members', () => {
  const migration = read('supabase/migrations/20261217073627_group_call_realtime_auth_v130.sql');
  assert.ok(migration.includes('group_call_room_read_members_v130'));
  assert.ok(migration.includes('group_call_room_send_members_v130'));
  assert.ok(migration.includes("realtime.messages.extension IN ('broadcast', 'presence')"));
  assert.ok(migration.includes("'^rim-group-call:([0-9a-fA-F-]{36})$'"));
  assert.ok(migration.includes('private.is_conversation_member(c.id)'));
  assert.ok(migration.includes('private.is_group_chat_member(c.id)'));
  assert.ok(migration.includes('c.is_group IS TRUE'));
});
