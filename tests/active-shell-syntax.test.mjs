import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { Script } from 'node:vm';
import { listApplicationScripts } from './helpers/read-application-source.mjs';
import { assertCurrentShellVersion } from './helpers/assert-shell-version.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = path => readFileSync(resolve(root, path), 'utf8');

test('HTML app version, service-worker cache and registration URL stay aligned', () => {
  assertCurrentShellVersion(read('index.html'), read('sw.js'), read('scripts/legacy-local-shell-v90.js'));
});

test('every local JavaScript asset loaded by the current PWA shell parses', () => {
  const paths = listApplicationScripts(root);
  assert.ok(paths.length >= 20, 'the shell should expose the active application modules');
  for (const path of paths) {
    assert.ok(path.endsWith('.js'), 'unexpected local script asset: ' + path);
    const source = readFileSync(resolve(root, path), 'utf8');
    assert.doesNotThrow(() => new Script(source, { filename: path }), path);
  }
});
