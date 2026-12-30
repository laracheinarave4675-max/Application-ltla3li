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
  assert.ok(groups.includes("openHub({...group,role:member?member.role:null},member?initialTab:'posts')"));
});

test('the current notification route still opens the invitations panel for invitation events', () => {
  assert.ok(community.includes("n.kind==='group_invite'||n.kind==='group_join_request'"));
  assert.ok(community.includes("new Event('rim:open-group-access')"));
  assert.ok(access.includes("window.addEventListener('rim:open-group-access'"));
});


test('v154 private chat avatar RPC remains guarded behind an invoker wrapper',()=>{
 const migration=read('supabase/migrations/20261230155200_v154_private_conversation_avatar_guard.sql');
 assert.ok(migration.includes('CREATE OR REPLACE FUNCTION private.rim_update_conversation_avatar_v154'));
 assert.ok(migration.includes('SECURITY DEFINER'));
 assert.ok(migration.includes('CREATE OR REPLACE FUNCTION public.rim_update_conversation_avatar_v154'));
 assert.ok(migration.includes('SECURITY INVOKER'));
 assert.ok(migration.includes('REVOKE ALL ON FUNCTION private.rim_update_conversation_avatar_v154'));
 assert.ok(migration.includes('GRANT EXECUTE ON FUNCTION public.rim_update_conversation_avatar_v154'));
});

test('v155 communities are separate from chat groups and use cover-only identity',()=>{
 const live=read('scripts/live-data-v90.js'),hub=read('otlaaly-groups-hub-v99.js'),access=read('otlaaly-group-access-v117.js'),peer=read('scripts/chat-peer-sheet-v140.js'),css=read('otlaaly-groups-experience-v155.css'),html=read('index.html'),sw=read('sw.js'),registration=read('scripts/legacy-local-shell-v90.js');
 for(const [source,name] of [[live,'live-data'],[hub,'groups hub'],[peer,'chat peer sheet']])assert.doesNotThrow(()=>new Script(source,{filename:name}));
 assert.ok(html.includes('name="app-version" content="156"'));assert.ok(html.includes('/scripts/live-data-v90.js?v=155'));assert.ok(html.includes('/otlaaly-groups-hub-v99.js?v=156'));
 assert.ok(html.includes('/otlaaly-groups-experience-v155.css?v=155'));assert.ok(sw.includes("const CACHE_NAME='otlaaly-shell-v156'"));assert.ok(sw.includes("'/otlaaly-groups-experience-v155.css'"));assert.ok(registration.includes('/sw.js?v=156'));
 assert.ok(live.includes(".eq('group_kind','community')"));assert.ok(live.includes("conversation.groupRow?.group_kind!=='community'"));assert.ok(live.includes("g.group_kind==='community'"));assert.ok(live.includes("if(kind!=='cover')"));
 assert.ok(live.includes("appendCommunityCover(card,group.cover_path"));assert.ok(live.includes("appendCommunityCover(summary,group.cover_path"));assert.ok(!live.includes("window.rimPickGroupMedia?.(group.id,'avatar')"));
 assert.ok(hub.includes("group.group_kind!=='community'"));assert.ok(hub.includes("gh-community-cover-v155"));assert.ok(!hub.includes("gh-community-avatar-v154"));assert.ok(!hub.includes("window.rimPickGroupMedia?.(cur.id,'avatar')"));
 assert.ok(hub.includes("window.rimPickGroupMedia?.(cur.id,'cover')"));assert.ok(hub.includes("sb.from('saved_posts').select('post_id')"));assert.ok(hub.includes("window.rimRenderPostCard(p,{saved:savedIds.has(p.id),group:cur"));
 assert.ok(access.includes(".eq('group_kind','community')"));assert.ok(!peer.includes('rim-peer-cover'));assert.ok(peer.includes("window.rimPickConversationAvatar?.(chat.id)"));
 assert.ok(css.includes('.rim-community-info-cover-v155'));assert.ok(css.includes('border-radius:50%!important'));assert.ok(!html.includes('id="groupCoverInput"'));
 const kind=read('supabase/migrations/20261230153650_community_chat_group_profiles_v154.sql'),guard=read('supabase/migrations/20261230154420_v154_block_posts_in_chat_only_groups.sql');
 assert.ok(kind.includes("SET group_kind = 'chat'"));assert.ok(guard.includes("g.group_kind = 'community'"));
});

test('v155 cover editing refreshes the community directory and open hub',()=>{
 const live=read('scripts/live-data-v90.js'),hub=read('otlaaly-groups-hub-v99.js');
 assert.ok(live.includes("window.rimPickGroupMedia=function(groupId,kind)"));assert.ok(live.includes("window.rimRefreshGroupHubV154"));
 assert.ok(hub.includes("window.rimRefreshGroupHubV154=async function(groupId)"));assert.ok(hub.includes("window.rimPickGroupMedia?.(cur.id,'cover')"));
});

test('v156 community and Home posts share one renderer and group feed visibility is RLS-backed',()=>{
 const feed=read('scripts/community-features-v90.js'),hub=read('otlaaly-groups-hub-v99.js');
 assert.ok(feed.includes('function renderPostCard(p,options={})'));
 assert.ok(feed.includes('window.rimRenderPostCard=renderPostCard'));
 assert.ok(feed.includes('groups!posts_group_id_fkey(id,name,visibility,group_kind)'));
 assert.ok(!feed.includes(".in('visibility',['public','friends','friends_except','specific_friends','only_me'])"));
 assert.ok(hub.includes('window.rimRenderPostCard(p,{saved:savedIds.has(p.id),group:cur'));
 assert.ok(!hub.includes("card=el('article','post gh-post-card')"));
 assert.ok(hub.includes("group.visibility!=='public'"));
 const migration=read('supabase/migrations/20261230180000_v156_public_community_posts_feed.sql');
 assert.ok(migration.includes("g.group_kind = 'community'"));
 assert.ok(migration.includes("g.visibility = 'public' OR private.is_group_member(g.id)"));
});
