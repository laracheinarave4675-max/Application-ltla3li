import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

// Read exactly the local classic scripts referenced by the current application shell.
export function listApplicationScripts(root) {
  const html = readFileSync(resolve(root, 'index.html'), 'utf8');
  return [...html.matchAll(/<script\b[^>]*\bsrc=["']([^"']+)["'][^>]*>/gi)]
    .map(match => match[1])
    .filter(src => !(src.startsWith('https://') || src.startsWith('http://') || src.startsWith('//')))
    .map(src => src.split(/[?#]/, 1)[0].replace(/^\/+/, ''))
    .filter(Boolean);
}

// This keeps source-contract tests aligned with deployed code instead of archived modules.
export function readApplicationSource(root) {
  const html = readFileSync(resolve(root, 'index.html'), 'utf8');
  const scripts = listApplicationScripts(root).map(path => readFileSync(resolve(root, path), 'utf8'));
  return [html, ...scripts].join('\n\n');
}
