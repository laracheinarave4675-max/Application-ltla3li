import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { readApplicationSource } from './helpers/read-application-source.mjs';
import { Script } from 'node:vm';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (path) => readFileSync(resolve(root, path), 'utf8');

test('Messenger v85 assets are loaded by the PWA shell', () => {
  const html = readApplicationSource(root);
  const worker = read('sw.js');
  assert.ok(html.includes('href="/messenger-v85.css"'));
  assert.ok(html.includes('src="/messenger-v85.js"'));
  assert.ok(html.includes('name="app-version" content="102"'));
  assert.ok(worker.includes("const CACHE_NAME='otlaaly-shell-v102'"));
  assert.ok(worker.includes("'/messenger-v85.css'"));
  assert.ok(worker.includes("'/messenger-v85.js'"));
});

test('Messenger v85 script parses and wires safe message interactions', () => {
  const source = read('messenger-v85.js');
  assert.doesNotThrow(() => new Script(source, { filename: 'messenger-v85.js' }));
  assert.ok(source.includes('rimOpenNewConversation'));
  assert.ok(source.includes("current.dx>=72"));
  assert.ok(source.includes("'❤️'"));
  assert.ok(source.includes('rimSetReplyV85'));
});

test('message reply and reaction bridges are explicitly exposed for the v85 layer', () => {
  const html = readApplicationSource(root);
  assert.ok(html.includes('window.rimSetReplyV85 = rimSetReply'));
  assert.ok(html.includes('window.rimToggleReactionV85 = rimToggleReaction'));
});

test('messenger v85 styles preserve mobile, dark-mode, and reduced-motion support', () => {
  const css = read('messenger-v85.css');
  assert.ok(css.includes('@media(max-width:760px)'));
  assert.ok(css.includes('html[data-theme="dark"]'));
  assert.ok(css.includes('prefers-reduced-motion'));
  assert.ok(css.includes('#messages .rim-composer #sendMessage'));
});

test('messenger research separates existing code from planned data-backed features', () => {
  const notes = read('MESSENGER_WHATSAPP_RESEARCH_AND_ROADMAP.md');
  assert.ok(notes.includes('## 4. جرد الحالة الحالية'));
  assert.ok(notes.includes('## 5. ما تم إدخاله في المرحلة الأولى v85'));
  assert.ok(notes.includes('message_pins'));
  assert.ok(notes.includes('saved_messages'));
  assert.ok(notes.includes('لا يتم تحويل بند من «مخطط» إلى «مكتمل»'));
});
