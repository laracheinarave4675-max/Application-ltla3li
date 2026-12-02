(() => {
  'use strict';

  const start = () => {
    const sb = window.rimSupabase;
    if (!sb?.functions?.invoke || document.getElementById('rimRecoveryManageDialogV84')) return;
    const $ = (id) => document.getElementById(id);
    const make = (tag, text, className) => {
      const node = document.createElement(tag);
      if (text !== undefined && text !== null) node.textContent = text;
      if (className) node.className = className;
      return node;
    };
    const open = (dialog) => {
      if (typeof dialog.showModal === 'function') dialog.showModal();
      else dialog.setAttribute('open', '');
    };
    const close = (dialog) => {
      if (typeof dialog.close === 'function' && dialog.open) dialog.close();
      else dialog.removeAttribute('open');
    };

    const style = make('style');
    style.textContent = [
      '#rimRecoveryManageDialogV84,#rimRecoveryResetDialogV84{width:min(480px,calc(100% - 24px));max-height:88vh;overflow:auto;border:0;border-radius:20px;padding:0;color:var(--ink,#192d26);background:var(--card,#fff);box-shadow:0 22px 70px #10291e45}',
      '#rimRecoveryManageDialogV84::backdrop,#rimRecoveryResetDialogV84::backdrop{background:#0e241bb0;backdrop-filter:blur(3px)}',
      '.rim-recovery-v84-body{display:grid;gap:12px;padding:18px}',
      '.rim-recovery-v84-head{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:15px 18px;border-bottom:1px solid var(--line,#e7eee8)}',
      '.rim-recovery-v84-head b{font-size:15px}',
      '.rim-recovery-v84-body label{font-size:12px;color:var(--muted,#718178)}',
      '.rim-recovery-v84-body input{width:100%;min-height:44px;padding:10px 12px;border:1px solid var(--line,#e7eee8);border-radius:11px;background:transparent;color:inherit;font:inherit}',
      '.rim-recovery-v84-help{font-size:11px;line-height:1.8;color:var(--muted,#718178);margin:0}',
      '.rim-recovery-v84-status{min-height:22px;font-size:12px;line-height:1.7;color:var(--g,#087653)}',
      '.rim-recovery-v84-codes{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}',
      '.rim-recovery-v84-code{direction:ltr;text-align:center;padding:10px 6px;border:1px dashed #a6c7b5;border-radius:10px;font:700 14px ui-monospace,monospace;letter-spacing:1px;background:#f1f8f3}',
      '.rim-recovery-v84-actions{display:flex;gap:8px;flex-wrap:wrap}',
      '.rim-recovery-v84-actions button{flex:1;min-width:120px}',
      '#rimOpenRecoveryV84{display:block;margin-top:8px;width:100%;text-align:center}',
      'html[data-theme="dark"] .rim-recovery-v84-code{background:#1b3027;border-color:#456c58;color:#e7f6ec}'
    ].join('');
    document.head.append(style);

    const createDialog = (id, title) => {
      const dialog = make('dialog');
      dialog.id = id;
      const head = make('div', null, 'rim-recovery-v84-head');
      head.append(make('b', title));
      const closeButton = make('button', '×', 'close');
      closeButton.type = 'button';
      closeButton.setAttribute('aria-label', 'إغلاق');
      closeButton.addEventListener('click', () => close(dialog));
      head.append(closeButton);
      const body = make('div', null, 'rim-recovery-v84-body');
      dialog.append(head, body);
      dialog.addEventListener('click', (event) => {
        if (event.target === dialog) close(dialog);
      });
      document.body.append(dialog);
      return { dialog, body };
    };

    const manager = createDialog('rimRecoveryManageDialogV84', 'رموز استرداد الحساب');
    const remaining = make('p', 'جارٍ التحقق من حالة رموز الاسترداد...', 'rim-recovery-v84-help');
    const managerHelp = make('p', 'أنشئ ثمانية رموز احتياطية. احتفظ بها خارج هذا الجهاز. كل رمز يعمل مرة واحدة، وإصدار مجموعة جديدة يلغي الرموز السابقة.', 'rim-recovery-v84-help');
    const passwordLabel = make('label', 'أدخل كلمة مرورك الحالية لإصدار رموز جديدة');
    const currentPassword = make('input');
    currentPassword.type = 'password';
    currentPassword.autocomplete = 'current-password';
    currentPassword.placeholder = 'كلمة المرور الحالية';
    const generateButton = make('button', 'إصدار رموز جديدة', 'primary');
    generateButton.type = 'button';
    const managerStatus = make('div', '', 'rim-recovery-v84-status');
    managerStatus.setAttribute('role', 'status');
    managerStatus.setAttribute('aria-live', 'polite');
    const codesGrid = make('div', null, 'rim-recovery-v84-codes');
    codesGrid.hidden = true;
    const copyButton = make('button', 'نسخ الرموز', 'ghost');
    copyButton.type = 'button';
    copyButton.hidden = true;
    const managerActions = make('div', null, 'rim-recovery-v84-actions');
    managerActions.append(generateButton, copyButton);
    manager.body.append(remaining, managerHelp, passwordLabel, currentPassword, managerActions, managerStatus, codesGrid);

    let generatedCodes = [];
    const loadStatus = async () => {
      remaining.textContent = 'جارٍ التحقق من حالة الرموز...';
      const result = await sb.functions.invoke('rim-recovery', { body: { action: 'status' } });
      const data = result.data;
      if (result.error || data?.error) {
        remaining.textContent = data?.error || 'تعذر تحميل حالة رموز الاسترداد.';
        return false;
      }
      remaining.textContent = 'الرموز المتاحة حالياً: ' + Number(data?.remaining || 0);
      return true;
    };

    const passwordCard = $('changePasswordOpen')?.closest('.rim-setting-card');
    if (passwordCard?.parentNode) {
      const card = make('section', null, 'panel rim-setting-card');
      const title = make('div', null, 'rim-setting-title');
      title.append(make('span', '🗝️', 'rim-setting-icon'));
      const titleText = make('div');
      titleText.append(make('b', 'استرداد الحساب'), make('small', 'أنشئ رموزاً احتياطية قبل فقدان الوصول'));
      title.append(titleText);
      const help = make('p', 'تستخدم هذه الرموز لإعادة تعيين كلمة المرور عند نسيانها. لا تُرسل الرموز برسالة SMS ولا تشاركها مع أي شخص.', 'filehint');
      const button = make('button', 'إدارة رموز الاسترداد', 'primary');
      button.type = 'button';
      button.id = 'rimManageRecoveryV84';
      button.addEventListener('click', async () => {
        generatedCodes = [];
        codesGrid.replaceChildren();
        codesGrid.hidden = true;
        copyButton.hidden = true;
        managerStatus.textContent = '';
        currentPassword.value = '';
        open(manager.dialog);
        await loadStatus();
      });
      card.append(title, help, button);
      passwordCard.insertAdjacentElement('afterend', card);
    }

    generateButton.addEventListener('click', async () => {
      if (!currentPassword.value) {
        managerStatus.textContent = 'أدخل كلمة المرور الحالية أولاً.';
        return;
      }
      generateButton.disabled = true;
      managerStatus.textContent = 'جارٍ إصدار الرموز...';
      codesGrid.replaceChildren();
      codesGrid.hidden = true;
      copyButton.hidden = true;
      try {
        const result = await sb.functions.invoke('rim-recovery', {
          body: { action: 'generate', password: currentPassword.value }
        });
        const data = result.data;
        if (result.error || data?.error || !Array.isArray(data?.codes) || data.codes.length !== 8) {
          managerStatus.textContent = data?.error || result.error?.message || 'تعذر إصدار رموز الاسترداد.';
          return;
        }
        generatedCodes = data.codes.map(String);
        generatedCodes.forEach((code) => {
          codesGrid.append(make('div', code, 'rim-recovery-v84-code'));
        });
        codesGrid.hidden = false;
        copyButton.hidden = false;
        currentPassword.value = '';
        managerStatus.textContent = 'احفظ الرموز الآن. لن تظهر هذه المجموعة مرة أخرى بعد إغلاق النافذة.';
        remaining.textContent = 'الرموز المتاحة حالياً: 8';
      } catch (_error) {
        managerStatus.textContent = 'تعذر الاتصال بخدمة الاسترداد. حاول مجدداً.';
      } finally {
        generateButton.disabled = false;
      }
    });

    copyButton.addEventListener('click', async () => {
      if (!generatedCodes.length) return;
      try {
        await navigator.clipboard.writeText(generatedCodes.join('\n'));
        managerStatus.textContent = 'تم نسخ الرموز. احفظها في مكان آمن.';
      } catch (_error) {
        managerStatus.textContent = 'تعذر النسخ تلقائياً. انسخ الرموز الظاهرة يدوياً واحفظها بأمان.';
      }
    });

    manager.dialog.addEventListener('close', () => {
      generatedCodes = [];
      codesGrid.replaceChildren();
      codesGrid.hidden = true;
      copyButton.hidden = true;
      managerStatus.textContent = '';
      currentPassword.value = '';
    });

    const reset = createDialog('rimRecoveryResetDialogV84', 'استعادة كلمة المرور');
    const resetHelp = make('p', 'أدخل رقم الهاتف ورمز استرداد غير مستخدم أنشأته مسبقاً من إعدادات الحساب. لا تُرسل هذه العملية رسالة SMS.', 'rim-recovery-v84-help');
    const phoneLabel = make('label', 'رقم الهاتف');
    const phoneInput = make('input');
    phoneInput.type = 'tel';
    phoneInput.autocomplete = 'tel';
    phoneInput.placeholder = '+222XXXXXXXX';
    const codeLabel = make('label', 'رمز الاسترداد');
    const codeInput = make('input');
    codeInput.type = 'text';
    codeInput.autocomplete = 'one-time-code';
    codeInput.autocapitalize = 'characters';
    codeInput.spellcheck = false;
    codeInput.placeholder = 'XXXXX-XXXXX';
    const newPasswordLabel = make('label', 'كلمة المرور الجديدة (10 أحرف على الأقل)');
    const newPasswordInput = make('input');
    newPasswordInput.type = 'password';
    newPasswordInput.autocomplete = 'new-password';
    newPasswordInput.minLength = 10;
    newPasswordInput.maxLength = 72;
    const resetButton = make('button', 'تغيير كلمة المرور', 'primary');
    resetButton.type = 'button';
    const resetStatus = make('div', '', 'rim-recovery-v84-status');
    resetStatus.setAttribute('role', 'status');
    resetStatus.setAttribute('aria-live', 'polite');
    reset.body.append(resetHelp, phoneLabel, phoneInput, codeLabel, codeInput, newPasswordLabel, newPasswordInput, resetButton, resetStatus);

    const loginFields = $('authLoginFields');
    if (loginFields && !$('rimOpenRecoveryV84')) {
      const forgotButton = make('button', 'نسيت كلمة المرور؟ لدي رمز استرداد', 'ghost');
      forgotButton.type = 'button';
      forgotButton.id = 'rimOpenRecoveryV84';
      forgotButton.addEventListener('click', () => {
        phoneInput.value = $('rimAuthLoginPhone')?.value || '';
        codeInput.value = '';
        newPasswordInput.value = '';
        resetStatus.textContent = '';
        open(reset.dialog);
      });
      loginFields.append(forgotButton);
    }
    const signupFields = $('authSignupFields');
    if (signupFields && !signupFields.querySelector('[data-rim-phone-verify-note]')) {
      const phoneNote = make('p', 'ملاحظة: لا نتحقق حالياً من ملكية رقم الهاتف برسالة SMS؛ استخدم رقمك الشخصي فقط.', 'filehint');
      phoneNote.dataset.rimPhoneVerifyNote = '1';
      signupFields.append(phoneNote);
    }

    resetButton.addEventListener('click', async () => {
      const phone = phoneInput.value.trim();
      const code = codeInput.value.trim();
      const newPassword = newPasswordInput.value;
      if (!/^\\+222\\d{8}$/.test(phone) || !code || newPassword.length < 10 || newPassword.length > 72) {
        resetStatus.textContent = 'أدخل رقم موريتاني صحيحاً يبدأ بـ +222، ورمز الاسترداد، وكلمة مرور من 10 إلى 72 حرفاً.';
        return;
      }
      resetButton.disabled = true;
      resetStatus.textContent = 'جارٍ التحقق من الرمز وتغيير كلمة المرور...';
      try {
        const result = await sb.functions.invoke('rim-recovery', {
          body: { action: 'reset', phone, code, new_password: newPassword }
        });
        const data = result.data;
        if (result.error || !data?.ok) {
          resetStatus.textContent = data?.error || result.error?.message || 'رقم الهاتف أو رمز الاسترداد غير صحيح.';
          return;
        }
        const loginPhone = $('rimAuthLoginPhone');
        const loginPassword = $('rimAuthPassword');
        if (loginPhone) loginPhone.value = phone;
        if (loginPassword) loginPassword.value = newPassword;
        const authStatus = $('rimAuthStatus');
        if (authStatus) authStatus.textContent = 'تم تغيير كلمة المرور. راجع بيانات الدخول ثم اضغط «دخول».';
        resetStatus.textContent = 'تم تغيير كلمة المرور بنجاح. أدخل بياناتك الجديدة لتسجيل الدخول.';
        codeInput.value = '';
        newPasswordInput.value = '';
        setTimeout(() => close(reset.dialog), 1200);
      } catch (_error) {
        resetStatus.textContent = 'تعذر الاتصال بخدمة الاسترداد. حاول مجدداً.';
      } finally {
        resetButton.disabled = false;
      }
    });
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();
})();