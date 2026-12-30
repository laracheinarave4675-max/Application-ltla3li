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
const groups = read('otlaaly-groups-hub-v99.js');
const access = read('otlaaly-group-access-v117.js');
const core = read('supabase/migrations/20261202231403_group_collaboration_tools_v102.sql');
const permissions = read('supabase/migrations/20261202231436_group_collaboration_policy_tightening_v102.sql');
const integrity = read('supabase/migrations/20261202231533_group_poll_option_integrity_v102.sql');

test('the current v126 shell links and caches the active Groups modules', () => {
  assertCurrentShellVersion(html, sw);
  for (const asset of ['/otlaaly-groups-hub-v99.js', '/otlaaly-group-access-v117.js']) {
    assert.ok(html.includes('src="' + asset), 'shell links ' + asset);
    assert.ok(sw.includes("'" + asset + "'"), 'service worker caches ' + asset);
  }
  assert.ok(html.includes('id="groupList"'));
  assert.ok(html.includes('id="ghHub"'));
  assert.doesNotThrow(() => new Script(groups, { filename: 'otlaaly-groups-hub-v99.js' }));
  assert.doesNotThrow(() => new Script(access, { filename: 'otlaaly-group-access-v117.js' }));
});

test('group polls are created and rendered with private votes and aggregate results', () => {
  for (const table of ['group_polls', 'group_poll_options', 'group_poll_votes']) {
    assert.ok(core.includes('CREATE TABLE IF NOT EXISTS public.' + table));
    assert.ok(core.includes('ALTER TABLE public.' + table + ' ENABLE ROW LEVEL SECURITY'));
  }
  assert.ok(core.includes('rim_create_group_poll_v102'));
  assert.ok(core.includes('rim_group_poll_results_v102'));
  assert.ok(core.includes('group_poll_votes_read_own_v102'));
  assert.ok(core.includes('closes_at'));
  assert.ok(integrity.includes('DEFERRABLE INITIALLY DEFERRED'));
  assert.ok(integrity.includes('BETWEEN 2 AND 6'));
  assert.ok(groups.includes("from('group_polls')"));
  assert.ok(groups.includes('rim_group_poll_results_v102'));
  assert.ok(groups.includes("from('group_poll_votes')"));
  assert.ok(groups.includes("from('group_poll_options')"));
});

test('group events expose aggregate RSVP counts without exposing other members responses', () => {
  assert.ok(core.includes('CREATE TABLE IF NOT EXISTS public.group_events'));
  assert.ok(core.includes('CREATE TABLE IF NOT EXISTS public.group_event_responses'));
  assert.ok(core.includes('group_event_responses_read_own_v102'));
  assert.ok(core.includes('rim_group_event_response_counts_v102'));
  assert.ok(groups.includes("from('group_events')"));
  assert.ok(groups.includes('rim_group_event_response_counts_v102'));
  assert.ok(groups.includes("from('group_event_responses')"));
  assert.ok(groups.includes("response:k"));
});

test('group administration policies protect owner and moderator capabilities', () => {
  assert.ok(core.includes('group_members_update_owner_roles_v102'));
  assert.ok(core.includes('group_members_delete_owner_moderator_or_self_v102'));
  assert.ok(core.includes('rim_remove_group_member_v102'));
  assert.ok(core.includes('rim_update_group_details_v102'));
  assert.ok(permissions.includes('SECURITY INVOKER'));
  assert.ok(permissions.includes('conversation_members_delete_self_or_group_admin_v102'));
  assert.ok(groups.includes('function isAdmin()'));
});

test('the active Groups hub uses the shared composer for group posts and retains admin-only announcements', () => {
  assert.ok(groups.includes('async function openGroupPostComposer'));
  assert.ok(groups.includes("audience.value='group'"));
  assert.ok(groups.includes('select.value=id'));
  assert.ok(groups.includes(".eq('group_id',cur.id).eq('status','published')"));
  assert.ok(groups.includes("from('group_announcements')"));
  assert.ok(groups.includes('if(isAdmin())'));
  assert.ok(groups.includes("['posts','المنشورات']"));
  assert.ok(groups.includes("['announcements','الإعلانات']"));
  assert.ok(groups.includes("['polls','الاستطلاعات']"));
  assert.ok(groups.includes("['events','الفعاليات']"));
});


test('v154 posting community chooser excludes chat-only groups',()=>{
 const hub=read('../otlaaly-groups-hub-v99.js'),live=read('../scripts/live-data-v90.js');
 assert.ok(hub.includes("groups!group_members_group_id_fkey(name,group_kind)"));
 assert.ok(hub.includes("item.groups.group_kind==='community'"));
 assert.ok(live.includes(".eq('group_kind','community')"));
});
