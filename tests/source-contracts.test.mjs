import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { readApplicationSource } from './helpers/read-application-source.mjs';
import { Script } from 'node:vm';
import { assertCurrentShellVersion } from './helpers/assert-shell-version.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (path) => readFileSync(resolve(root, path), 'utf8');

test('PWA manifest references real icon assets, including maskable SVG', () => {
  const manifest = JSON.parse(read('manifest.webmanifest'));
  for (const icon of manifest.icons) {
    const path = icon.src.replace(/^\//, '');
    assert.ok(existsSync(resolve(root, path)), 'Missing PWA icon: ' + icon.src);
  }
  assert.ok(manifest.icons.some((icon) => icon.purpose === 'maskable' && icon.src === '/otlaaly-maskable-icon.svg'));
});

test('private group covers use signed URLs, not public URLs', () => {
  const html = readApplicationSource(root);
  assert.ok(html.includes("createSignedUrls(unique.slice(i,i+50),3600)"));
  assert.ok(html.includes("createSignedUrlMap('rim-chat'"));
  assert.ok(html.includes("createSignedUrlMap('rim-group-media'"));
  assert.ok(html.includes('img.src=g.cover_url;'));
  assert.ok(html.includes("const avatarUrl=isGroupChat?(c.avatar_path?chatAvatarUrls.get(c.avatar_path):legacyGroupAvatarUrls.get(c.groupRow?.avatar_path)):null"));
  assert.ok(html.includes("paintSignedAvatar(av,avatarUrl,title)"));
  assert.ok(html.includes("createSignedUrlMap('rim-chat',convs.map(c=>c.avatar_path))"));
  assert.ok(!html.includes("avatarUrl(g.cover_path,'rim-group-media')"));
});

test('group media policy qualifies the storage object path', () => {
  const migration = read('supabase/migrations/20261202164936_qualify_group_media_object_path_in_storage_policy.sql');
  assert.ok(migration.includes('storage.foldername(objects.name)'));
  assert.ok(!migration.includes('storage.foldername(g.name)'));
  assert.ok(migration.includes('g.created_by = (SELECT auth.uid())'));
  assert.ok(migration.includes('gm.user_id = (SELECT auth.uid())'));
});

test('recovery UI calls the existing one-time recovery function for all actions', () => {
  const recovery = read('otlaaly-recovery-v84.js');
  for (const action of ['status', 'generate', 'reset']) {
    assert.ok(recovery.includes("action: '" + action + "'"), 'Missing recovery action: ' + action);
  }
  assert.ok(recovery.includes('data.codes.length !== 8'));
  assert.ok(recovery.includes('navigator.clipboard.writeText'));
});

test('legal copy does not claim password recovery is unavailable', () => {
  const privacy = read('privacy.html');
  const app = readApplicationSource(root);
  assert.ok(!privacy.includes('استعادة الحساب عند نسيان كلمة المرور غير متاحة حالياً'));
  assert.ok(!app.includes('فاستعادة الحساب غير متاحة حالياً'));
  assert.ok(app.includes('احتفظ برموز الاسترداد التي تنشئها مسبقاً لاستعادة حسابك عند الحاجة'));
  assert.ok(privacy.includes('رمز استرداد أحادي الاستخدام'));
  assert.ok(privacy.includes('لا نتحقق حالياً من ملكية رقم الهاتف برسالة SMS'));
});

test('service worker cache and HTML app version are aligned', () => {
  const sw = read('sw.js');
  const html = read('index.html');
  const registration = read('scripts/legacy-local-shell-v90.js');
  assertCurrentShellVersion(html, sw, registration);
  assert.ok(sw.includes("'/otlaaly-maskable-icon.svg'"));
});

test('recovery UI JavaScript parses without syntax errors', () => {
  const recovery = read('otlaaly-recovery-v84.js');
  assert.doesNotThrow(() => new Script(recovery, { filename: 'otlaaly-recovery-v84.js' }));
});

test('account deletion fails closed when Storage cleanup is incomplete', () => {
  const source = read('supabase/functions/rim-delete-account/index.ts');
  assert.ok(source.includes('if (error) throw new Error("storage listing failed")'));
  assert.ok(source.includes('if (removeError) throw new Error("storage removal failed")'));
  assert.ok(source.includes('groupsResult.error || conversationsResult.error || membershipsResult.error'));
});

test('recovery backend stores only hashes and consumes codes once', () => {
  const handler = read('supabase/functions/rim-recovery/index.ts');
  const migration = read('supabase/migrations/20261202172000_add_account_recovery_codes.sql');
  assert.ok(handler.includes('account_recovery_codes'));
  assert.ok(handler.includes('codeHash'));
  assert.ok(handler.includes('updateUserById'));
  assert.ok(handler.includes('.is("used_at", null)'));
  assert.ok(handler.includes('used_at: new Date().toISOString()'));
  assert.ok(migration.includes('ENABLE ROW LEVEL SECURITY'));
  assert.ok(migration.includes('REVOKE ALL ON public.account_recovery_codes FROM anon, authenticated'));
  assert.ok(migration.includes('GRANT ALL ON public.account_recovery_codes TO service_role'));
  assert.ok(migration.includes('account_recovery_codes_user_hash_unique'));
});

test('recovery UI reauthenticates before generating codes', () => {
  const ui = read('otlaaly-recovery-v84.js');
  assert.ok(ui.includes('currentPassword'));
  assert.ok(ui.includes('password: currentPassword.value'));
  assert.ok(ui.includes("action: 'generate'"));
  assert.ok(ui.includes(String.raw`/^\+222\d{8}$/`));
});


test('phone/password auth functions are tracked and do not send SMS or require OTP', () => {
  const register = read('supabase/functions/rim-register/index.ts');
  const login = read('supabase/functions/rim-username-auth/index.ts');
  const app = readApplicationSource(root);
  assert.ok(register.includes('email_confirm: true'));
  assert.ok(register.includes('account_private'));
  assert.ok(register.includes('phone_e164'));
  assert.ok(login.includes('signInWithPassword({ email, password })'));
  assert.ok(login.includes('signin:phone:'));
  assert.ok(app.includes("invoke('rim-username-auth',{body:{action:'signin',password,phone}})"));
  assert.doesNotMatch(register + '\n' + login, /verifyOtp|signInWithOtp|twilio|vonage|sms|otp/i);
});
