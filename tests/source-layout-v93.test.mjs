import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { Script } from 'node:vm';
import { readApplicationSource } from './helpers/read-application-source.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = path => readFileSync(resolve(root, path), 'utf8');

test('HTML version, service worker registration and cache version stay aligned', () => {
  const html = read('index.html');
  const source = readApplicationSource(root);
  const sw = read('sw.js');
  const appVersion = html.match(/name="app-version" content="(\d+)"/)?.[1];
  const registration = source.match(/navigator\.serviceWorker\.register\('\/sw\.js\?v=(\d+)'/)?.[1];
  const cache = sw.match(/CACHE_NAME='otlaaly-shell-v(\d+)'/)?.[1];
  assert.ok(appVersion, 'app-version meta must exist');
  assert.equal(registration, appVersion, 'service worker URL query must match app-version');
  assert.equal(cache, appVersion, 'service worker cache must match app-version');
});

test('every local script referenced by HTML exists and is precached', () => {
  const html = read('index.html');
  const sw = read('sw.js');
  const localScripts = [...html.matchAll(/<script\b[^>]*src=["'](\/[^"']+)["'][^>]*>/gi)]
    .map(match => match[1].split('?')[0]);
  for (const asset of localScripts) {
    assert.ok(existsSync(resolve(root, asset.slice(1))), 'missing script asset: ' + asset);
    assert.ok(sw.includes("'" + asset + "'"), 'script not included in service-worker cache: ' + asset);
  }
});

test('all extracted application scripts parse as classic JavaScript', () => {
  const files = [
    'scripts/legacy-local-shell-v90.js',
    'scripts/supabase-bootstrap-v90.js',
    'scripts/live-data-v90.js',
    'scripts/community-features-v90.js',
    'scripts/ui-enhancements-v90.js',
    'scripts/account-settings-v90.js',
    'scripts/interaction-runtime-v90.js',
    'scripts/product-dictionary-runtime-v90.js',
    'scripts/chat-profile-preview-v90.js',
    'scripts/navigation-layer-fix-v90.js',
    'scripts/moderation-console-v93.js'
  ];
  for (const path of files) {
    const code = read(path);
    assert.doesNotThrow(() => new Script(code, { filename: path }), path);
  }
});

test('large inline scripts are not reintroduced into the HTML shell', () => {
  const html = read('index.html');
  const inline = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)]
    .filter(match => !/\bsrc\s*=/.test(match[1]) && match[2].trim().length > 500);
  assert.deepEqual(inline.map(x => x[2].length), []);
});

test('browser-delivered files do not contain privileged Supabase secrets', () => {
  const source = readApplicationSource(root);
  assert.doesNotMatch(source, /SUPABASE_SERVICE_ROLE_KEY|service_role|-----BEGIN [A-Z ]*PRIVATE KEY-----/i);
});
