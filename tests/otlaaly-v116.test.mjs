import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

test('comment times are relative with the full date as a tooltip, in both brand-ui copies', () => {
  for (const f of ['brand-ui-v29.js', 'brand-ui-v33.js']) {
    const js = read(f);
    assert.ok(js.includes("return 'الآن'") && js.includes("'قبل '+n(Math.floor(s/60))+' د'") && js.includes("'أمس'"), f);
    assert.ok(js.includes("fullStamp=v=>") && js.includes('when.title=fullStamp(c.created_at)'), f);
    assert.ok(js.includes("make('small','rim-comment-time',stamp(c.created_at))"), f);
    assert.ok(!js.includes("make('small','',stamp(c.created_at))"), 'the old long date is gone');
  }
});

test('like and reply buttons join the existing action row instead of adding a second row', () => {
  const js = read('otlaaly-comments-v110.js');
  assert.ok(js.includes("content.querySelector(':scope > .rim-comment-actions')"));
  assert.ok(js.includes('existing.prepend.apply(existing,Array.from(bar.childNodes))'));
});

test('the comment panel has complete light and dark friendly styles built on theme tokens only', () => {
  const css = read('otlaaly-v110.css');
  for (const sel of ['.rim-inline-comments{', '.rim-comment-card{', '.rim-comment-time{', '.rim-comment-compose{', '.rim-comment-replies .rim-comment-avatar{display:none}']) {
    assert.ok(css.includes(sel), sel);
  }
  const block = css.slice(css.indexOf('/* v116'), css.indexOf('/* v117'));
  assert.ok(!/#[0-9a-fA-F]{3,8}\b/.test(block), 'no hard-coded colors, so dark mode follows the tokens');
  assert.ok(block.includes('var(--o-danger)') && block.includes('var(--o-muted)'));
});

test('v116 shell is aligned', () => {
  assert.ok(read('index.html').includes('name="app-version" content="121"'));
  assert.ok(read('sw.js').includes("const CACHE_NAME='otlaaly-shell-v121'"));
});
