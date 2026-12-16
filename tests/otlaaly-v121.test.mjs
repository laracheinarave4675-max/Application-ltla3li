import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const MIGRATION = 'supabase/migrations/20261216130756_v121_push_notifications.sql';

test('v121 shell links, caches and versions the push module and handles push events in the service worker', () => {
  const html = read('index.html'), sw = read('sw.js');
  assert.ok(html.includes('src="/otlaaly-push-v121.js?v=121"') && sw.includes("'/otlaaly-push-v121.js'"));
  assert.ok(html.includes('name="app-version" content="121"') && sw.includes("const CACHE_NAME='otlaaly-shell-v121'"));
  assert.ok(sw.includes("self.addEventListener('push'") && sw.includes("self.addEventListener('notificationclick'"));
  assert.ok(sw.includes("showNotification(d.title||'اطلعلي'") && sw.includes("type:'rim-open'"));
});

test('the migration never stores a secret, never blocks a notification and only lets owners see their subscriptions', () => {
  const sql = read(MIGRATION);
  const body = sql.split('-- للتراجع')[0];
  assert.ok(sql.includes('create extension if not exists pg_net with schema extensions'));
  assert.ok(sql.includes('alter table public.push_subscriptions enable row level security') && sql.includes('revoke all on public.push_subscriptions from anon, authenticated'));
  assert.ok(sql.includes('grant select, delete on public.push_subscriptions to authenticated'), 'no direct insert or update');
  assert.ok(sql.includes("endpoint like 'https://%'"));
  assert.ok(sql.includes('on conflict (endpoint) do update') && sql.includes('(select auth.uid())'));
  assert.ok(sql.includes("from vault.decrypted_secrets where name = 'rim_push_secret'"));
  assert.ok(sql.includes('exception when others then') && sql.includes('return new;'), 'a failed push never blocks the notification insert');
  assert.ok(!/vault\.create_secret\s*\(/i.test(body), 'the secret value is created outside the repository');
  assert.ok(!/[A-Za-z0-9_-]{40,}/.test(body.replace(/https:\/\/[^\s']+/g, '')), 'no long token-like strings in the migration');
  assert.ok(sql.includes('revoke all on function private.rim_push_dispatch_v121() from public, anon, authenticated'));
});

test('the edge function authenticates with a shared secret or the user JWT, sends no message content and prunes dead subscriptions', () => {
  const ts = read('supabase/functions/rim-push/index.ts');
  assert.ok(ts.includes('safeEqual(secret, WEBHOOK_SECRET)') && ts.includes('x-rim-push-secret'));
  assert.ok(ts.includes('admin.auth.getUser(token)') && ts.includes('body.test !== true'));
  assert.ok(ts.includes('Deno.env.get("VAPID_PRIVATE_KEY")') && ts.includes('Deno.env.get("PUSH_WEBHOOK_SECRET")'));
  assert.ok(!/VAPID_PRIVATE_KEY\s*=\s*["'][A-Za-z0-9_-]{30,}/.test(ts));
  assert.ok(ts.includes('code === 404 || code === 410') && ts.includes('.delete().eq("id", s.id)'));
  assert.ok(ts.includes('"أرسل لك رسالة جديدة"') && !ts.includes('body.body') && !ts.includes('message_body'));
  assert.ok(ts.includes('UUID.test(String(body.recipient_id))'));
  assert.ok(ts.includes('req.method === \"OPTIONS\"') && ts.includes('Access-Control-Allow-Origin'));
  assert.ok(ts.includes('https://otla3li-community.onrender.com'));
});

test('the client module needs the backend, handles iOS and denied permission, and routes notification clicks', () => {
  const js = read('otlaaly-push-v121.js');
  assert.ok(js.includes("sb.from('push_subscriptions').select('id').limit(1)") && js.includes('backend=false'));
  assert.ok(js.includes("applicationServerKey:b64uToBytes(VAPID_PUBLIC)") && js.includes('userVisibleOnly:true'));
  assert.ok(js.includes("sb.rpc('rim_register_push_v121'") && js.includes("sb.functions.invoke('rim-push',{body:{test:true}})"));
  assert.ok(js.includes('standalone()') && js.includes("Notification.permission==='denied'"));
  assert.ok(js.includes("e.data.type==='rim-open'") && js.includes("[data-tab=\"'+tab+'\"]") || js.includes('data-tab'));
  assert.ok(!js.includes('innerHTML'));
  const pub = js.match(/VAPID_PUBLIC='([^']+)'/)[1];
  assert.equal(Buffer.from(pub, 'base64url').length, 65, 'an uncompressed P-256 public key');
  assert.equal(Buffer.from(pub, 'base64url')[0], 4);
});
