import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { assertCurrentShellVersion } from './helpers/assert-shell-version.mjs';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const html = read('index.html');
const sw = read('sw.js');
const pages = read('otlaaly-pages-v98.js');
const feed = read('scripts/community-features-v90.js');
const bootstrap = read('scripts/supabase-bootstrap-v90.js');
const audience = read('otlaaly-audience-v120.js');
const repost = read('otlaaly-repost-v96.js');
const repostFeed = read('otlaaly-repost-feed-v119.js');
const follow = read('otlaaly-follow-v110.js');
const comments = read('otlaaly-comments-v110.js');
const pageMigration = read('supabase/migrations/20261203112547_social_pages_and_post_audience_v103.sql');
const repostMigration = read('supabase/migrations/20261203113115_social_feed_reposts_and_page_bootstrap_v103.sql');
const audienceMigration = read('supabase/migrations/20261216071827_v120_advanced_audiences.sql');
const scopeGuardMigration = read('supabase/migrations/20261203112547_social_pages_and_post_audience_v103.sql');
const pageRoleMigration = read('supabase/migrations/20261203115252_profile_managed_page_identity_v104.sql');
const scopeGuardExecutionMigration = read('supabase/migrations/20261203113335_restrict_post_scope_trigger_execution_v103.sql');
const followMigration = read('supabase/migrations/20261213120000_v110_follows_comment_replies_likes.sql');

test('the active Pages directory is wired separately from personal profile and cached offline', () => {
  assertCurrentShellVersion(html, sw);
  assert.match(html, /id="pages"/);
  assert.match(html, /id="pgNew"/);
  assert.match(html, /id="pgResults"/);
  assert.match(html, /id="pgCreate"/);
  assert.ok(html.includes('src="/otlaaly-pages-v98.js"'));
  assert.ok(sw.includes("'/otlaaly-pages-v98.js'"));
  assert.ok(pages.includes("from('pages')"));
  assert.ok(pages.includes("from('page_members')"));
  assert.ok(pages.includes("from('page_followers')"));
  assert.ok(pages.includes("page_id:p.id,body:body,visibility:'public'"));
  assert.ok(pages.includes("visibility:'public'"));
});

test('the composer uses personal audiences while group posts are scoped by the Groups screen', () => {
  assert.match(html, /id="postVisibility"/);
  for (const audienceValue of ['public', 'friends', 'only_me']) {
    assert.match(html, new RegExp('value="' + audienceValue + '"'));
  }
  assert.ok(bootstrap.includes("visibility:(['public','friends','only_me'].includes"));
  assert.ok(bootstrap.includes("['friends_except','specific_friends']"));
  assert.ok(audience.includes("var ADV=['friends_except','specific_friends']"));
  assert.ok(audience.includes("post_audience_members"));
  assert.ok(audience.includes("friend_restrictions"));
  const groups = read('otlaaly-groups-hub-v99.js');
  assert.ok(groups.includes("audience.value='group'"), 'the Groups screen opens the shared composer in group audience mode');
  assert.ok(groups.includes("select.value=id"), 'the current group is selected before the shared composer opens');
  assert.ok(groups.includes(".eq('group_id',cur.id)"));
  assert.ok(bootstrap.includes("group_id:groupId"));
  assert.ok(bootstrap.includes("(groupId?'group':"));
  assert.ok(audienceMigration.includes("array['public','friends','friends_except','specific_friends','group','only_me']"));
});

test('the home feed selects visible Page identity and integrates repost feed entries', () => {
  assert.ok(feed.includes('pages!posts_page_id_fkey'));
  assert.ok(feed.includes('page_id,visibility,group_id'));
  assert.ok(feed.includes('window.rimRepostFeedV119'));
  assert.ok(feed.includes("p.pages?'صفحة @'+p.pages.handle"));
  assert.ok(repost.includes("from('post_reposts').insert"));
  assert.ok(repost.includes("from('post_reposts').delete"));
  assert.ok(repostFeed.includes("from('post_reposts').select"));
  assert.ok(repostFeed.includes(".is('actor_page_id',null)"));
  assert.ok(repostFeed.includes('quote_body'));
  assert.ok(pageMigration.includes('CREATE TABLE public.pages'));
  assert.ok(pageMigration.includes('CREATE TABLE public.page_members'));
  assert.ok(pageMigration.includes('private.can_read_post'));
  assert.ok(repostMigration.includes('post_reposts_user_once'));
  assert.ok(repostMigration.includes('private.can_read_post(post_id)'));
});

test('follow, comment replies and comment likes use their active v110 modules', () => {
  assert.ok(html.includes('src="/otlaaly-follow-v110.js?v=121"'));
  assert.ok(html.includes('src="/otlaaly-comments-v110.js?v=121"'));
  assert.ok(sw.includes("'/otlaaly-follow-v110.js'"));
  assert.ok(sw.includes("'/otlaaly-comments-v110.js'"));
  assert.ok(follow.includes("from('user_follows')"));
  assert.ok(follow.includes("from('page_followers')"));
  assert.ok(follow.includes("rpc('rim_follow_stats_v110'"));
  assert.ok(comments.includes("select('parent_id')"));
  assert.ok(comments.includes("from('comment_likes')"));
  assert.ok(comments.includes('window.rimCommentsV110'));
  assert.ok(followMigration.includes('create table if not exists public.user_follows'));
  assert.ok(followMigration.includes('parent_id'));
  assert.ok(followMigration.includes('comment_likes'));
});

test('post scope is enforced by an active database trigger, not only the browser composer', () => {
  assert.ok(scopeGuardMigration.includes('CREATE TRIGGER posts_guard_scope_v103 BEFORE INSERT OR UPDATE'));
  assert.ok(scopeGuardMigration.includes('NOT private.is_group_member(NEW.group_id)'));
  assert.ok(scopeGuardMigration.includes('NOT private.is_page_manager(NEW.page_id)'));
  assert.ok(pageRoleMigration.includes('CREATE OR REPLACE FUNCTION private.can_publish_page'));
  assert.ok(pageRoleMigration.includes("pm.role IN('owner','admin','editor')"));
  assert.ok(pageRoleMigration.includes('OR NOT private.can_publish_page(NEW.page_id)'));
  assert.ok(pageRoleMigration.includes('REVOKE ALL ON FUNCTION private.guard_post_scope_v103() FROM PUBLIC,anon,authenticated'));
  assert.ok(scopeGuardMigration.includes("NEW.visibility<>'group'"));
  assert.ok(scopeGuardExecutionMigration.includes('REVOKE ALL ON FUNCTION private.guard_post_scope_v103() FROM PUBLIC,anon,authenticated'));
});

test('advanced audience database policies bind custom lists to the author and current friendships', () => {
  assert.ok(audienceMigration.includes('post_audience_members'));
  assert.ok(audienceMigration.includes('friend_restrictions'));
  assert.ok(audienceMigration.includes('private.are_friends'));
  assert.ok(audienceMigration.includes('private.can_read_post'));
  assert.ok(audienceMigration.includes('with check'));
});
