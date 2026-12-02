(() => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const voiceButton = $('voiceRecord');
  if (!voiceButton || voiceButton.dataset.rimV61Ready === '1') return;
  const composer = voiceButton.closest('.rim-composer');
  if (!composer || !window.rimV61VoiceBridge) return;
  voiceButton.dataset.rimV61Ready = '1';
  voiceButton.type = 'button';
  voiceButton.title = 'اضغط مطولاً للتسجيل، اسحب لليسار للإلغاء';
  voiceButton.setAttribute('aria-label', 'اضغط مطولاً لتسجيل رسالة صوتية');

  let panel = $('rimVoicePanel');
  if (!panel) {
    panel = document.createElement('section');
    panel.id = 'rimVoicePanel';
    panel.className = 'rim-v61-voice-panel';
    panel.hidden = true;
    panel.setAttribute('aria-live', 'polite');
    panel.innerHTML =
      '<div class="rim-v61-voice-top"><span class="rim-v61-rec-dot" aria-hidden="true"></span><strong id="rimVoiceState">جارٍ فتح الميكروفون</strong><time id="rimVoiceTime">00:00</time></div>' +
      '<div class="rim-v61-wave" id="rimVoiceWave" aria-hidden="true"></div>' +
      '<div class="rim-v61-voice-hint" id="rimVoiceHint">اسحب لليسار للإلغاء · للأعلى للتثبيت</div>' +
      '<div class="rim-v61-voice-actions" id="rimVoiceActions" hidden><button type="button" class="rim-v61-voice-cancel" id="rimVoiceCancel">حذف التسجيل</button><button type="button" class="rim-v61-voice-send" id="rimVoiceSend">إرسال الصوت</button></div>';
    composer.parentElement.insertBefore(panel, composer);
  }

  const wave = $('rimVoiceWave');
  if (wave && !wave.children.length) {
    const heights = [9,15,23,13,19,28,14,22,11,25,17,30,13,21,16,27,10,20,29,14,23,12,18,26,11,22,15,28];
    for (let i = 0; i < heights.length; i++) {
      const bar = document.createElement('i');
      bar.style.setProperty('--bar-height', heights[i] + 'px');
      bar.style.setProperty('--bar-delay', (i * 37 % 510) + 'ms');
      wave.append(bar);
    }
  }

  const state = $('rimVoiceState'), timer = $('rimVoiceTime');
  const hint = $('rimVoiceHint'), actions = $('rimVoiceActions');
  let pointerId = null, pointerHeld = false, locked = false, started = false;
  let releaseAt = 0, pointerStart = { x: 0, y: 0, time: 0 }, recordingStart = 0;
  let timerId = null, cancelling = false, finishing = false;

  function formatTime(ms) {
    const seconds = Math.floor(Math.max(0, ms) / 1000);
    return String(Math.floor(seconds / 60)).padStart(2, '0') + ':' + String(seconds % 60).padStart(2, '0');
  }
  function showPanel(message) {
    panel.hidden = false; state.textContent = message; timer.textContent = '00:00';
    hint.hidden = false; actions.hidden = true;
    panel.classList.remove('is-locked', 'is-uploading', 'is-cancelling');
  }
  function startTimer() {
    if (recordingStart) return;
    recordingStart = Date.now(); started = true;
    state.textContent = 'جاري التسجيل';
    hint.textContent = 'اسحب لليسار للإلغاء · للأعلى للتثبيت';
    panel.classList.add('is-recording');
    timerId = setInterval(() => { timer.textContent = formatTime(Date.now() - recordingStart); }, 250);
  }
  function stopTimer() { if (timerId) clearInterval(timerId); timerId = null; }
  function hidePanel() {
    stopTimer(); panel.hidden = true;
    panel.classList.remove('is-recording', 'is-locked', 'is-uploading', 'is-cancelling');
    recordingStart = 0; started = false; locked = false; pointerHeld = false;
    pointerId = null; finishing = false; cancelling = false; releaseAt = 0;
    voiceButton.textContent = '🎙️'; voiceButton.classList.remove('is-recording');
  }
  function finishRecording() {
    if (finishing || !window.rimV61VoiceBridge?.isRecording()) return;
    finishing = true; pointerHeld = false;
    state.textContent = 'جارٍ إرسال الرسالة الصوتية…';
    hint.hidden = true; actions.hidden = true;
    panel.classList.add('is-uploading'); stopTimer();
    window.rimV61VoiceBridge.stop();
  }
  function cancelRecording() {
    if (finishing) return;
    cancelling = true; finishing = true;
    state.textContent = 'إلغاء التسجيل'; panel.classList.add('is-cancelling');
    stopTimer(); window.rimV61VoiceBridge?.cancel();
    if (!window.rimV61VoiceBridge?.isRecording()) hidePanel();
  }
  function lockRecording() {
    if (!started || finishing) return;
    locked = true; pointerHeld = false;
    panel.classList.add('is-locked');
    state.textContent = 'التسجيل مستمر';
    hint.textContent = 'يمكنك إرسال الصوت أو حذف التسجيل';
    hint.hidden = false; actions.hidden = false;
  }

  window.addEventListener('rim-voice-recording-start', () => {
    startTimer();
    if (!pointerHeld && !locked && releaseAt) {
      if (releaseAt - pointerStart.time < 350) cancelRecording();
      else finishRecording();
    }
  });
  window.addEventListener('rim-voice-recording-stop', (event) => {
    stopTimer();
    if (event.detail?.cancelled || cancelling) { hidePanel(); return; }
    state.textContent = 'جارٍ إرسال الرسالة الصوتية…';
    panel.classList.add('is-uploading');
  });
  window.addEventListener('rim-voice-uploaded', hidePanel);

  voiceButton.addEventListener('contextmenu', event => event.preventDefault());
  voiceButton.addEventListener('pointerdown', async (event) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    if (pointerId !== null || finishing) return;
    event.preventDefault();
    pointerId = event.pointerId; pointerHeld = true; locked = false;
    started = false; cancelling = false; finishing = false; releaseAt = 0;
    pointerStart = { x: event.clientX, y: event.clientY, time: Date.now() };
    showPanel('جارٍ فتح الميكروفون…'); voiceButton.classList.add('is-recording');
    try {
      await window.rimV61VoiceBridge.start();
      if (!window.rimV61VoiceBridge.isRecording()) { hidePanel(); return; }
      if (window.rimV61VoiceBridge.isRecording() && !recordingStart) startTimer();
      if (!pointerHeld && !locked && window.rimV61VoiceBridge.isRecording()) {
        if (releaseAt - pointerStart.time < 350) cancelRecording();
        else finishRecording();
      }
    } catch (error) {
      console.error('[voice] start failed', error);
      hidePanel();
    }
  });

  document.addEventListener('pointermove', (event) => {
    if (pointerId === null || event.pointerId !== pointerId || finishing || !pointerHeld) return;
    const dx = event.clientX - pointerStart.x, dy = event.clientY - pointerStart.y;
    if (dx < -82) { cancelRecording(); return; }
    if (dy < -78) lockRecording();
  }, { passive: true });
  document.addEventListener('pointerup', (event) => {
    if (pointerId === null || event.pointerId !== pointerId) return;
    releaseAt = Date.now(); pointerHeld = false; pointerId = null;
    if (locked || finishing) return;
    if (window.rimV61VoiceBridge?.isRecording()) {
      if (releaseAt - pointerStart.time < 350) cancelRecording();
      else finishRecording();
    }
  }, { passive: true });
  document.addEventListener('pointercancel', (event) => {
    if (pointerId === null || event.pointerId !== pointerId) return;
    pointerId = null; pointerHeld = false; cancelRecording();
  }, { passive: true });

  $('rimVoiceCancel')?.addEventListener('click', (event) => {
    event.preventDefault(); event.stopPropagation(); cancelRecording();
  });
  $('rimVoiceSend')?.addEventListener('click', (event) => {
    event.preventDefault(); event.stopPropagation(); finishRecording();
  });
  document.addEventListener('click', (event) => {
    if (!event.target.closest('#voiceRecord')) return;
    event.preventDefault(); event.stopImmediatePropagation();
  }, true);
})();
