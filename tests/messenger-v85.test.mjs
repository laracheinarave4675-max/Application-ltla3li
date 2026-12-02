import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { Script } from 'node:vm';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (path) => readFileSync(resolve(root, path), 'utf8');

test('Messenger v85 assets are linked and available to the PWA cache', () => {
  const html = read('index.html');
  const sw = read('sw.js');
  assert.ok(html.includes('app-version" content="85"'));
  assert.ok(html.includes('href="/messenger-v85.css"'));
  assert.ok(html.includes('src="/messenger-v85.js"'));
  assert.ok(html.includes('<textarea id="messageDraft"'));
  assert.ok(!html.includes('<input id="messageDraft"'));
  assert.ok(sw.includes("const CACHE_NAME='otlaaly-shell-v85'"));
  assert.ok(sw.includes("'/messenger-v85.css'"));
  assert.ok(sw.includes("'/messenger-v85.js'"));
});

test('Messenger v85 JavaScript parses and stays independent of third-party UI libraries', () => {
  const source = read('messenger-v85.js');
  assert.doesNotThrow(() => new Script(source, { filename: 'messenger-v85.js' }));
  assert.ok(source.includes('window.rimSetReply(message)'));
  assert.ok(source.includes("window.rimToggleReaction(current.id, '❤️')"));
  assert.ok(source.includes('Shift+Enter') || source.includes("event.key !== 'Enter' || !event.shiftKey"));
});

test('Messenger v85 preserves long-press and adds swipe-to-reply and double-tap reactions', () => {
  const base = read('index.html');
  const source = read('messenger-v85.js');
  assert.ok(base.includes('function rimInstallMessageGesturesV78()'));
  assert.ok(base.includes("const rimReactionSet = ['👍','❤️','😂','😮','😢','🙏','🎉']"));
  assert.ok(source.includes('Swipe right to reply'));
  assert.ok(source.includes('Two quick taps on the same message'));
  assert.ok(source.includes("window.rimToggleReaction(current.id, '❤️')"));
  assert.ok(source.includes('Math.abs(dy)'));
});

test('Messenger v85 adds usable group creation, emoji picker and message navigation controls', () => {
  const source = read('messenger-v85.js');
  const css = read('messenger-v85.css');
  assert.ok(source.includes('rimStartGroupV85'));
  assert.ok(source.includes('window.createGroup()'));
  assert.ok(source.includes('rimEmojiTrayV85'));
  assert.ok(source.includes('new MutationObserver(refresh)'));
  assert.ok(source.includes("setProperty('height', height + 'px', 'important')"));
  assert.ok(source.includes('rimChatScrollBottomV85'));
  assert.ok(css.includes('#rimEmojiTrayV85'));
  assert.ok(css.includes('#rimMessageMenu'));
  assert.ok(css.includes('safe-area-inset-bottom'));
});

test('Messenger research file distinguishes available features from future work', () => {
  const notes = read('MESSENGER_RESEARCH_AND_ROADMAP.md');
  assert.ok(notes.includes('موجود فعلياً'));
  assert.ok(notes.includes('فجوات أو حدود مؤكدة'));
  assert.ok(notes.includes('لا توجد أدلة في الشيفرة الحالية على تشفير طرف إلى طرف'));
  assert.ok(notes.includes('الدفعة 85'));
  assert.ok(notes.includes('لا تغيير مباشر على الإنتاج'));
});
