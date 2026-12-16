import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { Script } from 'node:vm';
import { assertCurrentShellVersion } from './helpers/assert-shell-version.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = path => readFileSync(resolve(root, path), 'utf8');
const html = read('index.html');
const sw = read('sw.js');
const live = read('scripts/live-data-v90.js');
const gestures = read('messenger-v86.js');
const messageTools = read('otlaaly-message-tools-v100.js');
const preferences = read('otlaaly-chat-prefs-v107.js');
const lifecycle = read('supabase/migrations/20261202213014_messenger_suite_v100_message_lifecycle_and_preferences.sql');

test('active Messenger scripts are linked, cached and parse as browser scripts', () => {
  assertCurrentShellVersion(html, sw);
  for (const asset of ['/scripts/live-data-v90.js', '/messenger-v86.js', '/otlaaly-message-tools-v100.js', '/otlaaly-chat-prefs-v107.js']) {
    assert.ok(html.includes('src="' + asset), 'missing active shell link: ' + asset);
    assert.ok(sw.includes("'" + asset + "'"), 'missing service-worker asset: ' + asset);
  }
  for (const [name, source] of [['live-data-v90.js', live], ['messenger-v86.js', gestures], ['message-tools-v100.js', messageTools], ['chat-prefs-v107.js', preferences]]) {
    assert.doesNotThrow(() => new Script(source, { filename: name }));
  }
});

test('long press on a rendered message opens the shared contextual message menu', () => {
  assert.ok(live.includes('function rimBindMessageInteractions(bubble,message)'));
  assert.ok(live.includes("bubble.addEventListener('touchstart'"));
  assert.ok(live.includes('setTimeout(()=>{'));
  assert.ok(live.includes('window.rimOpenMessageMenuV86'));
  assert.ok(live.includes("menu.id='rimMessageMenu'"));
  assert.ok(gestures.includes("event.touches?.length!==1"));
});

test('message actions include reply, copy, forward, timed edit/withdraw and hide-for-me', () => {
  assert.ok(live.includes('رد على الرسالة'));
  assert.ok(live.includes('نسخ النص'));
  assert.ok(live.includes('إعادة توجيه'));
  assert.ok(live.includes('تعديل الرسالة'));
  assert.ok(live.includes('إلغاء الإرسال للجميع'));
  assert.ok(live.includes('حذف لدي فقط'));
  assert.ok(live.includes("from('message_hidden_for_users').insert"));
  assert.ok(messageTools.includes("from('saved_messages').insert"));
  assert.ok(messageTools.includes("from('message_pins').insert"));
});

test('server enforces message edit/withdrawal windows and user-private saved/hidden records', () => {
  assert.ok(lifecycle.includes("interval '15 minutes'"));
  assert.ok(lifecycle.includes("interval '48 hours'"));
  assert.ok(lifecycle.includes("NEW.body := 'تم حذف هذه الرسالة'"));
  for (const table of ['message_hidden_for_users', 'saved_messages', 'message_pins']) {
    assert.ok(lifecycle.includes('CREATE TABLE IF NOT EXISTS public.' + table));
    assert.ok(lifecycle.includes('ALTER TABLE public.' + table + ' ENABLE ROW LEVEL SECURITY'));
  }
  assert.ok(lifecycle.includes('private.is_conversation_member(m.conversation_id)'));
});

test('per-conversation archive, pin, favorite, mute and theme preferences persist per user', () => {
  const base = read('supabase/migrations/20261202213014_messenger_suite_v100_message_lifecycle_and_preferences.sql');
  const mute = read('supabase/migrations/20261202213718_messenger_suite_v100_respect_conversation_mute.sql');
  for (const column of ['archived_at', 'pinned_at', 'is_favorite', 'muted_until', 'theme_key']) {
    assert.ok(base.includes(column));
    assert.ok(preferences.includes(column));
  }
  assert.ok(mute.includes('cp.muted_until > pg_catalog.now()'));
  assert.ok(preferences.includes("from('conversation_preferences')"));
});
