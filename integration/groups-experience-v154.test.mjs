import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright';

const live=readFileSync(new URL('../scripts/live-data-v90.js',import.meta.url),'utf8');
const hub=readFileSync(new URL('../otlaaly-groups-hub-v99.js',import.meta.url),'utf8');
const feed=readFileSync(new URL('../scripts/community-features-v90.js',import.meta.url),'utf8');
const postCss=readFileSync(new URL('../otlaaly-post-feed-v156.css',import.meta.url),'utf8');
const css=readFileSync(new URL('../otlaaly-groups-experience-v155.css',import.meta.url),'utf8');

test('v155 renders community cover cards only, never chat groups or a second community logo',async()=>{
 const start=live.indexOf('function renderGroups(){'),end=live.indexOf('window.rimRefreshGroups=loadGroups;',start);assert.ok(start>=0&&end>start);const source=live.slice(start,end);
 const browser=await chromium.launch({headless:true}),page=await browser.newPage({viewport:{width:390,height:844}});
 try{
  await page.setContent('<!doctype html><html lang="ar" dir="rtl"><body><section id="groups"><input id="groupSearch"><div id="groupList"></div></section></body></html>');await page.addStyleTag({content:css});
  await page.evaluate(({source})=>{
   const user={id:'owner-1'},groupRows=[
    {id:'community-1',group_kind:'community',name:'مجتمع الاختبار',description:'مجتمع للنشر',city:'نواكشوط',category:'عام',created_by:'owner-1',member_count:5,cover_url:'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/qQoAAAAASUVORK5CYII='},
    {id:'chat-1',group_kind:'chat',name:'مجموعة دردشة خاصة',description:'ليست مجتمعاً',city:'نواكشوط',category:'خاص',created_by:'owner-1',member_count:3,cover_url:'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/qQoAAAAASUVORK5CYII='}
   ],joinedGroups=new Map([['community-1','owner'],['chat-1','owner']]),calls=[];
   const sb={from:()=>({insert:async()=>({error:null})}),rpc:async()=>({error:null})},toast=()=>{},loadGroups=async()=>{},loadChats=async()=>{};
   window.rimPickGroupMedia=(id,kind)=>calls.push({id,kind});
   const render=new Function('$','groupRows','joinedGroups','user','sb','toast','loadGroups','loadChats',source+';return renderGroups;')(id=>document.getElementById(id),groupRows,joinedGroups,user,sb,toast,loadGroups,loadChats);
   render();window.__v155GroupCalls=calls;
  },{source});
  assert.equal(await page.locator('#groupList .rim-group-card-v155').count(),1);
  assert.equal(await page.locator('#groupList .rim-group-card-v155 b').first().textContent(),'مجتمع الاختبار');
  assert.equal(await page.locator('#groupList .rim-community-avatar-v154').count(),0);
  assert.equal(await page.locator('#groupList .rim-group-cover-v155 img').count(),1);
  assert.equal(await page.locator('#groupList .rim-group-actions-v155 button').count(),2);
  await page.getByRole('button',{name:'تغيير الغلاف'}).click();
  assert.deepEqual(await page.evaluate(()=>window.__v155GroupCalls),[{id:'community-1',kind:'cover'}]);
  assert.notEqual(await page.locator('#groupList .rim-group-cover-v155').evaluate(e=>getComputedStyle(e).aspectRatio),'auto');
 }finally{await browser.close()}
});

