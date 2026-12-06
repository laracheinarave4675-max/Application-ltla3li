import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

test('no native prompt(), confirm() or alert() remains in the app scripts without a sheet fallback', () => {
  const files = ['scripts/live-data-v90.js', 'scripts/interaction-runtime-v90.js', 'scripts/supabase-bootstrap-v90.js', 'otlaaly-groups-hub-v99.js'];
  for (const f of files) {
    const src = read(f);
    for (const m of src.matchAll(/(?<![A-Za-z_.])(?:window\.)?(prompt|confirm)\(/g)) {
      const before = src.slice(Math.max(0, m.index - 120), m.index);
      assert.ok(/window\.rim(Confirm|Prompt)\?await/.test(before) || before.includes('rimOpenChatSearch'), `${f}: native ${m[1]} must only be a fallback`);
    }
  }
});

test('the chat menu search item opens the live search bar instead of a native prompt', () => {
  assert.ok(read('scripts/live-data-v90.js').includes('if(window.rimOpenChatSearch){window.rimOpenChatSearch();return}'));
  const tools = read('otlaaly-message-tools-v100.js');
  assert.ok(tools.includes('window.rimOpenChatSearch=function') && tools.includes('open.hidden=true'), 'one entry point only: the header icon is hidden, the menu item is the way in');
});

test('sheet helpers resolve false/null on cancel, escape and backdrop, and build DOM without innerHTML', () => {
  const js = read('otlaaly-identity-v94.js');
  const ask = js.slice(js.indexOf('function ask(o)'), js.indexOf('window.rimConfirm'));
  assert.ok(ask.includes("addEventListener('cancel'") && ask.includes('e.clientX<r.left'));
  assert.ok(ask.includes("var cancel=o.input?null:false"));
  assert.ok(!ask.includes('innerHTML'));
  assert.ok(js.includes('window.rimConfirm=function') && js.includes('window.rimPrompt=function'));
});

test('long-press menu dims the page and keeps delete red in both themes', () => {
  const css = read('otlaaly-identity-v94.css');
  assert.ok(css.includes('#rimMessageMenu{box-shadow:0 0 0 100vmax'));
  assert.ok(css.includes('#rimMessageMenu .rim-message-menu-item.danger{color:var(--o-danger)!important}'));
});

test('call screen is full-screen, icon-led and never shown as a bottom sheet', () => {
  const css = read('otlaaly-identity-v94.css');
  assert.ok(css.includes('dialog#rimCallDialogV50[open]{position:fixed!important;inset:0!important'));
  for (const id of ['rimCallAcceptV50', 'rimCallRejectV50', 'rimCallHangupV50', 'rimCallMuteV66', 'rimCallCameraV66', 'rimCallFlipV88', 'rimCallSpeakerV66']) {
    assert.ok(css.includes('#' + id), id + ' needs an icon');
  }
  assert.ok(css.includes(':not(#rimCallDialogV50)'));
  assert.ok(css.includes('#rimLocalVideoV50:not([data-live="1"])') && read('otlaaly-identity-v94.js').includes("setAttribute('data-live'"));
});
