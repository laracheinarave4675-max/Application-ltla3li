import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

test('data saver script is loaded, cached and reachable from the More screen', () => {
  const html = read('index.html');
  assert.ok(html.includes('/otlaaly-saver-v101.js'));
  assert.ok(read('sw.js').includes("'/otlaaly-saver-v101.js'"));
  const more = html.slice(html.indexOf('id="more"'), html.indexOf('id="starred"'));
  assert.ok(more.includes('id="saverToggle"') && more.includes('aria-pressed'));
});

test('data saver only defers heavy images, honours the device hint and lets the user decide', () => {
  const js = read('otlaaly-saver-v101.js');
  for (const cls of ['postpic', 'rim-gallery-image', 'rim-chat-image', 'rim-product-image']) assert.ok(js.includes(cls), cls);
  assert.ok(!js.includes('rim-avatar-photo'), 'avatars stay eager');
  assert.ok(js.includes('saveData') && js.includes('2g'));
  assert.ok(js.includes("p==='1'||(p===null&&auto())"), 'an explicit preference always beats the automatic hint');
  assert.ok(js.includes("indexOf('data:')!==0"), 'data URIs (previews, placeholder) are never deferred');
  assert.ok(js.includes('stopImmediatePropagation'), 'the first tap loads the image instead of opening a viewer with the placeholder');
  assert.ok(!js.includes('innerHTML'));
});

test('city channels use the same city names as the app forms and filter only the public feed query', () => {
  const html = read('index.html');
  const js = read('otlaaly-saver-v101.js');
  const options = html.slice(html.indexOf('id="editCity"'), html.indexOf('</select>', html.indexOf('id="editCity"')));
  const cities = js.match(/var CITIES=\[(.*?)\]/)[1].split(',').map((s) => s.trim().replace(/'/g, ''));
  assert.ok(cities.length >= 6);
  for (const c of cities) assert.ok(options.includes(c), `${c} must match a real city option`);
  const feed = read('scripts/community-features-v90.js');
  assert.ok(feed.includes("window.rimFeedCity||''"));
  assert.ok(feed.includes("if(cityFilter&&!savedMode&&feedMode!=='mine')query=query.eq('city',cityFilter)"));
});

test('header carries the Mauritanian pattern and respects data saver', () => {
  const css = read('otlaaly-identity-v94.css');
  assert.ok(css.includes('header.top::after') && css.includes('%23c8932a'));
  assert.ok(css.includes('html[data-saver="1"]'));
});
