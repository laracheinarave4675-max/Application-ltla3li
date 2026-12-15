import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Script } from 'node:vm';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');

test('v110 assets are linked and precached in the v113 shell',()=>{
 const html=read('index.html'),sw=read('sw.js'),reg=read('scripts/legacy-local-shell-v90.js');
 for(const f of ['/otlaaly-follow-v110.js','/otlaaly-comments-v110.js','/otlaaly-v110.css'])assert.ok(html.includes(f)&&sw.includes("'"+f+"'"),f);
 assert.ok(html.includes('name="app-version" content="119"'));
 assert.ok(sw.includes("const CACHE_NAME='otlaaly-shell-v119'"));
 assert.ok(reg.includes('/sw.js?v=119'));
 assert.ok(html.includes('data-filter="following">الاشتراكات</button>'));
});

test('follow module validates identifiers and uses database RLS for follow operations',()=>{
 const js=read('otlaaly-follow-v110.js');
 assert.ok(js.includes("sb.from('user_follows')"));
 assert.ok(js.includes("sb.rpc('rim_follow_stats_v110'"));
 assert.ok(js.includes('ID.test(x)'));
 assert.ok(js.includes('rim:public-profile'));
 const profile=read('scripts/product-dictionary-runtime-v90.js');
 assert.ok(profile.includes("new CustomEvent('rim:public-profile',{detail:{id:id}})"));
 assert.ok(profile.includes('window.rimOpenPublicProfile=openPublicProfile'));
 assert.ok(!js.includes('innerHTML')&&!js.includes('prompt(')&&!js.includes('confirm('));
 assert.doesNotThrow(()=>new Script(js));
});

test('following filter combines followed profiles and pages without bypassing base visibility filters',()=>{
 const js=read('scripts/community-features-v90.js');
 assert.ok(js.includes("feedMode==='following'"));
 assert.ok(js.includes("'and(author_id.in.('+fl.users.join(',')+'),page_id.is.null)'"));
 assert.ok(js.includes("'page_id.in.('+fl.pages.join(',')+')'"));
 assert.ok(js.includes("query=query.or(terms.join(','))"));
 assert.ok(js.includes("follow:actor+' بدأ بمتابعتك'"));
 assert.ok(js.includes("follow:'➕'"));
});

test('comment module supports reply and likes only after schema capability checks',()=>{
 const js=read('otlaaly-comments-v110.js');
 assert.ok(js.includes("sb.from('comments').select('parent_id')"));
 assert.ok(js.includes("sb.from('comment_likes').select('comment_id')"));
 assert.ok(js.includes("sb.from('comment_likes').insert({comment_id:c.id,user_id:ctx.uid})"));
 assert.ok(js.includes('ctx.topId||c.id'));
 assert.ok(js.includes('reply&&reply.postId===postId'));
 assert.ok(!js.includes('innerHTML')&&!js.includes('prompt(')&&!js.includes('alert('));
 assert.doesNotThrow(()=>new Script(js));
});

test('both comment entry points pass the reply target to the insert',()=>{
 const feed=read('scripts/community-features-v90.js'),post=read('otlaaly-social-v103.js');
 assert.ok(feed.includes('window.rimCommentsV110.render(host,postId,{composer:$(\'commentText\')})'));
 assert.ok(feed.includes('window.rimCommentExtra?window.rimCommentExtra(activePostId):{}'));
 assert.ok(post.includes('window.rimCommentsV110.render(box,id,{composer:composer'));
 assert.ok(post.includes('window.rimCommentExtra?window.rimCommentExtra(p.id):{}'));
 assert.ok(post.includes('loadComments(list,p.id,head,ta)'));
});

test('database migration protects follows and comment likes with RLS and visibility checks',()=>{
 const sql=read('supabase/migrations/20261213120000_v110_follows_comment_replies_likes.sql');
 assert.ok(sql.includes('alter table public.user_follows enable row level security'));
 assert.ok(sql.includes('alter table public.comment_likes enable row level security'));
 assert.ok(sql.includes('private.can_view_profile(followee_id)'));
 assert.ok(sql.includes('private.can_read_post(c.post_id)'));
 assert.ok(sql.includes('user_follows_no_self check'));
 assert.ok(sql.includes("set search_path=''"));
 assert.ok(!sql.toLowerCase().includes('drop table')&&!sql.toLowerCase().includes('truncate'));
});

test('follow notification opens the public profile of the actor',()=>{
 const js=read('scripts/community-features-v90.js');
 assert.ok(js.includes('window.rimOpenPublicProfile?.(n.actor_id)'));
});
