import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { Script } from 'node:vm';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (path) => readFileSync(resolve(root, path), 'utf8');
const migrationPath = 'supabase/migrations/20261203072335_group_messenger_addons_v102.sql';

test('group messenger v102 UI script parses and is linked from the application shell', () => {
  const script = read('messenger-suite-v102.js');
  const html = read('index.html');
  const sw = read('sw.js');
  assert.doesNotThrow(() => new Script(script, { filename: 'messenger-suite-v102.js' }));
  assert.ok(html.includes('name="app-version" content="104"'));
  assert.ok(html.includes('/messenger-suite-v102.js'));
  assert.ok(html.includes('/messenger-suite-v102.css'));
  assert.ok(sw.includes("const CACHE_NAME='otlaaly-shell-v104'"));
  assert.ok(sw.includes("'/messenger-suite-v102.css','/messenger-suite-v102.js'"));
});

test('additive group tables enable RLS and explicit authenticated grants', () => {
  const migration = read(migrationPath);
  for (const table of [
    'group_join_requests', 'group_invites', 'group_member_tags',
    'group_announcements', 'group_topics'
  ]) {
    assert.ok(migration.includes('CREATE TABLE IF NOT EXISTS public.' + table));
    assert.ok(migration.includes('ALTER TABLE public.' + table + ' ENABLE ROW LEVEL SECURITY'));
  }
  assert.ok(migration.includes('GRANT SELECT,INSERT ON TABLE public.group_invites TO authenticated'));
  assert.ok(migration.includes('groups_read_private_directory_v102'));
  assert.ok(migration.includes('mute_group_mentions boolean NOT NULL DEFAULT false'));
});

test('existing poll and event schemas are reused rather than duplicated', () => {
  const migration = read(migrationPath);
  const suite = read('messenger-suite-v102.js');
  assert.ok(!migration.includes('CREATE TABLE IF NOT EXISTS public.group_polls'));
  assert.ok(!migration.includes('CREATE TABLE IF NOT EXISTS public.group_poll_options'));
  assert.ok(!migration.includes('CREATE TABLE IF NOT EXISTS public.group_poll_votes'));
  assert.ok(!migration.includes('CREATE TABLE IF NOT EXISTS public.group_events'));
  assert.ok(suite.includes('rim_create_group_poll_v102'));
  assert.ok(suite.includes('rim_group_poll_results_v102'));
  assert.ok(suite.includes("group_poll_options(id,label,sort_order)"));
  assert.ok(suite.includes("from('group_event_responses')"));
  assert.ok(suite.includes('rim_group_event_response_counts_v102'));
});

test('join approvals and invitations securely synchronize group and chat membership', () => {
  const migration = read(migrationPath);
  const live = read('scripts/live-data-v90.js');
  const suite = read('messenger-suite-v102.js');
  assert.ok(migration.includes('rim_join_public_group_v102'));
  assert.ok(migration.includes('rim_leave_group_v102'));
  assert.ok(migration.includes('rim_decide_group_join_request_v102'));
  assert.ok(migration.includes('rim_respond_group_invite_v102'));
  assert.ok(migration.includes('INSERT INTO public.conversation_members(conversation_id,user_id)'));
  assert.ok(live.includes('rim_join_public_group_v102'));
  assert.ok(live.includes('rim_respond_group_invite_v102'));
  assert.ok(suite.includes('rim_decide_group_join_request_v102'));
  assert.ok(suite.includes('rim_remove_group_member_v102'));
});

test('group member tags, announcements, and admin-only topic rooms are wired end-to-end', () => {
  const migration = read(migrationPath);
  const suite = read('messenger-suite-v102.js');
  for (const feature of ['group_member_tags', 'group_announcements', 'group_topics']) {
    assert.ok(migration.includes('public.' + feature));
    assert.ok(suite.includes(feature));
  }
  assert.ok(migration.includes('rim_create_group_topic_v102'));
  assert.ok(migration.includes('private.is_group_admin(p_group_id)'));
  assert.ok(suite.includes("navigate('topic-create')"));
  assert.ok(suite.includes('window.rimOpenConversation?.(topic.conversation_id'));
  assert.ok(suite.includes('أدوات المجموعة الكاملة'));
});

test('group-wide @all notifications enforce admin threshold and per-chat mute preference', () => {
  const migration = read(migrationPath);
  const suite = read('messenger-suite-v102.js');
  const community = read('scripts/community-features-v90.js');
  assert.ok(migration.includes("NEW.body !~* '(^|[[:space:]])@all"));
  assert.ok(migration.includes('v_member_count>32'));
  assert.ok(migration.includes('cp.mute_group_mentions=true'));
  assert.ok(migration.includes("'group_mention'"));
  assert.ok(suite.includes('mute_group_mentions'));
  assert.ok(suite.includes('كتم تنبيهات @all'));
  assert.ok(community.includes('group_mention:actor+'));
});

test('group requests and announcements notify members and open the matching in-panel page', () => {
  const migration = read(migrationPath);
  const live = read('scripts/live-data-v90.js');
  const community = read('scripts/community-features-v90.js');
  assert.ok(migration.includes('rim_notify_group_join_request_v102'));
  assert.ok(migration.includes('rim_notify_group_announcement_v102'));
  assert.ok(live.includes("window.rimOpenGroupById=async (groupId,toolsPage='')"));
  assert.ok(community.includes("window.rimOpenGroupById?.(n.entity_id,'requests')"));
  assert.ok(community.includes("window.rimOpenGroupById?.(n.entity_id,'announcements')"));
});
