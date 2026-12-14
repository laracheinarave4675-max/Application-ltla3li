import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

test('the inline comment panel that users actually see renders replies and likes and keeps edit/delete', () => {
  // brand-ui-v29 is the script whose capture listener opens the panel (it stops later copies); v33 is kept identical.
  for (const f of ['brand-ui-v29.js', 'brand-ui-v33.js']) {
    const js = read(f);
    assert.ok(js.includes("const V=window.rimCommentsV110,caps=V?await V.capabilities():{replies:false,likes:false}"), f);
    assert.ok(js.includes("(caps.replies?',parent_id':'')"), f);
    assert.ok(js.includes("V.context(id,data,caps,activeUser?.id||null,list.closest('.rim-inline-comments'))"), f);
    assert.ok(js.includes('if(ctx)V.decorate(content,c,ctx)'), f);
    assert.ok(js.includes("makeReplies") || js.includes("make('div','rim-comment-replies')"), f);
    assert.ok(js.includes('window.rimCommentExtra?window.rimCommentExtra(id):{}'), f);
    assert.ok(js.includes('window.rimCommentSent?.()'), f);
    assert.ok(js.includes('rim-comment-edit') && js.includes('rim-comment-delete'), 'edit and delete stay');
    assert.ok(js.includes("else data.forEach(c=>list.append(build(c)))"), 'old flat rendering stays as the fallback');
  }
});

test('the comments module exposes the panel helpers and attaches replies to the top comment', () => {
  const js = read('otlaaly-comments-v110.js');
  assert.ok(js.includes('context:context,decorate:decorate'));
  assert.ok(js.includes('c.parent_id||ctx.topId||c.id'));
  assert.ok(js.includes("composer.closest('form')"));
  assert.ok(!js.includes('innerHTML'));
});

test('a member profile can load its posts: publicTab is declared in the strict-mode closure', () => {
  const js = read('scripts/product-dictionary-runtime-v90.js');
  assert.ok(js.startsWith('\n(function(){\n\'use strict\';') || js.includes("'use strict'"));
  assert.ok(js.includes("publicPosts=[],publicTab='posts',publicProducts=[]"));
  assert.ok(js.includes('publicTab=kind'));
});

test('v115 shell is aligned and the changed scripts are cache-busted', () => {
  const html = read('index.html');
  assert.ok(html.includes('name="app-version" content="115"'));
  assert.ok(read('sw.js').includes("const CACHE_NAME='otlaaly-shell-v115'"));
  assert.ok(read('scripts/legacy-local-shell-v90.js').includes('/sw.js?v=115'));
  for (const f of ['/brand-ui-v29.js?v=115', '/brand-ui-v33.js?v=115', '/otlaaly-comments-v110.js?v=115', '/otlaaly-follow-v110.js?v=115']) {
    assert.ok(html.includes(`src="${f}"`), f);
  }
  assert.ok(read('otlaaly-v110.css').includes('.rim-comment-replies'));
});
