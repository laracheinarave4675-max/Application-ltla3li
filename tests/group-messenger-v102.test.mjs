import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { Script } from 'node:vm';
import { assertCurrentShellVersion } from './helpers/assert-shell-version.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = path => readFileSync(resolve(root, path), 'utf8');
const html = read('index.html');
const sw = read('sw.js');
const access = read('otlaaly-group-access-v117.js');
const hub = read('otlaaly-groups-hub-v99.js');
const addons = read('supabase/migrations/20261203072335_group_messenger_addons_v102.sql');

test('active invitation and private-group access modules are linked and cached', () => {
  assertCurrentShellVersion(html, sw);
  assert.match(html, /src="\/otlaaly-group-access-v117\.js\?v=121"/);
  assert.match(html, /src="\/otlaaly-groups-hub-v99\.js"/);
  assert.match(sw, /'\/otlaaly-group-access-v117\.js'/);
  assert.match(sw, /'\/otlaaly-groups-hub-v99\.js'/);
  assert.doesNotThrow(() => new Script(access, { filename: 'otlaaly-group-access-v117.js' }));
  assert.doesNotThrow(() => new Script(hub, { filename: 'otlaaly-groups-hub-v99.js' }));
});

test('private group requests and invitations use the guarded database RPCs', () => {
  assert.ok(addons.includes('CREATE TABLE IF NOT EXISTS public.group_join_requests'));
  assert.ok(addons.includes('CREATE TABLE IF NOT EXISTS public.group_invites'));
  assert.ok(addons.includes('rim_respond_group_invite_v102'));
  assert.ok(addons.includes('rim_decide_group_join_request_v102'));
  assert.ok(access.includes("from('group_join_requests').insert"));
  assert.ok(access.includes("from('group_invites').insert"));
  assert.ok(access.includes("rpc('rim_respond_group_invite_v102'"));
  assert.ok(access.includes("rpc('rim_decide_group_join_request_v102'"));
});

test('group announcements and @all notification protections exist in the active schema', () => {
  assert.ok(addons.includes('CREATE TABLE IF NOT EXISTS public.group_announcements'));
  assert.ok(addons.includes('rim_notify_group_announcement_v102'));
  assert.ok(addons.includes('rim_notify_group_join_request_v102'));
  assert.ok(addons.includes("NEW.body !~* '(^|[[:space:]])@all"));
  assert.ok(addons.includes('v_member_count>32'));
  assert.ok(addons.includes('cp.mute_group_mentions=true'));
  assert.ok(addons.includes('mute_group_mentions boolean NOT NULL DEFAULT false'));
  assert.ok(hub.includes("from('group_announcements')"));
});

test('the active group-access UI opens a request/invitation panel without relying on the retired suite', () => {
  assert.ok(access.includes("window.addEventListener('rim:open-group-access'"));
  assert.ok(access.includes('window.rimGroupAccessV117'));
  assert.ok(!html.includes('/messenger-suite-v102.js'));
  assert.ok(!sw.includes('/messenger-suite-v102.js'));
});
