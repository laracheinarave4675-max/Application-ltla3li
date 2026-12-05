import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

test('bottom navigation has five destinations and every hub target exists', () => {
  const html = read('index.html');
  const nav = html.slice(html.indexOf('<nav class="bottom"'), html.indexOf('</nav>', html.indexOf('<nav class="bottom"')));
  const tabs = [...nav.matchAll(/data-tab="([a-z]+)"/g)].map((m) => m[1]);
  assert.deepEqual(tabs, ['home', 'messages', 'explore', 'profile', 'more']);
  assert.ok(nav.includes('id="bottomCreate"'));
  const hub = html.slice(html.indexOf('id="more"'), html.indexOf('id="groups"'));
  for (const [, id] of hub.matchAll(/data-tab="([a-z]+)"/g)) {
    assert.ok(html.includes(`id="${id}"`), `screen ${id} must exist`);
  }
});

test('explore is read-only, escapes wildcards and never renders user text as HTML', () => {
  const js = read('otlaaly-explore-v97.js');
  assert.ok(js.includes("search_discoverable_profiles"));
  assert.ok(js.includes(".eq('visibility','public')"));
  assert.ok(js.includes("ilike('body'"));
  assert.ok(!/\.(insert|update|delete|upsert)\(/.test(js));
  assert.ok(!js.includes('innerHTML'));
  assert.ok(js.includes('esc(q)'));
});

test('explore script is loaded and cached', () => {
  assert.ok(read('index.html').includes('/otlaaly-explore-v97.js'));
  assert.ok(read('sw.js').includes("'/otlaaly-explore-v97.js'"));
});
