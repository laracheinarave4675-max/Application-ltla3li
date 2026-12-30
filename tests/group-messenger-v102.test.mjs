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
  assert.ok(groups.includes('openHub({...out[0].data,role:out[1].data.role},initialTab)'));
});

test('the current notification route still opens the invitations panel for invitation events', () => {
  assert.ok(community.includes("n.kind==='group_invite'||n.kind==='group_join_request'"));
  assert.ok(community.includes("new Event('rim:open-group-access')"));
  assert.ok(access.includes("window.addEventListener('rim:open-group-access'"));
});


test('v154 separates posting communities from chat-only groups and protects both image types',()=>{
 const html=read('index.html'),live=read('scripts/live-data-v90.js'),hub=read('otlaaly-groups-hub-v99.js'),access=read('otlaaly-group-access-v117.js'),sw=read('sw.js'),registration=read('scripts/legacy-local-shell-v90.js'),css=read('otlaaly-groups-experience-v154.css');
 const kind=read('supabase/migrations/20261230153650_community_chat_group_profiles_v154.sql');
 const postGuard=read('supabase/migrations/20261230154420_v154_block_posts_in_chat_only_groups.sql');
 for(const [source,name] of [[live,'live-data'],[hub,'groups hub'],[access,'group access']])assert.doesNotThrow(()=>new Script(source,{filename:name}));
 assert.ok(html.includes('name="app-version" content="154"'));
 assert.ok(html.includes('/scripts/live-data-v90.js?v=154'));
 assert.ok(html.includes('/otlaaly-groups-hub-v99.js?v=154'));
 assert.ok(html.includes('/otlaaly-group-access-v117.js?v=154'));
 assert.ok(html.includes('/otlaaly-groups-experience-v154.css?v=154'));
 assert.ok(sw.includes("const CACHE_NAME='otlaaly-shell-v154'"));
 assert.ok(sw.includes("'/otlaaly-groups-experience-v154.css'"));
 assert.ok(registration.includes("register('/sw.js?v=154'"));
 assert.ok(live.includes(".eq('group_kind','community')"));
 assert.ok(live.includes("group_kind:'community'"));
 assert.ok(live.includes("g.avatar_path"));
 assert.ok(live.includes("window.rimPickGroupMedia=function(groupId,kind)"));
 assert.ok(live.includes("sb.storage.from('rim-group-media').upload"));
 assert.ok(live.includes("sb.rpc('rim_update_conversation_avatar_v154'"));
 assert.ok(live.includes("sb.storage.from('rim-chat').upload"));
 assert.ok(live.includes("createSignedUrlMap('rim-chat'"));
 assert.ok(live.includes("groups!conversations_group_id_fkey(group_kind,avatar_path)"));
 assert.ok(hub.includes("group_kind:'community'")||hub.includes("group_kind,visibility"));
 assert.ok(hub.includes("out[0].data.group_kind!=='community'"));
 assert.ok(hub.includes("window.rimPickGroupMedia?.(cur.id,'avatar')"));
 assert.ok(hub.includes("window.rimPickGroupMedia?.(cur.id,'cover')"));
 assert.ok(access.includes(".eq('group_kind','community')"));
 assert.ok(kind.includes("SET group_kind = 'chat'"));
 assert.ok(kind.includes("ADD COLUMN IF NOT EXISTS avatar_path text"));
 assert.ok(kind.includes("REVOKE ALL ON FUNCTION public.rim_update_conversation_avatar_v154"));
 assert.ok(kind.includes("GRANT EXECUTE ON FUNCTION public.rim_update_conversation_avatar_v154"));
 assert.ok(postGuard.includes("g.group_kind = 'community'"));
 assert.ok(postGuard.includes("Group posts require membership in a posting community"));
 assert.ok(css.includes('.rim-community-avatar-v154')&&css.includes('.gh-community-media-actions-v154')&&css.includes('.rim-chat-group-image-v154'));
});


test('v154 image editing refreshes the open community hub and signs media in bounded batches',()=>{
 const live=read('scripts/live-data-v90.js'),hub=read('otlaaly-groups-hub-v99.js');
 assert.ok(live.includes('createSignedUrls(unique.slice(i,i+50),3600)'));
 assert.ok(live.includes("createSignedUrlMap('rim-group-media',paths)"));
 assert.ok(live.includes("window.rimRefreshGroupHubV154"));
 assert.ok(hub.includes("window.rimRefreshGroupHubV154=async function(groupId)"));
 assert.ok(hub.includes('cur={...result.data,role:cur.role}'));
});

test('v154 chat-avatar RPC is a guarded private definer behind a public invoker wrapper',()=>{
 const migration=read('supabase/migrations/20261230155200_v154_private_conversation_avatar_guard.sql');
 assert.ok(migration.includes('CREATE OR REPLACE FUNCTION private.rim_update_conversation_avatar_v154'));
 assert.ok(migration.includes('SECURITY DEFINER'));
 assert.ok(migration.includes('CREATE OR REPLACE FUNCTION public.rim_update_conversation_avatar_v154'));
 assert.ok(migration.includes('SECURITY INVOKER'));
 assert.ok(migration.includes('REVOKE ALL ON FUNCTION private.rim_update_conversation_avatar_v154'));
 assert.ok(migration.includes('GRANT EXECUTE ON FUNCTION public.rim_update_conversation_avatar_v154'));
});

test('v154 group detail page displays the right avatar controls for community and chat groups',()=>{
 const live=read('scripts/live-data-v90.js');
 assert.ok(live.includes("const changeChatAvatar=document.createElement('button')"));
 assert.ok(live.includes("changeChatAvatar.textContent='تغيير صورة المجموعة'"));
 assert.ok(live.includes("window.rimPickConversationAvatar?.(conversationId)"));
 assert.ok(live.includes("changeCommunityAvatar.textContent='تغيير صورة المجتمع'"));
 assert.ok(live.includes("changeCommunityCover.textContent='تغيير غلاف المجتمع'"));
 assert.ok(live.includes("window.rimOpenChatGroupDetailsV139==='function')await window.rimOpenChatGroupDetailsV139()"));
 assert.ok(live.includes("const isCommunity=group.group_kind==='community'"));
});
