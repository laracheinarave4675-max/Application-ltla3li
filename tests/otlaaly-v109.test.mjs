import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

test('calls: the TURN function supports Cloudflare, rejects bad provider answers, and the client explains failures truthfully', { skip: Number(process.versions.node.split('.')[0]) < 22 }, () => {
  const fn = read('supabase/functions/rim-turn-credentials/index.ts');
  const helper = fn.slice(fn.indexOf('// BEGIN cloudflare-helper'), fn.indexOf('// END cloudflare-helper'));
  assert.ok(helper.includes('credentials/generate-ice-servers'));
  const dir = mkdtempSync(join(tmpdir(), 'turn-'));
  writeFileSync(join(dir, 'helper.ts'), helper + '\nexport { fetchCloudflareIceServers };\n');
  writeFileSync(join(dir, 'run.mjs'), `
    import assert from 'node:assert/strict';
    import { fetchCloudflareIceServers } from './helper.ts';
    const reply = (status, body) => async (url, opts) => { reply.last = { url, opts }; return { ok: status < 400, status, json: async () => body }; };
    const relay = { urls: ['turn:turn.cloudflare.com:3478?transport=udp'], username: 'u', credential: 'c' };
    const a = await fetchCloudflareIceServers('K/1', 'tok', 3600, reply(200, { iceServers: [{ urls: ['stun:x'] }, relay] }));
    assert.equal(a.length, 2); assert.ok(a.some((s) => s.username === 'u'));
    assert.ok(reply.last.url.includes('/turn/keys/K%2F1/'));
    assert.equal(reply.last.opts.headers.Authorization, 'Bearer tok');
    assert.equal(reply.last.opts.body, '{"ttl":3600}');
    assert.equal((await fetchCloudflareIceServers('k', 't', 60, reply(200, { iceServers: relay }))).length, 1);
    for (const bad of [reply(401, {}), reply(200, { iceServers: [{ urls: ['stun:x'] }] }), reply(200, {})]) {
      await assert.rejects(() => fetchCloudflareIceServers('k', 't', 60, bad));
    }
  `);
  execFileSync(process.execPath, ['--experimental-strip-types', '--no-warnings', join(dir, 'run.mjs')], { stdio: 'pipe' });
});

test('calls: the function refuses a half-configured Cloudflare setup and the client reports the real reason', () => {
  const fn = read('supabase/functions/rim-turn-credentials/index.ts');
  assert.ok(fn.includes('CLOUDFLARE_TURN_KEY_ID') && fn.includes('CLOUDFLARE_TURN_API_TOKEN'));
  assert.ok(fn.includes('only partially configured'));
  const live = read('scripts/live-data-v90.js');
  assert.ok(live.includes("window.rimCallTurnState='turn'") && live.includes("window.rimCallTurnState='stun-only'") && live.includes("window.rimCallTurnState='error'"));
  assert.ok(live.includes('window.rimCallFailMessage()'));
  assert.ok(live.includes('},30000);'), 'a call that never connects fails after 30 seconds instead of hanging');
  assert.ok(live.includes('iceCandidatePoolSize:2'));
  assert.ok(read('docs/TURN_SETUP.md').includes('CLOUDFLARE_TURN_KEY_ID'));
});

test('messages: the real send handler shows the bubble first and never blocks the button', () => {
  const live = read('scripts/live-data-v90.js');
  const fn = live.slice(live.indexOf('async function rimV49SendTextOrFile'), live.indexOf('async function rimV49SendTextOrFile') + 6000);
  assert.ok(fn.includes("bubble.className='bubble mine rim-pending'"));
  assert.ok(fn.includes(".select('id,created_at').single()"));
  assert.ok(fn.includes("'لم تُرسل — اضغط لإعادة المحاولة'") && fn.includes('void deliver()'));
  const textPath = fn.slice(fn.indexOf('Optimistic send'));
  assert.ok(!textPath.slice(0, textPath.indexOf('await deliver();')).includes('await loadMessages()'), 'the UI must not wait for a full reload');
  assert.ok(!textPath.includes("button.disabled=true"));
});

test('long press: Messenger timing, bottom-sheet actions and a floating reaction pill on phones', () => {
  assert.ok(read('messenger-v86.js').includes('},400);'));
  const js = read('otlaaly-message-menu-v109.js');
  assert.ok(js.includes("menu.classList.add('o-menu-sheet')") && js.includes("reactions.classList.add('o-react-float')"));
  assert.ok(js.includes('navigator.vibrate'));
  assert.ok(read('index.html').includes('/otlaaly-message-menu-v109.js') && read('sw.js').includes("'/otlaaly-message-menu-v109.js'"));
  const css = read('otlaaly-identity-v94.css');
  assert.ok(css.includes('#rimMessageMenu.o-menu-sheet{position:fixed!important') && css.includes('.rim-message-menu-reactions.o-react-float{position:fixed!important'));
});

test('profile posts follow Facebook audiences: RLS decides, group and page posts never appear on a personal profile', () => {
  const src = read('scripts/product-dictionary-runtime-v90.js');
  assert.ok(src.includes(".eq('author_id',publicId).eq('status','published').neq('visibility','group').is('page_id',null)"));
  assert.ok(!src.includes(".eq('author_id',publicId).eq('status','published').eq('visibility','public')"));
});
