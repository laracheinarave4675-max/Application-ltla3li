import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read=(path)=>readFileSync(new URL(path,import.meta.url),'utf8');
const html=read('../index.html'),composer=read('../scripts/supabase-bootstrap-v90.js'),social=read('../social-core-v104.js'),live=read('../scripts/live-data-v90.js'),button=read('../scripts/product-experience-v133.js'),css=read('../otlaaly-product-experience-v133.css');
test('composer exposes publisher and group audience controls',()=>{
 assert.match(html,/id="postPublisher"/);assert.match(html,/id="postPublisherHint"/);assert.match(html,/id="rimPostAudienceWrap"/);assert.match(html,/id="postGroup"/);assert.match(html,/option value="group"/);
});
test('server composer stores page and group scope after membership validation',()=>{
 assert.match(composer,/const publisher=window\.rimGetActivePublisher/);assert.match(composer,/page_id:pageId/);assert.match(composer,/group_id:groupId/);assert.match(composer,/page_id:pageId,group_id:groupId,visibility:\(\['public','friends','only_me'\]/);assert.match(composer,/eq\('user_id',user\.id\)\.maybeSingle\(\)/);
});
test('group audience handler is installed once and reacts to publisher changes',()=>{
 assert.match(social,/rimGroupAudienceBound/);assert.match(social,/rim:publisher-changed/);
});
test('Messenger group action opens the unified group creator',()=>{
 assert.match(button,/rimOpenGroupCreator/);assert.match(button,/aria-label','إنشاء مجموعة جديدة/);assert.match(css,/rim-new-group-chat-v133/);
});
test('group create writes invitations and creates the main linked conversation',()=>{
 assert.match(live,/group_invites/);assert.match(live,/conversation_members/);assert.match(live,/created_by:user\.id,is_group:true,title:name,group_id:id/);
});
test('group membership uses server RPCs to keep chat and group membership in sync',()=>{
 assert.match(live,/rim_join_public_group_v102/);assert.match(live,/rim_leave_group_v102/);
});
test('main group chat lookup excludes topic conversations',()=>{
 assert.match(live,/eq\('title',group\.name\)\.maybeSingle\(\)/);
});
