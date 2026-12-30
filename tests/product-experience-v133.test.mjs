import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read=(path)=>readFileSync(new URL(path,import.meta.url),'utf8');
const html=read('../index.html');
const composer=read('../scripts/supabase-bootstrap-v90.js');
const social=read('../social-core-v104.js');
const live=read('../scripts/live-data-v90.js');
const button=read('../scripts/product-experience-v133.js');
const css=read('../otlaaly-product-experience-v133.css');
const chat=read('../chat-v59.js');
const messenger=read('../scripts/messenger-social-v134.js');
const messengerCss=read('../otlaaly-messenger-social-v134.css');
const groupHub=read('../otlaaly-groups-hub-v99.js');
const sw=read('../sw.js');
const storyViews=read('../otlaaly-story-views-v118.js');
const interactions=read('../scripts/experience-interactions-v135.js');
const experienceCss=read('../otlaaly-experience-v135.css');

test('composer exposes publisher and group audience controls',()=>{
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
test('Messenger action opens a standalone chat-group creator',()=>{
 assert.match(button,/rimOpenGroupCreator/);
 assert.match(live,/createChatGroup\(\)/);
 assert.match(live,/isGroup:true/);
 assert.match(html,/id="chatGroupDialog"/);
 assert.match(html,/id="submitChatGroup"/);
});
test('social community creation does not create a chat conversation',()=>{
 const start=live.indexOf("const made=await sb.from('groups').insert");
 const end=live.indexOf("}catch(error){",start);
 assert.ok(start>=0&&end>start,'social group creation block is present');
 const block=live.slice(start,end);
 assert.match(block,/group_members/);
 assert.doesNotMatch(block,/from\('conversations'\)\.insert/);
 assert.match(html,/مجتمع للمنشورات والفيديوهات/);
});
test('group-chat creation inserts a standalone conversation without group_id',()=>{
 assert.match(live,/from\('conversations'\)\.insert\(\{id:conversationId,created_by:user\.id,is_group:true,title:name\}\)/);
 assert.match(live,/activeIsGroup=options\.isGroup===true\|\|!!activeGroupId/);
 assert.match(live,/isGroup:isGroupChat/);
});
test('group membership and chat membership are not coupled by public join UI',()=>{
 assert.match(live,/from\('group_members'\)\.insert\(\{group_id:g\.id,user_id:user\.id,role:'member'\}\)/);
 assert.doesNotMatch(live,/rpc\('rim_join_public_group_v102'/);
 assert.match(live,/rpc\('rim_leave_group_v102'/);
});
test('group invitation and approval management uses the existing secure RPCs',()=>{
 const access=read('../otlaaly-group-access-v117.js');
 assert.match(access,/rim_respond_group_invite_v102/);
 assert.match(access,/rim_decide_group_join_request_v102/);
 assert.match(access,/group_join_requests/);
});
test('chat information button loads actual conversation and group metadata',()=>{
 assert.match(live,/async function showChatInfo/);
 assert.match(live,/from\('conversations'\)\.select\('id,title,is_group,group_id,created_by,created_at,avatar_path'\)/);
 assert.match(live,/from\('groups'\)\.select\('id,name,description,city,category,visibility,group_kind,created_by,created_at,avatar_path,cover_path'\)/);
 assert.match(live,/from\('group_members'\)\.select\('user_id,role,joined_at,profiles/);
 assert.match(html,/id="chatInfoSummary"/);
 assert.match(html,/id="chatInfoMembers"/);
 assert.match(messenger,/rimOpenChatGroupAddMembers/);
});
test('Facebook-style group hub has dedicated about and members view',()=>{
 assert.match(groupHub,/\['about','حول والأعضاء'\]/);
 assert.match(groupHub,/async function tabAbout/);
 assert.match(groupHub,/group_members/);
 assert.match(groupHub,/rim_remove_group_member_v102/);
 assert.match(groupHub,/function isAdmin\(\)\{return !!\(cur&&\(cur\.role==='owner'\|\|cur\.role==='admin'\|\|cur\.role==='moderator'\)\)\}/);
 assert.match(groupHub,/cur\.role==='owner'\|\|member\.role==='member'/);
 assert.match(groupHub,/حول والأعضاء/);
});
test('group feed uses the shared rich composer and renders stored media',()=>{
 assert.match(groupHub,/openGroupPostComposer/);
 assert.match(groupHub,/postGroup/);
 assert.match(groupHub,/post_media\(id,media_path,media_type,mime_type,position\)/);
 const postFeed=read('../scripts/community-features-v90.js');
 assert.match(postFeed,/function renderPostAttachments/);
 assert.match(postFeed,/rimSetPostMedia/);
});
test('member entry points have clear group-posts and about destinations',()=>{
 assert.match(groupHub,/فتح المجتمع/);
 assert.match(groupHub,/rimOpenGroupHubV99\(id,'posts'\)/);
 assert.match(groupHub,/rimOpenGroupHubV99\(id,'about'\)/);
});
test('Messenger people strip displays active stories only, with a working viewer',()=>{
 assert.match(html,/id="rimInboxPeople"/);
 assert.match(html,/id="storyCreateDialog"/);
 assert.match(html,/id="storyViewerDialog"/);
 assert.match(html,/id="rimStoryDelete"/);
 assert.match(messenger,/from\('stories'\)\.delete\(\)/);
 assert.match(messenger,/gt\('expires_at'/);
 assert.match(messenger,/activeByUser\.has\(person\.id\)/);
 assert.match(messenger,/openStoryViewer/);
 assert.match(messenger,/rim:story-render/);
 assert.doesNotMatch(read('../scripts/legacy-local-shell-v90.js'),/generic\('الحالات'/);
});
test('Messenger full-screen mode covers the mobile inbox and opened conversation',()=>{
 assert.match(chat,/const full = active && \(opened \|\| mobile\)/);
 assert.match(messengerCss,/#messages\.screen\.rim-chat-fullscreen/);
 assert.match(messengerCss,/100dvh/);
 assert.match(messengerCss,/rim-inbox-people/);
});
test('outbox is a non-interactive pending counter with profile access to its detail dialog',()=>{
 assert.match(html,/id="rimOutboxStatus"/);
 assert.match(html,/id="pendingCountBadge"/);
 assert.doesNotMatch(html,/<button[^>]*id="rimOutboxStatus"/);
 assert.match(html,/id="rimOutboxDialog"/);
 const community=read('../scripts/community-features-v90.js');
 assert.ok(community.includes("$('myOutbox').onclick=()=>{showTab('messages');const dialog=$('rimOutboxDialog');if(dialog&&!dialog.open)dialog.showModal()}"));
 assert.doesNotMatch(messenger,/rimOutboxOpen/);
 assert.ok(messengerCss.includes('rim-outbox-dialog'));
});
test('service worker caches the current v140 shell and Messenger assets',()=>{
 assert.ok(sw.includes("const CACHE_NAME='otlaaly-shell-v156'"));
 assert.ok(sw.includes("'/scripts/messenger-social-v134.js'"));
 assert.ok(sw.includes("'/otlaaly-messenger-social-v134.css'"));
});
test('Messenger new buttons are styled with mobile and dark-theme states',()=>{
 assert.match(css,/rim-new-group-chat-v133/);
 assert.match(messengerCss,/data-theme="dark"/);
 assert.match(messengerCss,/@media\(max-width:760px\)/);
});

test('story composer uses the active story-create dialog and supports image and video uploads',()=>{
 assert.match(html,/id="storyCreateFile"/);
 assert.match(html,/id="storyCreatePreview"/);
 assert.ok(html.includes('accept="image/jpeg,image/png,image/webp,video/mp4,video/webm"'));
 assert.match(interactions,/rimOpenStoryComposerV135/);
 assert.ok(interactions.includes("storage.from('rim-posts').upload"));
 assert.ok(interactions.includes('expires_at:new Date(Date.now()+24*60*60*1000).toISOString()'));
 assert.match(messenger,/storyDeleteV135/);
 assert.match(storyViews,/storyDeleteV135/);
 assert.equal((html.match(/id="storyCreateDialog"/g)||[]).length,1);
 assert.equal((html.match(/id="storyDeleteV135"/g)||[]).length,1);
});
test('Messenger inbox header keeps a working compact exit action and distinct chat creation controls',()=>{
 assert.match(interactions,/function installExitButton/);
 assert.match(interactions,/installExitButton\(\)/);
 assert.ok(interactions.includes("target.closest('#rimExitMessengerV135')"));
 assert.match(interactions,/function exitMessenger/);
 assert.match(interactions,/rimNewGroupChatV133/);
 assert.ok(interactions.includes("rimOpenGroupCreator('messages')"));
 assert.ok(live.includes("layout.dataset.chatOpen='0'"));
 assert.match(html,/data-tab="groups"/);
 assert.match(html,/rimHomeCreateCommunity/);
 assert.match(messengerCss,/rim-inbox-heading \.rim-new-group-chat-v133/);
 assert.match(messengerCss,/rim-inbox-heading \.rim-new-chat-v85/);
 assert.match(messengerCss,/rim-inbox-heading \.rim-exit-messenger-v135/);
});
test('home, community, direct-chat and post composer entry points stay distinct',()=>{
 assert.match(interactions,/rimInboxPeople .*rim-inbox-own-story .*rim-inbox-story-plus/);
 assert.match(interactions,/rimHomeCreateCommunity/);
 assert.match(button,/rimOpenGroupCreator/);
 assert.match(html,/id="postDialog"/);
 assert.match(html,/id="postImage"/);
 assert.match(html,/id="rimNewGroup"/);
});
test('dark mode overrides blue-gray Messenger surfaces with neutral charcoal and green accents',()=>{
 assert.match(experienceCss,/--o-bg:#0c0d0f/);
 assert.match(experienceCss,/background:#0f1011!important/);
 assert.match(experienceCss,/background:#141618!important/);
 assert.match(experienceCss,/--o-brand:#07845f/);
});

test('story entry points share one composer and story viewing follows image and video playback',()=>{
 assert.ok(interactions.includes("target.closest('#rimAddStory')"));
 assert.ok(interactions.includes("target.closest('#rimInboxPeople .rim-inbox-own-story .rim-inbox-story-plus')"));
 assert.ok(!interactions.includes("storyCreateText')?.focus"));
 assert.ok(messenger.includes('function storyUserOrder()'));
 assert.ok(messenger.includes('event.clientX>=rect.left+rect.width/2?1:-1'));
 assert.ok(messenger.includes('storyCurrentVideo=video'));
 assert.ok(messenger.includes('storyHoldTimer=setTimeout'));
 assert.ok(messenger.includes('storyAutoRemaining=Math.max(0,storyAutoRemaining-(performance.now()-storyAutoStarted))'));
 assert.ok(messenger.includes("media.controls=false"));
 assert.ok(messenger.includes('window.rimOpenConversation(conversation.data'));
 assert.ok(!html.includes('id="storyViewerPrev"'));
 assert.ok(!html.includes('id="storyViewerNext"'));
 assert.match(html,/id="storyReplyTextV139"/);
 assert.match(html,/id="storySendReplyV139"/);
 assert.ok(messenger.includes("video.addEventListener('timeupdate',update)"));
 assert.ok(messenger.includes("video.addEventListener('ended',onEnded)"));
 assert.ok(messenger.includes("playOverlay.hidden=false"));
 assert.ok(messenger.includes("playOverlay.textContent='▶ تشغيل الفيديو'"));
 assert.ok(messenger.includes('function startTimedStoryProgress'));
 assert.ok(messenger.includes('function startVideoStoryProgress'));
 assert.ok(messenger.includes('video.pause();video.currentTime=0'));
 assert.match(messengerCss,/rim-story-progress-track i\.current\{width:0/);
});
test('chat filters apply unread, group and archive predicates to visible rows',()=>{
 assert.ok(live.includes("matchesMode=mode==='all'"));
 assert.ok(live.includes("matchesArchive=archivedOnly?row.dataset.archived==='1':row.dataset.archived!=='1'"));
 assert.ok(live.includes("row.hidden=!show"));
 assert.ok(live.includes("host.dataset.filter=chatFilter"));
 assert.ok(live.includes("button[data-filter]"));
 assert.ok(live.includes("isGroupChat=!!(c.is_group||c.group_id||arr.length>1)"));
 assert.ok(live.includes("paintAvatar(av,isGroupChat?null:peer.avatar_path,title)"));
 assert.ok(live.includes("meta.textContent=isGroupChat?'مجموعة':'رسالة'"));
 assert.ok(live.includes("if(conversation.is_group||conversation.group_id||conversationPeers.length>1)return"));
 assert.ok(read('../otlaaly-chat-prefs-v107.js').includes('window.rimApplyChatFilters?.()'));
 assert.match(messengerCss,/#messages \.rim-chat-row\[hidden\]\{display:none!important\}/);
});
test('Messenger group info stays inside the options sheet and includes real member management',()=>{
 assert.ok(live.includes("groupInfoPage.id='rimChatGroupInfoPageV139'"));
 assert.ok(live.includes("actions.addEventListener('click',event=>"));
 assert.ok(live.includes("window.rimOpenChatGroupDetailsV139"));
 assert.ok(live.includes("conversation_members').select('user_id,joined_at,profiles"));
 assert.ok(live.includes("conversation_members').insert(ids.map(user_id=>({conversation_id:conversationId,user_id}))"));
 assert.ok(live.includes("actions.dataset.page='group-info'"));
 assert.ok(live.includes("$('chatView').dataset.conversationType=activeIsGroup?'group':'direct'"));
 assert.ok(live.includes("senderName.className='rim-group-sender-name-v139'"));
 assert.ok(live.includes("const isGroupConversation=!!activeIsGroup"));
 assert.ok(live.includes("if(isGroupConversation&&!mine&&!message.deleted_at)"));
 assert.ok(live.includes("rim-group-inline-choice-v139"));
 assert.ok(live.includes("textContent='مغادرة المجموعة'"));
 assert.ok(live.includes("conversation_members').delete().eq('conversation_id',conversationId).eq('user_id',user.id)"));
 assert.ok(interactions.includes("window.rimActiveConversationIsGroup?window.rimOpenChatGroupDetailsV139:window.rimShowChatInfo"));
 assert.doesNotMatch(live,/openInfoAfterActionsClose/);
});

test('community group feed uses the same Home post renderer and keeps reactions and comments active',()=>{
 const postFeed=read('../scripts/community-features-v90.js'),postCss=read('../otlaaly-post-feed-v156.css');
 assert.ok(groupHub.includes('window.rimRenderPostCard(p,{saved:savedIds.has(p.id),group:cur'));
 assert.ok(!groupHub.includes("el('article','post gh-post-card')"));
 assert.ok(postFeed.includes('window.rimRenderPostCard=renderPostCard'));
 assert.ok(postFeed.includes('actions.append(like,comment,share,save)'));
 assert.ok(postFeed.includes('window.rimOpenPostCommentsV139=async function(postId)'));
 assert.ok(read('../otlaaly-reactions-v118.js').includes("[$('feed'),$('ghHub')]"));
 assert.ok(postCss.includes('.rim-post-group-context'));
 assert.ok(postCss.includes('#ghHub .gh-body article.post'));
});
test('group info and status viewer are visibly distinct and usable on mobile',()=>{
 assert.match(messengerCss,/#rimChatActionsV50 \.rim-chat-group-info-page\[hidden\]\{display:none!important\}/);
 assert.match(messengerCss,/\.rim-story-viewer\{position:fixed;inset:0;width:100vw;height:100dvh/);
 assert.match(messengerCss,/\.rim-story-reply-bar-v139/);
 assert.match(messengerCss,/\.rim-story-owner-actions-v139/);
});