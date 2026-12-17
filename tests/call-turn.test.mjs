import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = path => readFileSync(resolve(root, path), 'utf8');

test('TURN credentials are time-limited, user-bound and signed only on the server', () => {
  const source = read('supabase/functions/rim-turn-credentials/index.ts');
  assert.ok(source.includes('SUPABASE_SERVICE_ROLE_KEY'));
  assert.ok(source.includes('supabase.auth.getUser(accessToken)'));
  assert.ok(source.includes('TURN_SHARED_SECRET'));
  assert.ok(source.includes('TURN_SERVER_URLS'));
  assert.ok(source.includes('crypto.subtle.importKey'));
  assert.ok(source.includes('hash: "SHA-1"'));
  assert.ok(source.includes('`${expiresAt}:${userId}`'));
  assert.ok(source.includes('consume_auth_rate_limit'));
  assert.ok(source.includes('"Cache-Control": "no-store, max-age=0"'));
  assert.ok(source.includes('configured: uniqueIceServers.some'));
  assert.ok(!source.includes('sb_secret_'));
});

test('the call client requests ephemeral TURN details and safely retains STUN fallback', () => {
  const source = read('scripts/live-data-v90.js');
  assert.ok(source.includes("sb.functions.invoke('rim-turn-credentials'"));
  assert.ok(source.includes('iceServers:await loadCallIceServers()'));
  assert.ok(source.includes("stun:stun.l.google.com:19302"));
  assert.ok(source.includes("stun:stun1.l.google.com:19302"));
  assert.ok(source.includes('return stun'));
});


test('the call client prefers free Cloudflare STUN while keeping Google STUN as fallback', () => {
  const client = read('scripts/live-data-v90.js');
  assert.ok(client.includes("stun:stun.cloudflare.com:3478"));
  assert.ok(client.includes("stun:stun.l.google.com:19302"));
  assert.ok(client.includes("stun:stun1.l.google.com:19302"));
  assert.ok(client.includes('iceServers:await loadCallIceServers()'));
  assert.ok(!client.includes('iceTransportPolicy'));
});

test('Cloudflare TURN accepts a dedicated TURN key secret without exposing it to clients', () => {
  const source = read('supabase/functions/rim-turn-credentials/index.ts');
  assert.ok(source.includes('CLOUDFLARE_TURN_KEY_ID'));
  assert.ok(source.includes('CLOUDFLARE_TURN_KEY_SECRET'));
  assert.ok(source.includes('CLOUDFLARE_TURN_API_TOKEN'));
  assert.ok(source.includes('credentials/generate-ice-servers'));
});


test('Cloudflare STUN uses its documented UDP port, not the TURN-over-TLS port', () => {
  const client = read('scripts/live-data-v90.js');
  assert.ok(client.includes("stun:stun.cloudflare.com:3478"));
  assert.ok(!client.includes("stun:stun.cloudflare.com:443"));
});


test('Turnix creates per-user temporary TURN credentials without exposing its API token', () => {
  const source = read('supabase/functions/rim-turn-credentials/index.ts');
  assert.ok(source.includes('TURNIX_API_TOKEN'));
  assert.ok(source.includes('https://turnix.io/api/v1/credentials/ice'));
  assert.ok(source.includes('Authorization: "Bearer " + apiToken'));
  assert.ok(source.includes('ttl: ttlSeconds'));
  assert.ok(source.includes('room: "otla3li-" + userId'));
  assert.ok(source.includes('fetchTurnixIceServers(turnixToken, data.user.id, ttl)'));
  assert.ok(source.includes('providerFailures.push("turnix")'));
  assert.ok(!source.includes('TURNIX_API_TOKEN:'));
});

test('ExpressTURN static free-tier credentials remain optional and server-configured', () => {
  const source = read('supabase/functions/rim-turn-credentials/index.ts');
  assert.ok(source.includes('EXPRESSTURN_SERVER_URLS'));
  assert.ok(source.includes('EXPRESSTURN_USERNAME'));
  assert.ok(source.includes('EXPRESSTURN_PASSWORD'));
  assert.ok(source.includes('providerFailures.push("expressturn")'));
  assert.ok(source.includes('iceServers.push({ urls, username: expressUsername, credential: expressPassword })'));
  assert.ok(source.includes('consume_auth_rate_limit'));
});

test('one TURN provider failure does not block other providers or the STUN-only fallback', () => {
  const source = read('supabase/functions/rim-turn-credentials/index.ts');
  assert.ok(source.includes('const providerFailures: string[] = []'));
  assert.ok(source.includes('const uniqueIceServers = iceServers.filter'));
  assert.ok(source.includes('providers,'));
  assert.ok(source.includes('providerFailures,'));
  assert.ok(source.includes('iceServers: uniqueIceServers'));
  const client = read('scripts/live-data-v90.js');
  assert.ok(client.includes("stun:stun.cloudflare.com:3478"));
  assert.ok(client.includes("stun:stun.l.google.com:19302"));
  assert.ok(client.includes('return stun'));
});
