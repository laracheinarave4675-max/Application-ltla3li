import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const css = read('otlaaly-identity-v94.css');

test('voice messages are legible on both bubble colours', () => {
  assert.ok(css.includes('#messages .bubble.mine .rim-voice-play-v70{background:#fff!important;color:#087653!important}'));
  assert.ok(css.includes('#messages .bubble.mine .rim-voice-current-v70,html body #messages .bubble.mine .rim-voice-total-v70{color:rgba(255,255,255,.95)!important}'));
  assert.ok(css.includes('#messages .rim-voice-player-v70{display:flex;align-items:center'));
});

test('reply quote, reply banner and recording panel follow the theme tokens', () => {
  assert.ok(css.includes('#messages .rim-message-reply-quote{margin:0 0 6px;padding:6px 10px'));
  assert.ok(css.includes('html body .rim-reply-banner{display:flex'));
  assert.ok(css.includes('#messages .rim-v61-voice-send{background:var(--o-brand)!important'));
  assert.ok(css.includes('#messages .rim-v61-voice-cancel{background:var(--o-surface-2)!important;color:var(--o-danger)!important'));
});

test('marketplace cards put the image and price first and never show both a photo and an emoji cover', () => {
  assert.ok(css.includes('#productGrid{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr))'));
  assert.ok(css.includes('#productGrid .tile:has(.rim-product-image) .emoji{display:none}'));
  assert.ok(css.includes('#productGrid .tile .price{order:1'));
});

test('group cards use a cover tile, text block and a full-width action row', () => {
  assert.ok(css.includes('.rim-group-card{display:grid!important;grid-template-columns:72px minmax(0,1fr)'));
  assert.ok(css.includes('.rim-group-actions{grid-column:1/-1'));
});
