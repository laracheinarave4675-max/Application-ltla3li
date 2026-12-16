import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const register = read('supabase/functions/rim-register/index.ts');
const usernameAuth = read('supabase/functions/rim-username-auth/index.ts');
const accountSettings = read('scripts/account-settings-v90.js');
const phoneMigration = read('supabase/migrations/20261216214347_restrict_account_private_phone_updates.sql');

test('registration applies both persistent hourly and short-window IP limits', () => {
  assert.ok(register.includes('"register:ip:hour:" + ip, 10, 3600'));
  assert.ok(register.includes('"register:ip:" + ip, 20, 600'));
  assert.ok(register.includes('const hourlyLimited = await limited'));
  assert.ok(register.includes('const burstLimited = await limited'));
  assert.ok(register.includes('if (hourlyLimited || burstLimited)'));
  assert.ok(register.includes('consume_auth_rate_limit'));
});

test('phone changes remain server-mediated and require a current-password check', () => {
  assert.ok(usernameAuth.includes('action !== "signin" && action !== "change_phone"'));
  assert.ok(usernameAuth.includes('sessionClient.auth.getUser(accessToken)'));
  assert.ok(usernameAuth.includes('publicClient.auth.signInWithPassword({ email, password: currentPassword })'));
  assert.ok(usernameAuth.includes('admin.from("account_private").upsert'));
  assert.ok(accountSettings.includes('rim-username-auth'));
  assert.ok(accountSettings.includes('change_phone'));
  assert.doesNotMatch(accountSettings, /from\(['"]account_private['"]\)\.update\(/);
});

test('the applied phone-privacy migration restores only read access to ordinary users', () => {
  assert.ok(phoneMigration.includes('REVOKE ALL PRIVILEGES ON TABLE public.account_private FROM anon, authenticated'));
  assert.ok(phoneMigration.includes('REVOKE INSERT (user_id, phone_e164, created_at)'));
  assert.ok(phoneMigration.includes('UPDATE (user_id, phone_e164, created_at)'));
  assert.ok(phoneMigration.includes('GRANT SELECT ON TABLE public.account_private TO authenticated'));
  assert.ok(phoneMigration.includes('NOT a request to re-run') || phoneMigration.includes('NOT a request to re-run the migration'));
});
