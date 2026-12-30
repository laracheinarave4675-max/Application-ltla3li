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
  assert.ok(html.includes('name="app-version" content="156"'));
  assert.ok(html.includes('href="/otlaaly-v140.css?v=140"') && html.includes('src="/scripts/otlaaly-v140.js?v=140"'));
  assert.ok(sw.includes("const CACHE_NAME='otlaaly-shell-v156'"));
  assert.ok(sw.includes("'/otlaaly-v140.css'") && sw.includes("'/scripts/otlaaly-v140.js'"));
  assert.ok(read('scripts/legacy-local-shell-v90.js').includes('/sw.js?v=156'));
  assert.ok(existsSync(new URL('../otlaaly-v140.css', import.meta.url)));
});

test('v140 inline post comments reuse the bottom-sheet look and close when tapping outside', () => {
  const css = read('otlaaly-v140.css'), js = read('scripts/otlaaly-v140.js');
  assert.ok(css.includes('#feed .post .rim-inline-comments:not([hidden])'));
  assert.ok(css.includes('body.rim-comments-open-v140'));
  assert.ok(js.includes("rim-comments-open-v140") && js.includes('.rim-inline-comments-head button'));
});

test('v140 post reactions no longer re-query forever after painting their own buttons', () => {
  const js = read('otlaaly-reactions-v118.js');
  assert.ok(js.includes("if(btn.textContent!==label)btn.textContent=label"));
  assert.ok(js.includes('if(added)refresh(feeds)'));
  assert.ok(!js.includes('new MutationObserver(function(){refresh(feeds)})'));
});

test('v140 chat peer sheet asks first and then offers the profile, group info, cover and description', () => {
  const js = read('scripts/chat-peer-sheet-v140.js');
  assert.ok(js.includes("#chatView .rim-chat-peer, #chatView #rimChatProfile"));
  assert.ok(js.includes('rimOpenPublicProfile') && js.includes('rimOpenChatGroupDetailsV139'));
  assert.ok(js.includes("update({description:text})") && js.includes('rimPickConversationAvatar') && !js.includes('rim-peer-cover'));
  assert.ok(read('scripts/live-data-v90.js').includes('window.rimActiveChatV140='));
  assert.ok(read('index.html').includes('/scripts/chat-peer-sheet-v140.js?v=155'));
  assert.ok(read('sw.js').includes("'/scripts/chat-peer-sheet-v140.js'"));
});

test('v140 hides the empty attachment capsule and lays out group-call tiles by participant count', () => {
  const css = read('otlaaly-v140.css');
  assert.ok(css.includes('#chatAttachmentPreview:not(:has(*)){display:none!important}'));
  assert.ok(css.includes('.rim-gc-tile:only-child') && css.includes('.rim-gc-tile:nth-child(3):last-child'));
});

test('v140 status viewer supports WhatsApp swipe down to close and swipe up to reply', () => {
  const js = read('scripts/messenger-social-v134.js');
  assert.ok(js.includes('Math.abs(dy)>70&&Math.abs(dy)>Math.abs(dx)*1.5'));
  assert.ok(js.includes("$('storyReplyTextV139')"));
});

test('v140 view-profile opens the real public profile instead of a function from an unloaded script', () => {
  const sheet = read('scripts/chat-peer-sheet-v140.js');
  assert.ok(sheet.includes('window.rimOpenPublicProfile(id)') && sheet.includes('rimActiveConversationPeerId'));
  assert.ok(!sheet.includes('rimOpenMessengerProfileV100'));
  assert.ok(read('scripts/chat-profile-preview-v90.js').includes('window.rimOpenPublicProfile(id)'));
  assert.ok(read('scripts/product-dictionary-runtime-v90.js').includes("document.querySelectorAll('dialog[open]').forEach(d=>{try{d.close()}catch(_){}})"));
});

test('v140 shows profile photos in comments and a likers list that opens profiles', () => {
  for (const f of ['otlaaly-comments-v110.js', 'brand-ui-v33.js', 'brand-ui-v29.js']) {
    const js = read(f);
    assert.ok(js.includes('id,display_name,avatar_path'), f);
    assert.ok(js.includes('rimProfileId'), f);
  }
  assert.ok(read('scripts/otlaaly-v140.js').includes('window.rimAvatarV140='));
  const likers = read('scripts/likers-sheet-v140.js');
  assert.ok(likers.includes('post_likes_user_id_fkey') && likers.includes('rimOpenPublicProfile') && likers.includes('stopImmediatePropagation'));
  assert.ok(read('index.html').includes('/scripts/likers-sheet-v140.js?v=140'));
  assert.ok(read('sw.js').includes("'/scripts/likers-sheet-v140.js'"));
});

test('v140 publishes only public files: build script, no internal doc cached, CI checks every active script', () => {
  const build = read('tools/build_public.mjs');
  for (const d of ['supabase', 'tests', 'tools', 'docs', '.github']) assert.ok(build.includes(`'${d}'`), d);
  assert.ok(build.includes('process.exit(1)'));
  assert.ok(!read('sw.js').includes('RIM-PRODUCT-DICTIONARY'));
  const ci = read('.github/workflows/quality-checks.yml');
  assert.ok(ci.includes("grep -o 'src=\"/[^\"?]*\\.js' index.html") && ci.includes('node tools/build_public.mjs'));
  assert.ok(read('.gitignore').includes('dist/'));
});

test('v141 hardening: recovery keeps old codes until new ones exist and revokes sessions, register keeps usernames unrestricted, IP comes from the trusted header', () => {
  const rec = read('supabase/functions/rim-recovery/index.ts');
  assert.ok(rec.includes('rim_revoke_user_sessions_v141'));
  assert.ok(rec.indexOf('.insert(rows).select("id")') < rec.indexOf('.not("id", "in"'), 'insert must come before prune');
  const reg = read('supabase/functions/rim-register/index.ts');
  assert.ok(!reg.includes('RESERVED_USERNAMES'), 'no username restrictions: names may repeat and any name is allowed');
  for (const f of ['rim-register', 'rim-recovery', 'rim-username-auth']) {
    assert.ok(read(`supabase/functions/${f}/index.ts`).includes('cf-connecting-ip'), f);
  }
  assert.ok(read('supabase/migrations/20261219120000_v141_fix_group_call_rate_limit_key.sql').includes("'sha256'"));
  assert.ok(!read('supabase/migrations/20261219120000_v141_fix_group_call_rate_limit_key.sql').includes('md5('));
});

test('v141 account deletion transfers group ownership to other members before deleting anything', () => {
  const fn = read('supabase/functions/rim-delete-account/index.ts');
  assert.ok(fn.indexOf('rim_transfer_owned_groups_v141') > 0);
  assert.ok(fn.indexOf('rim_transfer_owned_groups_v141') < fn.indexOf('Read every required list'), 'transfer must run before the lookups and deletions');
  const sql = read('supabase/migrations/20261219120400_v141_transfer_owned_groups_before_account_deletion.sql');
  assert.ok(sql.includes('disable trigger group_conversations_guard_update_v102') && sql.includes('enable trigger group_conversations_guard_update_v102'));
  assert.ok(sql.includes('revoke all on function public.rim_transfer_owned_groups_v141(uuid) from public, anon, authenticated'));
});
