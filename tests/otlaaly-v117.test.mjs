import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

test('v117 shell links and caches the group access module', () => {
  assert.ok(read('index.html').includes('src="/otlaaly-group-access-v117.js?v=121"'));
  assert.ok(read('sw.js').includes("'/otlaaly-group-access-v117.js'"));
  assert.ok(read('index.html').includes('name="app-version" content="121"'));
  assert.ok(read('sw.js').includes("const CACHE_NAME='otlaaly-shell-v121'"));
});

test('invitations and join requests go through the existing v102 database functions and policies', () => {
  const js = read('otlaaly-group-access-v117.js');
  assert.ok(js.includes("sb.rpc('rim_respond_group_invite_v102',{p_invite_id:inv.id,p_accept:accept})"));
  assert.ok(js.includes("sb.rpc('rim_decide_group_join_request_v102',{p_request_id:q.id,p_approve:ok})"));
  assert.ok(js.includes("sb.from('group_invites').insert({group_id:g.id,inviter_id:me,invited_user_id:p.id,status:'pending'})"));
  assert.ok(js.includes("sb.from('group_join_requests').insert({group_id:g.id,user_id:me,message:ta.value.trim(),status:'pending'})"));
  assert.ok(js.includes("sb.from('group_join_requests').delete().eq('id',req.id).eq('status','pending')"));
  assert.ok(js.includes('ta.maxLength=300'), 'the message limit matches the database check');
  assert.ok(js.includes("x.error.code==='23505'"), 'the unique pending index is reported kindly');
});

test('the module never writes membership directly, never uses innerHTML and escapes ilike wildcards', () => {
  const js = read('otlaaly-group-access-v117.js');
  assert.ok(!js.includes("from('group_members').insert") && !js.includes("from('group_members').update"));
  assert.ok(!js.includes('innerHTML') && !/(?<![A-Za-z_.])(prompt|confirm|alert)\(/.test(js));
  assert.ok(js.includes("q.replace(/[\\\\%_]/g,'\\\\$&')"));
  assert.ok(js.includes('ID.test(x)'), 'ids put in filters are validated as UUIDs');
});

test('groups the member belongs to stay visible even when private, and new notification kinds open the groups screen', () => {
  const live = read('scripts/live-data-v90.js');
  assert.ok(live.includes("',id.in.('+memberIds.join(',')+')'"));
  const feed = read('scripts/community-features-v90.js');
  assert.ok(feed.includes("group_invite:actor+' دعاك إلى الانضمام إلى مجموعة'"));
  assert.ok(feed.includes("n.kind==='group_invite'||n.kind==='group_join_request'"));
  assert.ok(feed.includes("new Event('rim:open-group-access')"));
});

test('the new styles use theme tokens and keep group action buttons compact', () => {
  const css = read('otlaaly-v110.css');
  const block = css.slice(css.indexOf('/* v117'));
  for (const s of ['.o-gaccess{', '.o-modal{', '.o-grow{', '.rim-group-actions{display:flex;flex-wrap:wrap']) assert.ok(block.includes(s), s);
  assert.ok(block.includes('var(--o-line)') && block.includes('var(--o-surface)'));
});
