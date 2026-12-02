(() => {
  'use strict';
  if (window.__otlaalyMessengerV85) return;
  window.__otlaalyMessengerV85 = true;

  const $ = (id) => document.getElementById(id);
  const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  function messageFor(bubble) {
    const id = bubble?.dataset?.messageId;
    return id ? window.rimV78MessageById?.get(id) || null : null;
  }

  function toast(message) {
    if (typeof window.rimV49Toast === 'function') window.rimV49Toast(message);
    else if (typeof window.toast === 'function') window.toast(message);
  }

  function installComposeButton() {
    const heading = document.querySelector('#messages .rim-inbox-heading');
    if (!heading || $('rimStartNewChatV85')) return;
    const button = document.createElement('button');
    button.type = 'button';
    button.id = 'rimStartNewChatV85';
    button.className = 'rim-start-chat-v85';
    button.textContent = '+';
    button.title = 'بدء محادثة جديدة';
    button.setAttribute('aria-label', 'بدء محادثة جديدة');
    const counter = $('chatTotal');
    if (counter && counter.parentElement === heading) heading.insertBefore(button, counter);
    else heading.append(button);
    button.addEventListener('click', () => {
      if (typeof window.rimOpenNewConversation === 'function') {
        void window.rimOpenNewConversation();
      } else {
        toast('ميزة بدء محادثة جديدة غير متاحة الآن');
      }
    });
  }

  function installGroupButton() {
    const heading = document.querySelector('#messages .rim-inbox-heading');
    if (!heading || $('rimStartGroupV85')) return;
    const button = document.createElement('button');
    button.type = 'button';
    button.id = 'rimStartGroupV85';
    button.className = 'rim-start-chat-v85 rim-start-group-v85';
    button.textContent = '👥';
    button.title = 'إنشاء مجموعة جديدة';
    button.setAttribute('aria-label', 'إنشاء مجموعة جديدة');
    const counter = $('chatTotal');
    if (counter && counter.parentElement === heading) heading.insertBefore(button, counter);
    else heading.append(button);
    button.addEventListener('click', () => {
      if (typeof window.createGroup === 'function') {
        window.createGroup();
      } else {
        toast('تعذر فتح نموذج إنشاء المجموعة');
      }
    });
  }

  function installHeaderIcons() {
    const icons = {
      backChats: ['العودة إلى قائمة المحادثات', '<path d="M9 5 16 12 9 19"/>'],
      rimCallAudioV50: ['مكالمة صوتية', '<path d="M5 4h3l2 5-2 1.8a15 15 0 0 0 5.2 5.2L15 14l5 2v3a2 2 0 0 1-2 2C10 21 3 14 3 6a2 2 0 0 1 2-2Z"/>'],
      rimCallVideoV50: ['مكالمة فيديو', '<rect x="3" y="6" width="13" height="12" rx="2"/><path d="m16 10 5-3v10l-5-3z"/>'],
      rimChatMoreV50: ['المزيد من خيارات المحادثة', '<circle cx="12" cy="5" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="12" cy="19" r="1"/>'],
      chatDetails: ['أعضاء المحادثة', '<path d="M16 20v-1.5a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4V20"/><circle cx="9.5" cy="7" r="3.5"/><path d="M17 11a3.5 3.5 0 0 0 0-7M21 20v-1.5a4 4 0 0 0-3-3.87"/>'],
      chatPrivacy: ['إعدادات المحادثة', '<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>']
    };
    Object.entries(icons).forEach(([id, [label, paths]]) => {
      const button = $(id);
      if (!button) return;
      button.replaceChildren();
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('viewBox', '0 0 24 24');
      svg.setAttribute('aria-hidden', 'true');
      svg.innerHTML = paths;
      button.append(svg);
      button.setAttribute('aria-label', label);
      button.title = label;
    });
  }

  function installEmojiPicker() {
    const composer = document.querySelector('#messages .rim-composer');
    const input = $('messageDraft');
    const view = $('chatView');
    if (!composer || !input || !view || $('rimEmojiBtnV85')) return;
    const button = document.createElement('button');
    button.type = 'button';
    button.id = 'rimEmojiBtnV85';
    button.className = 'rim-composer-action-v50';
    button.textContent = '☺';
    button.title = 'إدراج رمز تعبيري';
    button.setAttribute('aria-label', 'إدراج رمز تعبيري');
    button.setAttribute('aria-expanded', 'false');
    composer.insertBefore(button, input);

    const tray = document.createElement('div');
    tray.id = 'rimEmojiTrayV85';
    tray.hidden = true;
    tray.setAttribute('role', 'group');
    tray.setAttribute('aria-label', 'الرموز التعبيرية');
    const emojis = ['😀','😂','🥰','😍','😊','😉','🤔','😮','😢','😭','😎','🥳','🤝','🙏','👍','👎','❤️','💚','🔥','🎉','✨','💯','👏','🙌','🤗','😴','✅','❓','⭐','🌹','☀️','🇲🇷','📍','💬','🎵','📷'];
    emojis.forEach((emoji) => {
      const choice = document.createElement('button');
      choice.type = 'button';
      choice.textContent = emoji;
      choice.setAttribute('aria-label', 'إدراج ' + emoji);
      choice.addEventListener('click', () => {
        const start = input.selectionStart ?? input.value.length;
        const end = input.selectionEnd ?? input.value.length;
        input.setRangeText(emoji, start, end, 'end');
        input.dispatchEvent(new Event('input', { bubbles: true }));
        input.focus();
        tray.hidden = true;
        button.setAttribute('aria-expanded', 'false');
      });
      tray.append(choice);
    });
    view.append(tray);
    button.addEventListener('click', () => {
      tray.hidden = !tray.hidden;
      button.setAttribute('aria-expanded', String(!tray.hidden));
      if (!tray.hidden) tray.querySelector('button')?.focus();
    });
    document.addEventListener('pointerdown', (event) => {
      if (tray.hidden || tray.contains(event.target) || button.contains(event.target)) return;
      tray.hidden = true;
      button.setAttribute('aria-expanded', 'false');
    }, true);
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && !tray.hidden) {
        tray.hidden = true;
        button.setAttribute('aria-expanded', 'false');
        button.focus();
      }
    });
  }

  function installComposerState() {
    const composer = document.querySelector('#messages .rim-composer');
    const input = $('messageDraft');
    const file = $('messageFile');
    if (!composer || !input || composer.dataset.rimV85State === '1') return;
    composer.dataset.rimV85State = '1';
    const sync = () => {
      const hasContent = !!input.value.trim() || !!file?.files?.length;
      composer.classList.toggle('is-empty-v85', !hasContent);
      composer.classList.toggle('is-composing-v85', hasContent);
    };
    input.addEventListener('input', () => {
      resizeComposer(input);
      sync();
    });
    file?.addEventListener('change', sync);

    // Sending clears the field programmatically, so observe the message and
    // attachment regions to restore the mic button and collapse the composer.
    const refresh = () => {
      sync();
      if (!input.value) resizeComposer(input);
    };
    const observer = new MutationObserver(refresh);
    const body = $('chatBody');
    const preview = $('chatAttachmentPreview');
    if (body) observer.observe(body, { childList: true, subtree: true });
    if (preview) observer.observe(preview, {
      childList: true, subtree: true, attributes: true, attributeFilter: ['hidden']
    });
    sync();
  }

  function installScrollButton() {
    const view = $('chatView');
    const body = $('chatBody');
    if (!view || !body || $('rimChatScrollBottomV85')) return;
    const button = document.createElement('button');
    button.type = 'button';
    button.id = 'rimChatScrollBottomV85';
    button.className = 'rim-chat-scroll-bottom-v85';
    button.textContent = '↓';
    button.title = 'الانتقال إلى أحدث الرسائل';
    button.setAttribute('aria-label', 'الانتقال إلى أحدث الرسائل');
    button.hidden = true;
    button.addEventListener('click', () => {
      body.scrollTo({ top: body.scrollHeight, behavior: reducedMotion() ? 'auto' : 'smooth' });
    });
    view.append(button);

    const update = () => {
      const distance = body.scrollHeight - body.scrollTop - body.clientHeight;
      button.hidden = distance < 170;
    };
    body.addEventListener('scroll', update, { passive: true });
    const observer = new MutationObserver(update);
    observer.observe(body, { childList: true, subtree: false });
    window.addEventListener('resize', update, { passive: true });
  }

  function resizeComposer(input) {
    if (!input) return;
    input.style.setProperty('height', 'auto', 'important');
    const max = 116;
    const height = Math.min(max, Math.max(40, input.scrollHeight));
    input.style.setProperty('height', height + 'px', 'important');
    input.style.setProperty('overflow-y', input.scrollHeight > max ? 'auto' : 'hidden', 'important');
  }

  function installComposer() {
    const input = $('messageDraft');
    if (!input || input.dataset.rimV85Ready === '1') return;
    input.dataset.rimV85Ready = '1';
    input.addEventListener('input', () => resizeComposer(input));
    input.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter' || !event.shiftKey) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      const start = input.selectionStart ?? input.value.length;
      const end = input.selectionEnd ?? input.value.length;
      input.setRangeText('\n', start, end, 'end');
      input.dispatchEvent(new Event('input', { bubbles: true }));
    }, true);
    resizeComposer(input);
  }

  function installMessageEnhancements() {
    const body = $('chatBody');
    if (!body || body.dataset.rimV85Observed === '1') return;
    body.dataset.rimV85Observed = '1';

    let enhancementFrame = 0;
    const updateStructure = () => {
      enhancementFrame = 0;
      const map = window.rimV78MessageById;
      const bubbles = [...body.querySelectorAll('.bubble[data-message-id]')];
      if (!bubbles.length || !map) return;

      body.querySelectorAll('.rim-chat-day-divider-v85').forEach((node) => node.remove());
      let previousDay = '';
      let previousSender = '';
      let previousTime = 0;

      for (const bubble of bubbles) {
        const message = map.get(bubble.dataset.messageId);
        if (!message) continue;
        const stamp = new Date(message.created_at);
        if (Number.isNaN(stamp.getTime())) continue;

        const dayKey = new Intl.DateTimeFormat('en-CA', {
          timeZone: 'Africa/Nouakchott', year: 'numeric', month: '2-digit', day: '2-digit'
        }).format(stamp);
        if (dayKey !== previousDay) {
          const divider = document.createElement('div');
          divider.className = 'rim-chat-day-divider-v85';
          divider.textContent = new Intl.DateTimeFormat('ar-MR', {
            timeZone: 'Africa/Nouakchott', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
          }).format(stamp);
          bubble.before(divider);
          previousDay = dayKey;
          previousSender = '';
          previousTime = 0;
        }

        const currentTime = stamp.getTime();
        const grouped = previousSender === message.sender_id &&
          currentTime >= previousTime && currentTime - previousTime <= 5 * 60 * 1000;
        bubble.classList.toggle('rim-v85-grouped', grouped);
        bubble.setAttribute('role', 'group');
        bubble.setAttribute('aria-label', 'رسالة');
        previousSender = message.sender_id;
        previousTime = currentTime;
      }
    };

    const scheduleStructureUpdate = () => {
      if (enhancementFrame) return;
      enhancementFrame = requestAnimationFrame(updateStructure);
    };

    const observer = new MutationObserver((records) => {
      const messageAdded = records.some((record) =>
        [...record.addedNodes].some((node) =>
          node.nodeType === 1 && (node.matches?.('.bubble[data-message-id]') ||
          node.querySelector?.('.bubble[data-message-id]'))
        )
      );
      if (messageAdded) scheduleStructureUpdate();
    });
    observer.observe(body, { childList: true, subtree: true });
    scheduleStructureUpdate();
  }

  function installTouchGestures() {
    const body = $('chatBody');
    if (!body || body.dataset.rimV85Gestures === '1') return;
    body.dataset.rimV85Gestures = '1';

    let active = null;
    let lastTap = { id: null, at: 0 };
    const ignored = (target) => target?.closest?.(
      'a,button,input,select,textarea,audio,video,[contenteditable="true"],.rim-message-reactions'
    );
    const findBubble = (target) => target?.closest?.('.bubble[data-message-id]');
    const feedback = () => {
      try { navigator.vibrate?.(12); } catch { /* vibration is optional */ }
    };

    body.addEventListener('pointerdown', (event) => {
      if (event.pointerType === 'mouse' || event.button !== 0 || ignored(event.target)) return;
      const bubble = findBubble(event.target);
      if (!bubble) return;
      active = {
        bubble, id: bubble.dataset.messageId,
        x: event.clientX, y: event.clientY,
        startedAt: performance.now(), moved: false
      };
    }, { passive: true });

    body.addEventListener('pointermove', (event) => {
      if (!active || active.moved) return;
      const dx = event.clientX - active.x;
      const dy = event.clientY - active.y;
      if (Math.hypot(dx, dy) > 16) active.moved = true;
    }, { passive: true });

    body.addEventListener('pointerup', (event) => {
      if (!active) return;
      const current = active;
      active = null;
      const dx = event.clientX - current.x;
      const dy = event.clientY - current.y;
      const duration = performance.now() - current.startedAt;
      const message = messageFor(current.bubble);
      if (!message) return;

      // Swipe right to reply. Vertical movement remains native scrolling.
      if (dx > 72 && dx > Math.abs(dy) * 1.25) {
        if (typeof window.rimSetReply === 'function') {
          window.rimSetReply(message);
          feedback();
        }
        return;
      }

      // Two quick taps on the same message add/remove the default heart reaction.
      if (!current.moved && duration < 330 && Math.hypot(dx, dy) < 14) {
        const now = Date.now();
        if (lastTap.id === current.id && now - lastTap.at < 330) {
          lastTap = { id: null, at: 0 };
          if (typeof window.rimToggleReaction === 'function') {
            void window.rimToggleReaction(current.id, '❤️');
            feedback();
          }
        } else {
          lastTap = { id: current.id, at: now };
        }
      }
    }, { passive: true });

    body.addEventListener('pointercancel', () => { active = null; }, { passive: true });
    body.addEventListener('contextmenu', () => { active = null; }, { passive: true });
  }

  function installAccessibilityLabels() {
    const labels = [
      ['attachMessage', 'إرفاق صورة أو فيديو أو ملف'],
      ['voiceRecord', 'تسجيل رسالة صوتية'],
      ['sendMessage', 'إرسال الرسالة'],
      ['backChats', 'العودة إلى قائمة المحادثات'],
      ['chatPrivacy', 'إعدادات المحادثة'],
      ['chatDetails', 'أعضاء المحادثة']
    ];
    labels.forEach(([id, label]) => {
      const node = $(id);
      if (node) node.setAttribute('aria-label', label);
    });
  }

  function init() {
    installComposeButton();
    installGroupButton();
    installHeaderIcons();
    installEmojiPicker();
    installComposerState();
    installScrollButton();
    installComposer();
    installMessageEnhancements();
    installTouchGestures();
    installAccessibilityLabels();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();