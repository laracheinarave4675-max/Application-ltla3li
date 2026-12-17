(() => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const friends = () => window.rimGetFriends?.() || [];
  const accepted = () => window.rimGetAcceptedFriends?.() || new Set();
  const byId = (id) => friends().find((person) => person.id === id);
  const inFlight = new Map();
  let syncing = false;
  let scheduled = false;

  function setHeaderProfile(peerId, isGroup = false) {
    const button = $('rimChatProfile');
    if (!button) return;
    if (!peerId || isGroup) {
      button.hidden = true;
      button.removeAttribute('data-rim-profile-id');
      button.removeAttribute('aria-label');
      return;
    }
    button.dataset.rimProfileId = peerId;
    button.setAttribute('aria-label', 'عرض الملف الشخصي');
    button.title = 'عرض الملف الشخصي';
    button.hidden = false;
  }

  function scheduleSync() {
    if (scheduled) return;
    scheduled = true;
    queueMicrotask(() => {
      scheduled = false;
      syncChatRows();
      syncLayout();
    });
  }

  function syncLayout() {
    const screen = $('messages');
    const layout = screen?.querySelector('.rim-chat-layout');
    if (!screen || !layout) return;
    const active = screen.classList.contains('active');
    const opened = layout.dataset.chatOpen === '1' && !!window.rimGetCurrentUser?.();
    const mobile = window.matchMedia('(max-width: 760px)').matches;
    const conversationOpen = active && opened;
    const full = active && (opened || mobile);
    screen.classList.toggle('rim-chat-fullscreen', full);
    document.body.classList.toggle('rim-messenger-open', active);
    document.body.classList.toggle('rim-messenger-conversation-open', conversationOpen);
    const back = $('backChats');
    if (back) {
      back.setAttribute('aria-label', 'العودة إلى قائمة المحادثات');
      back.title = 'العودة إلى قائمة المحادثات';
    }
  }

  async function openPeer(peerId, title, avatarPath) {
    if (!peerId || !window.rimGetCurrentUser?.()) return false;
    if (inFlight.has(peerId)) return inFlight.get(peerId);
    setHeaderProfile(peerId, false);
    const operation = (async () => {
      const person = byId(peerId);
      const name = title || person?.display_name || 'محادثة';
      const avatar = avatarPath || person?.avatar_path;
      if (typeof window.rimOpenDirectConversation === 'function') {
        const result = await window.rimOpenDirectConversation(peerId, name, avatar);
        if (result === false) setHeaderProfile(null);
        return result;
      }
      if (person && typeof window.rimStartConversation === 'function') {
        await window.rimStartConversation(person);
        return true;
      }
      setHeaderProfile(null);
      return false;
    })();
    inFlight.set(peerId, operation);
    try {
      return await operation;
    } catch (error) {
      console.error('Could not open direct conversation', error);
      setHeaderProfile(null);
      return false;
    } finally {
      inFlight.delete(peerId);
    }
  }

  function removeProfileTargets() {
    document.querySelectorAll(
      '#friendList .chatrow [data-rim-profile-id], #chatList .rim-chat-row [data-rim-profile-id]'
    ).forEach((node) => {
      node.removeAttribute('data-rim-profile-id');
      node.removeAttribute('data-rimprofileid');
      node.removeAttribute('role');
      node.removeAttribute('tabindex');
    });
  }

  function syncChatRows() {
    if (syncing) return;
    const host = $('chatList');
    if (!host) return;
    syncing = true;
    try {
      removeProfileTargets();

      const seenPeers = new Set();
      const seenGroups = new Set();
      const realRows = [...host.querySelectorAll('.rim-chat-row')];
      for (const row of realRows) {
        if (row.dataset.group === '1') {
          const key = row.dataset.conversationId || '';
          if (key && seenGroups.has(key)) row.remove();
          else if (key) seenGroups.add(key);
          continue;
        }
        const peerId = row.dataset.peerId;
        if (!peerId) continue;
        if (seenPeers.has(peerId)) row.remove();
        else seenPeers.add(peerId);
      }

      const allowed = accepted();
      const allowedIds = allowed instanceof Set ? allowed : new Set(allowed || []);
      const friendHost = $('friendList');
      if (friendHost) {
        for (const friendRow of friendHost.querySelectorAll('.chatrow[data-peer-id]')) {
          const peerId = friendRow.dataset.peerId;
          if (!peerId || !allowedIds.has(peerId) || seenPeers.has(peerId)) continue;
          const hasMessageAction = [...friendRow.querySelectorAll('button')]
            .some((button) => button.textContent.trim() === 'مراسلة');
          if (!hasMessageAction) continue;
          const person = byId(peerId);
          if (!person) continue;

          const item = document.createElement('button');
          item.type = 'button';
          item.className = 'chatrow rim-chat-row rim-chat-friend-shortcut';
          item.dataset.peerId = peerId;
          item.dataset.group = '0';
          item.dataset.unread = '0';

          const avatar = document.createElement('div');
          avatar.className = 'avatar';
          avatar.textContent = (person.display_name || 'صديق').trim().slice(0, 1) || 'ر';

          const info = document.createElement('div');
          info.className = 'rim-chat-row-info';
          const name = document.createElement('b');
          name.textContent = person.display_name || 'صديق';
          const preview = document.createElement('small');
          preview.textContent = 'صديق · ابدأ المحادثة';
          info.append(name, preview);

          const action = document.createElement('span');
          action.className = 'rim-chat-row-meta';
          action.textContent = 'مراسلة';
          item.append(avatar, info, action);
          host.append(item);
          seenPeers.add(peerId);
        }
      }

      const count = host.querySelectorAll('.rim-chat-row').length;
      const total = $('chatTotal');
      const nextCount = String(count);
      if (total && total.textContent !== nextCount) total.textContent = nextCount;
      if (count > 0) host.querySelector('.empty')?.remove();
    } finally {
      syncing = false;
    }
  }

  document.addEventListener('click', (event) => {
    const chatRow = event.target.closest('#chatList .rim-chat-row[data-peer-id]');
    if (chatRow) {
      if (chatRow.dataset.group === '1') {
        setHeaderProfile(null, true);
        return;
      }
      event.preventDefault();
      event.stopImmediatePropagation();
      const title = chatRow.querySelector('.rim-chat-row-info b')?.textContent?.trim();
      const person = byId(chatRow.dataset.peerId);
      void openPeer(chatRow.dataset.peerId, title, person?.avatar_path);
      return;
    }

    const friendRow = event.target.closest('#friendList .chatrow[data-peer-id]');
    if (!friendRow) return;
    const button = event.target.closest('button');
    if (button && button.textContent.trim() !== 'مراسلة') return;
    const person = byId(friendRow.dataset.peerId);
    if (!person) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    void openPeer(person.id, person.display_name, person.avatar_path);
  }, true);

  document.addEventListener('click', (event) => {
    if (event.target.closest('#backChats')) {
      setHeaderProfile(null);
      queueMicrotask(syncLayout);
    }
    if (event.target.closest('#messages')) queueMicrotask(syncLayout);
  }, true);

  const screen = $('messages');
  if (screen) {
    // Observe screen activation only. Watching every descendant child change
    // re-triggered syncChatRows when it updated #chatTotal, freezing the page.
    new MutationObserver(syncLayout).observe(screen, {
      attributes: true, attributeFilter: ['class']
    });
    const layout = screen.querySelector('.rim-chat-layout');
    if (layout) {
      new MutationObserver(syncLayout).observe(layout, {
        attributes: true, attributeFilter: ['data-chat-open']
      });
    }
  }
  for (const id of ['friendList', 'chatList']) {
    const host = $(id);
    if (host) new MutationObserver(scheduleSync).observe(host, { childList: true, subtree: true });
  }

  const body = $('chatBody');
  if (body) {
    const empty = document.createElement('div');
    empty.className = 'rim-chat-empty-state';
    empty.textContent = 'لا توجد رسائل بينكما اليوم. ابدأ المحادثة برسالة هنا.';
    new MutationObserver(() => {
      if (body.querySelector('.empty, .rim-chat-loading') || body.textContent.includes('تعذر')) return;
      const messages = [...body.children].some((node) =>
        !node.classList.contains('rim-chat-empty-state') &&
        !node.classList.contains('empty') &&
        !node.classList.contains('rim-chat-loading')
      );
      const current = body.querySelector('.rim-chat-empty-state');
      if (!messages && !current && !body.textContent.trim()) body.append(empty);
      else if (messages && current) current.remove();
      body.scrollTop = body.scrollHeight;
    }).observe(body, { childList: true });
  }

  $('messageDraft')?.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
      event.preventDefault();
      $('sendMessage')?.click();
    }
  });

  for (const key of ['rimRefreshChats', 'rimRefreshFriends']) {
    const original = window[key];
    if (typeof original !== 'function' || original.__rimV58Wrapped) continue;
    const wrapped = async function (...args) {
      const result = await original.apply(this, args);
      scheduleSync();
      return result;
    };
    wrapped.__rimV58Wrapped = true;
    window[key] = wrapped;
  }

  syncLayout();
  syncChatRows();
  // The application's auth/session lifecycle already loads these lists.
  // Avoid issuing a second pair of full-list requests during page startup.
  window.addEventListener('resize', syncLayout, { passive: true });
})();
