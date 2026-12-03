import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
const html = read('../index.html');

const socialV104 = read('../social-core-v104.js');
const socialCssV104 = read('../social-core-v104.css');
const pages = read('../social-core-v104.js');
const feed = read('../scripts/community-features-v90.js');
const bootstrap = read('../scripts/supabase-bootstrap-v90.js');
const migration = read('../supabase/migrations/20261203112547_social_pages_and_post_audience_v103.sql');
const reposts = read('../supabase/migrations/20261203113115_social_feed_reposts_and_page_bootstrap_v103.sql');
const pageIdentityPrivacy = read('../supabase/migrations/20261203114223_protect_page_creator_identity_v103.sql');
const triggerAcl = read('../supabase/migrations/20261203113335_restrict_post_scope_trigger_execution_v103.sql');
const policyConsolidation = read('../supabase/migrations/20261203113428_consolidate_social_post_write_policies_v103.sql');
const pageTeam = read('../supabase/migrations/20261203121010_page_team_role_management_v104.sql');
const pageInteractionIndexes = read('../supabase/migrations/20261203121805_index_page_identity_foreign_keys_v104.sql');
const pageInteractions = read('../supabase/migrations/20261203121640_page_identity_interactions_v104.sql');
const sw = read('../sw.js');

test('Pages directory, detail and creation form are wired into the app shell', () => {
  assert.match(html, /id="pages"/);
  assert.match(html, /id="rimPageCreateForm"/);
  assert.match(html, /data-page-list="following"/);
  assert.match(html, /social-core-v104\.js\?v=104/);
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
  assert.match(bootstrap, /visibility:audience/);
  assert.match(bootstrap, /page_id:publisher\.pageId/);
  assert.match(bootstrap, /group_id:/);
  assert.match(bootstrap, /اختر المجموعة التي سينشر فيها المنشور/);
  assert.match(pages, /from\('group_members'\)/);
});

test('Home feed respects RLS and labels public Page posts', () => {
  assert.match(feed, /page:pages!posts_page_id_fkey/);
  assert.match(feed, /const pageOnlyFeed=!savedMode&&\(feedMode==='all'\|\|feedMode==='pages'\)/);
  assert.match(feed, /pageOnlyFeed\s*\?\s*'id,body/);
  assert.match(feed, /_canManagePage/);
  assert.match(pages, /from\('pages'\)\.select\('id,name,handle,category,bio,city,avatar_path,cover_path,created_at/);
  assert.doesNotMatch(pages, /select\('id,name,handle,category,bio,city,created_by/);
  assert.match(feed, /feedMode==='all'.*visibility','public'/);
  assert.match(feed, /feedMode==='pages'/);
  assert.match(feed, /feedMode==='friends'/);
  assert.match(feed, /feedMode==='groups'/);
  assert.match(feed, /p\.page\?\.name/);
  assert.match(feed, /dataset\.rimPageId/);
});

test('Reposts are persisted and the viewer may undo their own repost', () => {
  assert.match(feed, /post_reposts\(user_id,actor_page_id\)/);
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
  assert.match(sw, /otlaaly-shell-v104/);
  assert.match(sw, /social-core-v104\.js/);
  assert.match(sw, /social-core-v104\.css/);
});

test('Page team management keeps the owner safe and gives admins limited removal rights', () => {
  assert.match(socialV104, /const mayRemove=\(isOwner&&member\.role!=='owner'\)\|\|\(role==='admin'&&\['editor','moderator'\]\.includes\(member\.role\)\)/);
  assert.match(socialV104, /sb\.from\('page_members'\)\.update\(\{role:editRole\.value\}\)/);
  assert.match(pageTeam, /role IN\('editor','moderator'\)/);
  assert.match(pageTeam, /role<>'owner'/);
});

test('Personal profile owns the Page management hub and removes Page creation from discovery', () => {
  const profileStart = html.indexOf('<section class="screen" id="profile">');
  const publicProfileStart = html.indexOf('<section class="screen" id="publicProfile">');
  const profileMarkup = html.slice(profileStart, publicProfileStart);
  const discoveryStart = html.indexOf('<section class="screen" id="pages">');
  const discoveryEnd = html.indexOf('<section class="screen" id="profile">');
  const discoveryMarkup = html.slice(discoveryStart, discoveryEnd);
  assert.match(profileMarkup, /id="rimProfilePages"/);
  assert.match(profileMarkup, /id="rimPageCreateForm"/);
  assert.match(profileMarkup, /id="rimProfilePublisherSelect"/);
  assert.doesNotMatch(discoveryMarkup, /id="rimPageCreateForm"/);
  assert.match(html, /social-core-v104\.js\?v=104/);
  assert.match(html, /social-core-v104\.css\?v=104/);
});

test('Likes, comments and reposts can belong to a managed Page identity', () => {
  assert.match(pageInteractions, /ADD COLUMN actor_page_id uuid REFERENCES public\.pages/);
  assert.match(pageInteractions, /post_likes_actor_once_v104/);
  assert.match(pageInteractions, /post_reposts_actor_once_v104/);
  assert.match(pageInteractionIndexes, /pages_featured_post_v104_fk_idx/);
  assert.match(pageInteractionIndexes, /post_likes_actor_page_v104_fk_idx/);
  assert.match(pageInteractionIndexes, /post_reposts_actor_page_v104_fk_idx/);
  assert.match(pageInteractions, /private\.can_publish_page\(actor_page_id\)/);
  assert.match(feed, /post_likes\(user_id,actor_page_id\)/);
  assert.match(feed, /post_reposts\(user_id,actor_page_id\)/);
  assert.match(feed, /actor_page_id:activeActorPageId\(\)/);
  assert.match(feed, /pages!comments_actor_page_id_fkey/);
  assert.match(socialV104, /actor_page_id:actorPageId/);
});

test('Page identity switching and role capabilities are implemented', () => {
  assert.match(socialV104, /window\.rimGetActivePublisher/);
  assert.match(socialV104, /setActivePublisher/);
  assert.match(socialV104, /const isAdmin=role=>role==='owner'\|\|role==='admin'/);
  assert.match(socialV104, /const canPublish=role=>\['owner','admin','editor'\]/);
  assert.match(socialV104, /page_members/);
  assert.match(socialV104, /buildPageTeam/);
  assert.match(socialV104, /buildPageSettings/);
  assert.match(socialV104, /buildPageInsights/);
  assert.match(socialV104, /featured_post_id/);
  assert.match(socialV104, /createSignedUrl/);
  assert.ok(socialCssV104.length > 5000);
});

test('Composer routes a post through the selected personal or Page identity', () => {
  assert.match(bootstrap, /rimGetActivePublisher/);
  assert.match(bootstrap, /page_id:publisher\.pageId/);
  assert.match(bootstrap, /visibility:audience/);
  assert.match(bootstrap, /publisher\.role/);
  assert.match(feed, /feedMode==='mine'.*is\('page_id',null\)/);
  assert.match(feed, /rimOpenPostComments/);
});

test('PWA cache uses v104 identity assets', () => {
  const worker = read('../sw.js');
  const registration = read('../scripts/legacy-local-shell-v90.js');
  assert.match(worker, /otlaaly-shell-v104/);
  assert.match(worker, /social-core-v104\.js/);
  assert.match(worker, /social-core-v104\.css/);
  assert.match(registration, /sw\.js\?v=104/);
});
