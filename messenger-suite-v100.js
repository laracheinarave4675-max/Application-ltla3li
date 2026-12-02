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
      members:'الأعضاء',polls:'استفتاءات المجموعة',events:'فعاليات المجموعة',admin:'إدارة المجموعة',
      search:'البحث في المحادثة',media:'الوسائط والروابط والملفات',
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
        case 'polls': await renderPolls(body,token);break;
        case 'events': await renderGroupEvents(body,token);break;
        case 'admin': await renderGroupAdmin(body,token);break;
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
      .select('show_read_receipts,show_composing,archived_at,pinned_at,is_favorite,muted_until,theme_key,mute_group_mentions')
      .eq('conversation_id',conv).eq('user_id',uid).maybeSingle();
    if(result.error)throw result.error;
    return result.data||{show_read_receipts:true,show_composing:true,archived_at:null,pinned_at:null,is_favorite:false,muted_until:null,theme_key:'default',mute_group_mentions:false};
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
      .select('id,name,description,city,category,created_by,visibility,join_approval_required,announcement_only,avatar_path,cover_path')
      .eq('id',groupId).maybeSingle();
    if(result.error)throw result.error;
    return result.data||null;
  }
  function randomInviteTokenV103(){
    const bytes=new Uint8Array(32);crypto.getRandomValues(bytes);
    return Array.from(bytes,value=>value.toString(16).padStart(2,'0')).join('');
  }
  async function sha256HexV103(value){
    const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value));
    return Array.from(new Uint8Array(digest),byte=>byte.toString(16).padStart(2,'0')).join('');
  }
  async function getGroupRole(groupId=window.rimActiveConversationGroupId){
    const uid=currentUser()?.id;
    if(!uid||!groupId)return null;
    const group=state.group||await getGroup();
    if(group?.created_by===uid)return 'owner';
    const result=await sb.from('group_members').select('role')
      .eq('group_id',groupId).eq('user_id',uid).maybeSingle();
    if(result.error)throw result.error;
    return result.data?.role||null;
  }
  function groupDateLabel(value){
    try{return new Intl.DateTimeFormat('ar-MR',{dateStyle:'medium',timeStyle:'short'}).format(new Date(value));}
    catch{return String(value||'');}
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
      addNotice(body,'اكتب @all في بداية الرسالة لتنبيه أعضاء المجموعة. في المجموعات التي تضم أكثر من 32 عضواً، التنبيه متاح للمنشئ والمشرفين فقط، مع مهلة لمنع التكرار.');
      addSection(body,'المجموعة');
      addAction(body,'استفتاءات المجموعة','اسأل الأعضاء واجمع اختياراتهم داخل المحادثة','☑',()=>navigate('polls'));
      addAction(body,'فعاليات المجموعة','أنشئ موعداً أو لقاءً وشاركه مع جميع الأعضاء','📅',()=>navigate('events'));
      addAction(body,'معلومات المجموعة','الوصف والأعضاء وبيانات المجموعة','👥',()=>navigate('info'));
      addAction(body,'قائمة الأعضاء','مشاهدة المشاركين والأدوار','♙',()=>navigate('members'));
      const role=await getGroupRole();
      if(token!==state.renderToken)return;
      if(role==='owner'||role==='moderator'){
        addAction(body,'إدارة المجموعة','إدارة الأعضاء والأدوار وبيانات المجموعة','⚙',()=>navigate('admin'));
      }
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
      const groupId=window.rimActiveConversationGroupId,uid=currentUser()?.id;
      const [members,roles,tags]=await Promise.all([
        sb.from('conversation_members').select('user_id,joined_at,profiles(display_name,city,avatar_path)')
          .eq('conversation_id',conversationId()).order('joined_at',{ascending:true}),
        sb.from('group_members').select('user_id,role').eq('group_id',groupId),
        sb.from('group_member_tags').select('user_id,tag').eq('group_id',groupId)
      ]);
      if(token!==state.renderToken)return;
      if(members.error)throw members.error;
      if(roles.error)throw roles.error;
      if(tags.error)throw tags.error;
      const roleMap=new Map((roles.data||[]).map(x=>[x.user_id,x.role]));
      const tagMap=new Map((tags.data||[]).map(x=>[x.user_id,x.tag]));
      const ownTag=tagMap.get(uid)||'';
      addSection(body,'وسمي داخل هذه المجموعة');
      const tagCard=el('section','rim-group-create-card-v102 rim-group-member-tag-editor-v103');
      const tagInput=el('input','rim-suite-input');tagInput.type='text';tagInput.maxLength=48;
      tagInput.value=ownTag;tagInput.placeholder='مثلاً: المنسق، ولي أمر، طالب...';
      addField(tagCard,'وسم قصير يوضح دورك في هذه المجموعة',tagInput);
      addButton(tagCard,'حفظ الوسم',async()=>{
        const value=tagInput.value.trim();
        if(!value){
          const removed=await sb.from('group_member_tags').delete().eq('group_id',groupId).eq('user_id',uid);
          if(removed.error)throw removed.error;
          notify('أزيل وسمك من المجموعة.');
        }else{
          if(value.length<2||value.length>48){notify('يجب أن يكون الوسم بين حرفين و48 حرفاً.');return;}
          const saved=await sb.from('group_member_tags').upsert({
            group_id:groupId,user_id:uid,tag:value
          },{onConflict:'group_id,user_id'});
          if(saved.error)throw saved.error;
          notify('تم تحديث وسمك في المجموعة.');
        }
        await renderPanel();
      },{className:'rim-suite-primary'});
      body.append(tagCard);
      addSection(body,'أعضاء المجموعة');
      (members.data||[]).forEach(member=>{
        const profile=Array.isArray(member.profiles)?member.profiles[0]:member.profiles||{};
        const row=el('div','rim-suite-member-row');
        const avatar=el('span','rim-suite-member-avatar',profile.display_name?.slice(0,1)||'👤');
        const copy=el('div','rim-suite-member-copy');
        const name=el('strong','',profile.display_name||'عضو اطلعلي');
        const tag=tagMap.get(member.user_id);
        if(tag)name.append(el('span','rim-group-member-tag-v103',tag));
        copy.append(name);
        copy.append(el('small','',(roleMap.get(member.user_id)==='owner'?'منشئ المجموعة':roleMap.get(member.user_id)==='moderator'?'مشرف':'عضو')+' · '+(profile.city||'موريتانيا')));
        row.append(avatar,copy);
        if(member.user_id!==uid){
          const dm=el('button','rim-suite-small-button','مراسلة');
          dm.type='button';dm.addEventListener('click',async()=>{
            await window.rimOpenDirectConversation?.(member.user_id,profile.display_name||'عضو',profile.avatar_path);
            closePanel();
          });
          row.append(dm);
        }
        body.append(row);
      });
      const group=await getGroup();
      if(token!==state.renderToken)return;
      const ownRole=roleMap.get(uid);
      if(group?.created_by===uid||ownRole==='owner'||ownRole==='moderator'){
        addAction(body,'إدارة المجموعة','طلبات الانضمام وروابط الدعوة وصلاحيات الأعضاء','⚙',()=>navigate('admin'));
      }
      addAction(body,'استفتاءات المجموعة','إنشاء استفتاء أو مراجعة النتائج','☑',()=>navigate('polls'));
      addAction(body,'فعاليات المجموعة','المواعيد واللقاءات القادمة','📅',()=>navigate('events'));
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
      addAction(body,'استفتاءات المجموعة','إنشاء استفتاء أو التصويت على استفتاء قائم','☑',()=>navigate('polls'));
      addAction(body,'فعاليات المجموعة','المواعيد واللقاءات القادمة','📅',()=>navigate('events'));
      const role=await getGroupRole();
      if(token!==state.renderToken)return;
      if(role==='owner'||role==='moderator'){
        addAction(body,'إدارة المجموعة','إدارة الأعضاء والأدوار وبيانات المجموعة','⚙',()=>navigate('admin'));
      }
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
  async function renderPolls(body,token){
    const groupId=window.rimActiveConversationGroupId,uid=currentUser()?.id;
    if(!isGroup()||!groupId){addNotice(body,'الاستفتاءات متاحة داخل محادثات المجموعات فقط.','warning');return;}
    const [pollResult,role]=await Promise.all([
      sb.from('group_polls').select('id,question,is_closed,closes_at,created_at,created_by')
        .eq('group_id',groupId).order('created_at',{ascending:false}).limit(50),
      getGroupRole(groupId)
    ]);
    if(token!==state.renderToken)return;
    if(pollResult.error)throw pollResult.error;
    const polls=pollResult.data||[],ids=polls.map(p=>p.id);
    const [optionResult,myVoteResult,countResult]=ids.length?await Promise.all([
      sb.from('group_poll_options').select('id,poll_id,label,sort_order')
        .in('poll_id',ids).order('sort_order',{ascending:true}),
      sb.from('group_poll_votes').select('poll_id,option_id').eq('user_id',uid).in('poll_id',ids),
      sb.rpc('rim_group_poll_results_v102',{target_group_id:groupId})
    ]):[{data:[],error:null},{data:[],error:null},{data:[],error:null}];
    if(token!==state.renderToken)return;
    if(optionResult.error)throw optionResult.error;
    if(myVoteResult.error)throw myVoteResult.error;
    if(countResult.error)throw countResult.error;

    const optionsByPoll=new Map(),votesByPoll=new Map(),myVotes=new Map();
    (optionResult.data||[]).forEach(option=>{
      if(!optionsByPoll.has(option.poll_id))optionsByPoll.set(option.poll_id,[]);
      optionsByPoll.get(option.poll_id).push(option);
    });
    (countResult.data||[]).forEach(item=>{
      if(!votesByPoll.has(item.poll_id))votesByPoll.set(item.poll_id,[]);
      votesByPoll.get(item.poll_id).push(item);
    });
    (myVoteResult.data||[]).forEach(item=>myVotes.set(item.poll_id,item));

    addNotice(body,'صوّت على خيار واحد. يمكنك تغيير اختيارك ما دام الاستفتاء مفتوحاً. تظهر النتائج كأعداد مجمّعة دون كشف هوية المصوّتين.');
    addSection(body,'إنشاء استفتاء');
    const createCard=el('section','rim-group-create-card-v102');
    const question=el('input','rim-suite-input');question.type='text';question.maxLength=180;question.placeholder='ما السؤال الذي تريد طرحه؟';
    addField(createCard,'السؤال',question);
    const deadline=el('input','rim-suite-input');deadline.type='datetime-local';
    const localNow=new Date(Date.now()-new Date().getTimezoneOffset()*60000).toISOString().slice(0,16);
    deadline.min=localNow;
    addField(createCard,'موعد إغلاق التصويت (اختياري)',deadline);
    const optionHost=el('div','rim-group-poll-create-options-v102');
    const optionInputs=[];
    const addPollOption=(value='')=>{
      if(optionInputs.length>=6){notify('الحد الأقصى 6 خيارات.');return;}
      const row=el('div','rim-group-poll-create-option-v102');
      const input=el('input','rim-suite-input');input.type='text';input.maxLength=100;input.placeholder='خيار '+(optionInputs.length+1);input.value=value;
      const remove=el('button','rim-suite-small-button danger','حذف');remove.type='button';
      remove.addEventListener('click',()=>{
        if(optionInputs.length<=2){notify('يجب أن يحتوي الاستفتاء على خيارين على الأقل.');return;}
        const index=optionInputs.indexOf(input);if(index>=0)optionInputs.splice(index,1);
        row.remove();
      });
      row.append(input,remove);optionHost.append(row);optionInputs.push(input);
    };
    addPollOption();addPollOption();createCard.append(optionHost);
    addButton(createCard,'إضافة خيار',()=>addPollOption());
    addButton(createCard,'نشر الاستفتاء',async()=>{
      const values=optionInputs.map(input=>input.value.trim()).filter(Boolean);
      if(question.value.trim().length<3){notify('اكتب سؤالاً من 3 أحرف على الأقل.');return;}
      if(values.length<2||values.length>6){notify('أضف من خيارين إلى 6 خيارات.');return;}
      if(new Set(values.map(value=>value.toLocaleLowerCase())).size!==values.length){notify('لا تكرر الخيار نفسه.');return;}
      let closesAt=null;
      if(deadline.value){
        const date=new Date(deadline.value);
        if(Number.isNaN(date.getTime())||date.getTime()<=Date.now()){notify('اختر موعد إغلاق قادماً وصحيحاً.');return;}
        closesAt=date.toISOString();
      }
      const result=await sb.rpc('rim_create_group_poll_v102',{
        target_group_id:groupId,poll_question:question.value.trim(),poll_options:values,poll_closes_at:closesAt
      });
      if(result.error)throw result.error;
      notify('نُشر الاستفتاء في المجموعة.');
      await renderPanel();
    },{className:'rim-suite-primary'});
    body.append(createCard);

    addSection(body,'استفتاءات المجموعة');
    if(!polls.length){addNotice(body,'لا توجد استفتاءات بعد. أنشئ أول استفتاء لمساعدة الأعضاء على اتخاذ قرار.');return;}
    polls.forEach(poll=>{
      const card=el('article','rim-group-poll-card-v102');
      const heading=el('strong','rim-group-poll-question-v102',poll.question);
      const counts=votesByPoll.get(poll.id)||[];
      const myVote=myVotes.get(poll.id)||null;
      const options=optionsByPoll.get(poll.id)||[];
      const expired=!!poll.closes_at&&new Date(poll.closes_at).getTime()<=Date.now();
      const closed=!!poll.is_closed||expired;
      const total=counts.reduce((sum,item)=>sum+Number(item.vote_count||0),0);
      const status=closed?'منتهٍ':'مفتوح';
      const deadlineText=poll.closes_at?' · يغلق '+groupDateLabel(poll.closes_at):'';
      card.append(heading,el('small','rim-group-poll-meta-v102',total+' صوت · '+status+deadlineText));
      const optionHost=el('div','rim-group-poll-options-v102');
      options.forEach(option=>{
        const count=Number(counts.find(item=>item.option_id===option.id)?.vote_count||0);
        const percent=total?Math.round(count/total*100):0;
        if(myVote||closed){
          const row=el('div','rim-group-poll-result-v102');
          const line=el('div','rim-group-poll-result-line-v102');
          line.append(el('span','',option.label),el('b','',count+' · '+percent+'%'));
          const track=el('div','rim-group-poll-track-v102');
          const fill=el('span','');fill.style.width=percent+'%';track.append(fill);
          row.append(line,track);
          if(myVote?.option_id===option.id)row.classList.add('selected');
          optionHost.append(row);
        }else{
          const label=el('label','rim-group-poll-choice-v102');
          const radio=el('input','');radio.type='radio';radio.name='rim-poll-'+poll.id;radio.value=option.id;
          label.append(radio,el('span','',option.label));optionHost.append(label);
        }
      });
      card.append(optionHost);
      if(!closed){
        const voteButton=addButton(card,myVote?'تغيير التصويت':'إرسال التصويت',async()=>{
          const selected=optionHost.querySelector('input[type="radio"]:checked');
          const optionId=selected?.value||myVote?.option_id;
          if(!optionId){notify('اختر أحد الخيارات أولاً.');return;}
          const saved=await sb.from('group_poll_votes').upsert({poll_id:poll.id,option_id:optionId,user_id:uid},{onConflict:'poll_id,user_id'});
          if(saved.error)throw saved.error;
          notify('تم تسجيل تصويتك.');
          await renderPanel();
        });
        voteButton.classList.add('rim-suite-primary');
      }
      if(poll.created_by===uid&&Date.now()-new Date(poll.created_at).getTime()<=15*60*1000&&!closed){
        addButton(card,'تعديل السؤال',()=>{
          const editor=el('div','rim-group-poll-create-option-v102');
          const input=el('input','rim-suite-input');input.type='text';input.maxLength=180;input.value=poll.question;
          const save=el('button','rim-suite-small-button','حفظ');save.type='button';
          save.addEventListener('click',async()=>{
            const value=input.value.trim();if(value.length<3){notify('السؤال قصير جداً.');return;}
            const result=await sb.from('group_polls').update({question:value}).eq('id',poll.id);
            if(result.error)throw result.error;
            notify('عُدّل سؤال الاستفتاء.');await renderPanel();
          });
          editor.append(input,save);card.append(editor);
        });
      }
      if((role==='owner'||role==='moderator'||poll.created_by===uid)&&!closed){
        addButton(card,'إنهاء الاستفتاء',async()=>{
          const result=await sb.from('group_polls').update({is_closed:true}).eq('id',poll.id);
          if(result.error)throw result.error;
          notify('أُغلق الاستفتاء.');await renderPanel();
        },{className:'rim-suite-button'});
      }
      body.append(card);
    });
  }

  async function renderGroupEvents(body,token){
    const groupId=window.rimActiveConversationGroupId,uid=currentUser()?.id;
    if(!isGroup()||!groupId){addNotice(body,'الفعاليات متاحة داخل محادثات المجموعات فقط.','warning');return;}
    const [eventResult,role]=await Promise.all([
      sb.from('group_events').select('id,title,description,location,starts_at,status,created_by,created_at')
        .eq('group_id',groupId).order('starts_at',{ascending:true}).limit(60),
      getGroupRole(groupId)
    ]);
    if(token!==state.renderToken)return;
    if(eventResult.error)throw eventResult.error;
    const events=eventResult.data||[],ids=events.map(event=>event.id);
    const [mineResult,countsResult]=ids.length?await Promise.all([
      sb.from('group_event_responses').select('event_id,response').eq('user_id',uid).in('event_id',ids),
      sb.rpc('rim_group_event_response_counts_v102',{target_group_id:groupId})
    ]):[{data:[],error:null},{data:[],error:null}];
    if(token!==state.renderToken)return;
    if(mineResult.error)throw mineResult.error;
    if(countsResult.error)throw countsResult.error;
    const myResponses=new Map((mineResult.data||[]).map(row=>[row.event_id,row.response]));
    const countsByEvent=new Map();
    (countsResult.data||[]).forEach(row=>{
      if(!countsByEvent.has(row.event_id))countsByEvent.set(row.event_id,{});
      countsByEvent.get(row.event_id)[row.response]=Number(row.response_count||0);
    });
    const canManage=role==='owner'||role==='moderator';
    addNotice(body,'شارك موعداً واضحاً مع أعضاء المجموعة، ثم حدّد حضورك. تظهر أعداد التأكيدات دون كشف اختيارات بقية الأعضاء.');
    addSection(body,'إنشاء فعالية');
    const form=el('section','rim-group-create-card-v102');
    const eventTitle=el('input','rim-suite-input');eventTitle.type='text';eventTitle.maxLength=120;eventTitle.placeholder='مثلاً: لقاء نهاية الأسبوع';
    const eventDescription=el('textarea','rim-suite-textarea');eventDescription.maxLength=800;eventDescription.placeholder='تفاصيل مختصرة (اختياري)';
    const eventLocation=el('input','rim-suite-input');eventLocation.type='text';eventLocation.maxLength=180;eventLocation.placeholder='المكان أو رابط اللقاء (اختياري)';
    const startsAt=el('input','rim-suite-input');startsAt.type='datetime-local';
    const localNow=new Date(Date.now()-new Date().getTimezoneOffset()*60000).toISOString().slice(0,16);
    startsAt.min=localNow;
    addField(form,'عنوان الفعالية',eventTitle);
    addField(form,'التفاصيل',eventDescription);
    addField(form,'المكان',eventLocation);
    addField(form,'التاريخ والوقت',startsAt);
    addButton(form,'نشر الفعالية',async()=>{
      const titleText=eventTitle.value.trim(),date=new Date(startsAt.value);
      if(titleText.length<2){notify('اكتب عنواناً من حرفين على الأقل.');return;}
      if(!startsAt.value||Number.isNaN(date.getTime())||date.getTime()<=Date.now()){notify('اختر موعداً قادماً وصحيحاً.');return;}
      const saved=await sb.from('group_events').insert({
        group_id:groupId,created_by:uid,title:titleText,
        description:eventDescription.value.trim(),location:eventLocation.value.trim(),
        starts_at:date.toISOString(),status:'scheduled'
      });
      if(saved.error)throw saved.error;
      notify('أُضيفت الفعالية إلى المجموعة.');
      await renderPanel();
    },{className:'rim-suite-primary'});
    body.append(form);

    addSection(body,'مواعيد المجموعة');
    if(!events.length){addNotice(body,'لا توجد فعاليات مسجلة بعد.');return;}
    events.forEach(item=>{
      const card=el('article','rim-group-event-card-v102'+(item.status==='cancelled'?' cancelled':''));
      card.append(el('strong','rim-group-event-title-v102',item.title));
      card.append(el('small','rim-group-event-date-v102',groupDateLabel(item.starts_at)));
      if(item.location)card.append(el('div','rim-group-event-location-v102','📍 '+item.location));
      if(item.description)card.append(el('p','rim-group-event-description-v102',item.description));
      const counts=countsByEvent.get(item.id)||{};
      card.append(el('small','rim-group-event-date-v102',
        'سأحضر: '+(counts.going||0)+' · ربما: '+(counts.maybe||0)+' · لن أحضر: '+(counts.not_going||0)
      ));
      if(item.status==='cancelled'){
        card.append(el('span','rim-group-event-status-v102','أُلغيت الفعالية'));
      }else{
        const responseHost=el('div','rim-group-event-responses-v102');
        const choices=[['going','سأحضر'],['maybe','ربما'],['not_going','لن أحضر']];
        choices.forEach(([value,label])=>{
          const button=el('button','rim-suite-small-button'+(myResponses.get(item.id)===value?' active':''),label);
          button.type='button';
          button.addEventListener('click',async()=>{
            const result=await sb.from('group_event_responses').upsert(
              {event_id:item.id,user_id:uid,response:value},{onConflict:'event_id,user_id'}
            );
            if(result.error)throw result.error;
            notify('تم تحديث ردّك على الفعالية.');
            await renderPanel();
          });
          responseHost.append(button);
        });
        card.append(responseHost);
        if(canManage||item.created_by===uid){
          addButton(card,'إلغاء الفعالية',async()=>{
            const result=await sb.from('group_events').update({status:'cancelled'}).eq('id',item.id);
            if(result.error)throw result.error;
            notify('أُلغيت الفعالية.');await renderPanel();
          },{className:'rim-suite-button danger'});
        }
      }
      body.append(card);
    });
  }

  async function renderGroupAdmin(body,token){
    const groupId=window.rimActiveConversationGroupId;
    if(!isGroup()||!groupId){addNotice(body,'إدارة الأعضاء متاحة داخل المجموعات فقط.','warning');return;}
    const [group,membersResult,requestsResult,invitesResult]=await Promise.all([
      getGroup(),
      sb.from('group_members').select('user_id,role,joined_at,profiles(display_name,city,avatar_path)')
        .eq('group_id',groupId).order('joined_at',{ascending:true}),
      sb.from('group_join_requests').select('user_id,requested_at,profiles(display_name,city,avatar_path)')
        .eq('group_id',groupId).eq('status','pending').order('requested_at',{ascending:true}),
      sb.from('group_invites').select('id,created_at,expires_at,max_uses,uses_count,revoked_at')
        .eq('group_id',groupId).order('created_at',{ascending:false}).limit(20)
    ]);
    if(token!==state.renderToken)return;
    if(membersResult.error)throw membersResult.error;
    if(requestsResult.error)throw requestsResult.error;
    if(invitesResult.error)throw invitesResult.error;
    if(!group){addNotice(body,'تعذر تحميل بيانات المجموعة.','error');return;}
    const uid=currentUser()?.id;
    const ownRole=(membersResult.data||[]).find(row=>row.user_id===uid)?.role||null;
    const isOwner=group.created_by===uid||ownRole==='owner';
    const isModerator=ownRole==='moderator';
    if(!isOwner&&!isModerator){addNotice(body,'هذه الصفحة مخصصة لمنشئ المجموعة والمشرفين فقط.','warning');return;}

    addNotice(body,isOwner?'لديك صلاحية إدارة المجموعة وتعيين المشرفين.':'يمكنك الإشراف على الأعضاء العاديين ومراجعة طلبات الانضمام.');
    addSection(body,'طلبات الانضمام');
    const pending=requestsResult.data||[];
    if(!pending.length)addNotice(body,'لا توجد طلبات انضمام معلّقة.');
    pending.forEach(request=>{
      const profile=Array.isArray(request.profiles)?request.profiles[0]:request.profiles||{};
      const row=el('div','rim-group-admin-member-v102 rim-group-join-request-v103');
      const copy=el('div','rim-group-admin-member-copy-v102');
      copy.append(el('strong','',profile.display_name||'عضو اطلعلي'));
      copy.append(el('small','',(profile.city||'موريتانيا')+' · '+timeLabel(request.requested_at)));
      row.append(copy);
      addButton(row,'قبول',async()=>{
        const result=await sb.rpc('rim_review_group_join_request_v103',{
          target_group_id:groupId,target_user_id:request.user_id,decision:'approve'
        });
        if(result.error)throw result.error;
        notify('تمت الموافقة على طلب الانضمام.');
        await window.rimReloadChatsV100?.();
        await window.rimRefreshGroups?.();
        await renderPanel();
      },{className:'rim-suite-small-button'});
      addButton(row,'رفض',async()=>{
        const result=await sb.rpc('rim_review_group_join_request_v103',{
          target_group_id:groupId,target_user_id:request.user_id,decision:'reject'
        });
        if(result.error)throw result.error;
        notify('رُفض طلب الانضمام.');
        await renderPanel();
      },{className:'rim-suite-small-button danger'});
      body.append(row);
    });

    addSection(body,'روابط الدعوة');
    const inviteCard=el('section','rim-group-create-card-v102 rim-group-invite-create-v103');
    const inviteMax=el('select','rim-suite-select');
    [['10','10 استخدامات'],['50','50 استخداماً'],['100','100 استخدام'],['500','500 استخدام']].forEach(([value,label])=>{
      const option=el('option','',label);option.value=value;inviteMax.append(option);
    });
    addField(inviteCard,'عدد مرات الاستخدام الأقصى',inviteMax);
    const inviteExpiry=el('select','rim-suite-select');
    [['86400000','يوم واحد'],['604800000','7 أيام'],['2592000000','30 يوماً'],['0','بدون انتهاء']].forEach(([value,label])=>{
      const option=el('option','',label);option.value=value;inviteExpiry.append(option);
    });
    addField(inviteCard,'صلاحية الرابط',inviteExpiry);
    addButton(inviteCard,'إنشاء رابط دعوة',async()=>{
      const token=randomInviteTokenV103();
      const tokenHash=await sha256HexV103(token);
      const duration=Number(inviteExpiry.value);
      const expiresAt=duration?new Date(Date.now()+duration).toISOString():null;
      const saved=await sb.from('group_invites').insert({
        group_id:groupId,created_by:uid,token_hash:tokenHash,
        expires_at:expiresAt,max_uses:Number(inviteMax.value)
      });
      if(saved.error)throw saved.error;
      const link=window.location.origin+window.location.pathname+'#group-invite='+token;
      const linkRow=el('div','rim-group-invite-link-row-v103');
      const input=el('input','rim-suite-input');input.type='text';input.readOnly=true;input.value=link;
      const copy=el('button','rim-suite-small-button','نسخ الرابط');copy.type='button';
      copy.addEventListener('click',async()=>{
        try{await navigator.clipboard.writeText(link);notify('نُسخ رابط الدعوة.');}
        catch{input.focus();input.select();notify('انسخ الرابط المحدد يدوياً.');}
      });
      linkRow.append(input,copy);inviteCard.append(linkRow);
      notify('أُنشئ رابط الدعوة. شاركه مع من تريد.');
      await window.rimReloadChatsV100?.();
    },{className:'rim-suite-primary'});
    body.append(inviteCard);

    const invites=(invitesResult.data||[]).filter(invite=>!invite.revoked_at);
    if(invites.length){
      addSection(body,'الروابط النشطة');
      invites.forEach(invite=>{
        const row=el('div','rim-group-admin-member-v102 rim-group-invite-item-v103');
        const copy=el('div','rim-group-admin-member-copy-v102');
        copy.append(el('strong','',invite.uses_count+' / '+invite.max_uses+' استخدام'));
        copy.append(el('small','',invite.expires_at?'ينتهي '+timeLabel(invite.expires_at):'لا ينتهي تلقائياً'));
        row.append(copy);
        addButton(row,'إلغاء الرابط',async()=>{
          const result=await sb.from('group_invites').update({revoked_at:new Date().toISOString()}).eq('id',invite.id);
          if(result.error)throw result.error;
          notify('أُلغي رابط الدعوة.');
          await renderPanel();
        },{className:'rim-suite-small-button danger'});
        body.append(row);
      });
    }

    addSection(body,'إعدادات المجموعة');
    if(isOwner){
      const visibility=el('select','rim-suite-select');
      [['public','عامة'],['private','خاصة · عبر رابط دعوة']].forEach(([value,label])=>{
        const option=el('option','',label);option.value=value;option.selected=(group.visibility||'public')===value;visibility.append(option);
      });
      const approval=el('input','');approval.type='checkbox';approval.checked=!!group.join_approval_required;
      const announcements=el('input','');announcements.type='checkbox';announcements.checked=!!group.announcement_only;
      addField(body,'ظهور المجموعة',visibility);
      addField(body,'مراجعة طلبات الانضمام قبل القبول',approval);
      addField(body,'وضع الإعلانات: المشرفون فقط يرسلون',announcements);
      addButton(body,'حفظ إعدادات المجموعة',async()=>{
        const result=await sb.from('groups').update({
          visibility:visibility.value,
          join_approval_required:approval.checked,
          announcement_only:announcements.checked
        }).eq('id',groupId).eq('created_by',uid);
        if(result.error)throw result.error;
        state.group={...group,visibility:visibility.value,join_approval_required:approval.checked,announcement_only:announcements.checked};
        notify('حُفظت إعدادات المجموعة.');
        await window.rimRefreshGroups?.();
        await renderPanel();
      },{className:'rim-suite-primary'});
      addNotice(body,'وضع الإعلانات يمنع الأعضاء العاديين من إرسال الرسائل، مع إبقاء القراءة والتفاعل متاحين. عند إيقافه تعود المحادثة للوضع العادي.');
    }else{
      addNotice(body,'إعدادات ظهور المجموعة والموافقة على الأعضاء ووضع الإعلانات متاحة للمنشئ فقط.');
    }

    if(isOwner){
      addSection(body,'بيانات المجموعة');
      const name=el('input','rim-suite-input');name.type='text';name.maxLength=70;name.value=group.name||'';
      const description=el('textarea','rim-suite-textarea');description.maxLength=500;description.value=group.description||'';
      const city=el('input','rim-suite-input');city.type='text';city.maxLength=100;city.value=group.city||'';
      addField(body,'اسم المجموعة',name);
      addField(body,'الوصف',description);
      addField(body,'المدينة',city);
      addButton(body,'حفظ بيانات المجموعة',async()=>{
        const result=await sb.rpc('rim_update_group_details_v102',{
          target_group_id:groupId,group_name:name.value.trim(),
          group_description:description.value.trim(),group_city:city.value.trim()
        });
        if(result.error)throw result.error;
        state.group={...group,name:name.value.trim(),description:description.value.trim(),city:city.value.trim()};
        const chatName=$('chatName');if(chatName)chatName.textContent=name.value.trim();
        notify('حُفظت بيانات المجموعة.');
        await window.rimRefreshGroups?.();
        await renderPanel();
      },{className:'rim-suite-primary'});
    }

    addSection(body,'الأعضاء والصلاحيات');
    const rows=membersResult.data||[];
    body.append(el('div','rim-group-admin-summary-v102',rows.length+' عضواً · '+rows.filter(x=>x.role==='moderator').length+' مشرفين'));
    rows.forEach(member=>{
      const profile=Array.isArray(member.profiles)?member.profiles[0]:member.profiles||{};
      const row=el('div','rim-group-admin-member-v102');
      const identity=el('div','rim-group-admin-member-copy-v102');
      identity.append(el('strong','',profile.display_name||'عضو اطلعلي'));
      identity.append(el('small','',(member.role==='owner'?'منشئ المجموعة':member.role==='moderator'?'مشرف':'عضو')+' · '+(profile.city||'موريتانيا')));
      row.append(identity);
      if(isOwner&&member.user_id!==uid&&member.role!=='owner'){
        const select=el('select','rim-suite-select rim-group-admin-role-v102');
        [['member','عضو'],['moderator','مشرف']].forEach(([value,label])=>{
          const option=el('option','',label);option.value=value;option.selected=member.role===value;select.append(option);
        });
        select.addEventListener('change',async()=>{
          const result=await sb.from('group_members').update({role:select.value})
            .eq('group_id',groupId).eq('user_id',member.user_id);
          if(result.error){notify('تعذر تحديث الدور: '+result.error.message);select.value=member.role;return;}
          notify(select.value==='moderator'?'تم تعيين العضو مشرفاً.':'أُعيد العضو إلى رتبة عضو.');
          await renderPanel();
        });
        row.append(select);
      }
      const canRemove=member.user_id!==uid&&member.role!=='owner'&&(isOwner||member.role==='member');
      if(canRemove){
        const remove=el('button','rim-suite-small-button danger','إزالة');
        remove.type='button';
        remove.addEventListener('click',async()=>{
          const result=await sb.rpc('rim_remove_group_member_v102',{
            target_group_id:groupId,target_user_id:member.user_id
          });
          if(result.error)throw result.error;
          notify('أُزيل العضو من المجموعة والمحادثة.');
          await window.rimReloadChatsV100?.();
          await window.rimRefreshGroups?.();
          await renderPanel();
        });
        row.append(remove);
      }
      body.append(row);
    });
    addNotice(body,'يمكن للعضو ضبط وسمه الشخصي من قائمة الأعضاء. لا يمكن إزالة منشئ المجموعة أو تغيير ملكيتها من هذه الصفحة.');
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
    if(isGroup()){
      const muteMentions=el('input','');muteMentions.type='checkbox';muteMentions.checked=!!prefs.mute_group_mentions;
      addField(body,'كتم تنبيهات @all فقط',muteMentions);
      addButton(body,'حفظ إعدادات الخصوصية',async()=>{
        await savePreference({
          show_read_receipts:readReceipts.checked,
          show_composing:composing.checked,
          mute_group_mentions:muteMentions.checked
        });
        notify('حُفظت إعدادات الخصوصية.');
      });
      addNotice(body,'يمكن لتنبيه @all الوصول حتى عند كتم المجموعة، ما لم تفعّل هذا الخيار. إعدادات القراءة والكتابة تخص هذه المحادثة.');
    }else{
      addButton(body,'حفظ إعدادات الخصوصية',async()=>{
        await savePreference({show_read_receipts:readReceipts.checked,show_composing:composing.checked});
        notify('حُفظت إعدادات الخصوصية.');
      });
      addNotice(body,'تؤثر هذه الإعدادات على المحادثة الحالية فقط. لا يعني الكتم حذف الرسائل أو إيقاف استقبالها.');
    }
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

  function closeMessageMenuV101(){
    const menu=$('rimMessageMenu');
    if(menu?._rimCloseOutsideV101)document.removeEventListener('pointerdown',menu._rimCloseOutsideV101,true);
    const id=menu?.dataset.messageId;
    if(id){
      const bubble=[...document.querySelectorAll('#chatBody .bubble[data-message-id]')]
        .find(node=>node.dataset.messageId===id);
      bubble?.classList.remove('rim-message-action-anchor-v101');
    }
    menu?.remove();
  }
  function closeChatMenuV101(){
    const menu=$('rimChatActionsMenuV101');
    if(menu?._rimCloseOutsideV101)document.removeEventListener('pointerdown',menu._rimCloseOutsideV101,true);
    menu?.remove();
  }
  function messageMenuItemV101(menu,label,action,kind=''){
    const button=el('button','rim-message-menu-item '+kind,label);
    button.type='button';
    button.setAttribute('role','menuitem');
    button.addEventListener('click',async event=>{
      event.preventDefault();event.stopPropagation();
      try{await action();}
      catch(error){
        console.error('[messenger v101 message menu]',error);
        notify(error?.message||'تعذر تنفيذ الإجراء. حاول مجدداً.');
      }
    });
    menu.append(button);
    return button;
  }
  function placeMessageMenuV101(menu,bubble,x,y){
    requestAnimationFrame(()=>{
      if(!menu.isConnected)return;
      const box=menu.getBoundingClientRect();
      const width=box.width||290,height=box.height||300;
      const anchor=bubble?.getBoundingClientRect();
      const center=anchor?anchor.left+anchor.width/2:
        (Number.isFinite(x)?x:window.innerWidth/2);
      const left=Math.max(8,Math.min(center-width/2,window.innerWidth-width-8));
      let top;
      if(anchor){
        const below=anchor.bottom+8,above=anchor.top-height-8;
        if(below+height<=window.innerHeight-8)top=below;
        else if(above>=8)top=above;
        else top=Math.max(8,Math.min(anchor.top,window.innerHeight-height-8));
      }else{
        const preferred=Number.isFinite(y)?y-height/2:window.innerHeight/2-height/2;
        top=Math.max(8,Math.min(preferred,window.innerHeight-height-8));
      }
      menu.style.left=left+'px';
      menu.style.top=top+'px';
    });
  }
  async function toggleMessageReactionV101(message,emoji){
    if(typeof window.rimToggleReactionV85==='function'){
      await window.rimToggleReactionV85(message.id,emoji);
    }else{
      const uid=currentUser()?.id;
      const current=await sb.from('message_reactions').select('emoji')
        .eq('message_id',message.id).eq('user_id',uid).maybeSingle();
      if(current.error)throw current.error;
      const result=current.data?.emoji===emoji
        ?await sb.from('message_reactions').delete().eq('message_id',message.id).eq('user_id',uid)
        :await sb.from('message_reactions').upsert(
          {message_id:message.id,user_id:uid,emoji},{onConflict:'message_id,user_id'}
        );
      if(result.error)throw result.error;
    }
    closeMessageMenuV101();
    await window.rimReloadMessagesV100?.();
  }
  function showMessageForwardPickerV101(menu,message,bubble,x,y){
    menu.replaceChildren();
    menu.append(el('strong','rim-message-menu-heading-v101','إعادة توجيه إلى'));
    messageMenuItemV101(menu,'رجوع إلى خيارات الرسالة',()=>{
      buildMessageMenuV101(menu,message,bubble,x,y);
    });
    const rows=[...document.querySelectorAll('#chatList .rim-chat-row')]
      .filter(row=>row.dataset.conversationId!==conversationId());
    if(!rows.length){
      menu.append(el('p','rim-message-menu-note-v101','لا توجد محادثات أخرى لإعادة التوجيه إليها.'));
    }
    rows.slice(0,20).forEach(row=>{
      const label=row.querySelector('.rim-chat-row-info b')?.textContent||'محادثة';
      messageMenuItemV101(menu,label,async()=>{
        const forwarded=await window.rimForwardMessageV100?.(message,row.dataset.conversationId);
        if(forwarded!==false)closeMessageMenuV101();
      });
    });
    placeMessageMenuV101(menu,bubble,x,y);
  }
  function buildMessageMenuV101(menu,message,bubble,x,y){
    menu.replaceChildren();
    menu.setAttribute('aria-label','خيارات الرسالة');
    if(message.deleted_at){
      menu.append(el('p','rim-message-menu-note-v101','تم حذف هذه الرسالة.'));
      messageMenuItemV101(menu,'إغلاق',closeMessageMenuV101);
      placeMessageMenuV101(menu,bubble,x,y);
      return;
    }

    const reactions=el('div','rim-message-menu-reactions');
    reactionChoices.slice(0,5).forEach(emoji=>{
      const button=el('button','',emoji);
      button.type='button';
      button.setAttribute('aria-label','تفاعل '+emoji);
      button.addEventListener('click',()=>void toggleMessageReactionV101(message,emoji));
      reactions.append(button);
    });
    const moreReactions=el('button','rim-message-menu-reaction-more','＋');
    moreReactions.type='button';
    moreReactions.setAttribute('aria-label','المزيد من التفاعلات');
    reactions.append(moreReactions);
    const extraReactions=el('div','rim-message-menu-extra-reactions');
    extraReactions.hidden=true;
    reactionChoices.slice(5).forEach(emoji=>{
      const button=el('button','',emoji);
      button.type='button';
      button.setAttribute('aria-label','تفاعل '+emoji);
      button.addEventListener('click',()=>void toggleMessageReactionV101(message,emoji));
      extraReactions.append(button);
    });
    moreReactions.addEventListener('click',()=>{
      extraReactions.hidden=!extraReactions.hidden;
      moreReactions.textContent=extraReactions.hidden?'＋':'−';
    });
    menu.append(reactions,extraReactions);

    messageMenuItemV101(menu,'الرد على الرسالة',()=>{
      if(typeof window.rimSetReplyV85==='function')window.rimSetReplyV85(message);
      else notify('تعذر تهيئة الرد على هذه الرسالة.');
      closeMessageMenuV101();
    });
    messageMenuItemV101(menu,'نسخ النص',async()=>{
      if(!navigator.clipboard?.writeText)throw new Error('النسخ غير مدعوم في هذا المتصفح');
      await navigator.clipboard.writeText(message.body||'');
      notify('تم نسخ النص.');
      closeMessageMenuV101();
    });
    messageMenuItemV101(menu,'إعادة توجيه',()=>{
      showMessageForwardPickerV101(menu,message,bubble,x,y);
    });

    const more=el('div','rim-message-menu-more-v101');
    more.hidden=true;
    const moreButton=messageMenuItemV101(menu,'المزيد من الخيارات',()=>{
      more.hidden=!more.hidden;
      moreButton.textContent=more.hidden?'المزيد من الخيارات':'خيارات أقل';
      if(!more.hidden)menu.scrollTop=menu.scrollHeight;
    });

    let savedState={saved:false,pinned:false};
    const saveButton=messageMenuItemV101(more,'حفظ الرسالة',async()=>{
      const uid=currentUser()?.id;
      const result=savedState.saved
        ?await sb.from('saved_messages').delete().eq('message_id',message.id).eq('user_id',uid)
        :await sb.from('saved_messages').insert({message_id:message.id,user_id:uid});
      if(result.error)throw result.error;
      savedState.saved=!savedState.saved;
      notify(savedState.saved?'حُفظت الرسالة.':'أزيلت الرسالة من المحفوظات.');
      closeMessageMenuV101();
    });
    const pinButton=messageMenuItemV101(more,savedState.pinned?'إدارة تثبيت الرسالة':'تثبيت الرسالة',()=>{
      closeMessageMenuV101();openPanel('pinned',{message});
    });

    const own=message.sender_id===currentUser()?.id;
    const age=Date.now()-new Date(message.created_at).getTime();
    if(own&&Number.isFinite(age)&&age>=0&&age<=15*60*1000){
      messageMenuItemV101(more,'تعديل الرسالة',()=>{
        closeMessageMenuV101();openPanel('edit',{message});
      });
    }
    if(own&&Number.isFinite(age)&&age>=0&&age<=48*60*60*1000){
      const confirmArea=el('div','rim-message-menu-confirm-v101');
      confirmArea.hidden=true;
      confirmArea.append(el('p','', 'سيُستبدل محتوى الرسالة بإشعار حذف لدى جميع المشاركين.'));
      messageMenuItemV101(more,'حذف الرسالة لدى الجميع',()=>{
        confirmArea.hidden=!confirmArea.hidden;
      },'danger');
      const confirmButton=el('button','rim-message-menu-confirm-button-v101','تأكيد الحذف');
      confirmButton.type='button';
      confirmButton.addEventListener('click',async()=>{
        try{
          const path=message.attachment_path;
          const result=await sb.from('messages').update({
            deleted_at:new Date().toISOString(),deleted_by:currentUser().id
          }).eq('id',message.id).eq('sender_id',currentUser().id);
          if(result.error)throw result.error;
          if(path)await sb.storage.from('rim-chat').remove([path]);
          notify('حُذفت الرسالة لدى الجميع.');
          await window.rimReloadMessagesV100?.();
          closeMessageMenuV101();
        }catch(error){
          console.error('[messenger v101 delete]',error);
          notify(error?.message||'تعذر حذف الرسالة.');
        }
      });
      const cancelButton=el('button','rim-message-menu-cancel-button-v101','إلغاء');
      cancelButton.type='button';
      cancelButton.addEventListener('click',()=>{confirmArea.hidden=true;});
      const confirmActions=el('div','rim-message-menu-confirm-actions-v101');
      confirmActions.append(confirmButton,cancelButton);
      confirmArea.append(confirmActions);
      more.append(confirmArea);
    }
    messageMenuItemV101(more,'إخفاء لدي فقط',async()=>{
      const result=await sb.from('message_hidden_for_users').insert({
        message_id:message.id,user_id:currentUser().id
      });
      if(result.error)throw result.error;
      notify('أُخفيت الرسالة من حسابك فقط.');
      await window.rimReloadMessagesV100?.();
      closeMessageMenuV101();
    },'danger');
    if(!own){
      messageMenuItemV101(more,'الإبلاغ عن الرسالة',()=>{
        closeMessageMenuV101();
        openPanel('report',{targetType:'message',targetId:message.id});
      });
    }
    menu.append(more);

    void getSavedState(message.id).then(result=>{
      if(!menu.isConnected)return;
      savedState=result;
      saveButton.textContent=savedState.saved?'إزالة من المحفوظات':'حفظ الرسالة';
      pinButton.textContent=savedState.pinned?'إدارة تثبيت الرسالة':'تثبيت الرسالة';
    }).catch(error=>console.warn('[messenger v101 saved state]',error));
    placeMessageMenuV101(menu,bubble,x,y);
  }
  function openMessagePopoverV101(id,x,y,providedMessage=null){
    const message=window.rimV78MessageById?.get(id)||providedMessage;
    if(!message?.id)return false;
    const bubble=[...document.querySelectorAll('#chatBody .bubble[data-message-id]')]
      .find(node=>node.dataset.messageId===String(id))||null;
    const current=$('rimMessageMenu');
    if(current?.dataset.messageId===String(id))return true;
    closeMessageMenuV101();
    closeChatMenuV101();
    const menu=el('div','rim-message-menu');
    menu.id='rimMessageMenu';
    menu.dataset.messageId=String(id);
    menu.setAttribute('role','menu');
    if(bubble)bubble.classList.add('rim-message-action-anchor-v101');
    buildMessageMenuV101(menu,message,bubble,x,y);
    document.body.append(menu);
    placeMessageMenuV101(menu,bubble,x,y);
    const closeOutside=event=>{
      if(!menu.isConnected){
        document.removeEventListener('pointerdown',closeOutside,true);
        return;
      }
      if(!menu.contains(event.target)){
        closeMessageMenuV101();
        document.removeEventListener('pointerdown',closeOutside,true);
      }
    };
    menu._rimCloseOutsideV101=closeOutside;
    requestAnimationFrame(()=>document.addEventListener('pointerdown',closeOutside,true));
    menu.addEventListener('keydown',event=>{
      if(event.key==='Escape')closeMessageMenuV101();
    });
    return true;
  }

  function chatMenuItemV101(menu,label,icon,page){
    const button=el('button','rim-chat-actions-item-v101');
    button.type='button';
    button.setAttribute('role','menuitem');
    const mark=el('span','rim-chat-actions-icon-v101',icon||'•');
    const text=el('span','rim-chat-actions-label-v101',label);
    button.append(mark,text);
    button.addEventListener('click',()=>{
      closeChatMenuV101();
      openPanel(page);
    });
    menu.append(button);
    return button;
  }
  function openChatMenuV101(){
    const anchor=$('rimChatMoreV50');
    if(!anchor){openPanel('home');return false;}
    if($('rimChatActionsMenuV101')){closeChatMenuV101();return true;}
    closeMessageMenuV101();
    const menu=el('div','rim-chat-actions-menu-v101');
    menu.id='rimChatActionsMenuV101';
    menu.setAttribute('role','menu');
    menu.setAttribute('aria-label','خيارات المحادثة');
    chatMenuItemV101(menu,'معلومات المحادثة','ⓘ','info');
    chatMenuItemV101(menu,'البحث في المحادثة','⌕','search');
    chatMenuItemV101(menu,'الوسائط والروابط والملفات','▧','media');
    if(isGroup()){
      chatMenuItemV101(menu,'استفتاءات المجموعة','☑','polls');
      chatMenuItemV101(menu,'فعاليات المجموعة','📅','events');
    }
    chatMenuItemV101(menu,'الرسائل المثبتة','📌','pinned');
    chatMenuItemV101(menu,'الرسائل المحفوظة','☆','saved');
    chatMenuItemV101(menu,'الخصوصية والإشعارات','🔔','privacy');
    chatMenuItemV101(menu,'مظهر المحادثة','🎨','theme');
    chatMenuItemV101(menu,'كل أدوات المحادثة','⋯','home');
    document.body.append(menu);
    const position=()=>{
      if(!menu.isConnected)return;
      const rect=menu.getBoundingClientRect();
      const width=rect.width||270,height=rect.height||330;
      const buttonRect=anchor.getBoundingClientRect();
      const left=Math.max(8,Math.min(buttonRect.right-width,window.innerWidth-width-8));
      const below=buttonRect.bottom+7,above=buttonRect.top-height-7;
      const top=below+height<=window.innerHeight-8?below:
        Math.max(8,above);
      menu.style.left=left+'px';
      menu.style.top=top+'px';
    };
    requestAnimationFrame(position);
    const closeOutside=event=>{
      if(!menu.isConnected){
        document.removeEventListener('pointerdown',closeOutside,true);
        return;
      }
      if(!menu.contains(event.target)&&event.target!==anchor&&!anchor.contains(event.target)){
        closeChatMenuV101();
        document.removeEventListener('pointerdown',closeOutside,true);
      }
    };
    menu._rimCloseOutsideV101=closeOutside;
    requestAnimationFrame(()=>document.addEventListener('pointerdown',closeOutside,true));
    menu.addEventListener('keydown',event=>{
      if(event.key==='Escape')closeChatMenuV101();
    });
    return true;
  }

  function install(){
    // Keep long-press actions anchored to the message; conversation options use a compact menu.
    window.rimOpenMoreActionsV86=()=>openChatMenuV101();
    window.rimCloseMoreActionsV88=()=>{closeChatMenuV101();closePanel();};
    window.rimOpenMessageMenuV86=(id,x,y)=>openMessagePopoverV101(id,x,y);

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
      chatBody.addEventListener('scroll',closeMessageMenuV101,{passive:true});
      const observer=new MutationObserver(()=>{
        window.clearTimeout(chatBody._rimPinnedTimer);
        chatBody._rimPinnedTimer=window.setTimeout(()=>void renderPinnedBanner(),250);
      });
      observer.observe(chatBody,{childList:true});
    }
    const chatName=$('chatName');
    const syncAnnouncementComposerV103=async()=>{
      const view=$('chatView'),composer=view?.querySelector('.rim-composer');
      if(!view||!composer)return;
      let status=$('rimGroupAnnouncementStatusV103');
      if(!status){
        status=el('div','rim-group-announcement-notice-v103');
        status.id='rimGroupAnnouncementStatusV103';
        status.hidden=true;
        composer.parentNode.insertBefore(status,composer);
      }
      const controls=[$('messageDraft'),$('sendMessage'),$('attachMessage'),$('voiceRecord'),$('messageFile')].filter(Boolean);
      controls.forEach(control=>{
        if(control.dataset.rimOriginalDisabledV103===undefined){
          control.dataset.rimOriginalDisabledV103=control.disabled?'1':'0';
          control.dataset.rimOriginalReadOnlyV103=control.readOnly?'1':'0';
        }
      });
      const restore=()=>{
        controls.forEach(control=>{
          control.disabled=control.dataset.rimOriginalDisabledV103==='1';
          if('readOnly'in control)control.readOnly=control.dataset.rimOriginalReadOnlyV103==='1';
        });
        const draft=$('messageDraft');if(draft&&draft.dataset.rimOriginalPlaceholderV103!==undefined)draft.placeholder=draft.dataset.rimOriginalPlaceholderV103;
        status.hidden=true;
      };
      if(!isGroup()||!window.rimActiveConversationGroupId){restore();return;}
      const groupId=window.rimActiveConversationGroupId,uid=currentUser()?.id;
      if(!uid){restore();return;}
      const [groupResult,roleResult]=await Promise.all([
        sb.from('groups').select('announcement_only,created_by').eq('id',groupId).maybeSingle(),
        sb.from('group_members').select('role').eq('group_id',groupId).eq('user_id',uid).maybeSingle()
      ]);
      if(groupResult.error||roleResult.error){restore();return;}
      const group=groupResult.data;
      const role=roleResult.data?.role;
      const isAdmin=group?.created_by===uid||role==='owner'||role==='moderator';
      const locked=!!group?.announcement_only&&!isAdmin;
      if(!locked){restore();return;}
      controls.forEach(control=>{
        control.disabled=control.id!=='messageDraft';
        if(control.id==='messageDraft')control.readOnly=true;
      });
      const draft=$('messageDraft');
      if(draft){
        if(draft.dataset.rimOriginalPlaceholderV103===undefined)draft.dataset.rimOriginalPlaceholderV103=draft.placeholder;
        draft.placeholder='هذه المجموعة في وضع الإعلانات؛ الإرسال للمشرفين فقط';
      }
      status.textContent='هذه المجموعة في وضع الإعلانات. يمكنك قراءة الرسائل والتفاعل معها، لكن الإرسال متاح للمنشئ والمشرفين فقط.';
      status.hidden=false;
    };
    const applyActiveConversationTheme=async()=>{
      const conv=conversationId(),uid=currentUser()?.id;
      if(!conv||!uid)return;
      const result=await sb.from('conversation_preferences').select('theme_key')
        .eq('conversation_id',conv).eq('user_id',uid).maybeSingle();
      if(result.error)return;
      applyTheme(result.data?.theme_key||'default');
      const details=$('chatDetails');
      if(details)details.textContent=isGroup()?'الأعضاء':'المعلومات';
      await syncAnnouncementComposerV103();
    };
    if(chatName){
      const observer=new MutationObserver(()=>{
        closeMessageMenuV101();closeChatMenuV101();
        void renderPinnedBanner();
        void applyActiveConversationTheme();
      });
      observer.observe(chatName,{childList:true,characterData:true,subtree:true});
      void applyActiveConversationTheme();
    }
    document.addEventListener('keydown',event=>{
      if(event.key!=='Escape')return;
      if($('rimMessageMenu')||document.querySelector('#chatBody .bubble.rim-message-action-anchor-v101')){
        closeMessageMenuV101();return;
      }
      if($('rimChatActionsMenuV101')){closeChatMenuV101();return;}
      if(!panel.hidden){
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
    if(message?.id)openMessagePopoverV101(message.id,null,null,message);
  };
  window.rimCloseMessageMenuV101=closeMessageMenuV101;
  window.rimOpenConversationMenuV101=openChatMenuV101;
})();