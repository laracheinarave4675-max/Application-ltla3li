import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const MIGRATION = 'supabase/migrations/20261216071827_v120_advanced_audiences.sql';

test('v120 shell links, caches and versions the audience module after the modal helper', () => {
  const html = read('index.html'), sw = read('sw.js');
  assert.ok(html.includes('src="/otlaaly-audience-v120.js?v=121"') && sw.includes("'/otlaaly-audience-v120.js'"));
  assert.ok(html.indexOf('otlaaly-group-access-v117.js') < html.indexOf('otlaaly-audience-v120.js'));
  assert.ok(html.includes('name="app-version" content="121"') && sw.includes("const CACHE_NAME='otlaaly-shell-v121'"));
});

test('the migration changes only the read decision, adds owner-only tables and documents the rollback', () => {
  const sql = read(MIGRATION);
  assert.ok(sql.includes("'friends_except','specific_friends'"));
  assert.ok(sql.includes('alter table public.post_audience_members enable row level security') && sql.includes('alter table public.friend_restrictions enable row level security'));
  assert.ok(sql.includes('revoke all on public.post_audience_members from anon, authenticated') && sql.includes('revoke all on public.friend_restrictions from anon, authenticated'));
  assert.ok(sql.includes('private.are_friends((select auth.uid()), user_id)') && sql.includes('private.are_friends((select auth.uid()), restricted_id)'), 'only current friends can be listed');
  assert.ok(sql.includes('p.page_id is null and p.group_id is null'), 'page and group posts cannot get a friend list');
  assert.ok(sql.includes('r.owner_id=post_row.author_id AND r.restricted_id=viewer'), 'restricted friends see public posts only');
  assert.ok(sql.includes('IF post_row.visibility=\'public\' THEN RETURN true; END IF;'), 'public posts are untouched');
  assert.ok(sql.includes('IF NOT private.can_view_profile(post_row.author_id) THEN RETURN false; END IF;'), 'profile privacy still applies first');
  assert.ok(sql.includes('security definer') && sql.includes("set search_path to ''"));
  const body = sql.split('-- للتراجع')[0];
  assert.ok(!/\bdrop\s+table\s+(?!if exists)/i.test(body) && !/^\s*(delete|truncate)\b/im.test(body));
  assert.ok(sql.includes("update public.posts set visibility='only_me'"), 'rollback first hides posts that use the new values');
});

test('advanced posts are saved as only_me first and only switched after the list is stored; failures delete the post', () => {
  const boot = read('scripts/supabase-bootstrap-v90.js');
  assert.ok(boot.includes("['friends_except','specific_friends'].includes(document.getElementById('postVisibility')?.value)&&window.rimAudienceV120?.ready()?'only_me':'public'"));
  assert.ok(boot.includes('await window.rimAudienceV120.finishPublish(postId)'));
  assert.ok(boot.indexOf('finishPublish') < boot.indexOf("const verified=await sb.from('posts')"));
  const js = read('otlaaly-audience-v120.js');
  assert.ok(js.includes("sb.from('post_audience_members').insert(rows)") && js.includes("update({visibility:selection.mode})"));
  assert.ok(js.indexOf("post_audience_members').insert(rows)") < js.indexOf('update({visibility:selection.mode})'));
  assert.ok(js.includes("throw new Error(T('اختر الأصدقاء أولاً'") && js.includes('if(ins.error)throw ins.error'));
});

test('changing an existing post audience never exposes it to an excluded friend', () => {
  const js = read('otlaaly-audience-v120.js');
  const i = js.indexOf('async function change');
  const seg = js.slice(i, i + 2600);
  assert.ok(seg.indexOf("update({visibility:'only_me'})") < seg.indexOf(".delete().eq('post_id',o.id)"));
  assert.ok(seg.indexOf(".delete().eq('post_id',o.id)") < seg.indexOf("post_audience_members').insert(rows)"));
  assert.ok(seg.indexOf("post_audience_members').insert(rows)") < seg.indexOf('update({visibility:mode})'));
  assert.ok(seg.includes('var oldRows=') && seg.includes('var restored=oldRows.length?'), 'rollback restores the original audience list before visibility');
  assert.ok(seg.includes('if(!restored.error)') && seg.includes('بقي المنشور مخفياً'), 'failed rollback keeps the post private');
  const menu = read('otlaaly-post-menu-v108.js');
  assert.ok(menu.includes('window.rimAudienceV120.menuItems()') && menu.includes('window.rimAudienceV120.change(o,a[0])'));
});

test('the module hides itself before the migration, validates ids, never uses innerHTML and opens inside an open dialog', () => {
  const js = read('otlaaly-audience-v120.js');
  assert.ok(js.includes("probe('post_audience_members','post_id')") && js.includes("probe('friend_restrictions','owner_id')"));
  assert.ok(js.includes("if(missing(r.error))return false") && js.includes('retryAt=Date.now()+30000'));
  assert.ok(js.includes("document.querySelector('dialog[open]')||document.body"));
  assert.ok(js.includes('ID.test(x)'));
  assert.ok(js.includes(".eq('visibility','public').is('page_id',null).is('group_id',null)"), 'limiting old posts never touches page or group posts');
  assert.ok(!js.includes('innerHTML') && !/(?<![A-Za-z_.])(prompt|alert)\(/.test(js));
  assert.ok(/window\.rimConfirm\?await window\.rimConfirm\(/.test(js));
});
