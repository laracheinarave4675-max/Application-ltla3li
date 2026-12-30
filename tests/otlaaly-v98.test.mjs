import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

test('pages screen is reachable, loaded and cached', () => {
  const html = read('index.html');
  assert.ok(html.includes('id="pages"'));
  assert.ok(html.includes('data-tab="pages"'));
  assert.ok(html.includes('/otlaaly-pages-v98.js'));
  assert.ok(read('sw.js').includes("'/otlaaly-pages-v98.js'"));
});

test('pages script uses only the page tables and mirrors the database constraints', () => {
  const js = read('otlaaly-pages-v98.js');
  for (const table of ["from('pages')", "from('page_members')", "from('page_followers')", "from('posts')"]) {
    assert.ok(js.includes(table), table);
  }
  assert.ok(js.includes('/^[a-z0-9][a-z0-9._-]{2,29}$/'), 'handle rule must match the pages_handle check');
  assert.ok(js.includes("visibility:'public'") && js.includes('page_id:p.id'));
  assert.ok(js.includes("rel='noopener noreferrer'") || js.includes('a.rel='));
  assert.ok(!js.includes('innerHTML'), 'user text must never be rendered as HTML');
  assert.ok(/\^https:\\\/\\\//.test(js), 'website actions must be https only');
});

test('posts published by a page are attributed to the page, not to the person behind it', () => {
  const feed = read('scripts/community-features-v90.js');
  assert.ok(feed.includes('pages!posts_page_id_fkey(name,handle)'));
  assert.ok(feed.includes("authorName.textContent=page?.name||p.profiles?.display_name"));
  assert.ok(feed.includes('if(!p.pages){av.dataset.rimProfileId=p.author_id'));
  assert.ok(feed.includes('paintProfileAvatar(av,p.pages?null:p.profiles?.avatar_path'));
});
