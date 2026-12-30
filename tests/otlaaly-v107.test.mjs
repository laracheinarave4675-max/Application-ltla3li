import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

test('the composer offers the three audiences the database supports and sends only whitelisted values', () => {
  const html = read('index.html');
  assert.ok(html.includes('id="postVisibility"'));
  for (const v of ['public', 'friends', 'only_me']) assert.ok(html.includes(`<option value="${v}">`), v);
  const boot = read('scripts/supabase-bootstrap-v90.js');
  assert.ok(boot.includes("['public','friends','only_me'].includes(document.getElementById('postVisibility')?.value)"));
  assert.ok(!boot.includes("visibility:'public'}"), 'the composer no longer hard-codes public');
  assert.ok(read('otlaaly-identity-v94.js').includes('rim_post_visibility'));
});

test('Home feed includes public community posts and relies on RLS to hide private community posts from nonmembers',()=>{
 const feed=read('scripts/community-features-v90.js'),migration=read('supabase/migrations/20261230175710_v156_public_community_posts_feed.sql');
 assert.ok(feed.includes("groups!posts_group_id_fkey(id,name,visibility,group_kind)"));
 assert.ok(feed.includes(".eq('status','published')"));
 assert.ok(!feed.includes(".in('visibility',['public','friends','friends_except','specific_friends','only_me'])"));
 assert.ok(migration.includes("g.group_kind = 'community'"));
 assert.ok(migration.includes("g.visibility = 'public' OR private.is_group_member(g.id)"));
 assert.ok(feed.includes("p.visibility==='friends'?'للأصدقاء · '") && feed.includes("p.visibility==='only_me'?'أنا فقط · '"));
});

test('group wall posts remain scoped to communities and use the shared post renderer',()=>{
 const js=read('otlaaly-groups-hub-v99.js'),feed=read('scripts/community-features-v90.js'),bootstrap=read('scripts/supabase-bootstrap-v90.js');
 assert.ok(js.includes("cur.role?[['posts','المنشورات']"));
 assert.ok(js.includes("audience.value='group'") && js.includes("select.value=id"));
 assert.ok(bootstrap.includes('group_id:groupId') && bootstrap.includes("(groupId?'group':"));
 assert.ok(feed.includes("mine:p.author_id===user.id"),'the shared post menu receives author ownership');
 const menu=read('otlaaly-post-menu-v108.js');
 assert.ok(menu.includes("if(o.mine){") && menu.includes("حذف المنشور نهائياً"),'only an author can delete through the common menu');
 assert.ok(js.includes("eq('group_id',cur.id).eq('status','published')"));
 assert.ok(js.includes('window.rimRenderPostCard(p,{saved:savedIds.has(p.id),group:cur'));
 assert.ok(!js.includes('innerHTML'));
});

test('conversation preferences use the existing table, upsert on its key, and whitelist the colour keys', () => {
  const js = read('otlaaly-chat-prefs-v107.js');
  assert.ok(js.includes("from('conversation_preferences')") && js.includes("onConflict:'conversation_id,user_id'"));
  assert.ok(js.includes("var THEMES=[['','الأخضر','#087653'],['gold'") && js.includes('THEMES.some(function(t){return t[0]===k})'));
  assert.ok(js.includes('window.rimActiveConversationId'));
  assert.ok(!js.includes('innerHTML'));
  assert.ok(read('index.html').includes('/otlaaly-chat-prefs-v107.js') && read('sw.js').includes("'/otlaaly-chat-prefs-v107.js'"));
});

test('archived chats are hidden through a data attribute, not by fighting the legacy hidden attribute', () => {
  const css = read('otlaaly-identity-v94.css');
  assert.ok(css.includes('#chatList .rim-chat-row[data-archived="1"]{display:none!important}'));
  assert.ok(css.includes('#chatList[data-view="archived"] .rim-chat-row[data-archived="1"]{display:flex!important}'));
  assert.ok(!read('otlaaly-chat-prefs-v107.js').includes('r.hidden='));
});

test('the chat options sheet follows the app theme above the legacy dialog rules', () => {
  const css = read('otlaaly-identity-v94.css');
  assert.ok(css.includes('html body dialog#rimChatActionsV50[open],html[data-theme="dark"] body dialog#rimChatActionsV50[open]{background:var(--o-surface)!important'));
  assert.ok(css.includes('dialog#rimChatActionsV50[open]{inset:auto 0 0 0!important'));
});
