import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const migrationName = readdirSync('supabase/migrations').find(name =>
  /^\\d+_restrict_account_private_phone_updates\\.sql$/.test(name)
);
assert.ok(migrationName, 'phone-write restriction migration must be tracked');

const migration = readFileSync('supabase/migrations/' + migrationName, 'utf8');
const accountSettings = readFileSync('scripts/account-settings-v90.js', 'utf8');
const usernameAuth = readFileSync('supabase/functions/rim-username-auth/index.ts', 'utf8');

test('account_private is read-only to authenticated browser clients', () => {
  assert.match(migration, /REVOKE\\s+INSERT\\s*,\\s*UPDATE\\s+ON\\s+TABLE\\s+public\\.account_private\\s+FROM\\s+authenticated/i);
  assert.match(migration, /DROP POLICY IF EXISTS account_private_insert_self ON public\\.account_private/i);
  assert.match(migration, /DROP POLICY IF EXISTS account_private_update_self ON public\\.account_private/i);
  assert.doesNotMatch(migration, /DROP POLICY[^;]*account_private_read_self/i);
  assert.doesNotMatch(migration, /REVOKE[^;]*SELECT[^;]*account_private/i);
});

test('the browser reads its phone and delegates phone changes to the Edge Function', () => {
  assert.match(accountSettings, /functions\\.invoke\\(['"]rim-username-auth['"]/);
  assert.match(accountSettings, /from\\(['"]account_private['"]\\)\\.select\\(['"]phone_e164['"]\\)/);
  assert.doesNotMatch(accountSettings, /from\\(['"]account_private['"]\\)\\.(?:insert|update|upsert|delete)\\s*\\(/i);
});

test('the trusted phone-change path verifies the session and current password', () => {
  assert.match(usernameAuth, /action !== ["']signin["'] && action !== ["']change_phone["']/);
  assert.match(usernameAuth, /auth\\.getUser\\(accessToken\\)/);
  assert.match(usernameAuth, /signInWithPassword\\(\\{ email, password: currentPassword \\}\\)/);
  assert.match(usernameAuth, /admin\\.from\\(["']account_private["']\\)\\.upsert/);
});
