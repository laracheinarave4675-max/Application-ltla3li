/* Otlaaly Messenger Suite v100
 * Side-panel navigation and message actions inspired by familiar Messenger/WhatsApp
 * patterns. All state-changing operations are enforced by Supabase RLS and triggers.
 * This file deliberately uses an in-page side panel, not HTML dialogs or prompts.
 */
(function(){
  'use strict';
  const sb=window.rimSupabase;
  const panel=document.getElementById('rimMessengerPanel');
  if(!sb||!panel)return;

  const $=id=>document.getElementById(id);
  const state={page:'home',data:null,stack:[],message:null,renderToken:0,peer:null,group:null};
  const reactionChoices=['❤️','👍','😂','😮','😢','🙏','🎉','🔥','👏','🥰','😡','🤔'];
  const themes=[
    {key:'default',label:'الافتراضي',color:'#087653'},
    {key:'emerald',label:'زمردي',color:'#0b8b68'},
    {key:'ocean',label:'محيطي',color:'#1676a8'},
    {key:'violet',label:'بنفسجي',color:'#7153b7'},
    {key:'sunset',label:'غروب',color:'#be6a43'},
    {key:'dark',label:'داكن',color:'#273b34'}
  ];

  function el(tag,className,text){
    const node=document.createElement(tag);
    if(className)node.className=className;
    if(text!==undefined&&text!==null)node.textContent=String(text);
    return node;
  }
  function currentUser(){return window.rimGetCurrentUser?.()||null;}
  function conversationId(){return window.rimActiveConversationId||null;}
  function isGroup(){return !!window.rimActiveConversationIsGroup;}
  function peerId(){return window.rimActiveConversationPeerId||null;}
  function title(){return $('chatName')?.textContent||'المحادثة';}
  function notify(message){
    const toast=$('toast');
    if(toast){
      toast.textContent=message;toast.style.display='block';
      clearTimeout(toast._rimSuiteTimer);
      toast._rimSuiteTimer=setTimeout(()=>toast.style.display='none',3200);
    }else console.info('[messenger]',message);
  }
  function timeLabel(value){
    if(!value)return '';
    try{return new Intl.DateTimeFormat('ar',{dateStyle:'medium',timeStyle:'short'}).format(new Date(value));}
    catch{return String(value);}
  }
  function addButton(parent,label,action,options={}){
    const b=el('button','rim-suite-button '+(options.className||''),label);
    b.type='button';
    if(options.title)b.title=options.title;
    if(options.disabled)b.disabled=true;
    if(options.icon){
      const icon=el('span','rim-suite-button-icon',options.icon);
      icon.setAttribute('aria-hidden','true');b.prepend(icon);
    }
    b.addEventListener('click',async event=>{
      event.preventDefault();
      if(b.disabled)return;
      try{await action(event,b);}
      catch(error){console.error('[messenger v100]',error);notify('تعذر تنفيذ الإجراء. حاول مجدداً.');}
    });
    parent.append(b);
    return b;
  }
  function addAction(parent,titleText,description,icon,action,kind=''){
    const row=el('button','rim-suite-action '+kind);
    row.type='button';
    const badge=el('span','rim-suite-action-icon',icon||'•');
    const copy=el('span','rim-suite-action-copy');
    copy.append(el('strong','',titleText),el('small','',description||''));
    row.append(badge,copy,el('span','rim-suite-action-chevron','‹'));
    row.addEventListener('click',async()=>{
      if(row.disabled)return;
      try{await action();}
      catch(error){console.error('[messenger v100 action]',error);notify('تعذر تنفيذ الإجراء. حاول مجدداً.');}
    });
    parent.append(row);
    return row;
  }
  function addField(parent,labelText,control){
    const wrap=el('label','rim-suite-field');
    wrap.append(el('span','rim-suite-field-label',labelText),control);
    parent.append(wrap);
    return wrap;
  }
  function addSection(parent,label){
    parent.append(el('div','rim-suite-section-label',label));
  }
  function addNotice(parent,text,kind=''){
    const notice=el('div','rim-suite-notice '+kind,text);
    notice.setAttribute('role','status');parent.append(notice);return notice;
  }
  function requireContext(){
    const uid=currentUser()?.id,conv=conversationId();
    if(!uid||!conv){notify('افتح محادثة وسجّل الدخول أولاً.');return false;}
    return true;
  }
  function resetPanel(){
    state.page='home';state.data=null;state.stack=[];state.message=null;state.peer=null;state.group=null;
  }
  function closePanel(){
    state.renderToken++;
    panel.hidden=true;panel.replaceChildren();panel.removeAttribute('data-page');
    resetPanel();
  }
  function openPanel(page='home',data=null){
    state.stack=[];state.page=page;state.data=data;state.message=data?.message||null;
    panel.hidden=false;
    void renderPanel();
  }
  function navigate(page,data=null){
    state.stack.push({page:state.page,data:state.data,message:state.message});
    state.page=page;state.data=data;state.message=data?.message||state.message;
    void renderPanel();
  }
  function goBack(){
    const previous=state.stack.pop();
    if(!previous){closePanel();return;}
    state.page=previous.page;state.data=previous.data;state.message=previous.message;
    void renderPanel();
  }
  function buildPanelFrame(token){
    panel.replaceChildren();
    panel.hidden=false;
    panel.dataset.page=state.page;
    const frame=el('div','rim-suite-frame');
    const header=el('header','rim-suite-header');
    const back=el('button','rim-suite-back',state.stack.length?'→':'×');
    back.type='button';back.setAttribute('aria-label',state.stack.length?'رجوع':'إغلاق اللوحة');
    back.addEventListener('click',()=>state.stack.length?goBack():closePanel());
    const titles={
      home:'أدوات المحادثة',message:'خيارات الرسالة',info:'معلومات المحادثة',
      members:'الأعضاء',search:'البحث في المحادثة',media:'الوسائط والروابط والملفات',
      pinned:'الرسائل المثبتة',saved:'الرسائل المحفوظة',privacy:'الخصوصية والإشعارات',
      theme:'مظهر المحادثة',report:'إرسال بلاغ',block:'إدارة الحظر',
      blocked:'الأشخاص المحظورون',edit:'تعديل الرسالة',forward:'إعادة توجيه الرسالة',
      clear:'مسح المحادثة من عندي'
    };
    const heading=el('div','rim-suite-header-title');
    heading.append(el('strong','',titles[state.page]||'أدوات المحادثة'),el('small','',title()));
    header.append(back,heading);
    const body=el('div','rim-suite-body');
    body.id='rimSuiteBodyV100';
    frame.append(header,body);panel.append(frame);
    return {body,token};
  }
  async function renderPanel(){
    if(panel.hidden)return;
    const token=++state.renderToken;
    const {body}=buildPanelFrame(token);
    if(!currentUser()||!conversationId()){
      addNotice(body,'سجّل الدخول وافتح محادثة لاستخدام أدوات المسنجر.');
      return;
    }
    try{
      switch(state.page){
        case 'home': await renderHome(body,token);break;
        case 'message': await renderMessage(body,token);break;
        case 'info': await renderInfo(body,token);break;
        case 'members': await renderMembers(body,token);break;
        case 'search': renderSearch(body,token);break;
        case 'media': await renderMedia(body,token);break;
        case 'pinned': await renderPinned(body,token);break;
        case 'saved': await renderSaved(body,token);break;
        case 'privacy': await renderPrivacy(body,token);break;
        case 'theme': await renderTheme(body,token);break;
        case 'report': renderReport(body,token);break;
        case 'block': await renderBlock(body,token);break;
        case 'blocked': await renderBlocked(body,token);break;
        case 'edit': renderEdit(body,token);break;
        case 'forward': renderForward(body,token);break;
        case 'clear': renderClear(body,token);break;
        default: await renderHome(body,token);
      }
    }catch(error){
      if(token!==state.renderToken)return;
      console.error('[messenger v100 render]',error);
      addNotice(body,'تعذر تحميل هذه الصفحة. تحقق من اتصالك ثم حاول مجدداً.','error');
    }
  }
  async function getPreference(){
    const uid=currentUser()?.id,conv=conversationId();
    const result=await sb.from('conversation_preferences')
      .select('show_read_receipts,show_composing,archived_at,pinned_at,is_favorite,muted_until,theme_key')
      .eq('conversation_id',conv).eq('user_id',uid).maybeSingle();
    if(result.error)throw result.error;
    return result.data||{show_read_receipts:true,show_composing:true,archived_at:null,pinned_at:null,is_favorite:false,muted_until:null,theme_key:'default'};
  }
  async function savePreference(patch){
    const uid=currentUser()?.id,conv=conversationId();
    const result=await sb.from('conversation_preferences')
      .upsert({conversation_id:conv,user_id:uid,...patch},{onConflict:'conversation_id,user_id'});
    if(result.error)throw result.error;
    if(patch.theme_key)applyTheme(patch.theme_key);
    await window.rimReloadChatsV100?.();
    return true;
  }
  function applyTheme(key){
    const view=$('chatView');if(view)view.dataset.chatTheme=key||'default';
  }
  async function getPeer(){
    if(isGroup())return null;
    const uid=currentUser()?.id;
    const result=await sb.from('conversation_members')
      .select('user_id,profiles(display_name,city,avatar_path,bio,username)')
      .eq('conversation_id',conversationId()).neq('user_id',uid).maybeSingle();
    if(result.error)throw result.error;
    const profile=Array.isArray(result.data?.profiles)?result.data.profiles[0]:result.data?.profiles;
    return result.data?{...result.data,profile:profile||{}}:null;
  }
  async function getGroup(){
    const groupId=window.rimActiveConversationGroupId;
    if(!isGroup()||!groupId)return null;
    const result=await sb.from('groups')
      .select('id,name,description,city,category,created_by,visibility,avatar_path,cover_path')
      .eq('id',groupId).maybeSingle();
    if(result.error)throw result.error;
    return result.data||null;
  }
  async function getSavedState(messageId){
    const uid=currentUser()?.id;
    const [saved,pinned]=await Promise.all([
      sb.from('saved_messages').select('message_id').eq('message_id',messageId).eq('user_id',uid).maybeSingle(),
      sb.from('message_pins').select('message_id,expires_at').eq('message_id',messageId).maybeSingle()
    ]);
    if(saved.error)throw saved.error;
    if(pinned.error)throw pinned.error;
    return {saved:!!saved.data,pinned:!!pinned.data&&(!pinned.data.expires_at||new Date(pinned.data.expires_at).getTime()>Date.now())};
  }
  function renderHomeIdentity(body,profile){
    const card=el('div','rim-suite-profile-card');
    const avatar=el('div','rim-suite-profile-avatar',profile?.display_name?.slice(0,1)||'👤');
    if(profile?.avatar_path&&window.rimAvatarUrl){
      const url=window.rimAvatarUrl(profile.avatar_path);
      if(url){avatar.textContent='';avatar.style.backgroundImage='url("'+url+'")';}
    }
    const info=el('div','rim-suite-profile-copy');
    info.append(el('strong','',profile?.display_name||title()),el('small','',profile?.city||''));
    card.append(avatar,info);body.append(card);
  }
  async function renderHome(body,token){
    const group=isGroup();
    let peer=null,groupData=null;
    if(group)groupData=await getGroup();else peer=await getPeer();
    if(token!==state.renderToken)return;
    state.peer=peer;state.group=groupData;
    renderHomeIdentity(body,groupData?{display_name:groupData.name,city:groupData.city}:peer?.profile);
    addSection(body,'التنظيم');
    const prefs=await getPreference();
    if(token!==state.renderToken)return;
    addAction(body,prefs.pinned_at?'إلغاء تثبيت المحادثة':'تثبيت المحادثة','إبقاء المحادثة في أعلى القائمة','📌',async()=>{
      await savePreference({pinned_at:prefs.pinned_at?null:new Date().toISOString()});
      notify(prefs.pinned_at?'أزيل تثبيت المحادثة':'تم تثبيت المحادثة');
      await renderPanel();
    });
    addAction(body,prefs.is_favorite?'إزالة من المفضلة':'إضافة إلى المفضلة','إظهار المحادثة ضمن قائمة المفضلة','★',async()=>{
      await savePreference({is_favorite:!prefs.is_favorite});
      notify(prefs.is_favorite?'أزيلت من المفضلة':'أضيفت إلى المفضلة');
      await renderPanel();
    });
    addAction(body,prefs.archived_at?'إلغاء الأرشفة':'أرشفة المحادثة','إخفاؤها من القائمة الرئيسية دون حذفها','▣',async()=>{
      await savePreference({archived_at:prefs.archived_at?null:new Date().toISOString()});
      notify(prefs.archived_at?'أعيدت المحادثة إلى القائمة':'أُرشفت المحادثة');
      closePanel();
    });
    addAction(body,'تحديد كغير مقروءة','إظهار علامة غير مقروءة في قائمة المحادثات','●',markUnread);
    addSection(body,'المحتوى');
    addAction(body,'البحث في الرسائل','العثور على نص أو كلمة داخل هذه المحادثة','⌕',()=>navigate('search'));
    addAction(body,'الوسائط والروابط والملفات','كل الصور والفيديوهات والروابط والمرفقات','▧',()=>navigate('media'));
    addAction(body,'الرسائل المثبتة','عرض الرسائل المهمة أعلى المحادثة','📌',()=>navigate('pinned'));
    addAction(body,'الرسائل المحفوظة','رسائلك التي وضعتها في قائمة خاصة','☆',()=>navigate('saved'));
    if(group){
      addSection(body,'المجموعة');
      addAction(body,'معلومات المجموعة','الوصف والأعضاء وبيانات المجموعة','👥',()=>navigate('info'));
      addAction(body,'قائمة الأعضاء','عرض أعضاء المحادثة والأدوار','♙',()=>navigate('members'));
    }else{
      addSection(body,'الحساب');
      addAction(body,'الملف الشخصي','عرض الملف الشخصي داخل اللوحة الجانبية','👤',()=>navigate('info'));
    }
    addSection(body,'الإعدادات والسلامة');
    addAction(body,'الخصوصية والإشعارات','إيصالات القراءة والكتابة وكتم التنبيهات','🔔',()=>navigate('privacy'));
    addAction(body,'مظهر المحادثة','اختيار لون هادئ خاص بهذه المحادثة','🎨',()=>navigate('theme'));
    if(!group){
      addAction(body,'الإبلاغ عن الحساب','إرسال بلاغ للمراجعة','⚑',()=>navigate('report',{targetType:'profile',targetId:peer?.user_id}));
      addAction(body,'الحظر','منع الحساب من إرسال رسائل مباشرة إليك','⛔',()=>navigate('block'));
    }else{
      addAction(body,'مغادرة المجموعة','إزالة عضويتك من هذه المجموعة','↩',leaveGroup,'danger');
      addAction(body,'الإبلاغ عن المجموعة','إرسال بلاغ للمراجعة','⚑',()=>navigate('report',{targetType:'group',targetId:groupData?.id}));
    }
    addAction(body,'الأشخاص المحظورون','مراجعة الحظر الذي أضفته وإلغاءه','🚫',()=>navigate('blocked'));
    addSection(body,'إدارة المحادثة');
    addAction(body,'مسح المحادثة من عندي','إخفاء الرسائل في حسابك فقط دون حذفها لدى الآخرين','⌫',()=>navigate('clear'),'danger');
  }
  async function markUnread(){
    const uid=currentUser()?.id,conv=conversationId();
    const latest=await sb.from('messages').select('created_at')
      .eq('conversation_id',conv).order('created_at',{ascending:false}).limit(1).maybeSingle();
    if(latest.error)throw latest.error;
    const timestamp=latest.data?.created_at
      ?new Date(new Date(latest.data.created_at).getTime()-1000).toISOString()
      :new Date(0).toISOString();
    const result=await sb.from('conversation_read_state').upsert(
      {conversation_id:conv,user_id:uid,last_read_at:timestamp},
      {onConflict:'conversation_id,user_id'}
    );
    if(result.error)throw result.error;
    notify('ستظهر المحادثة كغير مقروءة في قائمتك.');
    await window.rimReloadChatsV100?.();
  }
  async function leaveGroup(){
    const uid=currentUser()?.id,groupId=window.rimActiveConversationGroupId;
    if(!groupId)throw new Error('تعذر تحديد المجموعة');
    const own=await sb.from('group_members').select('role').eq('group_id',groupId).eq('user_id',uid).maybeSingle();
    if(own.error)throw own.error;
    if(own.data?.role==='owner'){
      addNotice($('rimSuiteBodyV100'),'بصفتك منشئ المجموعة، لا يمكنك مغادرتها قبل نقل الملكية إلى عضو آخر.','warning');
      return;
    }
    const removed=await sb.from('group_members').delete().eq('group_id',groupId).eq('user_id',uid);
    if(removed.error)throw removed.error;
    const conversationMember=await sb.from('conversation_members').delete().eq('conversation_id',conversationId()).eq('user_id',uid);
    if(conversationMember.error)throw conversationMember.error;
    notify('غادرت المجموعة.');
    closePanel();$('backChats')?.click();await window.rimReloadChatsV100?.();
  }
  async function renderMessage(body,token){
    const message=state.message;
    if(!message){addNotice(body,'لم أعد أجد هذه الرسالة. أعد فتح المحادثة.','warning');return;}
    const preview=el('article','rim-suite-message-preview');
    preview.append(el('strong','',message.sender_id===currentUser()?.id?'رسالتك':'رسالة من المحادثة'));
    preview.append(el('p','',message.deleted_at?'تم حذف هذه الرسالة':(message.body||'مرفق')));
    preview.append(el('small','',timeLabel(message.created_at)));
    body.append(preview);
    if(message.deleted_at){addNotice(body,'هذه الرسالة محذوفة ولا يمكن تعديلها أو إعادة التفاعل معها.');return;}
    addSection(body,'تفاعل سريع');
    const tray=el('div','rim-suite-reaction-grid');
    reactionChoices.forEach(emoji=>{
      const b=el('button','rim-suite-reaction',emoji);b.type='button';b.setAttribute('aria-label','التفاعل '+emoji);
      b.addEventListener('click',async()=>{
        if(typeof window.rimToggleReactionV85==='function'){
          await window.rimToggleReactionV85(message.id,emoji);
        }else{
          const uid=currentUser()?.id;
          const existing=await sb.from('message_reactions').select('emoji')
            .eq('message_id',message.id).eq('user_id',uid).maybeSingle();
          if(existing.error)throw existing.error;
          const result=existing.data?.emoji===emoji
            ?await sb.from('message_reactions').delete().eq('message_id',message.id).eq('user_id',uid)
            :await sb.from('message_reactions').upsert({message_id:message.id,user_id:uid,emoji},{onConflict:'message_id,user_id'});
          if(result.error)throw result.error;
        }
        notify('تم تحديث التفاعل.');
        await window.rimReloadMessagesV100?.();closePanel();
      });
      tray.append(b);
    });
    body.append(tray);
    const savedState=await getSavedState(message.id);
    if(token!==state.renderToken)return;
    addSection(body,'الإجراءات');
    addAction(body,'الرد على الرسالة','الانتقال مباشرة إلى حقل الكتابة مع اقتباس الرسالة','↩',()=>{
      window.rimSetReplyV85?.(message);closePanel();
    });
    addAction(body,'نسخ النص','نسخ محتوى الرسالة إلى الحافظة','▣',async()=>{
      if(!navigator.clipboard?.writeText)throw new Error('النسخ غير مدعوم في هذا المتصفح');
      await navigator.clipboard.writeText(message.body||'');
      notify('تم نسخ النص.');closePanel();
    });
    addAction(body,savedState.saved?'إزالة من المحفوظات':'حفظ الرسالة','حفظها في قائمة الرسائل الخاصة بك','☆',async()=>{
      const uid=currentUser()?.id;
      const result=savedState.saved
        ?await sb.from('saved_messages').delete().eq('message_id',message.id).eq('user_id',uid)
        :await sb.from('saved_messages').insert({message_id:message.id,user_id:uid});
      if(result.error)throw result.error;
      notify(savedState.saved?'أزيلت الرسالة من المحفوظات.':'حُفظت الرسالة.');
      await renderPanel();
    });
    addAction(body,savedState.pinned?'إدارة تثبيت الرسالة':'تثبيت الرسالة','تظهر في أعلى المحادثة لمدة تختارها','📌',()=>navigate('pinned',{message}));
    addAction(body,'إعادة توجيه','إرسال نسخة إلى محادثة أخرى','➦',()=>navigate('forward',{message}));
    if(message.sender_id===currentUser()?.id){
      const age=Date.now()-new Date(message.created_at).getTime();
      if(age<=15*60*1000){
        addAction(body,'تعديل الرسالة','متاح لمدة 15 دقيقة من وقت الإرسال','✎',()=>navigate('edit',{message}));
      }
      if(age<=48*60*60*1000){
        addAction(body,'حذف لدى الجميع','استبدال محتوى الرسالة بإشعار حذف لدى المشاركين','⌫',()=>{
          const confirm=el('div','rim-suite-confirm');
          confirm.append(el('p','','سيختفي محتوى الرسالة لدى جميع المشاركين. لا يمكن التراجع عن ذلك.'));
          addButton(confirm,'تأكيد الحذف',async()=>{
            const path=message.attachment_path;
            const result=await sb.from('messages').update({
              deleted_at:new Date().toISOString(),deleted_by:currentUser().id
            }).eq('id',message.id).eq('sender_id',currentUser().id);
            if(result.error)throw result.error;
            if(path)await sb.storage.from('rim-chat').remove([path]);
            notify('حُذفت الرسالة لدى الجميع.');
            await window.rimReloadMessagesV100?.();closePanel();
          },{className:'danger'});
          body.append(confirm);
        },'danger');
      }
    }
    addAction(body,'إخفاء لدي فقط','تختفي من حسابك دون تغيير نسخة الآخرين','⌫',async()=>{
      const result=await sb.from('message_hidden_for_users').insert(
        {message_id:message.id,user_id:currentUser().id}
      );
      if(result.error)throw result.error;
      notify('أُخفيت الرسالة من حسابك فقط.');
      await window.rimReloadMessagesV100?.();closePanel();
    },'danger');
    if(message.sender_id!==currentUser()?.id){
      addAction(body,'الإبلاغ عن الرسالة','إرسال محتوى الرسالة للمراجعة مع سبب البلاغ','⚑',()=>navigate('report',{targetType:'message',targetId:message.id}));
    }
  }
  function renderSearch(body,token){
    addNotice(body,'يبحث هذا القسم في نصوص الرسائل داخل المحادثة الحالية فقط.');
    const form=el('form','rim-suite-search-form');
    const input=el('input','rim-suite-input');input.type='search';input.placeholder='اكتب كلمة أو عبارة للبحث';input.autocomplete='off';
    const submit=el('button','rim-suite-primary','بحث');submit.type='submit';
    const results=el('div','rim-suite-results');
    form.append(input,submit);body.append(form,results);
    form.addEventListener('submit',async event=>{
      event.preventDefault();const term=input.value.trim();
      if(term.length<2){addNotice(results,'اكتب حرفين على الأقل.','warning');return;}
      results.replaceChildren();addNotice(results,'جارٍ البحث...');
      const escaped=term.replace(/[\\%_]/g,'\\$&');
      const found=await sb.from('messages')
        .select('id,conversation_id,body,created_at,sender_id,deleted_at,attachment_type')
        .eq('conversation_id',conversationId()).ilike('body','%'+escaped+'%')
        .order('created_at',{ascending:false}).limit(100);
      if(token!==state.renderToken)return;
      results.replaceChildren();
      if(found.error){addNotice(results,'تعذر البحث. حاول مجدداً.','error');return;}
      if(!found.data?.length){addNotice(results,'لم نعثر على نتائج لهذه العبارة.');return;}
      addNotice(results,'النتائج: '+found.data.length);
      found.data.forEach(message=>{
        addAction(results,message.deleted_at?'رسالة محذوفة':(message.body||'مرفق'),
          timeLabel(message.created_at),'⌕',async()=>{
            await window.rimRevealMessageV100?.(message.id);closePanel();
          });
      });
    });
  }
  async function renderMedia(body,token){
    const conv=conversationId();
    const [attachments,allMessages]=await Promise.all([
      sb.from('messages').select('id,body,created_at,attachment_path,attachment_type,deleted_at')
        .eq('conversation_id',conv).not('attachment_path','is',null)
        .order('created_at',{ascending:false}).limit(100),
      sb.from('messages').select('id,body,created_at,deleted_at')
        .eq('conversation_id',conv).order('created_at',{ascending:false}).limit(100)
    ]);
    if(token!==state.renderToken)return;
    if(attachments.error)throw attachments.error;
    if(allMessages.error)throw allMessages.error;
    const list=attachments.data||[];
    const links=(allMessages.data||[]).filter(m=>/https?:\/\/\S+/i.test(m.body||''));
    addSection(body,'المرفقات');
    if(!list.length)addNotice(body,'لا توجد مرفقات في هذه المحادثة بعد.');
    for(const item of list){
      if(item.deleted_at)continue;
      const row=el('div','rim-suite-media-row');
      let preview=null;
      if(item.attachment_type==='image')preview=el('span','rim-suite-media-icon','▧');
      else if(item.attachment_type==='video')preview=el('span','rim-suite-media-icon','▶');
      else if(item.attachment_type==='audio')preview=el('span','rim-suite-media-icon','♫');
      else preview=el('span','rim-suite-media-icon','📎');
      const text=el('div','rim-suite-media-copy');
      text.append(el('strong','',item.attachment_type==='image'?'صورة':item.attachment_type==='video'?'فيديو':item.attachment_type==='audio'?'رسالة صوتية':'ملف'));
      text.append(el('small','',timeLabel(item.created_at)));
      const open=el('button','rim-suite-small-button','فتح');
      open.type='button';open.addEventListener('click',async()=>{
        await window.rimRevealMessageV100?.(item.id);closePanel();
      });
      row.append(preview,text,open);body.append(row);
    }
    addSection(body,'الروابط');
    if(!links.length)addNotice(body,'لا توجد روابط ظاهرة ضمن آخر 100 رسالة محمّلة.');
    links.forEach(item=>{
      const url=(item.body.match(/https?:\/\/\S+/i)||[])[0];
      if(!url)return;
      const link=el('a','rim-suite-link',url);
      link.href=url;link.target='_blank';link.rel='noopener noreferrer';
      body.append(link);
    });
  }
  async function renderPinned(body,token){
    const pins=await sb.from('message_pins')
      .select('message_id,pinned_at,expires_at,messages!inner(id,conversation_id,body,created_at,sender_id,deleted_at)')
      .eq('messages.conversation_id',conversationId())
      .order('pinned_at',{ascending:false}).limit(10);
    if(pins.error)throw pins.error;
    const active=(pins.data||[]).filter(pin=>!pin.expires_at||new Date(pin.expires_at).getTime()>Date.now());
    if(state.message){
      const currentPin=active.find(pin=>pin.message_id===state.message.id);
      addSection(body,currentPin?'إدارة تثبيت الرسالة':'تثبيت هذه الرسالة');
      if(currentPin){
        addButton(body,'إلغاء تثبيت الرسالة',async()=>{
          const removed=await sb.from('message_pins').delete().eq('message_id',state.message.id);
          if(removed.error)throw removed.error;
          notify('أزيل تثبيت الرسالة.');
          await renderPanel();await renderPinnedBanner();
        },{className:'danger'});
      }else{
        const duration=el('select','rim-suite-select');
        [['86400000','24 ساعة'],['604800000','7 أيام'],['2592000000','30 يوماً'],['0','دون انتهاء']].forEach(([value,label])=>{
          const option=el('option','',label);option.value=value;duration.append(option);
        });
        addField(body,'مدة التثبيت',duration);
        addButton(body,'تثبيت الرسالة',async()=>{
          const millis=Number(duration.value);
          const expires=millis?new Date(Date.now()+millis).toISOString():null;
          const result=await sb.from('message_pins').insert({
            message_id:state.message.id,pinned_by:currentUser().id,expires_at:expires
          });
          if(result.error){
            if(result.error.code==='23514')throw new Error('وصلت هذه المحادثة إلى الحد الأقصى وهو أربع رسائل مثبتة.');
            throw result.error;
          }
          notify('ثُبّتت الرسالة في المحادثة.');
          await renderPanel();await renderPinnedBanner();
        });
      }
    }
    if(!active.length){addNotice(body,'لا توجد رسائل مثبتة حالياً.');return;}
    const local=active.map(pin=>({...pin,message:Array.isArray(pin.messages)?pin.messages[0]:pin.messages}))
      .filter(pin=>pin.message?.conversation_id===conversationId())
      .sort((a,b)=>new Date(b.pinned_at).getTime()-new Date(a.pinned_at).getTime());
    if(!local.length){addNotice(body,'لا توجد رسائل مثبتة في هذه المحادثة.');return;}
    local.forEach(record=>{
      const message=record.message;
      const pin=record;
      const row=el('div','rim-suite-pin-row');
      row.append(el('div','rim-suite-pin-icon','📌'));
      const copy=el('div','rim-suite-pin-copy');
      copy.append(el('strong','',message.deleted_at?'رسالة محذوفة':(message.body||'مرفق')));
      copy.append(el('small','',pin?.expires_at?'تنتهي في '+timeLabel(pin.expires_at):'لا تنتهي'));
      const open=el('button','rim-suite-small-button','عرض');
      open.type='button';open.addEventListener('click',async()=>{await window.rimRevealMessageV100?.(message.id);closePanel();});
      const unpin=el('button','rim-suite-small-button danger','إزالة');
      unpin.type='button';unpin.addEventListener('click',async()=>{
        const result=await sb.from('message_pins').delete().eq('message_id',message.id);
        if(result.error)throw result.error;
        notify('أزيل تثبيت الرسالة.');await renderPanel();await renderPinnedBanner();
      });
      row.append(copy,open,unpin);body.append(row);
    });
    if(active.length>=4)addNotice(body,'يمكن تثبيت أربع رسائل نشطة كحد أقصى في المحادثة.','warning');
  }
  async function renderSaved(body,token){
    const result=await sb.from('saved_messages').select('message_id,saved_at')
      .eq('user_id',currentUser().id).order('saved_at',{ascending:false}).limit(100);
    if(result.error)throw result.error;
    const ids=result.data?.map(x=>x.message_id)||[];
    if(!ids.length){addNotice(body,'لم تحفظ أي رسائل بعد.');return;}
    const messages=await sb.from('messages')
      .select('id,conversation_id,body,created_at,sender_id,deleted_at,attachment_type')
      .in('id',ids).order('created_at',{ascending:false});
    if(token!==state.renderToken)return;
    if(messages.error)throw messages.error;
    const byId=new Map((result.data||[]).map(x=>[x.message_id,x]));
    (messages.data||[]).forEach(message=>{
      const row=el('div','rim-suite-saved-row');
      const copy=el('div','rim-suite-saved-copy');
      copy.append(el('strong','',message.deleted_at?'رسالة محذوفة':(message.body||'مرفق')));
      copy.append(el('small','',timeLabel(byId.get(message.id)?.saved_at||message.created_at)));
      const open=el('button','rim-suite-small-button','فتح');
      open.type='button';open.addEventListener('click',async()=>{
        if(message.conversation_id!==conversationId()){
          const destination=document.querySelector('#chatList .rim-chat-row[data-conversation-id="'+message.conversation_id+'"]');
          const peer=destination?.dataset.peerId||null;
          const isDestinationGroup=destination?.dataset.group==='1';
          const groupId=destination?.dataset.groupId||null;
          const label=destination?.querySelector('.rim-chat-row-info b')?.textContent||'محادثة';
          await window.rimOpenConversation?.(message.conversation_id,label,{
            peerId:isDestinationGroup?null:peer,
            groupId:isDestinationGroup?groupId:null
          });
        }
        const revealed=await window.rimRevealMessageV100?.(message.id);
        closePanel();
        if(!revealed)notify('لم تعد الرسالة متاحة في سجل المحادثة.');
      });
      const remove=el('button','rim-suite-small-button danger','إزالة');
      remove.type='button';remove.addEventListener('click',async()=>{
        const deleted=await sb.from('saved_messages').delete().eq('message_id',message.id).eq('user_id',currentUser().id);
        if(deleted.error)throw deleted.error;
        notify('أزيلت من المحفوظات.');await renderPanel();
      });
      row.append(copy,open,remove);body.append(row);
    });
  }
  async function renderMembers(body,token){
    if(isGroup()){
      const groupId=window.rimActiveConversationGroupId;
      const [members,roles]=await Promise.all([
        sb.from('conversation_members').select('user_id,joined_at,profiles(display_name,city,avatar_path)')
          .eq('conversation_id',conversationId()).order('joined_at',{ascending:true}),
        sb.from('group_members').select('user_id,role').eq('group_id',groupId)
      ]);
      if(token!==state.renderToken)return;
      if(members.error)throw members.error;
      if(roles.error)throw roles.error;
      const roleMap=new Map((roles.data||[]).map(x=>[x.user_id,x.role]));
      (members.data||[]).forEach(member=>{
        const profile=Array.isArray(member.profiles)?member.profiles[0]:member.profiles||{};
        const row=el('div','rim-suite-member-row');
        const avatar=el('span','rim-suite-member-avatar',profile.display_name?.slice(0,1)||'👤');
        const copy=el('div','rim-suite-member-copy');
        copy.append(el('strong','',profile.display_name||'عضو اطلعلي'));
        copy.append(el('small','',(roleMap.get(member.user_id)||'عضو')+' · '+(profile.city||'موريتانيا')));
        row.append(avatar,copy);
        if(member.user_id!==currentUser().id){
          const dm=el('button','rim-suite-small-button','مراسلة');
          dm.type='button';dm.addEventListener('click',async()=>{
            await window.rimOpenDirectConversation?.(member.user_id,profile.display_name||'عضو',profile.avatar_path);
            closePanel();
          });
          row.append(dm);
        }
        body.append(row);
      });
    }else{
      const peer=state.peer||await getPeer();
      if(!peer){addNotice(body,'لم نتمكن من تحديد الطرف الآخر.');return;}
      renderHomeIdentity(body,peer.profile);
      addAction(body,'فتح الملف الشخصي','تفاصيل الحساب والمنشورات العامة','👤',()=>{
        const profileButton=$('rimChatProfile');
        if(profileButton){profileButton.dataset.rimProfileId=peer.user_id;profileButton.hidden=false;closePanel();profileButton.click();}
      });
      addNotice(body,'هذه محادثة فردية وتضم حسابين فقط.');
    }
  }
  async function renderInfo(body,token){
    if(isGroup()){
      const group=state.group||await getGroup();
      if(token!==state.renderToken)return;
      if(!group){addNotice(body,'تعذر تحميل معلومات المجموعة.','error');return;}
      renderHomeIdentity(body,{display_name:group.name,city:group.city});
      addSection(body,'نبذة المجموعة');
      body.append(el('p','rim-suite-description',group.description||'لا يوجد وصف للمجموعة.'));
      const facts=el('div','rim-suite-facts');
      facts.append(el('span','',group.category||'عام'),el('span','',group.visibility==='public'?'مجموعة عامة':'مجموعة خاصة'));
      body.append(facts);
      addAction(body,'قائمة الأعضاء','مشاهدة المشاركين والأدوار','👥',()=>navigate('members'));
      addAction(body,'البحث في الرسائل','العثور على نص داخل المجموعة','⌕',()=>navigate('search'));
      addAction(body,'الوسائط والملفات','الملفات المشتركة في المجموعة','▧',()=>navigate('media'));
      return;
    }
    const peer=state.peer||await getPeer();
    if(token!==state.renderToken)return;
    if(!peer){addNotice(body,'تعذر تحميل بيانات الطرف الآخر.','error');return;}
    renderHomeIdentity(body,peer.profile);
    body.append(el('p','rim-suite-description',peer.profile?.bio||'لا توجد نبذة شخصية.'));
    const facts=el('div','rim-suite-facts');
    facts.append(el('span','',peer.profile?.city||'موريتانيا'),el('span','',peer.profile?.username?'@'+peer.profile.username:''));
    body.append(facts);
    addAction(body,'عرض الملف الشخصي','المنشورات والصور والبيانات العامة','👤',()=>{
      const btn=$('rimChatProfile');
      if(btn){btn.dataset.rimProfileId=peer.user_id;btn.hidden=false;closePanel();btn.click();}
    });
    addAction(body,'إرسال بلاغ','إذا كان هناك محتوى أو سلوك مخالف','⚑',()=>navigate('report',{targetType:'profile',targetId:peer.user_id}));
    addAction(body,'الحظر','منع الرسائل المباشرة من هذا الحساب','⛔',()=>navigate('block'));
  }
  async function renderPrivacy(body,token){
    const prefs=await getPreference();
    if(token!==state.renderToken)return;
    addSection(body,'إشعارات المحادثة');
    const muteValue=prefs.muted_until&&new Date(prefs.muted_until).getTime()>Date.now()?prefs.muted_until:null;
    const status=el('div','rim-suite-status',muteValue?'مكتوم حتى '+timeLabel(muteValue):'التنبيهات غير مكتومة');
    body.append(status);
    const muteSelect=el('select','rim-suite-select');
    [['0','إيقاف الكتم'],['28800000','8 ساعات'],['604800000','أسبوع واحد'],['315360000000','سنة واحدة']].forEach(([v,l])=>{
      const option=el('option','',l);option.value=v;muteSelect.append(option);
    });
    addField(body,'مدة الكتم',muteSelect);
    addButton(body,'حفظ مدة الكتم',async()=>{
      const ms=Number(muteSelect.value);
      await savePreference({muted_until:ms?new Date(Date.now()+ms).toISOString():null});
      notify(ms?'تم كتم هذه المحادثة.':'ألغيت حالة الكتم.');
      await renderPanel();
    });
    addSection(body,'خيارات الخصوصية');
    const readReceipts=el('input','');readReceipts.type='checkbox';readReceipts.checked=prefs.show_read_receipts!==false;
    addField(body,'إظهار إيصالات القراءة',readReceipts);
    const composing=el('input','');composing.type='checkbox';composing.checked=prefs.show_composing!==false;
    addField(body,'إظهار أنك تكتب أو تسجل صوتاً',composing);
    addButton(body,'حفظ إعدادات الخصوصية',async()=>{
      await savePreference({show_read_receipts:readReceipts.checked,show_composing:composing.checked});
      notify('حُفظت إعدادات الخصوصية.');
    });
    addNotice(body,'تؤثر هذه الإعدادات على المحادثة الحالية فقط. لا يعني الكتم حذف الرسائل أو إيقاف استقبالها.');
  }
  async function renderTheme(body,token){
    const prefs=await getPreference();
    if(token!==state.renderToken)return;
    addNotice(body,'المظهر الذي تختاره يظهر في هذه المحادثة على أجهزتك.');
    const grid=el('div','rim-suite-theme-grid');
    themes.forEach(theme=>{
      const b=el('button','rim-suite-theme '+(prefs.theme_key===theme.key?'active':''));
      b.type='button';
      const swatch=el('span','rim-suite-theme-swatch');swatch.style.background=theme.color;
      b.append(swatch,el('strong','',theme.label));
      b.addEventListener('click',async()=>{
        await savePreference({theme_key:theme.key});
        notify('تم تحديث مظهر المحادثة.');
        await renderPanel();
      });
      grid.append(b);
    });
    body.append(grid);
  }
  function renderReport(body,token){
    const targetType=state.data?.targetType||'profile';
    const targetId=state.data?.targetId||null;
    if(!targetId){addNotice(body,'تعذر تحديد العنصر المراد الإبلاغ عنه.','error');return;}
    addNotice(body,'يراجع فريق الإشراف البلاغات. أرسل معلومات صحيحة ومختصرة.');
    const reason=el('textarea','rim-suite-textarea');reason.rows=5;reason.maxLength=500;reason.placeholder='اشرح سبب البلاغ (3 إلى 500 حرف).';
    const counter=el('small','rim-suite-counter','0 / 500');
    reason.addEventListener('input',()=>counter.textContent=reason.value.length+' / 500');
    addField(body,'سبب البلاغ',reason);body.append(counter);
    addButton(body,'إرسال البلاغ',async()=>{
      const value=reason.value.trim();
      if(value.length<3||value.length>500){addNotice(body,'يجب أن يكون سبب البلاغ بين 3 و500 حرف.','warning');return;}
      const result=await sb.from('reports').insert({
        reporter_id:currentUser().id,target_type:targetType,target_id:targetId,reason:value
      });
      if(result.error)throw result.error;
      notify('تم إرسال البلاغ للمراجعة.');
      closePanel();
    },{});
  }
  async function renderBlock(body,token){
    const peer=state.peer||await getPeer();
    if(token!==state.renderToken)return;
    if(!peer?.user_id){addNotice(body,'الحظر متاح فقط في المحادثات الفردية.','warning');return;}
    const uid=currentUser().id;
    const [ownBlock,peerBlock]=await Promise.all([
      sb.from('user_blocks').select('blocked_id').eq('blocker_id',uid).eq('blocked_id',peer.user_id).maybeSingle(),
      sb.from('user_blocks').select('blocker_id').eq('blocker_id',peer.user_id).eq('blocked_id',uid).maybeSingle()
    ]);
    if(ownBlock.error)throw ownBlock.error;
    if(peerBlock.error)throw peerBlock.error;
    if(ownBlock.data){
      addNotice(body,'هذا الحساب محظور من طرفك. لن تصله رسائل مباشرة منك.');
      addButton(body,'إلغاء الحظر',async()=>{
        const result=await sb.from('user_blocks').delete().eq('blocker_id',uid).eq('blocked_id',peer.user_id);
        if(result.error)throw result.error;
        notify('تم إلغاء الحظر.');await renderPanel();
      });
    }else if(peerBlock.data){
      addNotice(body,'لا يمكنك إرسال رسائل إلى هذا الحساب حالياً. قد يكون الطرف الآخر قد حظرك.','warning');
    }else{
      addNotice(body,'سيمنع الحظر الرسائل المباشرة الجديدة بين الحسابين. لن يحذف سجل المحادثة لدى الطرف الآخر.','warning');
      addButton(body,'تأكيد حظر الحساب',async()=>{
        const result=await sb.from('user_blocks').insert({blocker_id:uid,blocked_id:peer.user_id});
        if(result.error&&result.error.code!=='23505')throw result.error;
        notify('تم حظر الحساب.');
        closePanel();$('backChats')?.click();
        await window.rimReloadChatsV100?.();
      },{className:'danger'});
    }
    addAction(body,'الإبلاغ عن الحساب','يمكنك إرسال بلاغ دون حظر الحساب','⚑',()=>navigate('report',{targetType:'profile',targetId:peer.user_id}));
  }
  async function renderBlocked(body,token){
    const result=await sb.from('user_blocks')
      .select('blocked_id,created_at')
      .eq('blocker_id',currentUser().id).order('created_at',{ascending:false}).limit(100);
    if(token!==state.renderToken)return;
    if(result.error)throw result.error;
    if(!result.data?.length){addNotice(body,'لا توجد حسابات حظرتها.');return;}
    const ids=result.data.map(row=>row.blocked_id);
    const profiles=await sb.from('profiles').select('id,display_name,city,avatar_path').in('id',ids);
    if(token!==state.renderToken)return;
    if(profiles.error)throw profiles.error;
    const profileMap=new Map((profiles.data||[]).map(profile=>[profile.id,profile]));
    result.data.forEach(row=>{
      const profile=profileMap.get(row.blocked_id)||{};
      const item=el('div','rim-suite-member-row');
      item.append(el('span','rim-suite-member-avatar',profile.display_name?.slice(0,1)||'👤'));
      const copy=el('div','rim-suite-member-copy');
      copy.append(el('strong','',profile.display_name||'حساب محظور'),el('small','',profile.city||''));
      const unblock=el('button','rim-suite-small-button','إلغاء الحظر');
      unblock.type='button';unblock.addEventListener('click',async()=>{
        const r=await sb.from('user_blocks').delete().eq('blocker_id',currentUser().id).eq('blocked_id',row.blocked_id);
        if(r.error)throw r.error;
        notify('تم إلغاء الحظر.');await renderPanel();
      });
      item.append(copy,unblock);body.append(item);
    });
  }
  function renderEdit(body,token){
    const message=state.data?.message||state.message;
    if(!message||message.deleted_at||message.sender_id!==currentUser().id){addNotice(body,'لا يمكن تعديل هذه الرسالة.','warning');return;}
    if(Date.now()-new Date(message.created_at).getTime()>15*60*1000){addNotice(body,'انتهت مهلة تعديل الرسالة وهي 15 دقيقة.','warning');return;}
    const textarea=el('textarea','rim-suite-textarea');textarea.rows=5;textarea.maxLength=5000;textarea.value=message.body||'';
    addField(body,'نص الرسالة',textarea);
    addButton(body,'حفظ التعديل',async()=>{
      const value=textarea.value.trim();
      if(!value||value.length>5000){addNotice(body,'يجب إدخال نص لا يتجاوز 5000 حرف.','warning');return;}
      const result=await sb.from('messages').update({body:value}).eq('id',message.id).eq('sender_id',currentUser().id);
      if(result.error)throw result.error;
      notify('تم تعديل الرسالة.');await window.rimReloadMessagesV100?.();closePanel();
    });
  }
  async function renderForward(body,token){
    const message=state.data?.message||state.message;
    if(!message||message.deleted_at){addNotice(body,'لا يمكن إعادة توجيه هذه الرسالة.','warning');return;}
    const rows=[...document.querySelectorAll('#chatList .rim-chat-row')].filter(row=>row.dataset.conversationId!==conversationId());
    if(!rows.length){addNotice(body,'لا توجد محادثات أخرى لإعادة التوجيه إليها.');return;}
    addNotice(body,'اختر محادثة لإرسال نسخة من الرسالة إليها.');
    rows.forEach(row=>{
      const label=row.querySelector('.rim-chat-row-info b')?.textContent||'محادثة';
      addAction(body,label,'إعادة التوجيه إلى هذه المحادثة','➦',async()=>{
        const result=await window.rimForwardMessageV100?.(message,row.dataset.conversationId);
        if(result===false)throw new Error('تعذرت إعادة التوجيه');
        closePanel();
      });
    });
  }
  async function renderClear(body,token){
    addNotice(body,'سيتم إخفاء الرسائل من قائمتك أنت فقط. سيظل الآخرون يرون نسخهم، ولن يُحذف حساب أي مشارك.','warning');
    addButton(body,'إخفاء رسائل المحادثة من حسابي',async()=>{
      const ids=[];
      for(let offset=0;offset<50000;offset+=1000){
        const batch=await sb.from('messages').select('id')
          .eq('conversation_id',conversationId()).order('created_at',{ascending:false})
          .range(offset,offset+999);
        if(batch.error)throw batch.error;
        ids.push(...(batch.data||[]).map(x=>x.id));
        if((batch.data||[]).length<1000)break;
        if(offset>=49000)throw new Error('المحادثة كبيرة جداً لإخفائها دفعة واحدة. استخدم أرشفة المحادثة بدلاً من ذلك.');
      }
      if(!ids.length){notify('لا توجد رسائل لإخفائها.');closePanel();return;}
      const records=ids.map(message_id=>({message_id,user_id:currentUser().id}));
      for(let i=0;i<records.length;i+=100){
        const saved=await sb.from('message_hidden_for_users').upsert(records.slice(i,i+100),{onConflict:'message_id,user_id',ignoreDuplicates:true});
        if(saved.error)throw saved.error;
      }
      notify('أُخفيت الرسائل من حسابك.');
      await window.rimReloadMessagesV100?.();closePanel();
    },{className:'danger'});
  }
  async function renderPinnedBanner(){
    const host=$('rimPinnedBannerV100');
    if(!host||!conversationId())return;
    host.replaceChildren();host.hidden=true;
    const pins=await sb.from('message_pins')
      .select('message_id,expires_at,pinned_at,messages!inner(id,conversation_id,body,deleted_at,created_at)')
      .eq('messages.conversation_id',conversationId())
      .order('pinned_at',{ascending:false}).limit(10);
    if(pins.error)return;
    const active=(pins.data||[]).filter(p=>!p.expires_at||new Date(p.expires_at).getTime()>Date.now())
      .map(p=>({...p,message:Array.isArray(p.messages)?p.messages[0]:p.messages}))
      .filter(p=>p.message?.conversation_id===conversationId());
    if(!active.length)return;
    const item=active[0].message,pin=active[0];
    const b=el('button','rim-pinned-banner-button');
    b.type='button';
    b.append(el('span','rim-pinned-banner-icon','📌'));
    const copy=el('span','rim-pinned-banner-copy');
    copy.append(el('strong','',item.deleted_at?'رسالة محذوفة':(item.body||'رسالة مثبتة')),el('small','',pin?.expires_at?'مثبتة حتى '+timeLabel(pin.expires_at):'رسالة مثبتة'));
    b.append(copy,el('span','rim-pinned-banner-more','عرض المثبتات'));
    b.addEventListener('click',()=>openPanel('pinned'));
    host.append(b);host.hidden=false;
  }
  function install(){
    // Replace the old native-dialog and floating-menu entry points.
    window.rimOpenMoreActionsV86=()=>openPanel('home');
    window.rimCloseMoreActionsV88=closePanel;
    window.rimOpenMessageMenuV86=(id)=>{
      const message=window.rimV78MessageById?.get(id);
      if(!message)return false;
      openPanel('message',{message});return true;
    };

    document.addEventListener('click',event=>{
      const target=event.target?.nodeType===1?event.target:event.target?.parentElement;
      if(!target)return;
      if(target.closest('#chatDetails')){
        event.preventDefault();event.stopImmediatePropagation();openPanel('info');return;
      }
      if(target.closest('#chatPrivacy')){
        event.preventDefault();event.stopImmediatePropagation();openPanel('privacy');return;
      }
      if(target.closest('#rimSearchChatV89')){
        event.preventDefault();event.stopImmediatePropagation();openPanel('search');return;
      }
      if(target.closest('#rimChatProfile')){
        // The existing profile route remains the owner of the profile display.
        return;
      }
    },true);

    const chatBody=$('chatBody');
    if(chatBody){
      const observer=new MutationObserver(()=>{
        window.clearTimeout(chatBody._rimPinnedTimer);
        chatBody._rimPinnedTimer=window.setTimeout(()=>void renderPinnedBanner(),250);
      });
      observer.observe(chatBody,{childList:true});
    }
    const chatName=$('chatName');
    const applyActiveConversationTheme=async()=>{
      const conv=conversationId(),uid=currentUser()?.id;
      if(!conv||!uid)return;
      const result=await sb.from('conversation_preferences').select('theme_key')
        .eq('conversation_id',conv).eq('user_id',uid).maybeSingle();
      if(result.error)return;
      applyTheme(result.data?.theme_key||'default');
      const details=$('chatDetails');
      if(details)details.textContent=isGroup()?'الأعضاء':'المعلومات';
    };
    if(chatName){
      const observer=new MutationObserver(()=>{
        void renderPinnedBanner();
        void applyActiveConversationTheme();
      });
      observer.observe(chatName,{childList:true,characterData:true,subtree:true});
      void applyActiveConversationTheme();
    }
    document.addEventListener('keydown',event=>{
      if(event.key==='Escape'&&!panel.hidden){
        if(state.stack.length)goBack();else closePanel();
      }
    });
    const filterHost=$('rimChatFilters');
    if(filterHost){
      filterHost.addEventListener('click',event=>{
        const button=event.target?.closest?.('[data-filter]');
        if(!button)return;
        filterHost.querySelectorAll('[data-filter]').forEach(item=>item.classList.toggle('active',item===button));
        const list=$('chatList');
        if(list){list.dataset.filter=button.dataset.filter;window.rimReloadChatsV100?.();}
      });
    }
    void renderPinnedBanner();
  }

  install();
  window.rimOpenMessengerPanelV100=()=>openPanel('home');
  window.rimOpenMessengerProfileV100=()=>openPanel('info');
  window.rimCloseMessengerPanelV100=closePanel;
  window.rimOpenMessageActionsV100=message=>{
    if(message?.id)openPanel('message',{message});
  };
})();