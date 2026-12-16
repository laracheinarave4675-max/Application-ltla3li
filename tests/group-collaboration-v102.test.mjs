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
const hub = read('otlaaly-groups-hub-v99.js');
const core = read('supabase/migrations/20261202231403_group_collaboration_tools_v102.sql');
const integrity = read('supabase/migrations/20261202231533_group_poll_option_integrity_v102.sql');

test('active group hub assets are linked and cached by the current shell', () => {
  assertCurrentShellVersion(html, sw);
  assert.match(html, /src="\/otlaaly-groups-hub-v99\.js"/);
  assert.match(sw, /'\/otlaaly-groups-hub-v99\.js'/);
});

test('active group hub supports polls using private votes and aggregate results', () => {
  for (const table of ['group_polls', 'group_poll_options', 'group_poll_votes']) {
    assert.ok(core.includes('CREATE TABLE IF NOT EXISTS public.' + table));
    assert.ok(core.includes('ALTER TABLE public.' + table + ' ENABLE ROW LEVEL SECURITY'));
  }
  assert.ok(core.includes('group_poll_votes_read_own_v102'));
  assert.ok(core.includes('rim_group_poll_results_v102'));
  assert.ok(hub.includes("from('group_polls')"));
  assert.ok(hub.includes("from('group_poll_votes')"));
  assert.ok(hub.includes("rpc('rim_group_poll_results_v102'"));
  assert.ok(integrity.includes('DEFERRABLE INITIALLY DEFERRED'));
  assert.ok(integrity.includes('BETWEEN 2 AND 6'));
});

test('active group hub supports events with member-private RSVP rows and aggregate counts', () => {
  assert.ok(core.includes('CREATE TABLE IF NOT EXISTS public.group_events'));
  assert.ok(core.includes('CREATE TABLE IF NOT EXISTS public.group_event_responses'));
  assert.ok(core.includes('group_event_responses_read_own_v102'));
  assert.ok(core.includes('rim_group_event_response_counts_v102'));
  assert.ok(hub.includes("from('group_events')"));
  assert.ok(hub.includes("from('group_event_responses')"));
  assert.ok(hub.includes("rpc('rim_group_event_response_counts_v102'"));
});

test('active group hub supports announcements and current group modules parse', () => {
  const addons = read('supabase/migrations/20261203072335_group_messenger_addons_v102.sql');
  assert.ok(addons.includes('CREATE TABLE IF NOT EXISTS public.group_announcements'));
  assert.ok(addons.includes('rim_notify_group_announcement_v102'));
  assert.ok(hub.includes("from('group_announcements')"));
  assert.doesNotThrow(() => new Script(hub, { filename: 'otlaaly-groups-hub-v99.js' }));
  const access = read('otlaaly-group-access-v117.js');
  assert.doesNotThrow(() => new Script(access, { filename: 'otlaaly-group-access-v117.js' }));
});
