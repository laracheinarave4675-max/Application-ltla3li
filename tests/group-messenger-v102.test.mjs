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
const access = read('otlaaly-group-access-v117.js');
const groups = read('otlaaly-groups-hub-v99.js');
const prefs = read('otlaaly-chat-prefs-v107.js');
const community = read('scripts/community-features-v90.js');
const migration = read('supabase/migrations/20261203072335_group_messenger_addons_v102.sql');

test('active group tools are linked from the current shell and cached by its service worker', () => {
  assertCurrentShellVersion(html, sw);
  for (const asset of ['/otlaaly-group-access-v117.js', '/otlaaly-groups-hub-v99.js', '/otlaaly-chat-prefs-v107.js']) {
    assert.ok(html.includes('src="' + asset), 'shell links ' + asset);
    assert.ok(sw.includes("'" + asset + "'"), 'service worker caches ' + asset);
  }
  assert.doesNotThrow(() => new Script(access, { filename: 'otlaaly-group-access-v117.js' }));
  assert.doesNotThrow(() => new Script(groups, { filename: 'otlaaly-groups-hub-v99.js' }));
  assert.doesNotThrow(() => new Script(prefs, { filename: 'otlaaly-chat-prefs-v107.js' }));
});

test('group invitations and join requests use the guarded membership RPCs', () => {
  for (const table of ['group_join_requests', 'group_invites', 'group_member_tags', 'group_announcements', 'group_topics']) {
    assert.ok(migration.includes('CREATE TABLE IF NOT EXISTS public.' + table));
    assert.ok(migration.includes('ALTER TABLE public.' + table + ' ENABLE ROW LEVEL SECURITY'));
  }
  assert.ok(migration.includes('rim_join_public_group_v102'));
  assert.ok(migration.includes('rim_leave_group_v102'));
  assert.ok(migration.includes('rim_decide_group_join_request_v102'));
  assert.ok(migration.includes('rim_respond_group_invite_v102'));
  assert.ok(migration.includes('INSERT INTO public.conversation_members(conversation_id,user_id)'));
  assert.ok(access.includes("sb.rpc('rim_respond_group_invite_v102'"));
  assert.ok(access.includes("sb.rpc('rim_decide_group_join_request_v102'"));
  assert.ok(access.includes("from('group_invites')"));
  assert.ok(access.includes("from('group_join_requests')"));
});

test('group-wide @all notifications respect the size threshold and each member mute preference', () => {
  assert.ok(migration.includes("NEW.body !~* '(^|[[:space:]])@all"));
  assert.ok(migration.includes('v_member_count>32'));
  assert.ok(migration.includes('cp.mute_group_mentions=true'));
  assert.ok(migration.includes("'group_mention'"));
  assert.ok(prefs.includes('mute_group_mentions'));
  assert.ok(prefs.includes("card.mention=toggleBtn('mute','كتم إشارات @all'"));
  assert.ok(prefs.includes('card.mention.hidden=!activeConversationIsGroup()'));
  assert.ok(prefs.includes("row.dataset.group==='1'"));
});

test('group announcement and mention notifications have copy and open the relevant group area', () => {
  assert.ok(migration.includes('rim_notify_group_join_request_v102'));
  assert.ok(migration.includes('rim_notify_group_announcement_v102'));
  assert.ok(community.includes("group_announcement:'إعلان جديد في إحدى مجموعاتك'"));
  assert.ok(community.includes("group_mention:actor+' أشار إليك في محادثة مجموعة'"));
  assert.ok(community.includes("window.rimOpenGroupHubV99?.(n.entity_id"));
  assert.ok(community.includes('window.rimOpenConversation(data.id'));
  assert.ok(community.includes("eq('group_id',groupId).eq('is_group',true)"));
  assert.ok(groups.includes('window.rimOpenGroupHubV99=async function(groupId,initialTab)'));
  assert.ok(groups.includes('openHub({id:out[0].data.id,name:out[0].data.name,role:out[1].data.role},initialTab)'));
});

test('the current notification route still opens the invitations panel for invitation events', () => {
  assert.ok(community.includes("n.kind==='group_invite'||n.kind==='group_join_request'"));
  assert.ok(community.includes("new Event('rim:open-group-access')"));
  assert.ok(access.includes("window.addEventListener('rim:open-group-access'"));
});
