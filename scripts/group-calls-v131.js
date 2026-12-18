(function () {
  'use strict';

  const sb = window.rimSupabase;
  if (!sb) return;

  const MAX_PARTICIPANTS = 4;
  const TOPIC_PREFIX = 'rim-group-call:';
  const CLIENT_KEY = makeId();
  let roomChannel = null;
  let roomConversationId = null;
  let roomReady = false;
  let roomPromise = null;
  let lastCheckedConversationId = null;
  let callContext = null;
  let banner = null;
  let pollTimer = null;
  let bannerCallId = null;
  let durationTimer = null;
  let qualityTimer = null;

  function makeId() {
    try { return crypto.randomUUID(); } catch (_) {
      const bytes = new Uint8Array(16);
      crypto.getRandomValues(bytes);
      return Array.from(bytes, value => value.toString(16).padStart(2, '0')).join('');
    }
  }

  function currentUser() {
    try { return window.rimGetCurrentUser?.() || null; } catch (_) { return null; }
  }

  function notify(message) {
    const toast = document.getElementById('toast');
    if (toast) {
      toast.textContent = message;
      toast.style.display = 'block';
      clearTimeout(toast._rimGroupCallTimer);
      toast._rimGroupCallTimer = setTimeout(() => { toast.style.display = 'none'; }, 3800);
    } else {
      console.info('[group-call]', message);
    }
  }

  function activeConversationId() {
    return window.rimActiveConversationId || null;
  }

  function messagesScreenIsActive() {
    return !!document.querySelector('#messages.active');
  }

  function addStyles() {
    if (document.getElementById('rimGroupCallStylesV131')) return;
    const style = document.createElement('style');
    style.id = 'rimGroupCallStylesV131';
    style.textContent = [
      '#rimGroupCallBannerV130{display:none;align-items:center;gap:10px;flex-wrap:wrap;padding:10px 12px;margin:7px 0;border:1px solid rgba(16,185,129,.35);border-radius:14px;background:rgba(16,185,129,.09);color:inherit;font-size:13px}',
      '#rimGroupCallBannerV130 button{border:0;border-radius:999px;padding:8px 17px;background:#128c7e;color:#fff;font:inherit;font-weight:800}',
      '#rimGroupCallDialogV130{position:fixed;inset:0;margin:0;width:100vw;height:100dvh;max-width:none;max-height:none;border:0;border-radius:0;padding:0;background:#0b141a;color:#f5f7fa;box-shadow:none;overflow:hidden}',
      '#rimGroupCallDialogV130::backdrop{background:#071015}',
      '#rimGroupCallDialogV130 .rim-gc-shell{display:flex;flex-direction:column;width:100%;height:100%;min-height:0;padding:env(safe-area-inset-top) 0 env(safe-area-inset-bottom);background:radial-gradient(ellipse at 50% 25%,#21343c 0,#0b141a 62%)}',
      '#rimGroupCallDialogV130 .rim-gc-head{display:grid;grid-template-columns:42px 1fr auto;align-items:center;gap:12px;padding:13px 16px 10px}',
      '#rimGroupCallDialogV130 .rim-gc-head button{width:40px;height:40px;border:0;border-radius:50%;background:#26353d;color:#eef6f7;font-size:21px}',
      '#rimGroupCallDialogV130 .rim-gc-title{text-align:center;min-width:0}',
      '#rimGroupCallDialogV130 .rim-gc-title b{display:block;font-size:16px;font-weight:800}',
      '#rimGroupCallDialogV130 .rim-gc-title small{display:block;margin-top:4px;color:#b8c5c9;font-size:12px}',
      '#rimGroupCallDialogV130 .rim-gc-count{font-size:12px;color:#c7d2d7;white-space:nowrap}',
      '#rimGroupCallDialogV130 .rim-gc-time{height:20px;text-align:center;color:#aab8bf;font-size:12px;font-variant-numeric:tabular-nums}',
      '#rimGroupCallDialogV130 .rim-gc-grid{flex:1;min-height:0;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));grid-auto-rows:minmax(0,1fr);align-content:center;gap:11px;padding:13px 14px;overflow:auto}',
      '#rimGroupCallDialogV130 .rim-gc-tile{position:relative;min-height:125px;max-height:340px;aspect-ratio:1.04;border-radius:19px;background:linear-gradient(145deg,#263943,#17242c);overflow:hidden;display:flex;align-items:center;justify-content:center;border:1px solid rgba(255,255,255,.07)}',
      '#rimGroupCallDialogV130 .rim-gc-tile video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;background:#101b22}',
      '#rimGroupCallDialogV130 .rim-gc-avatar{width:76px;height:76px;border-radius:50%;display:grid;place-items:center;background:linear-gradient(145deg,#647b83,#31464f);color:#fff;font-size:30px;font-weight:800;box-shadow:0 6px 24px #0004}',
      '#rimGroupCallDialogV130 .rim-gc-name{position:absolute;bottom:0;right:0;left:0;padding:25px 10px 10px;background:linear-gradient(transparent,rgba(0,0,0,.7));color:#fff;font-size:13px;text-align:right;font-weight:700;z-index:2}',
      '#rimGroupCallDialogV130 .rim-gc-audio{position:absolute;width:1px;height:1px;opacity:0;pointer-events:none}',
      '#rimGroupCallDialogV130 .rim-gc-hand{position:absolute;top:10px;left:10px;z-index:3;padding:6px 8px;border-radius:999px;background:#e6ad3d;color:#18212a;font-size:17px}',
      '#rimGroupCallDialogV130 .rim-gc-reaction-pop{position:absolute;z-index:4;top:50%;left:50%;transform:translate(-50%,-55%);font-size:54px;filter:drop-shadow(0 5px 8px #0008);animation:rimGcPopV131 1.8s ease both;pointer-events:none}',
      '@keyframes rimGcPopV131{0%{opacity:0;transform:translate(-50%,-20%) scale(.55)}18%{opacity:1;transform:translate(-50%,-55%) scale(1.12)}75%{opacity:1}100%{opacity:0;transform:translate(-50%,-115%) scale(.94)}}',
      '#rimGroupCallDialogV130 .rim-gc-status{padding:0 16px 7px;text-align:center;color:#aebdc3;font-size:12px;min-height:22px}',
      '#rimGroupCallDialogV130 .rim-gc-reactions{display:flex;justify-content:center;gap:9px;padding:6px 12px 10px}',
      '#rimGroupCallDialogV130 .rim-gc-reactions button{width:43px;height:43px;border:1px solid rgba(255,255,255,.09);border-radius:50%;background:#1d2b32;color:#fff;font-size:22px}',
      '#rimGroupCallDialogV130 .rim-gc-controls{display:flex;align-items:center;justify-content:center;gap:10px;flex-wrap:wrap;padding:10px 12px max(16px,env(safe-area-inset-bottom));background:rgba(6,14,19,.58);border-top:1px solid rgba(255,255,255,.07)}',
      '#rimGroupCallDialogV130 .rim-gc-controls button{min-width:55px;min-height:54px;padding:8px 11px;border:0;border-radius:17px;background:#283840;color:#f6fafb;font:inherit;font-size:12px;font-weight:700;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px}',
      '#rimGroupCallDialogV130 .rim-gc-controls button .rim-gc-icon{font-size:20px;line-height:1}',
      '#rimGroupCallDialogV130 .rim-gc-controls button.active{background:#e8c35a;color:#15232b}',
      '#rimGroupCallDialogV130 .rim-gc-controls button.danger{background:#d94b4b;color:#fff}',
      '#rimGroupCallDialogV130 .rim-gc-controls button.primary{background:#128c7e;color:#fff}',
      '#rimGroupCallDialogV130 button:focus-visible{outline:2px solid #61d9c5;outline-offset:3px}',
      '@media(min-width:700px){#rimGroupCallDialogV130 .rim-gc-shell{max-width:980px;margin:0 auto;border-left:1px solid #ffffff0d;border-right:1px solid #ffffff0d}#rimGroupCallDialogV130 .rim-gc-grid{grid-template-columns:repeat(2,minmax(0,1fr));padding:20px 28px;gap:16px}#rimGroupCallDialogV130 .rim-gc-tile{min-height:220px}#rimGroupCallDialogV130 .rim-gc-controls button{min-width:76px;min-height:62px}}',
      '@media(max-width:390px){#rimGroupCallDialogV130 .rim-gc-grid{gap:7px;padding:8px}#rimGroupCallDialogV130 .rim-gc-tile{min-height:112px;border-radius:14px}#rimGroupCallDialogV130 .rim-gc-avatar{width:62px;height:62px;font-size:25px}#rimGroupCallDialogV130 .rim-gc-controls{gap:6px}#rimGroupCallDialogV130 .rim-gc-controls button{min-width:48px;min-height:50px;padding:6px 7px;font-size:10px}}'
    ].join('');
    document.head.append(style);
  }

  function ensureDialog() {
    let dialog = document.getElementById('rimGroupCallDialogV130');
    if (dialog) return dialog;
    dialog = document.createElement('dialog');
    dialog.id = 'rimGroupCallDialogV130';
    dialog.dataset.rimImmersive = 'true';
    dialog.innerHTML = [
      '<div class="rim-gc-shell">',
      '<div class="rim-gc-head">',
      '<button id="rimGroupCallMinimizeV131" type="button" aria-label="تصغير المكالمة" title="العودة إلى المحادثة">⌄</button>',
      '<div class="rim-gc-title"><b id="rimGroupCallTitleV130">مكالمة جماعية</b><small id="rimGroupCallModeV130">اتصال مشفّر بين أعضاء المجموعة</small></div>',
      '<b id="rimGroupCallCountV130" class="rim-gc-count">1 مشارك</b>',
      '</div>',
      '<div id="rimGroupCallDurationV131" class="rim-gc-time">00:00</div>',
      '<div id="rimGroupCallGridV130" class="rim-gc-grid"></div>',
      '<div id="rimGroupCallStatusV130" class="rim-gc-status">جارٍ الاتصال…</div>',
      '<small id="rimGroupCallQualityV132" class="rim-gc-status">جارٍ قياس جودة الاتصال…</small>',
      '<div class="rim-gc-reactions" aria-label="تفاعلات المكالمة">',
      '<button type="button" class="rim-gc-reaction" data-emoji="👍" aria-label="إعجاب">👍</button>',
      '<button type="button" class="rim-gc-reaction" data-emoji="❤️" aria-label="حب">❤️</button>',
      '<button type="button" class="rim-gc-reaction" data-emoji="😂" aria-label="ضحك">😂</button>',
      '<button type="button" class="rim-gc-reaction" data-emoji="😮" aria-label="دهشة">😮</button>',
      '<button type="button" class="rim-gc-reaction" data-emoji="😢" aria-label="حزن">😢</button>',
      '<button type="button" class="rim-gc-reaction" data-emoji="👏" aria-label="تصفيق">👏</button>',
      '</div>',
      '<div class="rim-gc-controls">',
      '<button id="rimGroupCallMuteV130" type="button"><span class="rim-gc-icon">🎙</span><span>كتم الصوت</span></button>',
      '<button id="rimGroupCallCameraV130" type="button"><span class="rim-gc-icon">📷</span><span>إيقاف الكاميرا</span></button>',
      '<button id="rimGroupCallSpeakerV131" type="button"><span class="rim-gc-icon">🔊</span><span>كتم الصوت الوارد</span></button>',
      '<button id="rimGroupCallFlipV131" type="button" hidden><span class="rim-gc-icon">🔄</span><span>قلب الكاميرا</span></button>',
      '<button id="rimGroupCallHandV131" type="button"><span class="rim-gc-icon">✋</span><span>رفع اليد</span></button>',
      '<button id="rimGroupCallLeaveV130" class="danger" type="button"><span class="rim-gc-icon">📞</span><span>مغادرة</span></button>',
      '<button id="rimGroupCallEndV130" class="danger" type="button" hidden><span class="rim-gc-icon">⏹</span><span>إنهاء للجميع</span></button>',
      '</div></div>'
    ].join('');
    document.body.append(dialog);
    dialog.addEventListener('cancel', event => {
      event.preventDefault();
      dialog.close();
      updateBanner();
    });
    dialog.addEventListener('close', updateBanner);
    dialog.querySelector('#rimGroupCallMinimizeV131').addEventListener('click', () => {
      dialog.close();
      updateBanner();
    });
    dialog.querySelector('#rimGroupCallMuteV130').addEventListener('click', toggleMute);
    dialog.querySelector('#rimGroupCallCameraV130').addEventListener('click', toggleCamera);
    dialog.querySelector('#rimGroupCallSpeakerV131').addEventListener('click', toggleSpeaker);
    dialog.querySelector('#rimGroupCallFlipV131').addEventListener('click', () => void flipCamera());
    dialog.querySelector('#rimGroupCallHandV131').addEventListener('click', () => void toggleHand());
    dialog.querySelectorAll('.rim-gc-reaction').forEach(button => {
      button.addEventListener('click', () => void sendReaction(button.dataset.emoji || '👍'));
    });
    dialog.querySelector('#rimGroupCallLeaveV130').addEventListener('click', () => void leaveGroupCall(false));
    dialog.querySelector('#rimGroupCallEndV130').addEventListener('click', () => void leaveGroupCall(true));
    return dialog;
  }

  function ensureBanner() {
    if (banner?.isConnected) return banner;
    const tools = document.querySelector('#messages .rim-chat-tools');
    if (!tools) return null;
    banner = document.createElement('div');
    banner.id = 'rimGroupCallBannerV130';
    banner.setAttribute('role', 'status');
    const label = document.createElement('span');
    label.id = 'rimGroupCallBannerTextV130';
    label.style.flex = '1';
    const join = document.createElement('button');
    join.id = 'rimGroupCallJoinV130';
    join.type = 'button';
    join.textContent = 'انضمام';
    join.addEventListener('click', () => {
      const call = getActiveRoomCall();
      if (call) void startGroupCall(call.type);
    });
    banner.append(label, join);
    (tools.closest('.rim-chat-header') || tools).insertAdjacentElement('afterend', banner);
    return banner;
  }

  function presenceEntries() {
    if (!roomChannel) return [];
    const state = roomChannel.presenceState?.() || {};
    return Object.values(state).flat().filter(Boolean);
  }

  function getActiveRoomCall() {
    const calls = new Map();
    for (const entry of presenceEntries()) {
      if (!entry.call_id || !entry.call_type || !entry.user_id) continue;
      if (!calls.has(entry.call_id)) {
        calls.set(entry.call_id, {
          callId: entry.call_id,
          type: entry.call_type,
          startedBy: entry.started_by || entry.user_id,
          startedAt: entry.started_at || '',
          participants: []
        });
      }
      calls.get(entry.call_id).participants.push(entry);
    }
    const values = [...calls.values()].sort((a, b) => String(a.startedAt).localeCompare(String(b.startedAt)));
    const call = values[0] || null;
    if (call) {
      const byUser = new Map();
      call.participants.forEach(item => {
        if (!byUser.has(item.user_id)) byUser.set(item.user_id, item);
      });
      call.participants = [...byUser.values()];
    }
    return call;
  }

  function updateBanner() {
    ensureBanner();
    if (!banner) return;
    const call = getActiveRoomCall();
    const user = currentUser();
    if (!call || !user) {
      banner.style.display = 'none';
      if (bannerCallId) {
        bannerCallId = null;
        if (!callContext) {
          try { window.rimCallToneV131?.stop(); } catch (_) {}
        }
      }
      return;
    }
    const kind = call.type === 'video' ? 'فيديو' : 'صوتية';
    const text = document.getElementById('rimGroupCallBannerTextV130');
    const join = document.getElementById('rimGroupCallJoinV130');
    const alreadyHere = call.participants.some(item => item.user_id === user.id);
    if (callContext) {
      if (text) text.textContent = 'أنت داخل المكالمة الجماعية · اضغط للعودة';
      if (join) join.textContent = 'عودة';
    } else {
      if (text) text.textContent = 'مكالمة جماعية ' + kind + ' جارية · ' + call.participants.length + '/' + MAX_PARTICIPANTS + ' مشاركين';
      if (join) join.textContent = 'انضمام';
      if (!alreadyHere && bannerCallId !== call.callId) {
        bannerCallId = call.callId;
        try { window.rimCallToneV131?.start('incoming'); } catch (_) {}
      }
    }
    banner.style.display = 'flex';
  }

  async function subscribeRoom(conversationId) {
    const user = currentUser();
    if (!user?.id || !conversationId) throw new Error('سجّل الدخول وافتح مجموعة أولاً');
    if (roomChannel && roomConversationId === conversationId && roomReady) return roomChannel;
    if (roomPromise && roomConversationId === conversationId) return roomPromise;

    if (roomChannel) {
      const old = roomChannel;
      roomChannel = null;
      roomReady = false;
      roomConversationId = null;
      try { await sb.removeChannel(old); } catch (_) {}
    }

    roomConversationId = conversationId;
    const channel = sb.channel(TOPIC_PREFIX + conversationId, {
      config: {
        private: true,
        presence: { key: user.id + ':' + CLIENT_KEY },
        broadcast: { self: false }
      }
    });
    roomChannel = channel;
    channel
      .on('presence', { event: 'sync' }, () => {
        handlePresenceSync();
      })
      .on('presence', { event: 'join' }, () => {
        handlePresenceSync();
      })
      .on('presence', { event: 'leave' }, () => {
        handlePresenceSync();
      })
      .on('broadcast', { event: 'signal' }, message => {
        void handleSignal(message?.payload || {});
      });

    roomPromise = new Promise((resolve, reject) => {
      let settled = false;
      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        reject(new Error('انتهت مهلة تفعيل قناة المكالمة الجماعية'));
      }, 10000);
      channel.subscribe(status => {
        if (roomChannel !== channel) return;
        if (status === 'SUBSCRIBED' && !settled) {
          settled = true;
          clearTimeout(timer);
          roomReady = true;
          resolve(channel);
          updateBanner();
        } else if (['CHANNEL_ERROR', 'TIMED_OUT', 'CLOSED'].includes(status) && !settled) {
          settled = true;
          clearTimeout(timer);
          reject(new Error('تعذر فتح قناة المجموعة؛ تحقق من صلاحيات Realtime'));
        }
      });
    }).finally(() => {
      roomPromise = null;
    });
    return roomPromise;
  }

  async function syncActiveConversation(force) {
    if (callContext) return;
    if (!messagesScreenIsActive()) {
      if (roomChannel && !callContext) {
        const old = roomChannel;
        roomChannel = null;
        roomConversationId = null;
        roomReady = false;
        lastCheckedConversationId = null;
        try { await sb.removeChannel(old); } catch (_) {}
      }
      return;
    }
    const id = activeConversationId();
    if (!id || (roomChannel && roomConversationId === id && roomReady)) return;
    if (!force && !roomChannel && lastCheckedConversationId === id) return;
    if (!force && roomPromise && roomConversationId === id) return;
    try {
      const result = await sb.from('conversations').select('id,is_group').eq('id', id).maybeSingle();
      if (result.error || !result.data?.is_group) {
        lastCheckedConversationId = id;
        if (roomChannel && !callContext) {
          const old = roomChannel;
          roomChannel = null;
          roomConversationId = null;
          roomReady = false;
          lastCheckedConversationId = null;
          try { await sb.removeChannel(old); } catch (_) {}
        }
        return;
      }
      await subscribeRoom(id);
    } catch (error) {
      console.warn('[group-call] room subscription failed', error?.message || error);
    }
  }

  function participantsForCall(callId) {
    return presenceEntries().filter(entry => entry.call_id === callId && entry.user_id);
  }

  function participantForUser(userId, callId) {
    return participantsForCall(callId).find(entry => entry.user_id === userId) || null;
  }

  function participantName(userId) {
    const participant = participantForUser(userId, callContext?.callId);
    return participant?.display_name || 'عضو اطلعلي';
  }

  function callStatus(message) {
    const element = document.getElementById('rimGroupCallStatusV130');
    if (element) element.textContent = message;
  }

  function safeId(value) {
    return String(value || '').replace(/[^a-zA-Z0-9_-]/g, '');
  }

  function createTile(userId, name, isLocal) {
    const ctx = callContext;
    if (!ctx) return null;
    const tileId = 'rimGroupCallTileV130-' + safeId(userId);
    let tile = document.getElementById(tileId);
    if (tile) return tile;
    const grid = document.getElementById('rimGroupCallGridV130');
    if (!grid) return null;
    tile = document.createElement('div');
    tile.className = 'rim-gc-tile';
    tile.id = tileId;
    const avatar = document.createElement('div');
    avatar.className = 'rim-gc-avatar';
    avatar.textContent = (name || (isLocal ? 'أنت' : 'ر')).trim().slice(0, 1) || 'ر';
    tile.append(avatar);
    if (ctx.type === 'video') {
      const video = document.createElement('video');
      video.autoplay = true;
      video.playsInline = true;
      video.muted = !!isLocal || !!ctx.speakerMuted;
      video.volume = 0.9;
      tile.append(video);
      if (isLocal && ctx.localStream) video.srcObject = ctx.localStream;
    } else if (!isLocal) {
      const audio = document.createElement('audio');
      audio.autoplay = true;
      audio.playsInline = true;
      audio.muted = !!ctx.speakerMuted;
      audio.volume = 0.9;
      audio.className = 'rim-gc-audio';
      tile.append(audio);
    }
    const hand = document.createElement('span');
    hand.className = 'rim-gc-hand';
    hand.textContent = '✋';
    hand.hidden = true;
    const reaction = document.createElement('span');
    reaction.className = 'rim-gc-reaction-pop';
    reaction.hidden = true;
    tile.append(hand, reaction);
    const label = document.createElement('div');
    label.className = 'rim-gc-name';
    label.textContent = isLocal ? 'أنت' : (name || 'عضو اطلعلي');
    tile.append(label);
    grid.append(tile);
    return tile;
  }

  function syncTileCameraState(tile, cameraOn) {
    const video = tile?.querySelector('video');
    const avatar = tile?.querySelector('.rim-gc-avatar');
    if (!video) return;
    const tracks = video.srcObject?.getVideoTracks?.() || [];
    const visible = cameraOn !== false && tracks.some(track => track.readyState === 'live' && track.enabled);
    video.hidden = !visible;
    if (avatar) avatar.hidden = visible;
  }

  function renderParticipants() {
    const ctx = callContext;
    if (!ctx) return;
    const participants = participantsForCall(ctx.callId);
    const count = document.getElementById('rimGroupCallCountV130');
    if (count) count.textContent = participants.length + ' / ' + MAX_PARTICIPANTS;
    const title = document.getElementById('rimGroupCallTitleV130');
    if (title) title.textContent = 'مكالمة جماعية';
    const endButton = document.getElementById('rimGroupCallEndV130');
    if (endButton) endButton.hidden = ctx.startedBy !== currentUser()?.id;
    const flipButton = document.getElementById('rimGroupCallFlipV131');
    if (flipButton) flipButton.hidden = ctx.type !== 'video';
    const cameraButton = document.getElementById('rimGroupCallCameraV130');
    if (cameraButton) cameraButton.hidden = ctx.type !== 'video';
    const ownTile = createTile(ctx.user.id, 'أنت', true);
    if (ownTile) {
      const hand = ownTile.querySelector('.rim-gc-hand');
      if (hand) hand.hidden = !ctx.handRaised;
      syncTileCameraState(ownTile, !!ctx.localStream.getVideoTracks().some(track => track.enabled));
    }
    participants.forEach(participant => {
      if (participant.user_id === ctx.user.id) return;
      const tile = createTile(participant.user_id, participant.display_name || 'عضو اطلعلي', false);
      const hand = tile?.querySelector('.rim-gc-hand');
      if (hand) hand.hidden = !participant.hand_raised;
      syncTileCameraState(tile, participant.camera_on !== false);
    });
    for (const peerId of ctx.peers.keys()) {
      if (!participants.some(participant => participant.user_id === peerId)) closePeer(peerId);
    }
  }

  function handlePresenceSync() {
    updateBanner();
    if (!callContext) return;
    renderParticipants();
  }

  async function loadIceServers() {
    try {
      if (typeof window.rimLoadCallIceServersV130 === 'function') {
        const servers = await window.rimLoadCallIceServersV130();
        if (Array.isArray(servers) && servers.length) return servers;
      }
    } catch (error) {
      console.warn('[group-call] TURN credentials unavailable; use STUN', error?.message || error);
    }
    return [
      { urls: 'stun:stun.cloudflare.com:3478' },
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' }
    ];
  }

  async function ensurePeer(remoteId) {
    const ctx = callContext;
    if (!ctx || !remoteId || remoteId === ctx.user.id) throw new Error('طرف الاتصال غير صالح');
    if (ctx.peers.has(remoteId)) return ctx.peers.get(remoteId);
    if (ctx.peerPromises.has(remoteId)) return ctx.peerPromises.get(remoteId);

    const promise = (async () => {
      const iceServers = await loadIceServers();
      if (callContext !== ctx) throw new Error('انتهت المكالمة');
      const pc = new RTCPeerConnection({ iceServers, iceCandidatePoolSize: 2 });
      const entry = { pc, queuedCandidates: [], offered: false, stream: new MediaStream() };
      ctx.peers.set(remoteId, entry);
      ctx.localStream.getTracks().forEach(track => pc.addTrack(track, ctx.localStream));
      await window.rimConfigureCallSendersV132?.(pc,{videoMaxBitrate:250000,maxFramerate:24});

      pc.onicecandidate = event => {
        if (!event.candidate || callContext !== ctx) return;
        void sendSignal('candidate', remoteId, { candidate: event.candidate.toJSON() });
      };

      pc.ontrack = async event => {
        const stream = event.streams?.[0];
        if (stream) entry.stream = stream;
        else if (!entry.stream.getTracks().some(track => track.id === event.track.id)) entry.stream.addTrack(event.track);
        const participant = participantForUser(remoteId, ctx.callId);
        const tile = createTile(remoteId, participant?.display_name || 'عضو اطلعلي', false);
        if (!tile) return;
        if (ctx.type === 'video') {
          const video = tile.querySelector('video');
          if (video) {
            video.srcObject = entry.stream;
            syncTileCameraState(tile, participant?.camera_on !== false);
            try { await video.play(); } catch (error) { console.warn('[group-call] video autoplay blocked', error); }
          }
        } else {
          const audio = tile.querySelector('audio');
          if (audio) {
            audio.srcObject = entry.stream;
            try { await audio.play(); } catch (error) { console.warn('[group-call] audio autoplay blocked', error); }
          }
        }
      };

      pc.onconnectionstatechange = () => {
        if (callContext !== ctx) return;
        if (pc.connectionState === 'connected') {
          callStatus('متصل · ' + participantsForCall(ctx.callId).length + ' مشاركين');
        } else if (pc.connectionState === 'disconnected') {
          callStatus('الاتصال مع أحد المشاركين غير مستقر؛ نحاول استعادته…');
        } else if (pc.connectionState === 'failed') {
          callStatus('تعذر الاتصال بأحد المشاركين. قد تحتاج الشبكة إلى TURN فعال.');
          closePeer(remoteId);
        }
      };
      return entry;
    })();

    ctx.peerPromises.set(remoteId, promise);
    try { return await promise; }
    finally { ctx.peerPromises.delete(remoteId); }
  }

  async function sendSignal(kind, remoteId, extra) {
    const ctx = callContext;
    if (!ctx || !ctx.channel) return;
    const payload = Object.assign({
      kind,
      call_id: ctx.callId,
      conversation_id: ctx.conversationId,
      from: ctx.user.id,
      to: remoteId || null
    }, extra || {});
    const result = await ctx.channel.send({ type: 'broadcast', event: 'signal', payload });
    if (result && result !== 'ok') console.warn('[group-call] signaling delivery status', result);
  }

  async function createOffer(remoteId) {
    const ctx = callContext;
    if (!ctx || ctx.user.id.localeCompare(remoteId) >= 0) return;
    const entry = await ensurePeer(remoteId);
    if (entry.offered || entry.pc.signalingState !== 'stable') return;
    entry.offered = true;
    const offer = await entry.pc.createOffer();
    await entry.pc.setLocalDescription(offer);
    await sendSignal('offer', remoteId, { description: entry.pc.localDescription });
  }

  async function flushCandidates(entry) {
    if (!entry.pc.remoteDescription) return;
    const queued = entry.queuedCandidates.splice(0);
    for (const candidate of queued) {
      try { await entry.pc.addIceCandidate(new RTCIceCandidate(candidate)); }
      catch (error) { console.warn('[group-call] queued ICE candidate rejected', error?.message || error); }
    }
  }

  async function handleSignal(payload) {
    const ctx = callContext;
    const user = currentUser();
    if (!ctx || !user?.id || payload.call_id !== ctx.callId || payload.from === user.id) return;
    if (payload.to && payload.to !== user.id) return;
    try {
      if (payload.kind === 'reaction') {
        if (['👍','❤️','😂','😮','😢','👏'].includes(payload.emoji)) showReaction(payload.from, payload.emoji);
        return;
      }
      if (payload.kind === 'participant-joined') {
        if (user.id.localeCompare(payload.from) < 0) await createOffer(payload.from);
        return;
      }
      if (payload.kind === 'participant-left') {
        closePeer(payload.from);
        return;
      }
      if (payload.kind === 'call-ended') {
        await leaveGroupCall(false, false);
        notify('انتهت المكالمة الجماعية.');
        return;
      }
      if (payload.kind === 'offer') {
        const entry = await ensurePeer(payload.from);
        await entry.pc.setRemoteDescription(new RTCSessionDescription(payload.description));
        await flushCandidates(entry);
        const answer = await entry.pc.createAnswer();
        await entry.pc.setLocalDescription(answer);
        await sendSignal('answer', payload.from, { description: entry.pc.localDescription });
        return;
      }
      if (payload.kind === 'answer') {
        const entry = await ensurePeer(payload.from);
        if (entry.pc.signalingState === 'have-local-offer') {
          await entry.pc.setRemoteDescription(new RTCSessionDescription(payload.description));
          await flushCandidates(entry);
        }
        return;
      }
      if (payload.kind === 'candidate') {
        const entry = await ensurePeer(payload.from);
        if (entry.pc.remoteDescription) {
          try { await entry.pc.addIceCandidate(new RTCIceCandidate(payload.candidate)); }
          catch (error) { console.warn('[group-call] ICE candidate rejected', error?.message || error); }
        } else {
          entry.queuedCandidates.push(payload.candidate);
        }
      }
    } catch (error) {
      console.error('[group-call] signaling failed', error);
      callStatus('تعذر ربط أحد المشاركين؛ أعد المحاولة إذا استمرت المشكلة.');
    }
  }

  function closePeer(remoteId) {
    const ctx = callContext;
    if (!ctx) return;
    const entry = ctx.peers.get(remoteId);
    if (entry) {
      try { entry.pc.ontrack = null; entry.pc.onicecandidate = null; entry.pc.close(); } catch (_) {}
      ctx.peers.delete(remoteId);
    }
    document.getElementById('rimGroupCallTileV130-' + safeId(remoteId))?.remove();
  }

  function presencePayload() {
    const ctx = callContext;
    if (!ctx) return null;
    const audioTrack = ctx.localStream.getAudioTracks()[0];
    const videoTrack = ctx.localStream.getVideoTracks()[0];
    return {
      user_id: ctx.user.id,
      display_name: ctx.profile.display_name || 'عضو اطلعلي',
      call_id: ctx.callId,
      call_type: ctx.type,
      started_by: ctx.startedBy,
      started_at: ctx.startedAt,
      muted: !audioTrack || !audioTrack.enabled,
      camera_on: !!videoTrack && videoTrack.enabled,
      hand_raised: !!ctx.handRaised
    };
  }

  async function refreshPresence() {
    const ctx = callContext;
    if (!ctx) return;
    try {
      await ctx.channel.track(presencePayload());
    } catch (error) {
      console.warn('[group-call] presence update failed', error?.message || error);
    }
    renderParticipants();
  }

  async function toggleMute() {
    const ctx = callContext;
    if (!ctx) return;
    const track = ctx.localStream.getAudioTracks()[0];
    if (!track) return;
    track.enabled = !track.enabled;
    const button = document.getElementById('rimGroupCallMuteV130');
    if (button) {
      button.classList.toggle('active', !track.enabled);
      button.querySelector('span:last-child').textContent = track.enabled ? 'كتم الميكروفون' : 'تشغيل الميكروفون';
    }
    await refreshPresence();
  }

  async function toggleCamera() {
    const ctx = callContext;
    if (!ctx || ctx.type !== 'video') return;
    const track = ctx.localStream.getVideoTracks()[0];
    if (!track) return;
    track.enabled = !track.enabled;
    const button = document.getElementById('rimGroupCallCameraV130');
    if (button) {
      button.classList.toggle('active', !track.enabled);
      button.querySelector('span:last-child').textContent = track.enabled ? 'إيقاف الكاميرا' : 'تشغيل الكاميرا';
    }
    await refreshPresence();
  }

  function setSpeakerMuted(value) {
    const ctx = callContext;
    if (!ctx) return;
    ctx.speakerMuted = !!value;
    document.querySelectorAll('#rimGroupCallGridV130 video').forEach(node => {
      if (node.closest('.rim-gc-tile')?.id !== 'rimGroupCallTileV130-' + safeId(ctx.user.id)) node.muted = ctx.speakerMuted;
      else node.muted = true;
    });
    document.querySelectorAll('#rimGroupCallGridV130 audio').forEach(node => {
      node.muted = ctx.speakerMuted;
      if (!ctx.speakerMuted) void node.play().catch(error => console.warn('[group-call] audio playback blocked', error));
    });
    document.querySelectorAll('#rimGroupCallGridV130 video').forEach(node => {
      if (node.closest('.rim-gc-tile')?.id !== 'rimGroupCallTileV130-' + safeId(ctx.user.id)) {
        node.muted = ctx.speakerMuted;
        if (!ctx.speakerMuted) void node.play().catch(error => console.warn('[group-call] video playback blocked', error));
      }
    });
    const button = document.getElementById('rimGroupCallSpeakerV131');
    if (button) {
      button.classList.toggle('active', ctx.speakerMuted);
      button.querySelector('span:last-child').textContent = ctx.speakerMuted ? 'تشغيل الصوت' : 'كتم الصوت الوارد';
    }
  }

  function toggleSpeaker() {
    const ctx = callContext;
    if (!ctx) return;
    setSpeakerMuted(!ctx.speakerMuted);
  }

  async function toggleHand() {
    const ctx = callContext;
    if (!ctx) return;
    ctx.handRaised = !ctx.handRaised;
    const button = document.getElementById('rimGroupCallHandV131');
    if (button) {
      button.classList.toggle('active', ctx.handRaised);
      button.querySelector('span:last-child').textContent = ctx.handRaised ? 'خفض اليد' : 'رفع اليد';
    }
    await refreshPresence();
  }

  function showReaction(userId, emoji) {
    const tile = document.getElementById('rimGroupCallTileV130-' + safeId(userId));
    const node = tile?.querySelector('.rim-gc-reaction-pop');
    if (!node) return;
    node.textContent = emoji;
    node.hidden = false;
    node.style.animation = 'none';
    void node.offsetWidth;
    node.style.animation = '';
    clearTimeout(node._rimReactionTimer);
    node._rimReactionTimer = setTimeout(() => { node.hidden = true; }, 1850);
  }

  async function sendReaction(emoji) {
    const ctx = callContext;
    const allowed = ['👍','❤️','😂','😮','😢','👏'];
    if (!ctx || !allowed.includes(emoji)) return;
    try { await sendSignal('reaction', null, { emoji }); showReaction(ctx.user.id, emoji); }
    catch (error) { notify('تعذر إرسال التفاعل.'); }
  }

  async function flipCamera() {
    const ctx = callContext;
    if (!ctx || ctx.type !== 'video') return;
    const oldTrack = ctx.localStream.getVideoTracks()[0];
    if (!oldTrack) return;
    const button = document.getElementById('rimGroupCallFlipV131');
    if (button) button.disabled = true;
    let nextStream = null;
    try {
      const currentFacing = oldTrack.getSettings?.().facingMode || 'user';
      const nextFacing = currentFacing === 'environment' ? 'user' : 'environment';
      nextStream = await navigator.mediaDevices.getUserMedia({ video: window.rimCallVideoConstraintsV132?.({facingMode:{ideal:nextFacing}}) || {facingMode:{ideal:nextFacing}}, audio: false });
      const nextTrack = nextStream.getVideoTracks()[0];
      if (!nextTrack) throw new Error('تعذر تشغيل الكاميرا الجديدة');
      for (const peer of ctx.peers.values()) {
        const sender = peer.pc.getSenders().find(item => item.track?.kind === 'video');
        if (sender) await sender.replaceTrack(nextTrack);
      }
      ctx.localStream.removeTrack(oldTrack);
      ctx.localStream.addTrack(nextTrack);
      oldTrack.stop();
      const localVideo = document.querySelector('#rimGroupCallTileV130-' + safeId(ctx.user.id) + ' video');
      if (localVideo) { localVideo.srcObject = ctx.localStream; localVideo.muted = true; try { await localVideo.play(); } catch (_) {} }
      await refreshPresence();
    } catch (error) {
      if (nextStream) nextStream.getTracks().forEach(track => track.stop());
      notify('تعذر قلب الكاميرا على هذا الجهاز.');
    } finally {
      if (button) button.disabled = false;
    }
  }

  function startGroupQualityMonitor(ctx) {
    if (qualityTimer) clearInterval(qualityTimer);
    const sample = async () => {
      if (callContext !== ctx) return;
      try {
        const reports = (await Promise.all([...ctx.peers.values()].map(entry =>
          window.rimReadPeerConnectionQualityV132?.(entry.pc)
        ))).filter(Boolean);
        const fps = reports.map(item => item.videoFps).filter(value => value != null);
        const worst = field => reports.length ? Math.max(...reports.map(item => item[field] || 0)) : null;
        window.rimGroupCallQualityV132 = {
          sampledAt: new Date().toISOString(),
          participantLinks: reports.length,
          links: reports,
          worstRttMs: worst('rttMs'),
          worstJitterMs: worst('audioJitterMs'),
          worstLossPct: worst('audioPacketLossPct'),
          minVideoFps: fps.length ? Math.min(...fps) : null
        };
        const panel = document.getElementById('rimGroupCallQualityV132');
        if (panel) {
          const q = window.rimGroupCallQualityV132;
          panel.textContent = reports.length
            ? 'RTT الأقصى ' + (q.worstRttMs ?? '—') + ' ms · تقطّع ' + (q.worstJitterMs ?? '—') +
              ' ms · فقد ' + (q.worstLossPct ?? '—') + '% · أقل FPS ' + (q.minVideoFps ?? '—')
            : 'بانتظار اتصال مشارك آخر لقياس الجودة';
        }
      } catch (error) {
        console.warn('[group-call] quality sample failed', error?.message || error);
      }
    };
    void sample();
    qualityTimer = setInterval(sample, 5000);
  }

  function startDurationClock(ctx) {
    if (durationTimer) clearInterval(durationTimer);
    const start = Date.parse(ctx.startedAt) || Date.now();
    const render = () => {
      const total = Math.max(0, Math.floor((Date.now() - start) / 1000));
      const mm = String(Math.floor(total / 60)).padStart(2, '0');
      const ss = String(total % 60).padStart(2, '0');
      const element = document.getElementById('rimGroupCallDurationV131');
      if (element) element.textContent = mm + ':' + ss;
    };
    render();
    durationTimer = setInterval(render, 1000);
  }

  async function leaveGroupCall(endForEveryone, sendLeave = true) {
    const ctx = callContext;
    if (!ctx || ctx.stopping) return;
    ctx.stopping = true;
    if (durationTimer) { clearInterval(durationTimer); durationTimer = null; }
    if (qualityTimer) { clearInterval(qualityTimer); qualityTimer = null; }
    try { window.rimCallToneV131?.stop(); } catch (_) {}
    if (sendLeave) {
      try {
        if (endForEveryone && ctx.startedBy === ctx.user.id) {
          await sendSignal('call-ended', null, {});
        } else {
          await sendSignal('participant-left', null, {});
        }
      } catch (error) {
        console.warn('[group-call] leave signal failed', error?.message || error);
      }
    }
    try { await ctx.channel.untrack(); } catch (_) {}
    for (const remoteId of [...ctx.peers.keys()]) closePeer(remoteId);
    ctx.localStream.getTracks().forEach(track => { try { track.stop(); } catch (_) {} });
    callContext = null;
    const dialog = document.getElementById('rimGroupCallDialogV130');
    if (dialog?.open) dialog.close();
    updateBanner();
    if (roomChannel && roomReady) {
      setTimeout(() => {
        if (!callContext) updateBanner();
      }, 250);
    }
  }

  async function startGroupCall(requestedType) {
    const user = currentUser();
    const conversationId = activeConversationId();
    try { window.rimCallToneV131?.unlock(); } catch (_) {}
    if (!user?.id || !conversationId) {
      notify('افتح محادثة المجموعة أولاً.');
      return;
    }
    if (callContext) {
      notify('أنت داخل مكالمة جماعية بالفعل.');
      const dialog = ensureDialog();
      if (!dialog.open) dialog.showModal();
      return;
    }
    await syncActiveConversation(true);
    if (!roomChannel || !roomReady || roomConversationId !== conversationId) {
      notify('قناة المجموعة غير جاهزة. أعد فتح المحادثة وحاول مرة أخرى.');
      return;
    }

    const existingCall = getActiveRoomCall();
    const type = existingCall?.type || requestedType;
    if (existingCall && existingCall.type !== requestedType) {
      notify(existingCall.type === 'video'
        ? 'توجد مكالمة فيديو جارية؛ استخدم زر الانضمام في إشعار المجموعة.'
        : 'توجد مكالمة صوتية جارية؛ استخدم زر الانضمام في إشعار المجموعة.');
      return;
    }
    const existingParticipants = existingCall ? existingCall.participants.slice() : [];
    const uniqueIds = new Set(existingParticipants.map(item => item.user_id));
    if (!uniqueIds.has(user.id) && uniqueIds.size >= MAX_PARTICIPANTS) {
      notify('وصلت المكالمة إلى الحد التجريبي: ' + MAX_PARTICIPANTS + ' مشاركين.');
      return;
    }

    let profile = { display_name: 'عضو اطلعلي' };
    try {
      const result = await sb.from('profiles').select('display_name').eq('id', user.id).maybeSingle();
      if (!result.error && result.data) profile = result.data;
    } catch (_) {}

    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 },
        video: type === 'video' ? (window.rimCallVideoConstraintsV132?.({facingMode:{ideal:'user'}}) || {facingMode:'user'}) : false
      });
    } catch (error) {
      notify(/permission|notallowed/i.test(error?.name || '')
        ? 'اسمح للمتصفح باستخدام الميكروفون والكاميرا ثم أعد المحاولة.'
        : 'تعذر تشغيل الميكروفون أو الكاميرا: ' + (error?.message || 'تحقق من الأذونات.'));
      return;
    }

    try { window.rimRecordCallAudioSettingsV131?.(stream,'group'); } catch (_) {}
    try { window.rimCallToneV131?.stop(); } catch (_) {}
    const callId = existingCall?.callId || makeId();
    const ctx = {
      user,
      profile,
      conversationId,
      callId,
      type,
      startedBy: existingCall?.startedBy || user.id,
      startedAt: existingCall?.startedAt || new Date().toISOString(),
      channel: roomChannel,
      localStream: stream,
      peers: new Map(),
      peerPromises: new Map(),
      speakerMuted: false,
      handRaised: false,
      stopping: false
    };
    callContext = ctx;

    const dialog = ensureDialog();
    startGroupQualityMonitor(ctx);
    document.getElementById('rimGroupCallModeV130').textContent = type === 'video' ? 'مكالمة فيديو جماعية' : 'مكالمة صوتية جماعية';
    document.getElementById('rimGroupCallGridV130').replaceChildren();
    document.getElementById('rimGroupCallCameraV130').hidden = type !== 'video';
    document.getElementById('rimGroupCallFlipV131').hidden = type !== 'video';
    document.getElementById('rimGroupCallCameraV130').querySelector('span:last-child').textContent = 'إيقاف الكاميرا';
    document.getElementById('rimGroupCallMuteV130').querySelector('span:last-child').textContent = 'كتم الميكروفون';
    document.getElementById('rimGroupCallSpeakerV131').classList.remove('active');
    document.getElementById('rimGroupCallHandV131').classList.remove('active');
    callStatus('جارٍ الانضمام إلى المكالمة الجماعية…');
    if (!dialog.open) dialog.showModal();
    startDurationClock(ctx);
    updateBanner();
    createTile(user.id, 'أنت', true);

    try {
      const tracked = await roomChannel.track(presencePayload());
      if (tracked && tracked !== 'ok') throw new Error('تعذر تسجيل حضورك في المكالمة');
      await sendSignal('participant-joined', null, {});
      if (!existingCall) {
        void sb.rpc('rim_notify_group_call_v131', { p_conversation_id: conversationId, p_call_type: type })
          .then(result => { if (result?.error) console.warn('[group-call] push invite dispatch failed', result.error.message); })
          .catch(error => console.warn('[group-call] push invite dispatch failed', error?.message || error));
      }
      for (const participant of existingParticipants) {
        if (participant.user_id !== user.id && user.id.localeCompare(participant.user_id) < 0) {
          await createOffer(participant.user_id);
        }
      }
      renderParticipants();
      callStatus(existingCall ? 'انضممت إلى المكالمة · ' + participantsForCall(callId).length + ' مشاركين' : 'بدأت المكالمة الجماعية · بانتظار انضمام الأعضاء');
      updateBanner();
    } catch (error) {
      console.error('[group-call] start failed', error);
      await leaveGroupCall(false, false);
      notify('تعذر بدء المكالمة الجماعية: ' + (error?.message || 'تحقق من الاتصال.'));
    }
  }

  window.rimStartGroupCallV130 = startGroupCall;
  window.rimStartGroupCallV131 = startGroupCall;

  addStyles();
  ensureDialog();

  // The group conversation page keeps a private presence listener while open.
  // Members already viewing the chat see the live call banner and can join it.
  pollTimer = setInterval(() => { void syncActiveConversation(false); }, 1400);
  window.addEventListener('pagehide', () => {
    if (callContext) void leaveGroupCall(false);
    else if (roomChannel) void sb.removeChannel(roomChannel);
  });

  // Presence sync and join/leave events refresh participant tiles; avoid a
  // document-wide MutationObserver so chat rendering does not cause extra work.
})();