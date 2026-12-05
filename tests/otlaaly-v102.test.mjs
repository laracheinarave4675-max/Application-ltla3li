import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

test('bottom navigation order is home, messages, create, places, library, more', () => {
  const html = read('index.html');
  const nav = html.slice(html.indexOf('<nav class="bottom"'), html.indexOf('</nav>', html.indexOf('<nav class="bottom"')));
  const order = [...nav.matchAll(/data-tab="([a-z]+)"|class="create"/g)].map((m) => m[1] || 'create');
  assert.deepEqual(order, ['home', 'messages', 'create', 'places', 'library', 'more']);
  assert.ok(read('otlaaly-identity-v94.css').includes('grid-template-columns:repeat(6,minmax(0,1fr))'));
  assert.ok(read('scripts/legacy-local-shell-v90.js').includes("!['home','messages','places','library','profile','postview'].includes(id)"));
});

test('dark theme tokens follow the data-theme switch the app already uses', () => {
  const css = read('otlaaly-identity-v94.css');
  assert.ok(css.includes('html[data-theme="dark"]{'));
  for (const token of ['--o-bg:#0b1511', '--o-surface:#14231c', '--o-accent:#4fcf9f', '--o-bubble-in:#1d3328']) {
    assert.ok(css.includes(token), token);
  }
  assert.ok(!/(?<![-\w])color:var\(--o-brand\)/.test(css), 'text and icons use --o-accent so they stay readable on dark surfaces');
});

test('messenger look: solid brand bubbles for me, flat conversation rows, unread badge', () => {
  const css = read('otlaaly-identity-v94.css');
  assert.ok(css.includes('#messages #chatBody .bubble.mine{background:var(--o-brand)!important'));
  assert.ok(css.includes('.rim-chat-row[data-unread="1"] .rim-chat-row-meta'));
  assert.ok(css.includes('#messages #chatList{background:transparent!important'));
});

test('connection indicator is a dot and the empty outbox card hides itself', () => {
  const css = read('otlaaly-identity-v94.css');
  const js = read('otlaaly-identity-v94.js');
  assert.ok(css.includes('#net{display:inline-block!important') && css.includes('.o-offline'));
  assert.ok(js.includes('function watchNet') && js.includes('card.hidden=n===0'));
});

test('post cards show a counts row and labelled actions like Facebook', () => {
  const js = read('otlaaly-identity-v94.js');
  const css = read('otlaaly-identity-v94.css');
  assert.ok(js.includes("var SHORT=['إعجاب','تعليق','مشاركة','حفظ']") && js.includes('o-lbl'));
  assert.ok(css.includes('.post[data-o] .poststats{display:flex}'));
});
