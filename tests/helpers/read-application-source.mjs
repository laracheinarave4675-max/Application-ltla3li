import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const applicationFiles = [
  'index.html',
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
  'scripts/moderation-console-v93.js',
  'messenger-suite-v100.js',
];

// Source order follows the order in which the browser receives the classic scripts.
export function readApplicationSource(root) {
  return applicationFiles
    .map(path => readFileSync(resolve(root, path), 'utf8'))
    .join('\n\n');
}
