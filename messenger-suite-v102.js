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
    const removed=await sb.rpc('rim_leave_group_v102',{target_group_id:groupId});
    if(removed.error)throw removed.error;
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
      addAction(body,'أدوات المجموعة الكاملة','الأعضاء والدعوات والاستفتاءات والفعاليات والإعلانات','👥',()=>window.rimOpenGroupToolsV102?.('home'));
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
    const muteGroupMentions=el('input','');muteGroupMentions.type='checkbox';muteGroupMentions.checked=prefs.mute_group_mentions===true;
    if(isGroup())addField(body,'كتم تنبيهات @all في هذه المجموعة',muteGroupMentions);
    addButton(body,'حفظ إعدادات الخصوصية',async()=>{
      const patch={show_read_receipts:readReceipts.checked,show_composing:composing.checked};
      if(isGroup())patch.mute_group_mentions=muteGroupMentions.checked;
      await savePreference(patch);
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


/* Group Messenger v102 — in-panel community tools. */
(function(){
  'use strict';
  const sb=window.rimSupabase;
  const panel=document.getElementById('rimMessengerPanel');
  if(!sb||!panel)return;
  const $=id=>document.getElementById(id);
  const state={page:'home',data:null,stack:[],group:null,role:'member'};
  const uid=()=>window.rimGetCurrentUser?.()?.id||null;
  const groupId=()=>window.rimActiveConversationGroupId||null;
  const isGroup=()=>!!window.rimActiveConversationIsGroup&&!!groupId();
  const el=(tag,cls,text)=>{
    const node=document.createElement(tag);
    if(cls)node.className=cls;
    if(text!==undefined&&text!==null)node.textContent=String(text);
    return node;
  };
  const toast=message=>{
    const n=$('toast');
    if(n){n.textContent=message;n.style.display='block';clearTimeout(n._rimGroupV102Timer);n._rimGroupV102Timer=setTimeout(()=>n.style.display='none',3200);}
  };
  const dateLabel=value=>{
    try{return new Intl.DateTimeFormat('ar-MR',{dateStyle:'medium',timeStyle:'short'}).format(new Date(value));}
    catch{return '';}
  };
  const memberRole=async()=>{
    const result=await sb.from('group_members').select('role').eq('group_id',groupId()).eq('user_id',uid()).maybeSingle();
    if(result.error)throw result.error;
    return result.data?.role||'member';
  };
  const getGroup=async()=>{
    const result=await sb.from('groups').select('id,name,description,city,category,visibility,created_by').eq('id',groupId()).maybeSingle();
    if(result.error)throw result.error;
    return result.data;
  };
  const body=()=>$('rimSuiteBodyV100');
  const titleNode=()=>panel.querySelector('.rim-suite-header-title strong');
  function addAction(host,label,description,icon,handler,kind=''){
    const button=el('button','rim-suite-action '+kind);
    button.type='button';
    const ico=el('span','rim-suite-action-icon',icon||'•');
    const copy=el('span','rim-suite-action-copy');
    copy.append(el('strong','',label),el('small','',description||''));
    button.append(ico,copy,el('span','rim-suite-action-chevron','‹'));
    button.addEventListener('click',handler);
    host.append(button);
    return button;
  }
  function addButton(host,label,handler,kind=''){
    const button=el('button','rim-suite-button '+kind,label);
    button.type='button';
    button.addEventListener('click',async()=>{
      if(button.disabled)return;
      button.disabled=true;
      try{await handler();}
      catch(error){console.error('[group v102]',error);toast(error?.message||'تعذر تنفيذ العملية. حاول مجدداً.');}
      finally{if(button.isConnected)button.disabled=false;}
    });
    host.append(button);return button;
  }
  function addField(host,label,control){
    const wrap=el('label','rim-suite-field');
    wrap.append(el('span','rim-suite-field-label',label),control);
    host.append(wrap);return control;
  }
  function input(label,value='',type='text',maxLength=180){
    const node=el('input','rim-suite-input');
    node.type=type;node.value=value||'';node.maxLength=maxLength;
    addField(body(),label,node);return node;
  }
  function textarea(label,value='',maxLength=1200){
    const node=el('textarea','rim-suite-textarea');
    node.value=value||'';node.maxLength=maxLength;node.rows=3;
    addField(body(),label,node);return node;
  }
  function section(label){body().append(el('div','rim-suite-section-label rim-group-v102-section',label));}
  function note(text,kind=''){body().append(el('div','rim-suite-notice '+kind,text));}
  function startPanelPage(page,heading){
    state.page=page;
    panel.dataset.page='group-v102-'+page;
    if(titleNode())titleNode().textContent=heading;
    const back=panel.querySelector('.rim-suite-back');
    if(back){
      const next=back.cloneNode(true);next.textContent='→';next.setAttribute('aria-label','رجوع');
      back.replaceWith(next);next.addEventListener('click',goBack);
    }
    const host=body();if(host)host.replaceChildren();
    return host;
  }
  function goBack(){
    const previous=state.stack.pop();
    if(previous){state.page=previous.page;state.data=previous.data;void renderPage();return;}
    state.page='home';state.data=null;state.stack=[];
    window.rimCloseMessengerPanelV100?.();
  }
  function navigate(page,data=null){
    state.stack.push({page:state.page,data:state.data});
    state.page=page;state.data=data;void renderPage();
  }
  async function renderHome(){
    const host=startPanelPage('home','أدوات المجموعة');
    state.group=await getGroup();state.role=await memberRole();
    if(!state.group){note('تعذر تحميل بيانات المجموعة.','error');return;}
    host.append(el('div','rim-suite-profile-card',
      state.group.name+' · '+(state.group.visibility==='private'?'مجموعة خاصة':'مجموعة عامة')));
    note(state.role==='owner'?'أنت مالك المجموعة. يمكنك إدارة الأعضاء والمشرفين والطلبات.':
      state.role==='moderator'?'لديك صلاحيات الإشراف على هذه المجموعة.':'يمكنك المشاركة في الاستفتاءات والفعاليات وتحديث بطاقة عضويتك.');
    section('المشاركة');
    addAction(host,'الأعضاء والأدوار','عرض الأعضاء وبطاقات التعريف وإدارة الصلاحيات','👥',()=>navigate('members'));
    addAction(host,'دعوة عضو','ابحث عن عضو في اطلعلي وأرسل له دعوة','➕',()=>navigate('invite'));
    addAction(host,'محادثات حسب الموضوع','غرف فرعية للنقاش دون ازدحام المحادثة الرئيسية','🗂️',()=>navigate('topics'));
    addAction(host,'استفتاءات المجموعة','أنشئ تصويتاً أو شارك في اختيار جماعي','📊',()=>navigate('polls'));
    addAction(host,'الفعاليات','أنشئ فعالية واعرض ردود الحضور','📅',()=>navigate('events'));
    addAction(host,'بطاقة عضويتي','أضف صفتك أو دورك داخل هذه المجموعة','🏷️',()=>navigate('tag'));
    if(state.role==='owner'||state.role==='moderator'){
      section('الإشراف');
      addAction(host,'طلبات الانضمام','راجع طلبات أعضاء المجموعات الخاصة','📥',()=>navigate('requests'));
      addAction(host,'إعلانات المجموعة','انشر تحديثاً يصل إلى إشعارات الأعضاء','📣',()=>navigate('announcements'));
      addAction(host,'إعدادات المجموعة','راجع وصف المجموعة ونوع ظهورها','⚙️',()=>navigate('settings'));
    }
  }
  async function renderMembers(){
    const host=startPanelPage('members','الأعضاء والأدوار');
    state.role=await memberRole();
    const [members,roles,tags]=await Promise.all([
      sb.from('conversation_members').select('user_id,joined_at,profiles(display_name,city,avatar_path)')
        .eq('conversation_id',window.rimActiveConversationId).order('joined_at',{ascending:true}),
      sb.from('group_members').select('user_id,role').eq('group_id',groupId()),
      sb.from('group_member_tags').select('user_id,tag').eq('group_id',groupId())
    ]);
    if(members.error)throw members.error;
    if(roles.error)throw roles.error;
    if(tags.error)throw tags.error;
    const roleMap=new Map((roles.data||[]).map(x=>[x.user_id,x.role]));
    const tagMap=new Map((tags.data||[]).map(x=>[x.user_id,x.tag]));
    const roster=members.data||[];
    section('المشاركون · '+roster.length);
    if(!roster.length){note('لا يوجد أعضاء ظاهرون في هذه المحادثة بعد.');return;}
    roster.forEach(member=>{
      const profile=Array.isArray(member.profiles)?member.profiles[0]:member.profiles||{};
      const role=roleMap.get(member.user_id)||'عضو';
      const row=el('div','rim-suite-member-row rim-group-v102-member');
      const avatar=el('span','rim-suite-member-avatar',profile.display_name?.slice(0,1)||'👤');
      const copy=el('div','rim-suite-member-copy');
      copy.append(el('strong','',profile.display_name||'عضو اطلعلي'));
      copy.append(el('small','',(role==='owner'?'مالك المجموعة':role==='moderator'?'مشرف':'عضو')+
        (tagMap.get(member.user_id)?' · '+tagMap.get(member.user_id):'')));
      row.append(avatar,copy);
      if(member.user_id===uid()){
        const tagButton=el('button','rim-suite-small-button','بطاقتي');
        tagButton.type='button';tagButton.addEventListener('click',()=>navigate('tag'));row.append(tagButton);
      }else{
        const direct=el('button','rim-suite-small-button','مراسلة');
        direct.type='button';direct.addEventListener('click',async()=>{
          await window.rimOpenDirectConversation?.(member.user_id,profile.display_name||'عضو',profile.avatar_path);
          window.rimCloseMessengerPanelV100?.();
        });row.append(direct);
        if(state.role==='owner'&&role!=='owner'){
          const roleButton=el('button','rim-suite-small-button',role==='moderator'?'إزالة الإشراف':'ترقية مشرف');
          roleButton.type='button';roleButton.addEventListener('click',async()=>{
            const next=role==='moderator'?'member':'moderator';
            const changed=await sb.from('group_members').update({role:next})
              .eq('group_id',groupId()).eq('user_id',member.user_id);
            if(changed.error)throw changed.error;
            toast(next==='moderator'?'تمت ترقية العضو إلى مشرف.':'أزيلت صلاحية الإشراف.');
            void renderPage();
          });row.append(roleButton);
        }
        const canRemove=state.role==='owner'||(state.role==='moderator'&&role==='member');
        if(canRemove){
          const remove=el('button','rim-suite-small-button danger','إزالة');
          remove.type='button';remove.addEventListener('click',async()=>{
            if(remove.dataset.confirm!=='1'){
              remove.dataset.confirm='1';remove.textContent='تأكيد الإزالة';return;
            }
            const removed=await sb.rpc('rim_remove_group_member_v102',{
              target_group_id:groupId(),target_user_id:member.user_id
            });
            if(removed.error)throw removed.error;
            toast('أزيل العضو من المجموعة.');void renderPage();
          });row.append(remove);
        }
      }
      host.append(row);
    });
  }
  async function renderRequests(){
    const host=startPanelPage('requests','طلبات الانضمام');
    state.role=await memberRole();
    if(!['owner','moderator'].includes(state.role)){note('هذه الصفحة متاحة لمالك المجموعة والمشرفين فقط.','warning');return;}
    const result=await sb.from('group_join_requests')
      .select('id,user_id,message,created_at').eq('group_id',groupId()).eq('status','pending')
      .order('created_at',{ascending:true});
    if(result.error)throw result.error;
    const rows=result.data||[];
    if(!rows.length){note('لا توجد طلبات انضمام معلّقة.');return;}
    const profiles=await sb.from('profiles').select('id,display_name,city').in('id',rows.map(x=>x.user_id));
    if(profiles.error)throw profiles.error;
    const map=new Map((profiles.data||[]).map(x=>[x.id,x]));
    rows.forEach(request=>{
      const profile=map.get(request.user_id)||{};
      const card=el('div','rim-group-v102-card');
      card.append(el('strong','',profile.display_name||'عضو جديد'));
      card.append(el('small','',profile.city||'موريتانيا · '+dateLabel(request.created_at)));
      if(request.message)card.append(el('p','',request.message));
      const actions=el('div','rim-group-v102-inline');
      const approve=el('button','rim-suite-small-button','قبول');
      const decline=el('button','rim-suite-small-button danger','رفض');
      approve.type=decline.type='button';
      approve.addEventListener('click',async()=>{
        approve.disabled=true;
        const res=await sb.rpc('rim_decide_group_join_request_v102',{p_request_id:request.id,p_approve:true});
        if(res.error)throw res.error;toast('تم قبول طلب الانضمام.');void renderPage();
      });
      decline.addEventListener('click',async()=>{
        decline.disabled=true;
        const res=await sb.rpc('rim_decide_group_join_request_v102',{p_request_id:request.id,p_approve:false});
        if(res.error)throw res.error;toast('تم رفض الطلب.');void renderPage();
      });
      actions.append(approve,decline);card.append(actions);host.append(card);
    });
  }
  async function renderInvite(){
    const host=startPanelPage('invite','دعوة عضو');
    const search=el('input','rim-suite-input');
    search.type='search';search.placeholder='ابحث باسم العضو...';search.maxLength=60;
    addField(host,'اسم العضو',search);
    const results=el('div','rim-suite-results rim-group-v102-results');
    host.append(results);
    const pending=await sb.from('group_invites').select('id,invited_user_id,status,created_at')
      .eq('group_id',groupId()).eq('inviter_id',uid()).order('created_at',{ascending:false}).limit(20);
    if(pending.error)throw pending.error;
    if(pending.data?.length){
      section('الدعوات التي أرسلتها');
      pending.data.forEach(inv=>{
        const card=el('div','rim-group-v102-card');
        card.append(el('strong','',inv.status==='pending'?'بانتظار رد العضو':inv.status==='accepted'?'قُبلت الدعوة':'لم تُقبل الدعوة'));
        card.append(el('small','',dateLabel(inv.created_at)));
        host.append(card);
      });
    }
    let timer=null;
    search.addEventListener('input',()=>{
      clearTimeout(timer);timer=setTimeout(async()=>{
        const term=search.value.trim();results.replaceChildren();
        if(term.length<2)return;
        const found=await sb.from('profiles').select('id,display_name,city')
          .neq('id',uid()).ilike('display_name','%'+term.replace(/[%_]/g,'')+'%')
          .order('display_name',{ascending:true}).limit(12);
        if(found.error){results.append(el('div','rim-suite-notice error','تعذر البحث عن الأعضاء.'));return;}
        const members=await sb.from('group_members').select('user_id').eq('group_id',groupId());
        const memberIds=new Set((members.data||[]).map(x=>x.user_id));
        const invites=await sb.from('group_invites').select('invited_user_id,status').eq('group_id',groupId());
        const inviteMap=new Map((invites.data||[]).map(x=>[x.invited_user_id,x.status]));
        (found.data||[]).filter(person=>!memberIds.has(person.id)).forEach(person=>{
          const row=el('div','rim-group-v102-result');
          const copy=el('div','rim-suite-member-copy');
          copy.append(el('strong','',person.display_name||'عضو'),el('small','',person.city||'موريتانيا'));
          const invite=el('button','rim-suite-small-button',inviteMap.get(person.id)==='pending'?'تمت الدعوة':'دعوة');
          invite.type='button';invite.disabled=inviteMap.get(person.id)==='pending';
          invite.addEventListener('click',async()=>{
            const sent=await sb.from('group_invites').insert({
              group_id:groupId(),inviter_id:uid(),invited_user_id:person.id,status:'pending'
            });
            if(sent.error)throw sent.error;
            invite.textContent='تمت الدعوة';invite.disabled=true;toast('أُرسلت الدعوة وسيصل العضو إشعاراً.');
          });
          row.append(copy,invite);results.append(row);
        });
        if(!results.children.length)results.append(el('div','rim-suite-notice','لا توجد نتائج جديدة للدعوة.'));
      },220);
    });
    note('تصل الدعوة إلى إشعارات العضو، ويمكنه قبولها من صفحة المجموعات.','');
  }
  async function renderPolls(){
    const host=startPanelPage('polls','استفتاءات المجموعة');
    addButton(host,'إنشاء استفتاء جديد',()=>navigate('poll-create'),'rim-suite-primary');
    const result=await sb.from('group_polls')
      .select('id,question,is_closed,closes_at,created_at,group_poll_options(id,label,sort_order)')
      .eq('group_id',groupId()).order('created_at',{ascending:false}).limit(40);
    if(result.error)throw result.error;
    section('الاستفتاءات السابقة والحالية');
    if(!result.data?.length){note('لم يُنشأ أي استفتاء بعد.');return;}
    result.data.forEach(poll=>{
      const options=(poll.group_poll_options||[]).sort((a,b)=>a.sort_order-b.sort_order);
      const closed=!!poll.is_closed||(poll.closes_at&&new Date(poll.closes_at).getTime()<=Date.now());
      const card=el('button','rim-group-v102-card rim-group-v102-card-button');
      card.type='button';card.append(el('strong','',poll.question));
      card.append(el('small','',(closed?'انتهى التصويت':'التصويت مفتوح')+
        ' · '+options.length+' خيارات'+(poll.closes_at?' · يغلق '+dateLabel(poll.closes_at):'')));
      card.addEventListener('click',()=>navigate('poll-view',{pollId:poll.id}));
      host.append(card);
    });
  }
  async function renderPollCreate(){
    const host=startPanelPage('poll-create','إنشاء استفتاء');
    const question=textarea('السؤال','',180);
    const choices=textarea('الخيارات (كل خيار في سطر)','',620);
    choices.placeholder='الخيار الأول\nالخيار الثاني';
    const closes=input('موعد إغلاق التصويت (اختياري)','','datetime-local',40);
    note('حدد من خيارين إلى ستة خيارات. التصويت سري وتُعرض النتائج بالأعداد دون أسماء المشاركين.');
    addButton(host,'نشر الاستفتاء',async()=>{
      const options=[...new Set(choices.value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean))];
      if(question.value.trim().length<3||options.length<2||options.length>6)
        throw new Error('اكتب سؤالاً من 3 إلى 180 حرفاً وحدد من خيارين إلى ستة خيارات.');
      if(options.some(x=>x.length>100))throw new Error('لا يتجاوز كل خيار 100 حرف.');
      const closesAt=closes.value?new Date(closes.value).toISOString():null;
      if(closesAt&&new Date(closesAt).getTime()<=Date.now())throw new Error('موعد الإغلاق يجب أن يكون في المستقبل.');
      const created=await sb.rpc('rim_create_group_poll_v102',{
        target_group_id:groupId(),poll_question:question.value.trim(),
        poll_options:options,poll_closes_at:closesAt
      });
      if(created.error)throw created.error;
      toast('نُشر الاستفتاء في المجموعة.');
      state.page='polls';state.data=null;void renderPage();
    },'rim-suite-primary');
  }
  async function renderPollView(){
    const pollId=state.data?.pollId;
    const host=startPanelPage('poll-view','التصويت');
    if(!pollId){note('لم يتم تحديد الاستفتاء.','error');return;}
    const found=await sb.from('group_polls')
      .select('id,question,is_closed,closes_at,created_at,group_poll_options(id,label,sort_order)')
      .eq('id',pollId).maybeSingle();
    if(found.error)throw found.error;
    const poll=found.data;
    if(!poll){note('الاستفتاء غير موجود أو لم يعد متاحاً.','warning');return;}
    host.append(el('div','rim-group-v102-card rim-group-v102-question',poll.question));
    const options=(poll.group_poll_options||[]).sort((a,b)=>a.sort_order-b.sort_order);
    const [mine,allResults]=await Promise.all([
      sb.from('group_poll_votes').select('option_id')
        .eq('poll_id',poll.id).eq('user_id',uid()).maybeSingle(),
      sb.rpc('rim_group_poll_results_v102',{target_group_id:groupId()})
    ]);
    if(mine.error)throw mine.error;
    if(allResults.error)throw allResults.error;
    const vote=mine.data?.option_id||null;
    const counts=new Map((allResults.data||[]).filter(x=>x.poll_id===poll.id).map(x=>[x.option_id,x.vote_count]));
    const total=options.reduce((sum,o)=>sum+Number(counts.get(o.id)||0),0);
    const closed=!!poll.is_closed||(poll.closes_at&&new Date(poll.closes_at).getTime()<=Date.now());
    section('خيارات التصويت');
    options.forEach(option=>{
      const count=Number(counts.get(option.id)||0);
      const percent=total?Math.round(count*100/total):0;
      const row=el('div','rim-group-v102-poll-option');
      const selected=vote===option.id;
      const choose=el('button','rim-suite-small-button'+(selected?' rim-group-v102-selected':''),selected?'✓ اختيارك':'تصويت');
      choose.type='button';choose.disabled=!!closed;
      const copy=el('div','rim-group-v102-poll-copy');
      copy.append(el('strong','',option.label),el('small','',count+' صوت · '+percent+'%'));
      const bar=el('div','rim-group-v102-progress');const fill=el('span','');fill.style.width=percent+'%';bar.append(fill);
      copy.append(bar);row.append(copy,choose);
      choose.addEventListener('click',async()=>{
        const saved=await sb.from('group_poll_votes').upsert({
          poll_id:poll.id,option_id:option.id,user_id:uid(),created_at:new Date().toISOString()
        },{onConflict:'poll_id,user_id'});
        if(saved.error)throw saved.error;
        toast('تم تسجيل اختيارك.');void renderPage();
      });
      host.append(row);
    });
    section('النتيجة');
    note(total+' صوتاً حتى الآن'+(closed?' · انتهى التصويت':poll.closes_at?' · يغلق '+dateLabel(poll.closes_at):''));
    if(vote)note('يمكنك تغيير اختيارك قبل إغلاق الاستفتاء.');
    else if(closed)note('انتهى التصويت ولا يمكن تسجيل إجابة جديدة.');
  }
  async function renderTopics(){
    const host=startPanelPage('topics','محادثات حسب الموضوع');
    state.role=await memberRole();
    if(['owner','moderator'].includes(state.role)){
      addButton(host,'إنشاء محادثة فرعية',()=>navigate('topic-create'),'rim-suite-primary');
    }
    const found=await sb.from('group_topics')
      .select('id,title,description,conversation_id,created_at,created_by')
      .eq('group_id',groupId()).order('created_at',{ascending:true});
    if(found.error)throw found.error;
    section('غرف النقاش');
    if(!found.data?.length){note('لا توجد غرف فرعية بعد. يستطيع مالك المجموعة أو المشرف إنشاء غرف حسب الموضوع.');return;}
    found.data.forEach(topic=>{
      const card=el('button','rim-group-v102-card rim-group-v102-card-button');
      card.type='button';card.append(el('strong','',topic.title));
      if(topic.description)card.append(el('small','',topic.description));
      card.append(el('small','',dateLabel(topic.created_at)));
      card.addEventListener('click',async()=>{
        const group=state.group||await getGroup();
        window.rimCloseMessengerPanelV100?.();
        await window.rimOpenConversation?.(topic.conversation_id,
          group.name+' · '+topic.title,{groupId:groupId()});
      });
      host.append(card);
    });
    note('تُضاف عضوية كل الأعضاء الحاليين عند إنشاء الغرفة. الأعضاء الجدد ينضمون إليها عند فتحها.');
  }
  async function renderTopicCreate(){
    const host=startPanelPage('topic-create','إنشاء محادثة فرعية');
    state.role=await memberRole();
    if(!['owner','moderator'].includes(state.role)){note('إنشاء الغرف الفرعية متاح للمالك والمشرفين فقط.','warning');return;}
    const title=input('اسم الموضوع','', 'text',80);
    const description=textarea('وصف مختصر','',300);
    note('مثلاً: الإعلانات، الأسئلة، الفعاليات، الدراسة أو النقاشات العامة.');
    addButton(host,'إنشاء الغرفة',async()=>{
      if(title.value.trim().length<2)throw new Error('اكتب اسماً واضحاً للمحادثة الفرعية.');
      const result=await sb.rpc('rim_create_group_topic_v102',{
        p_group_id:groupId(),p_title:title.value.trim(),p_description:description.value.trim()
      });
      if(result.error)throw result.error;
      const group=state.group||await getGroup();
      toast('أُنشئت المحادثة الفرعية وأضيف إليها أعضاء المجموعة.');
      window.rimCloseMessengerPanelV100?.();
      await window.rimOpenConversation?.(result.data,group.name+' · '+title.value.trim(),{groupId:groupId()});
    },'rim-suite-primary');
  }

  async function renderEvents(){
    const host=startPanelPage('events','فعاليات المجموعة');
    addButton(host,'إنشاء فعالية',()=>navigate('event-create'),'rim-suite-primary');
    const found=await sb.from('group_events')
      .select('id,title,description,location,starts_at,status,created_by')
      .eq('group_id',groupId()).order('starts_at',{ascending:true}).limit(50);
    if(found.error)throw found.error;
    section('الفعاليات');
    if(!found.data?.length){note('لا توجد فعاليات حالياً.');return;}
    const ids=found.data.map(x=>x.id);
    const [mine,allCounts]=await Promise.all([
      sb.from('group_event_responses').select('event_id,response')
        .eq('user_id',uid()).in('event_id',ids),
      sb.rpc('rim_group_event_response_counts_v102',{target_group_id:groupId()})
    ]);
    if(mine.error)throw mine.error;if(allCounts.error)throw allCounts.error;
    const myResponses=new Map((mine.data||[]).map(x=>[x.event_id,x.response]));
    const countsByEvent=new Map();
    (allCounts.data||[]).forEach(row=>{
      if(!countsByEvent.has(row.event_id))countsByEvent.set(row.event_id,{});
      countsByEvent.get(row.event_id)[row.response]=Number(row.response_count||0);
    });
    found.data.forEach(event=>{
      const card=el('div','rim-group-v102-card');
      card.append(el('strong','',event.title));
      card.append(el('small','',dateLabel(event.starts_at)+(event.status==='cancelled'?' · ملغاة':'')));
      if(event.location)card.append(el('small','', 'المكان: '+event.location));
      if(event.description)card.append(el('p','',event.description));
      const eventCounts=countsByEvent.get(event.id)||{};
      card.append(el('small','',
        'الحضور '+(eventCounts.going||0)+' · مهتمون '+(eventCounts.maybe||0)+' · لن يحضروا '+(eventCounts.not_going||0)));
      const actions=el('div','rim-group-v102-inline');
      const choices=[['going','سأحضر'],['maybe','مهتم'],['not_going','لن أحضر']];
      choices.forEach(([response,label])=>{
        const button=el('button','rim-suite-small-button'+(myResponses.get(event.id)===response?' rim-group-v102-selected':''),label);
        button.type='button';button.disabled=event.status==='cancelled';
        button.addEventListener('click',async()=>{
          const saved=await sb.from('group_event_responses').upsert({
            event_id:event.id,user_id:uid(),response,updated_at:new Date().toISOString()
          },{onConflict:'event_id,user_id'});
          if(saved.error)throw saved.error;toast('تم تحديث ردك على الفعالية.');void renderPage();
        });actions.append(button);
      });
      if(['owner','moderator'].includes(state.role)&&event.status!=='cancelled'){
        const cancel=el('button','rim-suite-small-button danger','إلغاء الفعالية');
        cancel.type='button';cancel.addEventListener('click',async()=>{
          const result=await sb.from('group_events').update({status:'cancelled'}).eq('id',event.id);
          if(result.error)throw result.error;toast('تم إلغاء الفعالية.');void renderPage();
        });actions.append(cancel);
      }
      card.append(actions);host.append(card);
    });
  }
  async function renderEventCreate(){
    const host=startPanelPage('event-create','إنشاء فعالية');
    const title=input('عنوان الفعالية','','text',120);
    const when=input('التاريخ والوقت','','datetime-local',40);
    const location=input('المكان (اختياري)','','text',180);
    const description=textarea('تفاصيل إضافية','',800);
    note('تظهر الفعالية لأعضاء المجموعة، ويمكنهم اختيار: سأحضر أو مهتم أو لن أحضر.');
    addButton(host,'نشر الفعالية',async()=>{
      if(title.value.trim().length<2||!when.value)throw new Error('أدخل عنوان الفعالية وموعدها.');
      const start=new Date(when.value);
      if(Number.isNaN(start.getTime())||start.getTime()<=Date.now())throw new Error('اختر موعداً في المستقبل.');
      const result=await sb.from('group_events').insert({
        group_id:groupId(),created_by:uid(),title:title.value.trim(),
        starts_at:start.toISOString(),location:location.value.trim(),
        description:description.value.trim(),status:'scheduled'
      });
      if(result.error)throw result.error;
      toast('أُنشئت الفعالية.');state.page='events';state.data=null;void renderPage();
    },'rim-suite-primary');
  }
  async function renderAnnouncements(){
    const host=startPanelPage('announcements','إعلانات المجموعة');
    state.role=await memberRole();
    if(['owner','moderator'].includes(state.role)){
      addButton(host,'كتابة إعلان جديد',()=>navigate('announcement-create'),'rim-suite-primary');
    }
    const found=await sb.from('group_announcements')
      .select('id,author_id,content,is_pinned,created_at')
      .eq('group_id',groupId()).order('is_pinned',{ascending:false}).order('created_at',{ascending:false}).limit(60);
    if(found.error)throw found.error;
    section('آخر الإعلانات');
    if(!found.data?.length){note('لم تُنشر إعلانات بعد.');return;}
    found.data.forEach(item=>{
      const card=el('div','rim-group-v102-card'+(item.is_pinned?' rim-group-v102-pinned':''));
      if(item.is_pinned)card.append(el('small','rim-group-v102-pin','📌 إعلان مثبت'));
      card.append(el('p','',item.content),el('small','',dateLabel(item.created_at)));
      if(['owner','moderator'].includes(state.role)){
        addButton(card,item.is_pinned?'إلغاء التثبيت':'تثبيت الإعلان',async()=>{
          const updated=await sb.from('group_announcements').update({is_pinned:!item.is_pinned})
            .eq('id',item.id);if(updated.error)throw updated.error;
          void renderPage();
        },'');
      }
      host.append(card);
    });
  }
  async function renderAnnouncementCreate(){
    const host=startPanelPage('announcement-create','إعلان جديد');
    const content=textarea('نص الإعلان','',1600);
    note('سيظهر الإعلان في هذه الصفحة، وسيصل إشعار إلى أعضاء المجموعة غير الكاتمين للمحادثة.');
    addButton(host,'نشر الإعلان',async()=>{
      if(!content.value.trim())throw new Error('اكتب نص الإعلان أولاً.');
      const result=await sb.from('group_announcements').insert({
        group_id:groupId(),author_id:uid(),content:content.value.trim()
      });
      if(result.error)throw result.error;toast('نُشر الإعلان وأُرسلت إشعارات الأعضاء.');state.page='announcements';state.data=null;void renderPage();
    },'rim-suite-primary');
  }
  async function renderTag(){
    const host=startPanelPage('tag','بطاقة عضويتي');
    const current=await sb.from('group_member_tags').select('tag')
      .eq('group_id',groupId()).eq('user_id',uid()).maybeSingle();
    if(current.error)throw current.error;
    const tag=input('الصورة التعريفية داخل المجموعة',current.data?.tag||'','text',40);
    note('مثلاً: منظم الفعاليات، طالب، متطوع، أو مهتم بالرياضة. البطاقة تخص هذه المجموعة فقط.');
    addButton(host,'حفظ البطاقة',async()=>{
      const value=tag.value.trim();
      if(!value){
        const removed=await sb.from('group_member_tags').delete().eq('group_id',groupId()).eq('user_id',uid());
        if(removed.error)throw removed.error;
      }else{
        const saved=await sb.from('group_member_tags').upsert({
          group_id:groupId(),user_id:uid(),tag:value,updated_at:new Date().toISOString()
        },{onConflict:'group_id,user_id'});
        if(saved.error)throw saved.error;
      }
      toast('حُفظت بطاقة عضويتك.');await renderPage();
    },'rim-suite-primary');
  }
  async function renderSettings(){
    const host=startPanelPage('settings','إعدادات المجموعة');
    state.role=await memberRole();state.group=await getGroup();
    if(state.role!=='owner'){note('تغيير اسم المجموعة ووصفها متاح للمالك فقط.','warning');return;}
    const name=input('اسم المجموعة',state.group.name,'text',70);
    const description=textarea('الوصف',state.group.description||'',500);
    const visibility=el('select','rim-suite-select');
    [['public','عامة — يمكن للجميع الانضمام'],['private','خاصة — تتطلب موافقة أو دعوة']].forEach(([value,label])=>{
      const option=el('option','',label);option.value=value;visibility.append(option);
    });
    visibility.value=state.group.visibility||'public';addField(host,'الخصوصية',visibility);
    addButton(host,'حفظ إعدادات المجموعة',async()=>{
      if(name.value.trim().length<2)throw new Error('اسم المجموعة قصير جداً.');
      const result=await sb.from('groups').update({
        name:name.value.trim(),description:description.value.trim(),visibility:visibility.value,
        edited_at:new Date().toISOString()
      }).eq('id',groupId()).eq('created_by',uid());
      if(result.error)throw result.error;toast('حُفظت إعدادات المجموعة.');window.rimRefreshGroups?.();await renderPage();
    },'rim-suite-primary');
    note('المجموعات الخاصة لا تظهر في الاستكشاف العام. الانضمام إليها يكون بطلب يراجعه المالك أو المشرف، أو بدعوة مباشرة.');
  }
  async function renderPage(){
    if(!isGroup()||!uid()){goBack();return;}
    try{
      switch(state.page){
        case 'home':await renderHome();break;
        case 'members':await renderMembers();break;
        case 'requests':await renderRequests();break;
        case 'topics':await renderTopics();break;
        case 'topic-create':await renderTopicCreate();break;
        case 'invite':await renderInvite();break;
        case 'polls':await renderPolls();break;
        case 'poll-create':await renderPollCreate();break;
        case 'poll-view':await renderPollView();break;
        case 'events':await renderEvents();break;
        case 'event-create':await renderEventCreate();break;
        case 'announcements':await renderAnnouncements();break;
        case 'announcement-create':await renderAnnouncementCreate();break;
        case 'tag':await renderTag();break;
        case 'settings':await renderSettings();break;
        default:await renderHome();
      }
    }catch(error){
      console.error('[group v102 page]',error);
      if(body())body().append(el('div','rim-suite-notice error',error?.message||'تعذر تحميل الصفحة.'));
    }
  }
  function mountEntry(){
    if(panel.hidden||panel.dataset.page!=='home'||!isGroup()||!uid())return;
    const host=body();if(!host||host.dataset.groupToolsEntryV102==='1')return;
    host.dataset.groupToolsEntryV102='1';
    const groupSection=el('div','rim-group-v102-entry');
    groupSection.append(el('div','rim-suite-section-label','أدوات المجموعة'));
    const button=el('button','rim-suite-action rim-group-v102-entry-button');
    button.type='button';
    button.append(el('span','rim-suite-action-icon','👥'));
    const copy=el('span','rim-suite-action-copy');
    copy.append(el('strong','','إدارة المجموعة والمشاركة'),el('small','','الأعضاء، الدعوات، الاستفتاءات، الفعاليات والإعلانات'));
    button.append(copy,el('span','rim-suite-action-chevron','‹'));
    button.addEventListener('click',()=>{state.page='home';state.data=null;state.stack=[];void renderHome();});
    groupSection.append(button);host.append(groupSection);
  }
  const observer=new MutationObserver(()=>requestAnimationFrame(mountEntry));
  observer.observe(panel,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden','data-page']});
  document.addEventListener('click',event=>{
    const target=event.target?.closest?.('#rimMessengerPanel [data-rim-group-v102]');
    if(target){event.preventDefault();void renderPage();}
  });
  const openExisting=window.rimOpenMessengerPanelV100;
  if(typeof openExisting==='function'){
    window.rimOpenMessengerPanelV100=function(...args){
      const result=openExisting.apply(this,args);
      requestAnimationFrame(mountEntry);
      return result;
    };
  }
  window.rimOpenGroupToolsV102=(initialPage='home')=>{
    if(!isGroup()){toast('افتح محادثة مجموعة أولاً.');return false;}
    panel.hidden=false;state.page=initialPage==='requests'?'requests':initialPage==='announcements'?'announcements':'home';state.data=null;state.stack=[];
    void renderPage();return true;
  };
  requestAnimationFrame(mountEntry);
})();
