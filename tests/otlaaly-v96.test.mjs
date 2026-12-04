import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

test('identity layer and repost script are loaded last and cached by the PWA shell', () => {
  const html = read('index.html');
  const worker = read('sw.js');
  assert.ok(html.indexOf('/otlaaly-identity-v94.css') > html.indexOf('/messenger-emoji-v88.css'));
  assert.ok(html.indexOf('/otlaaly-repost-v96.js') > html.indexOf('/otlaaly-identity-v94.js'));
  for (const asset of ['/otlaaly-identity-v94.css', '/otlaaly-identity-v94.js', '/otlaaly-repost-v96.js']) {
    assert.ok(worker.includes(`'${asset}'`), asset + ' must be precached');
  }
});

test('reposts only touch post_reposts for the signed-in user and never render user text as HTML', () => {
  const js = read('otlaaly-repost-v96.js');
  assert.ok(js.includes("from('post_reposts')"));
  assert.ok(js.includes(".eq('user_id',uid)"));
  assert.ok(js.includes("insert({post_id:id,user_id:uid})"));
  assert.equal(js.split('innerHTML').length - 1, 1, 'only the icon and numeric count may use innerHTML');
  assert.ok(js.includes('r.error'), 'errors must roll back the optimistic state');
});

test('the local shell no longer seeds fake posts, products or groups', () => {
  const shell = read('scripts/legacy-local-shell-v90.js');
  assert.ok(shell.includes("read('posts',[])"));
  assert.ok(shell.includes("read('products',[])"));
  assert.ok(shell.includes("read('groups',[])"));
  assert.ok(shell.includes('لا توجد منشورات بعد'));
  assert.ok(!read('index.html').includes('هذه البيانات التجريبية'));
});
