import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

test('v119 shell links, caches and versions the repost feed module', () => {
  const html = read('index.html'), sw = read('sw.js');
  assert.ok(html.includes('src="/otlaaly-repost-feed-v119.js?v=119"') && sw.includes("'/otlaaly-repost-feed-v119.js'"));
  assert.ok(html.includes('name="app-version" content="119"') && sw.includes("const CACHE_NAME='otlaaly-shell-v119'"));
});

test('the feed merges reposts from friends and followed members through RLS, skips duplicates, blocked authors and own reposts', () => {
  const js = read('otlaaly-repost-feed-v119.js');
  assert.ok(js.includes("sb.from('post_reposts')") && js.includes(".is('actor_page_id',null)"));
  assert.ok(js.includes('if(!have.has(x.post_id)'), 'a post already in the feed is not repeated');
  assert.ok(js.includes("x!==me") && js.includes('blockedIds.has(p.author_id)'));
  assert.ok(js.includes(".eq('status','published').in('visibility',['public','friends'])"), 'private posts never travel through reposts');
  assert.ok(js.includes("if(mode==='mine'||!me)return rows"));
  assert.ok(js.includes('ID.test(x)'), 'ids put into filters are UUID-validated');
  assert.ok(js.includes("catch(e){console.warn('[repost-feed]'") && js.includes('return rows'), 'a failure leaves the feed untouched');
  assert.ok(js.includes('__rimRepostHookUsed') && js.includes("'rim:feed-refresh'"), 'one refresh when the first load preceded the module');
  assert.ok(!js.includes('innerHTML'));
  const feed = read('scripts/community-features-v90.js');
  assert.ok(feed.includes('window.rimRepostFeedV119(feedRows,{mode:feedMode,select:FEED_SELECT,userId:user.id})'));
  assert.ok(feed.includes("if(p._repost&&window.rimRepostHeaderV119)card.append(window.rimRepostHeaderV119(p._repost))"));
  assert.equal((feed.match(/select\(FEED_SELECT\)/g) || []).length, 2);
  assert.ok(read('otlaaly-quotes-v118.js').includes("q.quote_body!==headQuote"), 'the quote is not shown twice');
});

test('messages are withdrawn for everyone with a placeholder, or hidden for me only, using the existing v100 database rules', () => {
  const live = read('scripts/live-data-v90.js');
  assert.ok(live.includes("update({deleted_at:new Date().toISOString(),deleted_by:user.id}).eq('id',message.id).eq('sender_id',user.id)"));
  assert.ok(live.includes("'إلغاء الإرسال للجميع'") && !live.includes("sb.from('messages').delete().eq('id',message.id)"), 'no hard delete from the menu anymore');
  assert.ok(live.includes("sb.from('message_hidden_for_users').insert({message_id:message.id,user_id:user.id})"));
  assert.ok(live.includes("sb.from('message_hidden_for_users').select('message_id').in('message_id'"));
  assert.ok(live.includes('call_session_id,deleted_at'));
  assert.ok(live.includes("(message.deleted_at?' rim-message-withdrawn':'')"));
  assert.ok(live.includes('if(!message.deleted_at)rimBindMessageInteractions(bubble,message)'), 'withdrawn messages offer no reply or edit');
  assert.ok(/window\.rimConfirm\?await[\s\S]{0,120}confirm\(/.test(live.slice(live.indexOf("'إلغاء الإرسال للجميع'"), live.indexOf("'إلغاء الإرسال للجميع'") + 600)));
});

test('v119 styles use theme tokens', () => {
  const css = read('otlaaly-v110.css');
  const block = css.slice(css.indexOf('/* v119'));
  for (const s of ['.o-repost-head{', '.o-repost-quote{', '.bubble.rim-message-withdrawn{']) assert.ok(block.includes(s), s);
  assert.ok(!/#[0-9a-fA-F]{3,8}\b/.test(block));
});
