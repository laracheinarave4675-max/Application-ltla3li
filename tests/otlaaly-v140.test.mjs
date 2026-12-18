import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');

test('v140 immersive dialogs keep a real modal and are excluded from the bottom-sheet rules', () => {
  const brand = read('brand-ui-v32.js');
  assert.ok(brand.includes("this.dataset.rimImmersive==='true'"));
  assert.ok(brand.includes('r.height>0&&r.top<innerHeight'), 'hidden bottom nav must not collapse page dialogs');
  const html = read('index.html');
  assert.ok(html.includes('id="storyViewerDialog" class="rim-story-viewer" data-rim-immersive="true"'));
  assert.ok(read('scripts/group-calls-v131.js').includes("dialog.dataset.rimImmersive = 'true'"));
  const identity = read('otlaaly-identity-v94.css');
  assert.ok(identity.includes(':not(#rimGroupCallDialogV130):not(#storyViewerDialog)'));
});

test('v140 chat options no longer recurse and the group info page replaces the menu', () => {
  const js = read('scripts/live-data-v90.js');
  const sync = js.slice(js.indexOf('const syncChatActionsForConversation=()=>{'));
  assert.ok(!sync.slice(0, 120).includes('showActionsMenu()'), 'sync must not call showActionsMenu');
  assert.ok(read('otlaaly-v140.css').includes('#rimChatActionsV50[data-page="group-info"]>:not(.rim-chat-group-info-page){display:none!important}'));
});

test('v140 home status row opens the WhatsApp-style viewer and the group call banner sits under the header', () => {
  assert.ok(read('scripts/messenger-social-v134.js').includes('window.rimOpenStatusViewerV140='));
  assert.ok(read('scripts/product-dictionary-runtime-v90.js').includes('window.rimOpenStatusViewerV140'));
  assert.ok(read('scripts/group-calls-v131.js').includes("tools.closest('.rim-chat-header')"));
});

test('v140 comments are a bottom sheet with six reactions after a schema capability check', () => {
  const html = read('index.html');
  assert.ok(html.includes('id="commentDialog" class="rim-comment-sheet-v140" data-rim-immersive="true"'));
  const js = read('otlaaly-comments-v110.js');
  assert.ok(js.includes("select('reaction')"));
  for (const k of ['like', 'love', 'haha', 'wow', 'sad', 'angry']) assert.ok(js.includes(`k:'${k}'`), k);
  const sql = read('supabase/migrations/20261218120000_v140_comment_reactions.sql');
  assert.ok(sql.includes('comment_likes_reaction_check_v140'));
  assert.ok(sql.includes('grant update (reaction) on public.comment_likes'));
});

test('v140 assets are linked, precached and version aligned', () => {
  const html = read('index.html'), sw = read('sw.js');
  assert.ok(html.includes('content="140"'));
  assert.ok(html.includes('href="/otlaaly-v140.css?v=140"') && html.includes('src="/scripts/otlaaly-v140.js?v=140"'));
  assert.ok(sw.includes("const CACHE_NAME='otlaaly-shell-v140'"));
  assert.ok(sw.includes("'/otlaaly-v140.css'") && sw.includes("'/scripts/otlaaly-v140.js'"));
  assert.ok(read('scripts/legacy-local-shell-v90.js').includes('/sw.js?v=140'));
  assert.ok(existsSync(new URL('../otlaaly-v140.css', import.meta.url)));
});
