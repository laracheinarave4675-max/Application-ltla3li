import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

test('message tools are loaded, cached and the starred screen is reachable from More', () => {
  const html = read('index.html');
  assert.ok(html.includes('/otlaaly-message-tools-v100.js'));
  assert.ok(read('sw.js').includes("'/otlaaly-message-tools-v100.js'"));
  assert.ok(html.includes('id="starred"') && html.includes('id="starredList"'));
  assert.ok(html.includes('data-tab="starred"'));
});

test('message tools attach through the existing menu contract and never render message text as HTML', () => {
  const js = read('otlaaly-message-tools-v100.js');
  assert.ok(js.includes("n.id==='rimMessageMenu'") && js.includes('menu.dataset.messageId'));
  for (const t of ["from('saved_messages')", "from('message_pins')", "from('messages')"]) assert.ok(js.includes(t), t);
  assert.ok(js.includes(".eq('conversation_id',conv)"), 'pins must be limited to the open conversation');
  assert.ok(js.includes("insert({message_id:id,pinned_by:uid})") && js.includes("insert({message_id:id,user_id:uid})"));
  assert.ok(!js.includes('innerHTML'));
  const apply = js.slice(js.indexOf('function applySearch'), js.indexOf('function buildSearch'));
  assert.ok(!apply.includes('sb.'), 'in-chat search is purely client-side');
});

test('motion and loading polish: skeletons, reduced motion, touch targets and non-chained fonts', () => {
  const html = read('index.html');
  const css = read('otlaaly-identity-v94.css');
  assert.ok(!html.includes('@import url('), 'fonts must not be loaded through a render-blocking @import chain');
  assert.ok(html.includes('rel="preconnect" href="https://fonts.gstatic.com"'));
  assert.ok(read('otlaaly-identity-v94.js').includes('window.rimSkeleton'));
  assert.ok(css.includes('prefers-reduced-motion:reduce'));
  assert.ok(css.includes('min-height:44px'));
  assert.ok(css.includes('content-visibility:auto'));
});