test('v156 Home and community pages use the same post-card renderer and show Facebook-style group context',async()=>{
 const start=feed.indexOf('function renderPostCard('),end=feed.indexOf('window.rimRenderPostCard=renderPostCard;',start);
 assert.ok(start>=0&&end>start,'shared renderer exists');const source=feed.slice(start,end)+'window.rimRenderPostCard=renderPostCard;';
 assert.ok(feed.includes('groups!posts_group_id_fkey(id,name,visibility,group_kind)'));
 assert.ok(!feed.includes(".in('visibility',['public','friends','friends_except','specific_friends','only_me'])"));
 assert.ok(hub.includes('window.rimRenderPostCard(p,{saved:savedIds.has(p.id),group:cur'));
 assert.ok(!hub.includes("card=el('article','post gh-post-card')"));
 assert.ok(hub.includes("group.visibility!=='public'"));
 assert.ok(postCss.includes('.rim-post-group-context'));
 const browser=await chromium.launch({headless:true}),page=await browser.newPage({viewport:{width:390,height:844}});
 try{
  await page.setContent('<!doctype html><html lang="ar" dir="rtl"><body></body></html>');await page.addStyleTag({content:postCss});
  const result=await page.evaluate(({source})=>{
   const sb={from:()=>({})},user={id:'11111111-1111-4111-8111-111111111111'};
   const paintProfileAvatar=(node,_path,fallback)=>{node.textContent=fallback||'ع'};
   const renderPostAttachments=()=>{},fmt=()=> 'قبل قليل',toast=()=>{},openDialog=()=>{},loadComments=async()=>{},loadFeed=async()=>{};
   const render=new Function('sb','user','paintProfileAvatar','renderPostAttachments','fmt','toast','openDialog','loadComments','loadFeed','activePostId','reportPostId',source+';return renderPostCard;')(sb,user,paintProfileAvatar,renderPostAttachments,fmt,toast,openDialog,loadComments,loadFeed,null,null);
   const base={id:'22222222-2222-4222-8222-222222222222',author_id:user.id,body:'اختبار شكل المنشور',created_at:new Date().toISOString(),visibility:'public',profiles:{display_name:'عضو الاختبار',city:'نواكشوط'},post_likes:[],comments:[]};
   const home=render(base,{saved:false});
   const group=render({...base,id:'33333333-3333-4333-8333-333333333333',group_id:'44444444-4444-4444-8444-444444444444',visibility:'group'},{saved:false,group:{id:'44444444-4444-4444-8444-444444444444',name:'مجتمع الاختبار',visibility:'public',group_kind:'community'}});
   document.body.append(home,group);
   const strip=group.querySelector('.rim-post-group-context');
   const children=card=>Array.from(card.children).filter(n=>!n.classList.contains('rim-post-group-context')).map(n=>n.className);
   return {
    homeClass:home.className,groupClass:group.className,
    homeChildren:children(home),groupChildren:children(group),
    actions:group.querySelectorAll('.actions button').length,
    contextFirst:!!strip&&group.children[0]===strip,
    contextName:strip?.querySelector('.rim-post-group-name')?.textContent,
    contextText:strip?.querySelector('.rim-post-group-subtitle')?.textContent
   };
  },{source});
  assert.equal(result.homeClass,'post');assert.equal(result.groupClass,'post');
  assert.deepEqual(result.groupChildren,result.homeChildren,'the card DOM is identical apart from its community identity line');
  assert.equal(result.actions,4);assert.equal(result.contextFirst,true);
  assert.equal(result.contextName,'مجتمع الاختبار');assert.match(result.contextText,/مجتمع عام/);
 }finally{await browser.close()}
});

