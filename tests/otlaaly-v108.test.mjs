import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

test('new scripts are loaded and cached, and the calls screen is reachable from More', () => {
  const html = read('index.html');
  const worker = read('sw.js');
  for (const f of ['/otlaaly-post-menu-v108.js', '/otlaaly-calls-v108.js']) {
    assert.ok(html.includes(f) && worker.includes(`'${f}'`), f);
  }
  assert.ok(html.includes('id="calls"') && html.includes('id="callsList"') && html.includes('id="callsTabs"'));
  const hub = html.slice(html.indexOf('class="rim-more-grid"'), html.indexOf('</div>', html.indexOf('class="rim-more-grid"')));
  assert.ok(hub.includes('data-tab="calls"'));
});

test('the post menu is a sheet with real actions, whitelists audiences and never uses native dialogs', () => {
  const js = read('otlaaly-post-menu-v108.js');
  assert.ok(js.includes("var AUDIENCE=[['public','الجميع','globe'],['friends','الأصدقاء فقط','users'],['only_me','أنا فقط','lock']]"));
  assert.ok(js.includes("if(o.visibility!=='group')"), 'group posts keep their audience');
  assert.ok(js.includes("sb.from('posts').update(patch).eq('id',o.id)") && js.includes("sb.from('posts').delete().eq('id',o.id)"));
  assert.ok(js.includes('v.length>5000'));
  assert.ok(!js.includes('innerHTML') && !/(?<![A-Za-z_.])(prompt|confirm|alert)\(/.test(js));
  const feed = read('scripts/community-features-v90.js');
  assert.ok(feed.includes('window.rimOpenPostMenu({id:p.id') && feed.includes('onReport:()=>{reportPostId=p.id'));
});

test('delete-for-me uses the per-user hidden table and survives reloads', () => {
  const js = read('otlaaly-message-tools-v100.js');
  assert.ok(js.includes("from('message_hidden_for_users')") && js.includes("insert({message_id:id,user_id:uid})"));
  assert.ok(js.includes('function loadHidden') && js.includes('applyHidden();toast'));
  assert.ok(read('otlaaly-identity-v94.css').includes('#messages .bubble.o-hide-me{display:none!important}'));
});

test('call history reads only call_sessions and profiles, hides stale ringing rows and asks before calling back', () => {
  const js = read('otlaaly-calls-v108.js');
  assert.ok(js.includes("from('call_sessions')") && js.includes("from('profiles')"));
  assert.ok(js.includes("x.status!=='ringing'||Date.now()-new Date(x.created_at).getTime()>60000"));
  assert.ok(js.includes("rimConfirm('الاتصال بـ '+name+'؟','اتصال')"));
  assert.ok(js.includes("rimCallVideoV50':'rimCallAudioV50'"));
  assert.ok(!js.includes('innerHTML'));
});
