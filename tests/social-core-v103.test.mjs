import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { assertCurrentShellVersion } from './helpers/assert-shell-version.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = path => readFileSync(resolve(root, path), 'utf8');
const html = read('index.html');
const sw = read('sw.js');
const pages = read('otlaaly-pages-v98.js');
const feed = read('scripts/community-features-v90.js');
const postDetail = read('otlaaly-social-v103.js');
const bootstrap = read('scripts/supabase-bootstrap-v90.js');
const audience = read('otlaaly-audience-v120.js');
const repostActions = read('otlaaly-repost-v96.js');
const repostFeed = read('otlaaly-repost-feed-v119.js');
const pageSchema = read('supabase/migrations/20261203112547_social_pages_and_post_audience_v103.sql');
const pageBootstrap = read('supabase/migrations/20261203113115_social_feed_reposts_and_page_bootstrap_v103.sql');

test('active Pages directory and page creation form are linked into the current shell', () => {
  assertCurrentShellVersion(html, sw);
  for (const id of ['pages', 'pgNew', 'pgList', 'pgCreate', 'pgName', 'pgHandle', 'pgSubmit']) {
    assert.ok(html.includes('id="' + id + '"'), 'missing active Pages UI element: ' + id);
  }
  assert.ok(html.includes('src="/otlaaly-pages-v98.js"'));
  assert.ok(sw.includes("'/otlaaly-pages-v98.js'"));
  assert.ok(pages.includes("from('pages').insert"));
  assert.ok(pages.includes("from('page_followers')"));
  assert.ok(pages.includes("from('page_members')"));
});

test('post visibility controls and advanced friend audiences are backed by the active publisher', () => {
  for (const value of ['public', 'friends', 'only_me']) {
    assert.ok(html.includes('value="' + value + '"'), 'missing default audience choice ' + value);
  }
  assert.ok(bootstrap.includes('visibility:'));
  assert.ok(bootstrap.includes('rimAudienceV120'));
  assert.ok(audience.includes("var ADV=['friends_except','specific_friends']"));
  assert.ok(audience.includes('new Option(LABEL[v],v)'));
  assert.ok(audience.includes("from('post_audience_members').insert"));
  assert.ok(audience.includes("from('posts').update({visibility:selection.mode})"));
  assert.ok(pageSchema.includes('post_audience_members'));
  assert.ok(pageSchema.includes('private.can_read_post'));
});

test('home feed selects Page-linked posts and post detail identifies Page authors', () => {
  assert.ok(feed.includes('page_id'));
  assert.ok(feed.includes('pages!posts_page_id_fkey'));
  assert.ok(feed.includes('FEED_SELECT'));
  assert.ok(postDetail.includes('pages!posts_page_id_fkey'));
  assert.ok(postDetail.includes('p.pages'));
  assert.ok(pages.includes('page_id:p.id'));
});

test('personal repost actions and reposted-feed aggregation are wired into the current app', () => {
  assert.ok(html.includes('src="/otlaaly-repost-v96.js"'));
  assert.ok(html.includes('src="/otlaaly-repost-feed-v119.js?v=121"'));
  assert.ok(sw.includes("'/otlaaly-repost-v96.js'"));
  assert.ok(sw.includes("'/otlaaly-repost-feed-v119.js'"));
  assert.ok(repostActions.includes("from('post_reposts').insert"));
  assert.ok(repostActions.includes("from('post_reposts').delete"));
  assert.ok(repostFeed.includes('window.rimRepostFeedV119'));
  assert.ok(feed.includes('window.rimRepostFeedV119'));
  assert.ok(pageBootstrap.includes('post_reposts'));
});

test('active social assets remain cached by the current service worker', () => {
  for (const asset of ['/otlaaly-pages-v98.js', '/otlaaly-social-v103.js', '/otlaaly-audience-v120.js', '/otlaaly-repost-v96.js', '/otlaaly-repost-feed-v119.js']) {
    assert.ok(sw.includes("'" + asset + "'"), 'service worker must cache ' + asset);
  }
});
