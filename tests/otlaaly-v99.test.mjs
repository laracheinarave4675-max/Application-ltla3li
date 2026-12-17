import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

test('group hub is mounted inside the groups screen, loaded last-ish and cached', () => {
  const html = read('index.html');
  assert.ok(html.includes('id="ghHub"'));
  assert.ok(html.indexOf('id="ghHub"') > html.indexOf('id="groups"'));
  assert.ok(html.includes('/otlaaly-groups-hub-v99.js'));
  assert.ok(read('sw.js').includes("'/otlaaly-groups-hub-v99.js'"));
});

test('group hub only uses group tables and the v102 RPCs, and mirrors the database limits', () => {
  const js = read('otlaaly-groups-hub-v99.js');
  for (const t of ['group_announcements', 'group_polls', 'group_poll_options', 'group_poll_votes', 'group_events', 'group_event_responses', 'group_members']) {
    assert.ok(js.includes(`from('${t}')`), t);
  }
  assert.ok(js.includes("rim_group_poll_results_v102") && js.includes("rim_group_event_response_counts_v102"));
  assert.ok(js.includes('maxLength=1600') && js.includes('maxLength=180') && js.includes('maxLength=120') && js.includes('maxLength=800'));
  assert.ok(js.includes("status:'scheduled'"), 'new events are created as scheduled');
  assert.ok(js.includes("update({status:'cancelled'})"), 'cancelling goes through update, never delete');
  assert.ok(js.includes('اختر وقتاً في المستقبل'));
  assert.ok(!js.includes('innerHTML'), 'user text must never be rendered as HTML');
});

test('announcements are admin-only in the UI and a failed poll never stays open without options', () => {
  const js = read('otlaaly-groups-hub-v99.js');
  assert.ok(js.includes("cur.role==='owner'||cur.role==='admin'||cur.role==='moderator'"));
  assert.ok(js.includes("if(isAdmin()){"));
  assert.ok(js.includes("update({is_closed:true}).eq('id',id)"), 'rollback by closing when options fail to save');
});
