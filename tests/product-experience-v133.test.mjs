import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read=(path)=>readFileSync(new URL(path,import.meta.url),'utf8');
const html=read('../index.html');
const composer=read('../scripts/supabase-bootstrap-v90.js');
const social=read('../social-core-v104.js');
const live=read('../scripts/live-data-v90.js');
const chatShell=read('../chat-v59.js');
const hub=read('../otlaaly-groups-hub-v99.js');
const messenger=read('../scripts/messenger-social-v134.js');
const messengerCss=read('../otlaaly-messenger-social-v134.css');
const sw=read('../sw.js');
const button=read('../scripts/product-experience-v133.js');

test('composer keeps page publisher and group audience controls',()=>{
 assert.match(html,/id="postPublisher"/);
 assert.match(html,/id="postPublisherHint"/);
 assert.match(html,/id="rimPostAudienceWrap"/);
 assert.match(html,/id="postGroup"/);
 assert.match(html,/option value="group"/);
});
test('server composer stores page and group scope after membership validation',()=>{
 assert.match(composer,/const publisher=window\.rimGetActivePublisher/);
 assert.match(composer,/page_id:pageId/);
 assert.match(composer,/group_id:groupId/);
 assert.match(composer,/eq\('user_id',user\.id\)\.maybeSingle\(\)/);
});
test('group audience handler is installed once and reacts to publisher changes',()=>{
 assert.match(social,/rimGroupAudienceBound/);
 assert.match(social,/rim:publisher-changed/);
});
test('Messenger toolbar exposes a separate create-chat-group action',()=>{
 assert.match(button,/rimOpenGroupCreator/);
 assert.match(button,/aria-label','إنشاء مجموعة جديدة/);
 assert.match(html,/id="chatGroupDialog"/);
 assert.match(live,/function createChatGroup\(\)/);
});
test('chat groups are created as conversations without creating a social group',()=>{
 const start=live.indexOf("$('submitChatGroup')?.addEventListener");
 const end=live.indexOf("async function showChatInfo()",start);
 const block=live.slice(start,end);
 assert.ok(start>=0&&end>start);
 assert.match(block,/sb\.from\('conversations'\)\.insert/);
 assert.match(block,/is_group:true,title:name/);
 assert.doesNotMatch(block,/sb\.from\('groups'\)/);
 assert.match(block,/sb\.from\('conversation_members'\)\.insert/);
});
test('social groups are separate post communities, not auto-created conversations',()=>{
 const start=live.indexOf("$('submitGroup').addEventListener");
 const end=live.indexOf("$('submitChatGroup')?.addEventListener",start);
 const block=live.slice(start,end);
 assert.ok(start>=0&&end>start);
 assert.match(block,/sb\.from\('groups'\)\.insert/);
 assert.match(block,/sb\.from\('group_members'\)\.insert/);
 assert.match(block,/group_invites/);
 assert.doesNotMatch(block,/sb\.from\('conversations'\)\.insert/);
 assert.doesNotMatch(block,/sb\.from\('conversation_members'\)\.insert/);
});
test('joining a public social group no longer adds a group-chat membership',()=>{
 assert.match(live,/sb\.from\('group_members'\)\.insert\(\{group_id:g\.id,user_id:user\.id,role:'member'\}\)/);
 assert.doesNotMatch(live,/rim_join_public_group_v102/);
 assert.doesNotMatch(live,/async function openGroupChat\(group\)/);
});
test('conversation rows pass is_group to openConversation, including standalone chats',()=>{
 assert.match(live,/openConversation\(c\.id,title,\{groupId:c\.group_id,isGroup:!!c\.is_group/);
 assert.match(live,/activeIsGroup=options\.isGroup===true\|\|!!activeGroupId/);
});
test('group info opens a real dialog and reads community metadata and roles',()=>{
 assert.match(html,/id="chatInfoSummary"/);
 assert.match(html,/id="chatInfoActions"/);
 assert.match(html,/id="chatInfoMembers"/);
 assert.match(live,/sb\.from\('groups'\)\.select\('id,name,description,city,category,visibility,created_by,created_at'\)/);
 assert.match(live,/sb\.from\('group_members'\)\.select\('user_id,role,joined_at,profiles/);
 assert.match(live,/function renderChatInfoPeople/);
});
test('chat group creator can add accepted friends after block and ownership checks',()=>{
 assert.match(html,/id="chatGroupAddDialog"/);
 assert.match(messenger,/window\.rimOpenChatGroupAddMembers=openAddMembers/);
 assert.match(messenger,/conv\.data\.created_by!==me\.id/);
 assert.match(messenger,/sb\.from\('user_blocks'\)/);
 assert.match(messenger,/sb\.from\('conversation_members'\)\.insert/);
});
test('Messenger inbox has a separate story-only people strip and search',()=>{
 assert.match(html,/id="rimInboxPeople"/);
 assert.match(html,/id="chatSearch"/);
 assert.match(messenger,/\.from\('stories'\)\.select/);
 assert.match(messenger,/activeByUser\.has\(person\.id\)/);
 assert.match(messenger,/لا توجد قصص نشطة/);
 assert.doesNotMatch(messenger,/ملاحظات/);
});
test('story viewer and text story composer are wired to the existing story views event',()=>{
 assert.match(html,/id="storyCreateDialog"/);
 assert.match(html,/id="storyViewerDialog"/);
 assert.match(messenger,/expires_at:new Date\(now\+24\*60\*60\*1000\)/);
 assert.match(messenger,/rim:story-render/);
});
test('mobile Messenger inbox and conversation both use the full viewport',()=>{
 assert.match(chatShell,/const mobile = window\.matchMedia/);
 assert.match(chatShell,/active && \(opened \|\| mobile\)/);
 assert.match(messengerCss,/body\.rim-messenger-open #bottomNav/);
 assert.match(messengerCss,/#messages\.screen\.rim-chat-fullscreen/);
 assert.match(messengerCss,/max-height:100%/);
});
test('outbox is opened separately so it does not shrink the inbox',()=>{
 assert.match(html,/id="rimOutboxDialog"/);
 assert.match(html,/id="rimOutboxOpen"/);
 assert.match(messenger,/rimOutboxDialog/);
});
test('social group hub has an about/members tab and loads group feed media',()=>{
 assert.match(hub,/\['about','حول والأعضاء'\]/);
 assert.match(hub,/async function tabAbout/);
 assert.match(hub,/group_members.*profiles\(display_name,city,avatar_path\)/);
 assert.match(hub,/post_media\(media_path,media_type,position\)/);
 assert.match(hub,/window\.rimSetPostMedia/);
 assert.match(hub,/openGroupPostComposer/);
});
test('group posts reuse the global publisher and reset group audience on close',()=>{
 assert.match(hub,/document\.getElementById\('postDialog'\)/);
 assert.match(hub,/audience\.value='group'/);
 assert.match(hub,/audience\.value='public'/);
 assert.match(hub,/media\.dispatchEvent\(new Event\('change'/);
});
test('service worker cache includes the new Messenger and social-group assets',()=>{
 assert.match(sw,/otlaaly-shell-v134/);
 assert.match(sw,/scripts\/messenger-social-v134\.js/);
 assert.match(sw,/otlaaly-messenger-social-v134\.css/);
});
