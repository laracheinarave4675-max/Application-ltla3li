import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { Script } from 'node:vm';
import { readApplicationSource } from './helpers/read-application-source.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = path => readFileSync(resolve(root, path), 'utf8');

test('conversation details use an in-page side panel while message and chat menus stay contextual', () => {
  const html = read('index.html');
  const suite = read('messenger-suite-v102.js');
  const css = read('messenger-suite-v102.css');
  assert.ok(html.includes('id="rimMessengerPanel"'));
  assert.ok(html.includes('id="rimPinnedBannerV100"'));
  assert.ok(html.includes('/messenger-suite-v102.js'));
  assert.ok(html.includes('/messenger-suite-v102.css'));
  assert.ok(suite.includes('window.rimOpenMoreActionsV86=()=>openChatMenuV101()'));
  assert.ok(suite.includes('window.rimOpenMessageMenuV86=(id,x,y)=>openMessagePopoverV101(id,x,y)'));
  assert.ok(suite.includes("menu.id='rimMessageMenu'"));
  assert.ok(suite.includes("menu.id='rimChatActionsMenuV101'"));
  assert.ok(css.includes('#rimChatActionsMenuV101'));
  assert.ok(css.includes('#rimMessageMenu .rim-message-menu-extra-reactions'));
  assert.doesNotMatch(suite, /\bshowModal\s*\(|\bprompt\s*\(|\bconfirm\s*\(/);
  assert.doesNotMatch(css, /::backdrop|dialog\s*\{/i);
  assert.ok(css.includes('.rim-messenger-panel[hidden]'));
  assert.ok(css.includes('@media(max-width:760px)'));
  const profileScript = read('scripts/chat-profile-preview-v90.js');
  assert.doesNotMatch(profileScript, /<dialog|showModal|rimPeerProfileDialog/);
  assert.ok(profileScript.includes('rimOpenMessengerProfileV100'));
});

test('long press message action set includes reply, quick reactions, copy, forward, save, pin, hide and report', () => {
  const suite = read('messenger-suite-v102.js');
  const source = readApplicationSource(root);
  for (const marker of [
    "window.rimOpenMessageMenuV86=(id,x,y)=>openMessagePopoverV101(id,x,y)",
    "window.rimSetReplyV85?.(message)",
    "message_reactions').upsert",
    "saved_messages').insert",
    "message_pins').insert",
    "message_hidden_for_users').upsert",
    "messages').update({",
    "rimForwardMessageV100",
    "targetType:'message'"
  ]) assert.ok(suite.includes(marker), 'missing action bridge: ' + marker);
  assert.ok(source.includes('rimBindMessageInteractions'));
  assert.ok(source.includes('touchstart'));
});

test('server enforces edit and delete-for-everyone windows and disables physical message deletion', () => {
  const migration = read('supabase/migrations/20261202213014_messenger_suite_v100_message_lifecycle_and_preferences.sql');
  assert.ok(migration.includes("interval '15 minutes'"));
  assert.ok(migration.includes("interval '48 hours'"));
  assert.ok(migration.includes("NEW.body := 'تم حذف هذه الرسالة'"));
  assert.ok(migration.includes('DROP POLICY IF EXISTS messages_delete_sender'));
  assert.ok(migration.includes('REVOKE DELETE ON TABLE public.messages FROM authenticated'));
  assert.ok(migration.includes('CREATE POLICY messages_update_sender'));
});

test('per-user hide/save tables and conversation-wide pins enforce RLS membership checks', () => {
  const migration = read('supabase/migrations/20261202213014_messenger_suite_v100_message_lifecycle_and_preferences.sql');
  for (const table of ['message_hidden_for_users','saved_messages','message_pins']) {
    assert.ok(migration.includes('CREATE TABLE IF NOT EXISTS public.' + table));
    assert.ok(migration.includes('ALTER TABLE public.' + table + ' ENABLE ROW LEVEL SECURITY'));
    assert.ok(migration.includes('private.is_conversation_member(m.conversation_id)'));
  }
  assert.ok(migration.includes('pinned_by = (SELECT auth.uid())'));
  assert.ok(migration.includes('v_pin_count >= 4'));
  assert.ok(migration.includes('char_length(emoji) BETWEEN 1 AND 16'));
  const suite = read('messenger-suite-v102.js');
  assert.ok(suite.includes("sb.from('saved_messages').insert("));
  assert.ok(suite.includes("sb.from('message_hidden_for_users').insert("));
});

test('conversation preferences persist pin, archive, favorite, mute and theme separately per user', () => {
  const migration = read('supabase/migrations/20261202213014_messenger_suite_v100_message_lifecycle_and_preferences.sql');
  const suite = read('messenger-suite-v102.js');
  for (const column of ['archived_at','pinned_at','is_favorite','muted_until','theme_key']) {
    assert.ok(migration.includes(column));
    assert.ok(suite.includes(column));
  }
  const muteMigration = read('supabase/migrations/20261202213718_messenger_suite_v100_respect_conversation_mute.sql');
  assert.ok(muteMigration.includes('cp.muted_until > pg_catalog.now()'));
  const compatibility = read('supabase/migrations/20261202215542_messenger_suite_v100_legacy_delete_compatibility.sql');
  assert.ok(compatibility.includes('created_at >= now() - interval \'48 hours\''));
  assert.ok(compatibility.includes('private.is_conversation_member(conversation_id)'));
  assert.ok(compatibility.includes('GRANT DELETE ON TABLE public.messages TO authenticated'));
});

test('application exposes current chat navigation and message reveal without changing live message state', () => {
  const source = readApplicationSource(root);
  assert.ok(source.includes('window.rimReloadMessagesV100='));
  assert.ok(source.includes('window.rimReloadChatsV100='));
  assert.ok(source.includes('window.rimRevealMessageV100='));
  assert.ok(source.includes('window.rimActiveConversationIsGroup='));
  assert.ok(source.includes('window.rimForwardMessageV100='));
});