test('v155 private chat-group avatar stays circular and updates through private chat storage without a cover',async()=>{
 const start=live.indexOf('async function uploadConversationAvatar('),end=live.indexOf('async function appendSignedImage(',start);
 assert.ok(start>=0&&end>start);
 const chatCode=live.slice(start,end),browser=await chromium.launch({headless:true}),page=await browser.newPage({viewport:{width:390,height:844}});
 const userId='11111111-1111-4111-8111-111111111111',conversationId='33333333-3333-4333-8333-333333333333';
 try{
  await page.setContent('<!doctype html><html lang="ar" dir="rtl"><body><section id="chatView"><div id="chatAvatar"></div></section><button id="changeAvatar" type="button">تغيير صورة المجموعة</button><div id="toast"></div><dialog id="chatInfoDialog"></dialog><div id="rimChatGroupInfoPageV139" hidden></div></body></html>');
  await page.addStyleTag({content:css});
  const setup=[
   'const user={id:'+JSON.stringify(userId)+'};',
   'const activeConversation='+JSON.stringify(conversationId)+';',
   'const activeTitle="مجموعة الاختبار";',
   'const calls=window.__chatAvatarCalls=[];',
   'const current={id:'+JSON.stringify(conversationId)+',created_by:'+JSON.stringify(userId)+',is_group:true,avatar_path:'+JSON.stringify(conversationId+"/"+userId+"/avatars/old.webp")+'};',
   'const $=id=>document.getElementById(id);',
   'const toast=message=>{$("toast").textContent=message;calls.push({type:"toast",message})};',
   'const loadChats=async()=>calls.push({type:"reload-chats"});',
   'const showChatInfo=async()=>{};',
   'window.rimPrepareImage=async file=>file;',
   'Object.defineProperty(window.crypto,"randomUUID",{configurable:true,value:()=>"44444444-4444-4444-8444-444444444444"});',
   'const paintSignedAvatar=(host,url,title)=>{const image=document.createElement("img");image.className="rim-avatar-photo";image.alt=title;image.src=url;host.replaceChildren(image)};',
   'const sb=window.rimSupabase={',
   ' from(table){const q={eq(){return q},async maybeSingle(){return {data:current,error:null}}};return {select(){return q}}},',
   ' storage:{from(bucket){return {async upload(path,file,options){calls.push({type:"upload",bucket,path,mime:file.type});return {data:{path},error:null}},async remove(paths){calls.push({type:"remove",bucket,paths});return {data:paths,error:null}},async createSignedUrl(path,seconds){calls.push({type:"signed",bucket,path,seconds});return {data:{signedUrl:"https://signed.invalid/"+encodeURIComponent(path)},error:null}}}}},',
   ' async rpc(name,args){calls.push({type:"rpc",name,args});current.avatar_path=args.p_avatar_path;return {data:null,error:null}}',
   '};'
  ].join('\n');
  await page.addScriptTag({content:'(()=>{'+setup+'\n'+chatCode+'\n})();'});
  await page.locator('#changeAvatar').evaluate((node,id)=>node.addEventListener('click',()=>window.rimPickConversationAvatar(id)),conversationId);
  const chooser=page.waitForEvent('filechooser');await page.locator('#changeAvatar').click();
  await (await chooser).setFiles({name:'group.webp',mimeType:'image/webp',buffer:Buffer.from('mock-webp-image')});
  await page.waitForFunction(()=>window.__chatAvatarCalls.some(x=>x.type==='rpc'||x.type==='toast'),null,{timeout:10000});
  const calls=await page.evaluate(()=>window.__chatAvatarCalls),upload=calls.find(x=>x.type==='upload'&&x.bucket==='rim-chat'),rpc=calls.find(x=>x.type==='rpc');
  assert.ok(rpc,'avatar upload flow stopped before its database update: '+JSON.stringify(calls));
  assert.match(upload.path,new RegExp('^'+conversationId+'/'+userId+'/avatars/[0-9a-f-]{36}\\.webp$'));
  assert.equal(rpc.args.p_conversation_id,conversationId);assert.equal(rpc.args.p_avatar_path,upload.path);
  assert.ok(calls.some(x=>x.type==='remove'&&x.bucket==='rim-chat'&&x.paths.includes(conversationId+'/'+userId+'/avatars/old.webp')));
  assert.ok(calls.some(x=>x.type==='signed'&&x.bucket==='rim-chat'&&x.path===upload.path));assert.ok(calls.some(x=>x.type==='reload-chats'));
  assert.equal(await page.locator('#chatAvatar img').count(),1);
  assert.equal(await page.locator('#chatAvatar').evaluate(el=>getComputedStyle(el).borderRadius),'50%');
  assert.equal(await page.locator('#chatAvatar img').evaluate(el=>getComputedStyle(el).borderRadius),'50%');
  assert.match(await page.locator('#toast').textContent(),/تم تحديث صورة مجموعة المحادثة/);
  const peer=readFileSync(new URL('../scripts/chat-peer-sheet-v140.js',import.meta.url),'utf8');
  assert.ok(!peer.includes('rim-peer-cover'));assert.ok(peer.includes("window.rimPickConversationAvatar?.(chat.id)"));
 }finally{await browser.close()}
});
