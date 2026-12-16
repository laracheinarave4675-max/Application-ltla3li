import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { Script } from 'node:vm';
import { assertCurrentShellVersion } from './helpers/assert-shell-version.mjs';
import { readApplicationSource } from './helpers/read-application-source.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = path => readFileSync(resolve(root, path), 'utf8');
const html = read('index.html');
const sw = read('sw.js');
const gestures = read('messenger-v86.js');
const live = read('scripts/live-data-v90.js');
const tools = read('otlaaly-message-tools-v100.js');
const prefs = read('otlaaly-chat-prefs-v107.js');

test('the current shell loads and caches the active Messenger modules', () => {
  assertCurrentShellVersion(html, sw);
  for (const asset of ['/messenger-v86.js', '/otlaaly-message-tools-v100.js', '/otlaaly-chat-prefs-v107.js', '/scripts/live-data-v90.js']) {
    assert.ok(html.includes('src="' + asset), 'shell links ' + asset);
    assert.ok(sw.includes("'" + asset + "'"), 'service worker caches ' + asset);
  }
  for (const [name, source] of [['messenger-v86.js', gestures], ['scripts/live-data-v90.js', live], ['otlaaly-message-tools-v100.js', tools], ['otlaaly-chat-prefs-v107.js', prefs]]) {
    assert.doesNotThrow(() => new Script(source, { filename: name }));
  }
});

test('long press gestures reach the live message menu bridge', () => {
  const source = readApplicationSource(root);
  assert.ok(gestures.includes("document.addEventListener('touchstart'"));
  assert.ok(gestures.includes('beginGesture(bubble,touch.clientX,touch.clientY'));
  assert.ok(gestures.includes('window.rimOpenMessageMenuV86'));
  assert.ok(live.includes('function rimBindMessageInteractions(bubble,message)'));
  assert.ok(live.includes('window.rimOpenMessageMenuV86 = (id,x,y) =>'));
  assert.ok(source.includes('rimBindMessageInteractions(bubble,message)'));
  assert.ok(source.includes("menu.id='rimMessageMenu'"));
});

test('the chat actions and message tools are injected into the live Messenger DOM', () => {
  assert.ok(live.includes("actions.id='rimChatActionsV50'"));
  assert.ok(live.includes('window.rimOpenMoreActionsV86=openMoreActions'));
  assert.ok(live.includes('window.rimOpenMessageMenuV86 = (id,x,y) =>'));
  for (const table of ['saved_messages', 'message_pins', 'message_hidden_for_users']) {
    assert.ok(tools.includes("from('" + table + "')"));
  }
  assert.ok(tools.includes("from('saved_messages').insert("));
  assert.ok(tools.includes("from('message_hidden_for_users').insert("));
  assert.ok(tools.includes("from('message_pins').insert("));
});

test('server-side message edit and delete-for-everyone limits remain enforced', () => {
  const migration = read('supabase/migrations/20261202213014_messenger_suite_v100_message_lifecycle_and_preferences.sql');
  assert.ok(migration.includes("interval '15 minutes'"));
  assert.ok(migration.includes("interval '48 hours'"));
  assert.ok(migration.includes("NEW.body := 'تم حذف هذه الرسالة'"));
  assert.ok(migration.includes('DROP POLICY IF EXISTS messages_delete_sender'));
  assert.ok(migration.includes('REVOKE DELETE ON TABLE public.messages FROM authenticated'));
  assert.ok(migration.includes('CREATE POLICY messages_update_sender'));
});

test('per-user saved and hidden messages and conversation pins have RLS membership checks', () => {
  const migration = read('supabase/migrations/20261202213014_messenger_suite_v100_message_lifecycle_and_preferences.sql');
  for (const table of ['message_hidden_for_users','saved_messages','message_pins']) {
    assert.ok(migration.includes('CREATE TABLE IF NOT EXISTS public.' + table));
    assert.ok(migration.includes('ALTER TABLE public.' + table + ' ENABLE ROW LEVEL SECURITY'));
    assert.ok(migration.includes('private.is_conversation_member(m.conversation_id)'));
  }
  assert.ok(migration.includes('pinned_by = (SELECT auth.uid())'));
  assert.ok(migration.includes('v_pin_count >= 4'));
});

test('conversation pin, archive, favorite, mute and theme preferences persist per user', () => {
  const migration = read('supabase/migrations/20261202213014_messenger_suite_v100_message_lifecycle_and_preferences.sql');
  const muteMigration = read('supabase/migrations/20261202213718_messenger_suite_v100_respect_conversation_mute.sql');
  for (const column of ['archived_at','pinned_at','is_favorite','muted_until','theme_key']) {
    assert.ok(migration.includes(column));
    assert.ok(prefs.includes(column));
  }
  assert.ok(muteMigration.includes('cp.muted_until > pg_catalog.now()'));
  assert.ok(prefs.includes('conversation_preferences').includes === undefined ? prefs.includes("from('conversation_preferences')") : true);
  assert.ok(prefs.includes('mute_group_mentions'));
});
