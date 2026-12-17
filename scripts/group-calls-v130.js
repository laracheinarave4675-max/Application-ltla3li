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
    if (document.getElementById('rimGroupCallStylesV130')) return;
    const style = document.createElement('style');
    style.id = 'rimGroupCallStylesV130';
    style.textContent = [
      '#rimGroupCallBannerV130{display:none;align-items:center;gap:9px;flex-wrap:wrap;padding:9px 12px;margin:6px 0;border:1px solid rgba(16,185,129,.35);border-radius:13px;background:rgba(16,185,129,.08);color:inherit;font-size:13px}',
      '#rimGroupCallBannerV130 button{border:0;border-radius:10px;padding:7px 12px;background:#059669;color:#fff;font:inherit;font-weight:700}',
      '#rimGroupCallDialogV130{width:min(780px,calc(100vw - 20px));max-width:calc(100vw - 20px);max-height:88dvh;border:1px solid rgba(120,130,150,.25);border-radius:20px;padding:0;background:var(--card,#fff);color:var(--text,#111827);box-shadow:0 24px 80px rgba(0,0,0,.35)}',
      '#rimGroupCallDialogV130::backdrop{background:rgba(5,12,24,.72);backdrop-filter:blur(5px)}',
      '#rimGroupCallDialogV130 .rim-gc-head{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:15px 17px;border-bottom:1px solid rgba(120,130,150,.2)}',
      '#rimGroupCallDialogV130 .rim-gc-head b{font-size:17px}',
      '#rimGroupCallDialogV130 .rim-gc-head small{display:block;opacity:.7;margin-top:3px}',
      '#rimGroupCallDialogV130 .rim-gc-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr));gap:10px;padding:14px;overflow:auto;max-height:58dvh}',
      '#rimGroupCallDialogV130 .rim-gc-tile{position:relative;min-height:145px;border-radius:15px;background:rgba(100,116,139,.13);overflow:hidden;display:flex;align-items:center;justify-content:center}',
      '#rimGroupCallDialogV130 .rim-gc-tile video{width:100%;height:100%;min-height:145px;object-fit:cover;background:#101827}',
      '#rimGroupCallDialogV130 .rim-gc-avatar{width:62px;height:62px;border-radius:50%;display:grid;place-items:center;background:rgba(100,116,139,.35);font-size:25px;font-weight:700}',
      '#rimGroupCallDialogV130 .rim-gc-name{position:absolute;bottom:0;right:0;left:0;padding:8px 9px;background:linear-gradient(transparent,rgba(0,0,0,.72));color:#fff;font-size:12px;text-align:right}',
      '#rimGroupCallDialogV130 .rim-gc-audio{position:absolute;width:1px;height:1px;opacity:0;pointer-events:none}',
      '#rimGroupCallDialogV130 .rim-gc-controls{display:flex;gap:8px;justify-content:center;flex-wrap:wrap;padding:13px 14px 16px;border-top:1px solid rgba(120,130,150,.2)}',
      '#rimGroupCallDialogV130 .rim-gc-controls button{border:0;border-radius:12px;padding:10px 13px;font:inherit;font-weight:700;background:rgba(100,116,139,.17);color:inherit}',
      '#rimGroupCallDialogV130 .rim-gc-controls button.danger{background:#dc2626;color:#fff}',
      '#rimGroupCallDialogV130 .rim-gc-controls button.primary{background:#059669;color:#fff}',
      '#rimGroupCallDialogV130 .rim-gc-status{padding:0 16px 10px;text-align:center;font-size:12px;opacity:.75}',
      '@media(max-width:480px){#rimGroupCallDialogV130 .rim-gc-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:7px;padding:9px}#rimGroupCallDialogV130 .rim-gc-tile{min-height:125px}#rimGroupCallDialogV130 .rim-gc-tile video{min-height:125px}}'
    ].join('');
    document.head.append(style);
  }

  function ensureDialog() {
    let dialog = document.getElementById('rimGroupCallDialogV130');
    if (dialog) return dialog;
    dialog = document.createElement('dialog');
    dialog.id = 'rimGroupCallDialogV130';
    dialog.innerHTML = [
      '<div class="rim-gc-head"><div><b id="rimGroupCallTitleV130">مكالمة جماعية</b><small id="rimGroupCallModeV130">صوت</small></div><b id="rimGroupCallCountV130">1 مشارك</b></div>',
      '<div id="rimGroupCallGridV130" class="rim-gc-grid"></div>',
      '<div id="rimGroupCallStatusV130" class="rim-gc-status">جارٍ الاتصال…</div>',
      '<div class="rim-gc-controls">',
      '<button id="rimGroupCallMuteV130" type="button">كتم الميكروفون</button>',
      '<button id="rimGroupCallCameraV130" type="button">إيقاف الكاميرا</button>',
      '<button id="rimGroupCallLeaveV130" class="danger" type="button">مغادرة المكالمة</button>',
      '<button id="rimGroupCallEndV130" class="danger" type="button" hidden>إنهاء المكالمة للجميع</button>',
      '</div>'
    ].join('');
    document.body.append(dialog);
    dialog.addEventListener('cancel', event => {
      event.preventDefault();
      void leaveGroupCall(false);
    });
    dialog.querySelector('#rimGroupCallMuteV130').addEventListener('click', toggleMute);
    dialog.querySelector('#rimGroupCallCameraV130').addEventListener('click', toggleCamera);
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
    tools.insertAdjacentElement('afterend', banner);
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
    if (!call || !user || callContext) {
      banner.style.display = 'none';
      return;
    }
    const count = call.participants.length;
    const kind = call.type === 'video' ? 'فيديو' : 'صوتية';
    const text = document.getElementById('rimGroupCallBannerTextV130');
    const join = document.getElementById('rimGroupCallJoinV130');
    if (text) text.textContent = 'مكالمة جماعية ' + kind + ' جارية · ' + count + '/' + MAX_PARTICIPANTS + ' مشاركين';
    if (join) join.textContent = 'انضمام';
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
      video.muted = !!isLocal;
      tile.append(video);
      if (isLocal && ctx.localStream) video.srcObject = ctx.localStream;
    } else if (!isLocal) {
      const audio = document.createElement('audio');
      audio.autoplay = true;
      audio.playsInline = true;
      audio.className = 'rim-gc-audio';
      tile.append(audio);
    }
    const label = document.createElement('div');
    label.className = 'rim-gc-name';
    label.textContent = isLocal ? 'أنت' : (name || 'عضو اطلعلي');
    tile.append(label);
    grid.append(tile);
    return tile;
  }

  function renderParticipants() {
    const ctx = callContext;
    if (!ctx) return;
    const participants = participantsForCall(ctx.callId);
    const count = document.getElementById('rimGroupCallCountV130');
    if (count) count.textContent = participants.length + ' مشاركين';
    const title = document.getElementById('rimGroupCallTitleV130');
    if (title) title.textContent = 'مكالمة جماعية';
    const endButton = document.getElementById('rimGroupCallEndV130');
    if (endButton) endButton.hidden = ctx.startedBy !== currentUser()?.id;
    createTile(ctx.user.id, 'أنت', true);
    participants.forEach(participant => {
      if (participant.user_id === ctx.user.id) return;
      createTile(participant.user_id, participant.display_name || 'عضو اطلعلي', false);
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
      camera_on: !!videoTrack && videoTrack.enabled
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
    if (button) button.textContent = track.enabled ? 'كتم الميكروفون' : 'تشغيل الميكروفون';
    await refreshPresence();
  }

  async function toggleCamera() {
    const ctx = callContext;
    if (!ctx || ctx.type !== 'video') return;
    const track = ctx.localStream.getVideoTracks()[0];
    if (!track) return;
    track.enabled = !track.enabled;
    const button = document.getElementById('rimGroupCallCameraV130');
    if (button) button.textContent = track.enabled ? 'إيقاف الكاميرا' : 'تشغيل الكاميرا';
    await refreshPresence();
  }

  async function leaveGroupCall(endForEveryone, sendLeave = true) {
    const ctx = callContext;
    if (!ctx || ctx.stopping) return;
    ctx.stopping = true;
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
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        video: type === 'video' ? { facingMode: 'user' } : false
      });
    } catch (error) {
      notify(/permission|notallowed/i.test(error?.name || '')
        ? 'اسمح للمتصفح باستخدام الميكروفون والكاميرا ثم أعد المحاولة.'
        : 'تعذر تشغيل الميكروفون أو الكاميرا: ' + (error?.message || 'تحقق من الأذونات.'));
      return;
    }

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
      stopping: false
    };
    callContext = ctx;

    const dialog = ensureDialog();
    document.getElementById('rimGroupCallModeV130').textContent = type === 'video' ? 'مكالمة فيديو جماعية' : 'مكالمة صوتية جماعية';
    document.getElementById('rimGroupCallGridV130').replaceChildren();
    document.getElementById('rimGroupCallCameraV130').hidden = type !== 'video';
    document.getElementById('rimGroupCallCameraV130').textContent = 'إيقاف الكاميرا';
    document.getElementById('rimGroupCallMuteV130').textContent = 'كتم الميكروفون';
    callStatus('جارٍ الانضمام إلى المكالمة الجماعية…');
    if (!dialog.open) dialog.showModal();
    createTile(user.id, 'أنت', true);

    try {
      const tracked = await roomChannel.track(presencePayload());
      if (tracked && tracked !== 'ok') throw new Error('تعذر تسجيل حضورك في المكالمة');
      await sendSignal('participant-joined', null, {});
      for (const participant of existingParticipants) {
        if (participant.user_id !== user.id && user.id.localeCompare(participant.user_id) < 0) {
          await createOffer(participant.user_id);
        }
      }
      renderParticipants();
      callStatus(existingCall ? 'انضممت إلى المكالمة · ' + participantsForCall(callId).length + ' مشاركين' : 'بدأت المكالمة الجماعية · بانتظار انضمام الأعضاء');
    } catch (error) {
      console.error('[group-call] start failed', error);
      await leaveGroupCall(false, false);
      notify('تعذر بدء المكالمة الجماعية: ' + (error?.message || 'تحقق من الاتصال.'));
    }
  }

  window.rimStartGroupCallV130 = startGroupCall;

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