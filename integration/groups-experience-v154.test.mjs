import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright';

const live = readFileSync(new URL('../scripts/live-data-v90.js', import.meta.url), 'utf8');

test('v154 community and chat-group avatar controls upload, persist and clean up in Chromium', async () => {
  const communityStart = live.indexOf('function renderGroups(){');
  const communityEnd = live.indexOf('async function loadGroups(){', communityStart);
  const chatStart = live.indexOf('async function uploadConversationAvatar(');
  const chatEnd = live.indexOf('async function appendSignedImage(', chatStart);
  assert.ok(communityStart >= 0 && communityEnd > communityStart, 'community media functions are present');
  assert.ok(chatStart >= 0 && chatEnd > chatStart, 'chat media functions are present');

  const communityCode = live.slice(communityStart, communityEnd);
  const chatCode = live.slice(chatStart, chatEnd);
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const userId = '11111111-1111-4111-8111-111111111111';
  const groupId = '22222222-2222-4222-8222-222222222222';
  const conversationId = '33333333-3333-4333-8333-333333333333';

  try {
    await page.setContent(`<!doctype html><html lang="ar" dir="rtl"><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body>
      <section id="groups"><input id="groupSearch"><div id="groupList"></div></section>
      <button id="chatAvatarChange" type="button">تغيير صورة مجموعة المحادثة</button><div id="chatAvatar"></div><div id="toast" role="status"></div>
    </body></html>`);

    const setup = `
      (() => {
        const user = { id: '${userId}' };
        const groupRows = [{
          id: '${groupId}', name: 'مجتمع الاختبار', description: 'مجتمع مخصص للنشر',
          city: 'نواكشوط', category: 'عام', created_by: '${userId}',
          avatar_path: '${groupId}/avatar/old-avatar.png',
          cover_path: '${groupId}/cover/old-cover.png',
          avatar_url: 'https://example.test/community-avatar.png',
          cover_url: 'https://example.test/community-cover.png',
          member_count: 4
        }];
        const joinedGroups = new Map([['${groupId}', 'owner']]);
        const calls = window.__calls = [];
        const currentGroup = { id: '${groupId}', avatar_path: groupRows[0].avatar_path, cover_path: groupRows[0].cover_path };
        const currentConversation = {
          id: '${conversationId}', created_by: '${userId}', is_group: true,
          avatar_path: '${conversationId}/${userId}/avatars/old-chat-avatar.png'
        };
        const query = (table, operation, value) => {
          const chain = {
            eq() { return chain; },
            select() { return chain; },
            async maybeSingle() {
              if (operation === 'update') return { data: { id: value.id || (table === 'groups' ? '${groupId}' : '${conversationId}') }, error: null };
              return { data: table === 'groups' ? currentGroup : currentConversation, error: null };
            }
          };
          return chain;
        };
        const sb = window.rimSupabase = {
          storage: {
            from(bucket) {
              return {
                async upload(path, file, options) {
                  calls.push({ kind: 'upload', bucket, path, type: file.type, size: file.size, options });
                  return { data: { path }, error: null };
                },
                async remove(paths) {
                  calls.push({ kind: 'remove', bucket, paths });
                  return { data: paths, error: null };
                },
                async createSignedUrl(path, seconds) {
                  calls.push({ kind: 'signed-url', bucket, path, seconds });
                  return { data: { signedUrl: 'https://signed.example.test/' + encodeURIComponent(path) }, error: null };
                }
              };
            }
          },
          from(table) {
            return {
              select() { return query(table, 'select'); },
              update(value) {
                calls.push({ kind: table === 'groups' ? 'group-update' : 'conversation-update', value });
                return query(table, 'update', value);
              }
            };
          },
          async rpc(name, args) {
            calls.push({ kind: 'rpc', name, args });
            return { data: null, error: null };
          }
        };
        const $ = id => document.getElementById(id);
        const toast = message => { $('toast').textContent = message; calls.push({ kind: 'toast', message }); };
        const loadGroups = async () => { calls.push({ kind: 'reload-groups' }); };
        const loadChats = async () => { calls.push({ kind: 'reload-chats' }); };
        const rimPrepareImage = window.rimPrepareImage = async file => file;
        const activeConversation = '${conversationId}';
        const activeTitle = 'مجموعة المحادثة';
        const paintSignedAvatar = (node, url) => {
          const image = document.createElement('img');
          image.src = url;
          node.replaceChildren(image);
        };
        const showChatInfo = async () => {};
        window.rimRefreshGroupHubV154 = async id => { calls.push({ kind: 'refresh-hub', id }); return true; };
    `;

    await page.addScriptTag({ content: setup + communityCode + `
        window.__renderGroups = renderGroups;
      ` + chatCode + `
      })();
    ` });

    await page.evaluate(() => window.__renderGroups());
    const card = page.locator('#groupList .rim-group-card-v154');
    assert.equal(await card.count(), 1, 'only the posting community is rendered');
    assert.equal(await card.locator('.rim-community-avatar-v154 img').getAttribute('src'), 'https://example.test/community-avatar.png');
    assert.equal(await card.locator('.rim-group-cover-v154 img').getAttribute('src'), 'https://example.test/community-cover.png');
    assert.equal(await card.getByRole('button', { name: 'تغيير الصورة' }).count(), 1);
    assert.equal(await card.getByRole('button', { name: 'تغيير الغلاف' }).count(), 1);

    const communityChooser = page.waitForEvent('filechooser');
    await card.getByRole('button', { name: 'تغيير الصورة' }).click();
    await (await communityChooser).setFiles({
      name: 'community-avatar.png',
      mimeType: 'image/png',
      buffer: Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
    });
    await page.waitForFunction(() => window.__calls.some(x => x.kind === 'group-update'));
    let calls = await page.evaluate(() => window.__calls);
    const communityUpload = calls.find(x => x.kind === 'upload' && x.bucket === 'rim-group-media');
    const communityUpdate = calls.find(x => x.kind === 'group-update');
    assert.match(communityUpload.path, new RegExp('^' + groupId + '/avatar/[0-9a-f-]{36}\\.png$'));
    assert.equal(communityUpdate.value.avatar_path, communityUpload.path);
    assert.ok(calls.some(x => x.kind === 'remove' && x.bucket === 'rim-group-media' && x.paths.includes(groupId + '/avatar/old-avatar.png')));
    assert.ok(calls.some(x => x.kind === 'refresh-hub' && x.id === groupId));
    assert.match(await page.locator('#toast').textContent(), /تم تحديث صورة المجتمع/);

    const coverChooser = page.waitForEvent('filechooser');
    await card.getByRole('button', { name: 'تغيير الغلاف' }).click();
    await (await coverChooser).setFiles({
      name: 'community-cover.webp',
      mimeType: 'image/webp',
      buffer: Buffer.from('mock-cover-image')
    });
    await page.waitForFunction(() => window.__calls.filter(x => x.kind === 'group-update').length >= 2);
    calls = await page.evaluate(() => window.__calls);
    const coverUpload = calls.filter(x => x.kind === 'upload' && x.bucket === 'rim-group-media').at(-1);
    const coverUpdate = calls.filter(x => x.kind === 'group-update').at(-1);
    assert.match(coverUpload.path, new RegExp('^' + groupId + '/cover/[0-9a-f-]{36}\\.webp.evaluate((node, id) => {
      node.addEventListener('click', () => window.rimPickConversationAvatar(id));
    }, conversationId);
    const chatChooser = page.waitForEvent('filechooser');
    await page.locator('#chatAvatarChange').click();
    await (await chatChooser).setFiles({
      name: 'chat-avatar.webp',
      mimeType: 'image/webp',
      buffer: Buffer.from('mock-webp-image')
    });
    await page.waitForFunction(() => window.__calls.some(x => x.kind === 'rpc' && x.name === 'rim_update_conversation_avatar_v154'));
    calls = await page.evaluate(() => window.__calls);
    const chatUpload = calls.find(x => x.kind === 'upload' && x.bucket === 'rim-chat');
    const avatarRpc = calls.find(x => x.kind === 'rpc' && x.name === 'rim_update_conversation_avatar_v154');
    assert.match(chatUpload.path, new RegExp('^' + conversationId + '/' + userId + '/avatars/[0-9a-f-]{36}\\.webp$'));
    assert.equal(avatarRpc.args.p_conversation_id, conversationId);
    assert.equal(avatarRpc.args.p_avatar_path, chatUpload.path);
    assert.ok(calls.some(x => x.kind === 'remove' && x.bucket === 'rim-chat' && x.paths.includes(conversationId + '/' + userId + '/avatars/old-chat-avatar.png')));
    assert.ok(calls.some(x => x.kind === 'signed-url' && x.bucket === 'rim-chat' && x.path === chatUpload.path));
    assert.ok(calls.some(x => x.kind === 'reload-chats'));
    assert.match(await page.locator('#toast').textContent(), /تم تحديث صورة مجموعة المحادثة/);
    assert.equal(await page.locator('#chatAvatar img').count(), 1);
  } finally {
    await browser.close();
  }
});
));
    assert.equal(coverUpdate.value.cover_path, coverUpload.path);
    assert.ok(calls.some(x => x.kind === 'remove' && x.bucket === 'rim-group-media' && x.paths.includes(groupId + '/cover/old-cover.png')));

    await page.locator('#chatAvatarChange').evaluate((node, id) => {
      node.addEventListener('click', () => window.rimPickConversationAvatar(id));
    }, conversationId);
    const chatChooser = page.waitForEvent('filechooser');
    await page.locator('#chatAvatarChange').click();
    await (await chatChooser).setFiles({
      name: 'chat-avatar.webp',
      mimeType: 'image/webp',
      buffer: Buffer.from('mock-webp-image')
    });
    await page.waitForFunction(() => window.__calls.some(x => x.kind === 'rpc' && x.name === 'rim_update_conversation_avatar_v154'));
    calls = await page.evaluate(() => window.__calls);
    const chatUpload = calls.find(x => x.kind === 'upload' && x.bucket === 'rim-chat');
    const avatarRpc = calls.find(x => x.kind === 'rpc' && x.name === 'rim_update_conversation_avatar_v154');
    assert.match(chatUpload.path, new RegExp('^' + conversationId + '/' + userId + '/avatars/[0-9a-f-]{36}\\.webp$'));
    assert.equal(avatarRpc.args.p_conversation_id, conversationId);
    assert.equal(avatarRpc.args.p_avatar_path, chatUpload.path);
    assert.ok(calls.some(x => x.kind === 'remove' && x.bucket === 'rim-chat' && x.paths.includes(conversationId + '/' + userId + '/avatars/old-chat-avatar.png')));
    assert.ok(calls.some(x => x.kind === 'signed-url' && x.bucket === 'rim-chat' && x.path === chatUpload.path));
    assert.ok(calls.some(x => x.kind === 'reload-chats'));
    assert.match(await page.locator('#toast').textContent(), /تم تحديث صورة مجموعة المحادثة/);
    assert.equal(await page.locator('#chatAvatar img').count(), 1);
  } finally {
    await browser.close();
  }
});
