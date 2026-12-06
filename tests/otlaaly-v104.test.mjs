import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

test('every destination has exactly one entry point: places and library moved to the bottom bar', () => {
  const html = read('index.html');
  const nav = html.slice(html.indexOf('<nav class="bottom"'), html.indexOf('</nav>', html.indexOf('<nav class="bottom"')));
  const hub = html.slice(html.indexOf('class="rim-more-grid"'), html.indexOf('</div>', html.indexOf('class="rim-more-grid"')));
  const navTabs = [...nav.matchAll(/data-tab="([a-z]+)"/g)].map((m) => m[1]);
  const hubTabs = [...hub.matchAll(/data-tab="([a-z]+)"/g)].map((m) => m[1]);
  for (const t of navTabs) if (t !== 'more') assert.ok(!hubTabs.includes(t), `${t} must not appear in both the bottom bar and More`);
  assert.ok(hubTabs.includes('explore'), 'explore lives in More');
  assert.ok(!hubTabs.includes('profile') && !navTabs.includes('profile'), 'the profile is reached from the header only');
});

test('header shows the sign-in pill when signed out and the profile icon when signed in, never both', () => {
  const css = read('otlaaly-identity-v94.css');
  const js = read('otlaaly-identity-v94.js');
  assert.ok(css.includes('html[data-auth="in"] body #authOpen{display:none!important}'));
  assert.ok(css.includes('html:not([data-auth="in"]) body #profileBtn{display:none!important}'));
  assert.ok(js.includes("so.hidden?'out':'in'") && js.includes("attributeFilter:['hidden']"));
});

test('dialogs are bottom sheets on phones and stay centred on wide screens', () => {
  const css = read('otlaaly-identity-v94.css');
  const sheet = css.slice(css.indexOf('@media (max-width:640px){\n html body dialog[open]'));
  assert.ok(sheet.includes('inset:auto 0 0 0') && sheet.includes('border-radius:22px 22px 0 0'));
  assert.ok(sheet.includes(':not(#rimImageDialog):not(#rimStoryViewerDialog):not(#rimCallDialogV50)'), 'image, story and call screens stay full-screen');
  assert.ok(css.includes('@keyframes oSheet') && css.includes('@keyframes oSlide'));
});

test('explore is opened by whatever element carries data-tab="explore", not by the bottom bar', () => {
  const js = read('otlaaly-explore-v97.js');
  assert.ok(js.includes(`document.querySelector('[data-tab="explore"]')`));
  assert.ok(!js.includes(`#bottomNav [data-tab="explore"]`));
});
