import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright';

const live=readFileSync(new URL('../scripts/live-data-v90.js',import.meta.url),'utf8');
const hub=readFileSync(new URL('../otlaaly-groups-hub-v99.js',import.meta.url),'utf8');
const css=readFileSync(new URL('../otlaaly-groups-experience-v155.css',import.meta.url),'utf8');

test('v155 renders community cover cards only, never chat groups or a second community logo',async()=>{
 const start=live.indexOf('function renderGroups(){'),end=live.indexOf('window.rimRefreshGroups=loadGroups;',start);assert.ok(start>=0&&end>start);
 const browser=await chromium.launch({headless:true}),page=await browser.newPage({viewport:{width:390,height:844}});
 try{
  await page.setContent('<!doctype html><html lang="ar" dir="rtl"><body><section id="groups"><input id="groupSearch"><div id="groupList"></div></section></body></html>');await page.addStyleTag({content:css});
  await page.evaluate(({source})=>{
   const user={id:'owner-1'},groupRows=[
    {id:'community-1',group_kind:'community',name:'مجتمع الاختبار',description:'مجتمع للنشر',city:'نواكشوط',category:'عام',created_by:'owner-1',member_count:5,cover_url:'data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs='},
    {id:'chat-1',group_kind:'chat',name:'مجموعة دردشة خاصة',description:'ليست مجتمعاً',city:'نواكشوط',category:'خاص',created_by:'owner-1',member_count:3,cover_url:'data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs='}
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

test('v155 community posts expose the same four actions and card structure as the global feed',()=>{
 const start=hub.indexOf('async function tabPosts(body,my){'),end=hub.indexOf('async function tabAbout(body,my){',start);assert.ok(start>=0&&end>start);const source=hub.slice(start,end);
 for(const token of ["var card=el('article','post')","var stats=el('div','poststats')","var actions=el('div','actions')","actions.append(like,comment,share,save)","sb.from('saved_posts').select('post_id')"])assert.ok(source.includes(token),token);
 const peer=readFileSync(new URL('../scripts/chat-peer-sheet-v140.js',import.meta.url),'utf8');assert.ok(!peer.includes('rim-peer-cover'));assert.ok(peer.includes('window.rimPickConversationAvatar?.(chat.id)'));assert.ok(css.includes('#chatList .avatar'));
});
