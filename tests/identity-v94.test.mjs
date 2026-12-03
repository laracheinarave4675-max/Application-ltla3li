import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = path => readFileSync(resolve(root, path), 'utf8');

test('v94 shell points the main navigation at feed, messages, groups and profile', () => {
  const html = read('index.html');
  const nav = html.slice(html.indexOf('id="bottomNav"'), html.indexOf('class="footer"'));
  for (const tab of ['home', 'messages', 'groups', 'profile']) {
    assert.ok(nav.includes('data-tab="' + tab + '"'), 'missing bottom tab ' + tab);
  }
  assert.equal(nav.includes('data-tab="products"'), false);
  assert.equal(nav.includes('data-tab="places"'), false);
  assert.equal(nav.includes('data-tab="services"'), false);
  assert.ok(html.includes('href="/identity-v94.css"'));
  assert.ok(html.includes('src="/identity-v94.js"'));
  assert.ok(html.includes('data-tab="products"'), 'market stays reachable outside the bottom bar');
});

test('v94 keeps one brand color and four button roles', () => {
  const css = read('identity-v94.css');
  assert.ok(css.includes('--ot-green:#0b6b4a'));
  assert.ok(css.includes('--ot-sand:#f3eee4'));
  assert.ok(css.includes('button.primary'));
  assert.ok(css.includes('.actions button'));
  assert.ok(css.includes('.bottom button.create'));
  assert.ok(css.includes('.rim-composer .ghost'));
  assert.equal(css.includes('#1877f2'), false);
  assert.equal(css.includes('#ed5c4c'), false);
  assert.equal(css.includes('#d16b54'), false);
});
