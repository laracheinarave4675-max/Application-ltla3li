import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

test('social script is loaded, cached, and the post view screen has its hidden tab trigger', () => {
  const html = read('index.html');
  assert.ok(html.includes('/otlaaly-social-v103.js'));
  assert.ok(read('sw.js').includes("'/otlaaly-social-v103.js'"));
  assert.ok(html.includes('id="postview"') && html.includes('id="postviewBody"'));
  assert.ok(/<button[^>]*data-tab="postview"[^>]*id="postviewTab"[^>]*hidden/.test(html));
  assert.ok(html.includes('property="og:title"') && html.includes('property="og:description"'));
});

test('hashtags and mentions are built as DOM nodes, never as HTML, and stop other click handlers', () => {
  const js = read('otlaaly-social-v103.js');
  assert.ok(!js.includes('innerHTML'));
  assert.ok(js.includes("e.preventDefault();e.stopPropagation()") && js.includes('},true);'));
  assert.ok(js.includes("(^|[\\s(\\[«\"'،؛:.!؟?])([#@])"), 'a mention or tag must follow whitespace or punctuation so emails are untouched');
  assert.ok(js.includes("search_discoverable_profiles"));
});

test('post links carry a validated uuid and open only posts the database lets this viewer read', () => {
  const js = read('otlaaly-social-v103.js');
  assert.ok(js.includes("var ID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i"));
  assert.ok(js.includes(".eq('id',id).eq('status','published').maybeSingle()"), 'audience (public, friends, group, only me) is decided by RLS can_read_post, not by the client');
  assert.ok(!js.includes(".eq('visibility','public').maybeSingle()"));
  assert.ok(js.includes("insert(Object.assign({post_id:p.id,author_id:uid,body:body}"));
  assert.ok(js.includes('maxLength=2000'));
  assert.ok(js.includes('pending=id'), 'a link opened while signed out resumes after sign-in');
});

test('sharing from the feed and from explore uses the post link', () => {
  const feed = read('scripts/community-features-v90.js');
  assert.ok(feed.includes('window.rimPostUrl?window.rimPostUrl(p.id)'));
  assert.ok(feed.includes('navigator.share(shareUrl?{text:shareText,url:shareUrl}:{text:shareText})'));
  assert.ok(read('otlaaly-explore-v97.js').includes("location.hash='#post='+p.id"));
  assert.ok(read('otlaaly-explore-v97.js').includes('window.rimExploreSearch=function'));
});

test('dark dialogs follow the app palette, including the messenger dialogs', () => {
  const css = read('otlaaly-identity-v94.css');
  assert.ok(css.includes('html[data-theme="dark"] body dialog:not(#rimGroupCallDialogV130):not(#storyViewerDialog){background:var(--o-surface)!important'));
  assert.ok(css.includes('html[data-theme="dark"] body #newChatDialog .modalhead'));
});