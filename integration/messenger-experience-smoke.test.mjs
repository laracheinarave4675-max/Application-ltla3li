import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';

test('Messenger v135 actions, story media flow, mobile layout and charcoal dark mode work in Chromium', async () => {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  try {
    await page.setContent(`<!doctype html><html dir="rtl"><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body>
      <nav id="bottomNav">
        <button data-tab="home" id="homeNav">الرئيسية</button><button data-tab="messages">الرسائل</button>
        <button id="bottomCreate">إنشاء منشور</button>
        <button data-tab="places">الأماكن</button><button data-tab="library">المكتبة</button><button data-tab="more">المزيد</button>
      </nav>
      <section id="home" class="screen"><button id="rimHomeCreateCommunity">إنشاء مجتمع من الرئيسية</button></section>
      <section id="messages" class="screen active rim-chat-fullscreen">
       <div class="rim-chat-layout" data-chat-open="0">
        <aside class="rim-inbox">
         <div class="rim-inbox-heading"><b>المحادثات</b><span id="chatTotal" class="rim-counter">4</span><span id="rimOutboxStatus" class="rim-outbox-status"><span>معلّقة</span><b id="pendingCountBadge">0</b></span><button id="rimNewGroupChatV133" class="rim-new-group-chat-v133">إنشاء مجموعة محادثة</button><button id="rimNewChatV85" class="rim-new-chat-v85">محادثة جديدة</button></div>
         <div id="rimInboxPeople"><button class="rim-inbox-person rim-inbox-own-story"><span class="rim-inbox-avatar"><span class="rim-inbox-story-plus">＋</span></span></button></div>
         <div id="chatList"></div>
        </aside>
        <div id="chatView" class="rim-chat-view" hidden>
         <header class="rim-chat-header"><div class="rim-chat-peer"><b>مجموعة اختبار</b></div>
          <div class="rim-chat-tools">
           <button id="chatDetails">معلومات</button><button id="chatPrivacy">الخصوصية</button>
           <button id="rimCallAudioV50">صوت</button><button id="rimCallVideoV50">فيديو</button><button id="rimChatMoreV50">المزيد</button>
           <button id="backChats"><svg viewBox="0 0 24 24"><path d="M14 5 7 12l7 7"></path></svg>كل المحادثات</button>
          </div>
         </header><div class="rim-chat-body"></div>
        </div>
       </div>
      </section>
      <dialog id="storyCreateDialog" class="rim-story-create-v135">
       <div class="modalhead"><b>إنشاء قصة</b><button type="button" data-close="storyCreateDialog">×</button></div>
       <div class="modalbody"><textarea id="storyCreateText"></textarea>
        <label class="rim-story-media-picker" for="storyCreateFile">إضافة صورة أو فيديو</label>
        <input id="storyCreateFile" type="file" accept="image/jpeg,image/png,image/webp,video/mp4,video/webm" hidden>
        <div id="storyCreatePreview" hidden></div><p id="storyCreateStatus"></p>
       </div><div class="modalfoot"><button id="submitStory" type="button">نشر القصة</button></div>
      </dialog>
      <dialog id="chatGroupDialog"></dialog><dialog id="groupDialog"></dialog>
      <div id="toast"></div>
      <script>document.getElementById('homeNav').addEventListener('click',()=>{window.__calls.push({kind:'home-nav'});document.getElementById('messages').classList.remove('active');document.getElementById('home').classList.add('active');});</script>
    </body></html>`);
    page.on('pageerror',error=>page.evaluate(message=>window.__browserErrors.push(message),String(error)).catch(()=>{}));
    await page.evaluate(() => {
      window.__calls = [];
      window.__browserErrors = [];
      let uuidCounter = 0;
      Object.defineProperty(window.crypto, 'randomUUID', {
        configurable: true,
        value: () => '00000000-0000-4000-8000-' + String(++uuidCounter).padStart(12, '0')
      });
      window.rimGetCurrentUser = () => ({ id: '11111111-1111-4111-8111-111111111111' });
      window.rimOpenNewConversation = () => window.__calls.push({ kind: 'direct-chat' });
      window.rimOpenGroupCreator = source => window.__calls.push({ kind: 'group-creator', source });
      window.rimRefreshInboxPeople = async () => window.__calls.push({ kind: 'refresh-stories' });
      window.rimPrepareImage = async file => file;
      window.rimSupabase = {
        storage: {
          from(bucket) {
            return {
              upload: async (path, file, options) => {
                window.__calls.push({ kind: 'storage-upload', bucket, path, type: file.type, options });
                return { data: { path }, error: null };
              },
              remove: async paths => {
                window.__calls.push({ kind: 'storage-remove', bucket, paths });
                return { data: paths, error: null };
              }
            };
          }
        },
        from(table) {
          return {
            insert: async row => {
              window.__calls.push({ kind: 'table-insert', table, row });
              if (table === 'stories' && window.__failStoryInsert) return { data: null, error: { message: 'mock insert failure' } };
              return { data: row, error: null };
            }
          };
        }
      };
    });
    await page.addStyleTag({ path: 'otlaaly-messenger-social-v134.css' });
    await page.addStyleTag({ path: 'otlaaly-experience-v135.css' });
    await page.addStyleTag({ content: `
      .screen{display:none!important}
      .screen.active{display:block!important}
      #messages .rim-chat-layout{height:500px;min-height:0}
      #messages .rim-chat-header{min-height:62px}
      #messages .rim-chat-tools button{width:34px;height:34px}
      #messages .rim-chat-tools #backChats{width:auto}
      #messages .rim-chat-tools #backChats svg{width:18px;height:18px}
      #bottomNav button{min-width:0}
    ` });
    await page.addScriptTag({ path: 'scripts/experience-interactions-v135.js' });

    // The new-chat, chat-group and social-community controls must not share destinations.
    await page.locator('#rimNewChatV85').click();
    await page.locator('#rimNewGroupChatV133').click();
    let calls = await page.evaluate(() => window.__calls);
    assert.ok(calls.some(item => item.kind === 'direct-chat'), 'New chat should open the direct-chat flow');
    assert.ok(calls.some(item => item.kind === 'group-creator' && item.source === 'messages'), 'Messenger group button should create a private chat group');

    // The inbox keeps a compact, functional exit control, without overlapping its other actions.
    await page.locator('#rimExitMessengerV135').waitFor({ state: 'visible' });
    const headerLayout = await page.locator('#messages .rim-inbox-heading').evaluate(node => {
      const items = Array.from(node.children).map(item => ({id:item.id||item.tagName,rect:item.getBoundingClientRect()}));
      const overlaps = [];
      for(let a=0;a<items.length;a++)for(let b=a+1;b<items.length;b++){
        const x=items[a].rect,y=items[b].rect;
        if(Math.min(x.right,y.right)-Math.max(x.left,y.left)>1&&Math.min(x.bottom,y.bottom)-Math.max(x.top,y.top)>1)overlaps.push([items[a].id,items[b].id]);
      }
      return {items:items.map(item=>({id:item.id,x:item.rect.x,width:item.rect.width})),overlaps};
    });
    assert.deepEqual(headerLayout.overlaps, [], 'Inbox title, counters and creation controls must not overlap');
    assert.ok(headerLayout.items.some(item=>item.id==='rimNewChatV85'), 'Direct-chat action remains visible');
    assert.ok(headerLayout.items.some(item=>item.id==='rimNewGroupChatV133'), 'Group-chat action remains visible');

    // Exit Messenger using its own compact header button; the global nav is intentionally covered in full-screen mode.
    await page.locator('#rimExitMessengerV135').click();
    calls = await page.evaluate(() => window.__calls);
    assert.ok(calls.some(item => item.kind === 'home-nav'), 'Exit control should return to the home screen');
    assert.ok(await page.locator('#home').evaluate(node => node.classList.contains('active')), 'Home screen should become active after exit');
    await page.locator('#rimHomeCreateCommunity').click();
    calls = await page.evaluate(() => window.__calls);
    assert.ok(calls.some(item => item.kind === 'group-creator' && item.source === 'groups'), 'Home shortcut should create a social community');

    // Re-enter Messenger, open the chat, and verify the back control in the active screen.
    await page.evaluate(() => {
      document.getElementById('home').classList.remove('active');
      document.getElementById('messages').classList.add('active');
    });
    await page.locator('.rim-chat-layout').evaluate(node => { node.dataset.chatOpen = '1'; });
    await page.locator('#chatView').evaluate(node => { node.hidden = false; });
    const header = await page.locator('#messages .rim-chat-header').evaluate(node => {
      const peer = node.querySelector('.rim-chat-peer').getBoundingClientRect();
      const tools = node.querySelector('.rim-chat-tools').getBoundingClientRect();
      const back = node.querySelector('#backChats');
      const rect = back.getBoundingClientRect();
      return {
        overlap: Math.min(peer.right, tools.right) - Math.max(peer.left, tools.left) > 0 &&
          Math.min(peer.bottom, tools.bottom) - Math.max(peer.top, tools.top) > 0,
        backVisible: !!(rect.width && rect.height),
        iconCount: back.querySelectorAll('svg').length,
        after: getComputedStyle(back, '::after').content
      };
    });
    assert.equal(header.overlap, false, 'Header tool row must not overlap the chat identity');
    assert.equal(header.backVisible, true, 'Back-to-inbox control should remain visible');
    assert.equal(header.iconCount, 1, 'There should be a single back icon');
    assert.match(header.after, /المحادثات/, 'Back control should have a clear label');
    await page.locator('#backChats').click();
    assert.equal(await page.locator('.rim-chat-layout').getAttribute('data-chat-open'), '0');
    assert.equal(await page.locator('#chatView').evaluate(node => node.hidden), true);

    // Create a story with video media and verify its stored object path and expiry.
    await page.locator('#rimInboxPeople .rim-inbox-story-plus').click();
    assert.equal(await page.locator('#storyCreateDialog').evaluate(node => node.open), true);
    await page.locator('#storyCreateText').fill('لقطة من اليوم');
    await page.locator('#storyCreateFile').setInputFiles({
      name: 'story-sample.webm', mimeType: 'video/webm', buffer: Buffer.from('mock-webm-media')
    });
    await page.locator('#storyCreatePreview video').waitFor({ state: 'visible' });
    await page.locator('#submitStory').click();
    await page.waitForFunction(() => window.__calls.some(item => item.kind === 'table-insert' && item.table === 'stories'), null, {timeout:8000}).catch(async error=>{
      const debug=await page.evaluate(()=>({
        calls:window.__calls,errors:window.__browserErrors,
        status:document.getElementById('storyCreateStatus')?.textContent,
        busy:document.getElementById('submitStory')?.disabled,
        dialogOpen:document.getElementById('storyCreateDialog')?.open,
        file:document.getElementById('storyCreateFile')?.files?.[0] ? {
          type:document.getElementById('storyCreateFile').files[0].type,
          size:document.getElementById('storyCreateFile').files[0].size
        } : null
      }));
      throw new Error('Story publishing debug: '+JSON.stringify(debug)+'; '+error.message);
    });
    calls = await page.evaluate(() => window.__calls);
    const upload = calls.find(item => item.kind === 'storage-upload');
    const savedStory = calls.find(item => item.kind === 'table-insert' && item.table === 'stories')?.row;
    assert.equal(upload?.bucket, 'rim-posts');
    assert.match(upload?.path || '', /11111111-1111-4111-8111-111111111111\/stories\/.+\.webm$/);
    assert.equal(upload?.type, 'video/webm');
    assert.equal(savedStory?.media_path, upload?.path);
    assert.equal(savedStory?.body, 'لقطة من اليوم');
    assert.ok(new Date(savedStory?.expires_at).getTime() > Date.now());
    assert.ok(new Date(savedStory?.expires_at).getTime() <= Date.now() + 24 * 60 * 60 * 1000 + 5000);
    assert.equal(await page.locator('#storyCreateDialog').evaluate(node => node.open), false);

    // If the story record fails after the upload, the private object is cleaned up.
    await page.evaluate(() => { window.__failStoryInsert = true; });
    await page.locator('#rimInboxPeople .rim-inbox-story-plus').click();
    await page.locator('#storyCreateText').fill('قصة تفشل في قاعدة البيانات');
    await page.locator('#storyCreateFile').setInputFiles({
      name: 'failed-story.webm', mimeType: 'video/webm', buffer: Buffer.from('mock-webm-media-2')
    });
    await page.locator('#submitStory').click();
    await page.waitForFunction(() => window.__calls.some(item => item.kind === 'storage-remove'));
    calls = await page.evaluate(() => window.__calls);
    assert.ok(calls.some(item => item.kind === 'storage-remove' && item.bucket === 'rim-posts'), 'Failed story row should clean up its uploaded object');
    assert.equal(await page.locator('#storyCreateDialog').evaluate(node => node.open), true, 'Composer remains open so the user can retry');

    // Dark mode uses neutral charcoal rather than the previous navy-blue surfaces.
    await page.locator('html').evaluate(node => { node.dataset.theme = 'dark'; });
    await page.locator('body').evaluate(node => node.classList.remove('rim-messenger-open'));
    const dark = await page.evaluate(() => ({
      inbox: getComputedStyle(document.querySelector('#messages .rim-inbox')).backgroundColor,
      body: getComputedStyle(document.querySelector('#messages .rim-chat-body')).backgroundColor,
      back: getComputedStyle(document.querySelector('#backChats')).backgroundColor,
      navDisplay: getComputedStyle(document.getElementById('bottomNav')).display,
      navColumns: getComputedStyle(document.getElementById('bottomNav')).gridTemplateColumns
    }));
    assert.equal(dark.inbox, 'rgb(20, 22, 24)');
    assert.equal(dark.body, 'rgb(15, 16, 17)');
    assert.notEqual(dark.back, 'rgb(255, 255, 255)');
    assert.equal(dark.navDisplay, 'grid');
    assert.equal(dark.navColumns.trim().split(/\s+/).length, 6, 'Bottom nav must retain its six existing destinations');
  } finally {
    await browser.close();
  }
});
