import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
const html = read('../index.html');
const pages = read('../social-core-v103.js');
const feed = read('../scripts/community-features-v90.js');
const bootstrap = read('../scripts/supabase-bootstrap-v90.js');
const migration = read('../supabase/migrations/20261203112547_social_pages_and_post_audience_v103.sql');
const reposts = read('../supabase/migrations/20261203113115_social_feed_reposts_and_page_bootstrap_v103.sql');
const pageIdentityPrivacy = read('../supabase/migrations/20261203114223_protect_page_creator_identity_v103.sql');
const triggerAcl = read('../supabase/migrations/20261203113335_restrict_post_scope_trigger_execution_v103.sql');
const policyConsolidation = read('../supabase/migrations/20261203113428_consolidate_social_post_write_policies_v103.sql');
const sw = read('../sw.js');

test('Pages directory, detail and creation form are wired into the app shell', () => {
  assert.match(html, /id="pages"/);
  assert.match(html, /id="rimPageCreateForm"/);
  assert.match(html, /data-page-list="following"/);
  assert.match(html, /social-core-v103\.js\?v=103/);
  assert.match(pages, /from\('pages'\)/);
  assert.match(pages, /from\('page_followers'\)/);
  assert.match(pages, /from\('page_members'\)/);
  assert.match(pages, /page_id:p\.id/);
});

test('Post audience controls and group membership are passed to Supabase', () => {
  assert.match(html, /id="postVisibility"/);
  for (const audience of ['public', 'friends', 'group', 'only_me']) {
    assert.match(html, new RegExp('value="' + audience + '"'));
  }
  assert.match(bootstrap, /visibility:\$\('postVisibility'\)/);
  assert.match(bootstrap, /group_id:/);
  assert.match(bootstrap, /اختر المجموعة التي سينشر فيها المنشور/);
  assert.match(pages, /from\('group_members'\)/);
});

test('Home feed respects RLS and labels public Page posts', () => {
  assert.match(feed, /page:pages!posts_page_id_fkey/);
  assert.match(feed, /const pageOnlyFeed=!savedMode&&\(feedMode==='all'\|\|feedMode==='pages'\)/);
  assert.match(feed, /pageOnlyFeed\s*\?\s*'id,body/);
  assert.match(feed, /_canManagePage/);
  assert.match(pages, /select\('id,name,handle,category,bio,city,avatar_path,created_at'\)/);
  assert.doesNotMatch(pages, /select\('id,name,handle,category,bio,city,created_by/);
  assert.match(feed, /feedMode==='all'.*visibility','public'/);
  assert.match(feed, /feedMode==='pages'/);
  assert.match(feed, /feedMode==='friends'/);
  assert.match(feed, /feedMode==='groups'/);
  assert.match(feed, /p\.page\?\.name/);
  assert.match(feed, /dataset\.rimPageId/);
});

test('Reposts are persisted and the viewer may undo their own repost', () => {
  assert.match(feed, /post_reposts\(user_id\)/);
  assert.match(feed, /from\('post_reposts'\)\.insert/);
  assert.match(feed, /from\('post_reposts'\)\.delete/);
  assert.match(reposts, /post_reposts_user_once/);
  assert.match(reposts, /private\.can_read_post\(post_id\)/);
});

test('Database migration protects Page roles and post audiences', () => {
  assert.match(migration, /CREATE TABLE public\.pages/);
  assert.match(migration, /CREATE TABLE public\.page_members/);
  assert.match(migration, /CREATE TABLE public\.page_followers/);
  assert.match(migration, /private\.can_read_post/);
  assert.match(migration, /visibility IN\('public','friends','group','only_me'\)/);
  assert.match(migration, /posts_guard_scope_v103/);
  assert.match(migration, /RIM visible posts and active stories media v103/);
  assert.match(reposts, /pages_attach_owner_v103/);
  assert.match(reposts, /pages_update_admins_v103/);
  assert.match(triggerAcl, /REVOKE ALL ON FUNCTION private\.guard_post_scope_v103/);
});

test('Service worker serves the current social feature assets', () => {
  assert.match(sw, /otlaaly-shell-v103/);
  assert.match(sw, /social-core-v103\.js/);
  assert.match(sw, /social-core-v103\.css/);
});
