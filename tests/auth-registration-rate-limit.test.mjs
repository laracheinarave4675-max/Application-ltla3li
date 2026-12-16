import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const register = readFileSync('supabase/functions/rim-register/index.ts', 'utf8');

test('registration limits request bursts and account creation independently', () => {
  assert.match(register, /limited\(admin,\s*"register:ip:"\s*\+\s*ip,\s*20,\s*600\)/);
  assert.match(register, /limited\(admin,\s*"register:signup:ip:"\s*\+\s*ip,\s*5,\s*3600\)/);
  const ownerCheck = register.indexOf('if (owner) return respond');
  const signupLimit = register.indexOf('"register:signup:ip:"');
  const createUser = register.indexOf('admin.auth.admin.createUser');
  assert.ok(ownerCheck >= 0 && signupLimit > ownerCheck, 'check phone uniqueness before consuming signup allowance');
  assert.ok(createUser > signupLimit, 'enforce hourly creation cap before creating the auth user');
});

test('registration limit uses the persistent database-backed limiter with safe fallback', () => {
  assert.ok(register.includes('admin.rpc("consume_auth_rate_limit"'));
  assert.ok(register.includes('p_max_attempts: max'));
  assert.ok(register.includes('p_window_seconds: windowSeconds'));
  assert.ok(register.includes('memoryLimited(key, max, windowSeconds * 1000)'));
});
