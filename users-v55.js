(function () {
  'use strict';

  const sb = window.rimSupabase;
  const openButton = document.getElementById('userSearchOpen');
  if (!sb || !openButton || openButton.dataset.ready === '1') return;
  openButton.dataset.ready = '1';

  const el = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  };

  const overlay = el('div', 'user-search-overlay');
  overlay.id = 'userSearchOverlay';
  overlay.dir = 'rtl';
  overlay.innerHTML = [
    '<section class="user-search-dialog" role="dialog" aria-modal="true" aria-labelledby="userSearchTitle">',
    '  <header class="user-search-head">',
    '    <div><h2 id="userSearchTitle">البحث عن المستخدمين</h2><p>ابحث بالاسم الظاهر أو اسم المستخدم</p></div>',
    '    <button type="button" class="user-search-close" id="userSearchClose" aria-label="إغلاق">×</button>',
    '  </header>',
    '  <form id="userSearchForm" class="user-search-form" autocomplete="off">',
    '    <span aria-hidden="true">⌕</span><input id="userSearchInput" type="search" maxlength="48" placeholder="ابحث عن شخص أو اكتب @اسم المستخدم" autocomplete="off" aria-label="اسم المستخدم أو الاسم الظاهر">',
    '    <button type="submit">بحث</button>',
    '  </form>',
    '  <p class="user-search-privacy">لا نعرض أرقام الهاتف أو بيانات الحساب الخاصة. يظهر في البحث الاسم واسم المستخدم فقط.</p>',
    '  <div id="userSearchDiscovery" class="user-search-discovery"></div>',
    '  <div id="userSearchStatus" class="user-search-status" role="status" aria-live="polite">اكتب حرفين على الأقل لبدء البحث.</div>',
    '  <div id="userSearchResults" class="user-search-results"></div>',
    '</section>'
  ].join('');
  document.body.appendChild(overlay);

  const input = document.getElementById('userSearchInput');
  const form = document.getElementById('userSearchForm');
  const resultsHost = document.getElementById('userSearchResults');
  const statusHost = document.getElementById('userSearchStatus');
  const discoveryHost = document.getElementById('userSearchDiscovery');
  const closeButton = document.getElementById('userSearchClose');

  let activeUser = null;
  let timer = 0;
  let sequence = 0;
  let relationMap = new Map();
  let lastResults = [];
  let canSearch = true;

  function status(message, type) {
    statusHost.textContent = message || '';
    statusHost.dataset.type = type || 'normal';
  }

  function initials(person) {
    const name = (person.display_name || person.username || 'ر').trim();
    return Array.from(name)[0] || 'ر';
  }

  function button(label, className, action) {
    const b = el('button', 'user-search-action ' + (className || ''), label);
    b.type = 'button';
    b.addEventListener('click', action);
    return b;
  }

  function toast(message) {
    const node = document.getElementById('toast');
    if (!node) return;
    node.textContent = message;
    node.style.display = 'block';
    window.clearTimeout(node._userSearchTimer);
    node._userSearchTimer = window.setTimeout(() => { node.style.display = 'none'; }, 3200);
  }

  function close() {
    overlay.classList.remove('is-open');
    document.body.classList.remove('user-search-open');
    window.clearTimeout(timer);
    sequence++;
    openButton.focus();
  }

  async function open() {
    overlay.classList.add('is-open');
    document.body.classList.add('user-search-open');
    input.value = '';
    resultsHost.replaceChildren();
    status('جارٍ التحقق من تسجيل الدخول…');
    window.setTimeout(() => input.focus(), 40);
    try {
      const { data, error } = await sb.auth.getUser();
      if (error || !data || !data.user) {
        activeUser = null;
        status('سجّل الدخول أولاً حتى تبحث عن المستخدمين.', 'warning');
        const login = button('تسجيل الدخول', 'primary', () => {
          close();
          const auth = document.getElementById('authOpen');
          if (auth) auth.click();
        });
        resultsHost.replaceChildren(login);
        return;
      }
      activeUser = data.user;
      canSearch = true;
      discoveryHost.replaceChildren(el('p', 'user-search-discovery-note', 'يمكنك العثور على أي حساب بالاسم أو اسم المستخدم، دون تقسيم عمري.'));
      status('اكتب حرفين على الأقل للبحث بين جميع الحسابات.');
    } catch (_) {
      status('تعذر التحقق من الحساب. حاول مرة أخرى.', 'error');
    }
  }

  function cleanQuery(value) {
    return String(value || '')
      .normalize('NFKC')
      .replace(/[\u0000-\u001f]/g, ' ')
      .replace(/[%]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .replace(/^@/, '')
      .slice(0, 48);
  }

  async function loadRelations() {
    const { data, error } = await sb.from('friend_requests')
      .select('id,sender_id,recipient_id,status')
      .or('sender_id.eq.' + activeUser.id + ',recipient_id.eq.' + activeUser.id)
      .in('status', ['pending', 'accepted'])
      .limit(300);
    if (error) throw error;
    const map = new Map();
    (data || []).forEach((request) => {
      const otherId = request.sender_id === activeUser.id ? request.recipient_id : request.sender_id;
      const previous = map.get(otherId);
      if (request.status === 'accepted') {
        map.set(otherId, { kind: 'accepted', request });
      } else if (!previous || previous.kind !== 'accepted') {
        map.set(otherId, { kind: request.sender_id === activeUser.id ? 'outgoing' : 'incoming', request });
      }
    });
    relationMap = map;
  }

  function renderPerson(person) {
    const card = el('article', 'user-search-card');
    card.dataset.personId = person.id;
    const avatar = el('div', 'user-search-avatar', initials(person));
    avatar.setAttribute('aria-hidden', 'true');

    const details = el('div', 'user-search-person');
    const name = el('strong', 'user-search-name', person.display_name || 'عضو اطلعلي');
    const handle = el('span', 'user-search-handle', person.username ? '@' + person.username : 'اسم المستخدم غير محدد');
    details.append(name, handle);
    if (person.bio) details.append(el('p', 'user-search-bio', person.bio));

    const relation = relationMap.get(person.id);
    const actions = el('div', 'user-search-actions');

    if (relation && relation.kind === 'accepted') {
      actions.append(button('مراسلة', 'primary', () => {
        close();
        if (typeof window.rimStartConversation === 'function') {
          window.rimStartConversation(person);
        } else {
          const messages = document.querySelector('#bottomNav [data-tab="messages"]');
          if (messages) messages.click();
        }
      }));
      actions.append(el('span', 'user-search-state', 'صديق'));
    } else if (relation && relation.kind === 'incoming') {
      actions.append(button('قبول الطلب', 'primary', () => updateRequest(person, relation.request, 'accepted')));
      actions.append(button('تجاهل', 'secondary', () => updateRequest(person, relation.request, 'declined')));
    } else if (relation && relation.kind === 'outgoing') {
      actions.append(el('span', 'user-search-state', 'تم إرسال الطلب'));
      actions.append(button('إلغاء الطلب', 'secondary', () => updateRequest(person, relation.request, 'cancelled')));
    } else if (relation && relation.kind === 'declined') {
      actions.append(el('span', 'user-search-state', 'لا يوجد طلب نشط'));
    } else {
      actions.append(button('إرسال طلب صداقة', 'primary', () => sendRequest(person)));
    }

    card.append(avatar, details, actions);
    return card;
  }

  function renderResults(people) {
    resultsHost.replaceChildren();
    if (!people.length) {
      status('لم نعثر على حساب مطابق. جرّب اسماً آخر أو اكتب جزءاً أكبر من اسم المستخدم.', 'normal');
      return;
    }
    status('نتائج البحث: ' + people.length + ' حساب', 'normal');
    const fragment = document.createDocumentFragment();
    people.forEach((person) => fragment.append(renderPerson(person)));
    resultsHost.append(fragment);
  }

  async function runSearch() {
    if (!activeUser) {
      status('سجّل الدخول أولاً حتى تبحث عن المستخدمين.', 'warning');
      return;
    }
    if (!canSearch) {
      status('سجّل الدخول أولاً للبحث عن المستخدمين.', 'warning');
      return;
    }
    const query = cleanQuery(input.value);
    const requestNumber = ++sequence;
    if (query.length < 2) {
      resultsHost.replaceChildren();
      status('اكتب حرفين على الأقل لبدء البحث.');
      return;
    }

    status('جارٍ البحث…');
    resultsHost.replaceChildren();
    try {
      const { data, error } = await sb.rpc('search_discoverable_profiles', { p_query: query });
      if (requestNumber !== sequence) return;
      if (error) throw error;
      const people = (data || []).slice(0, 20);

      await loadRelations();
      if (requestNumber !== sequence) return;
      lastResults = people;
      renderResults(people);
    } catch (error) {
      if (requestNumber !== sequence) return;
      console.error('User search failed:', error);
      status('تعذر تنفيذ البحث الآن. تحقق من الاتصال وحاول مجدداً.', 'error');
    }
  }

  async function updateRequest(person, request, nextStatus) {
    const actionButtons = [...resultsHost.querySelectorAll('button')];
    actionButtons.forEach((b) => { b.disabled = true; });
    const { error } = await sb.from('friend_requests')
      .update({ status: nextStatus })
      .eq('id', request.id)
      .eq('status', 'pending');
    if (error) {
      toast('تعذر تحديث طلب الصداقة. حاول مرة أخرى.');
      actionButtons.forEach((b) => { b.disabled = false; });
      return;
    }
    toast(nextStatus === 'accepted' ? 'تم قبول طلب الصداقة.' : nextStatus === 'declined' ? 'تم تجاهل طلب الصداقة.' : 'تم إلغاء طلب الصداقة.');
    relationMap.set(person.id, nextStatus === 'accepted' ? { kind: 'accepted', request: { ...request, status: 'accepted' } } : nextStatus === 'cancelled' ? null : { kind: 'declined', request: { ...request, status: 'declined' } });
    const current = lastResults.find((p) => p.id === person.id);
    if (current) {
      const card = resultsHost.querySelector('[data-person-id="' + person.id + '"]');
      if (card) card.replaceWith(renderPerson(current));
    }
  }

  async function sendRequest(person) {
    const actionButtons = [...resultsHost.querySelectorAll('button')];
    actionButtons.forEach((b) => { b.disabled = true; });
    const { data: createdRequest, error } = await sb.from('friend_requests').insert({
      sender_id: activeUser.id,
      recipient_id: person.id,
      status: 'pending'
    }).select('id,sender_id,recipient_id,status').single();
    if (error) {
      console.warn('Friend request was not accepted by database policy:', error.code || error.message);
      toast('لم نتمكن من إرسال الطلب. قد يكون الحساب لا يستقبل الطلبات أو توجد قيود خصوصية.');
      actionButtons.forEach((b) => { b.disabled = false; });
      return;
    }
    relationMap.set(person.id, { kind: 'outgoing', request: createdRequest });
    toast('تم إرسال طلب الصداقة.');
    const current = lastResults.find((p) => p.id === person.id);
    if (current) {
      const card = resultsHost.querySelector('[data-person-id="' + person.id + '"]');
      if (card) card.replaceWith(renderPerson(current));
    }
  }

  openButton.addEventListener('click', open);
  closeButton.addEventListener('click', close);
  overlay.addEventListener('click', (event) => { if (event.target === overlay) close(); });
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    window.clearTimeout(timer);
    runSearch();
  });
  input.addEventListener('input', () => {
    window.clearTimeout(timer);
    timer = window.setTimeout(runSearch, 350);
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && overlay.classList.contains('is-open')) close();
  });
})();
