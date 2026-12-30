
(function(){
'use strict';
const sb=window.rimSupabase;
if(!sb)return;
const $=id=>document.getElementById(id);
let user=null,activeConversation=null,activeTitle='',activeChannel=null,inboxChannel=null,activeIsGroup=false,activeGroupId=null;
let productRows=[],groupRows=[],joinedGroups=new Map(),productFilter='الكل',productFavoriteIds=new Set(),showingProductFavorites=false,chatFilter='all';
let acceptedFriends=new Set(),friendRows=[];
const outboxKey='rim_live_message_outbox_v1';
const toast=(msg)=>{const n=$('toast');if(!n)return;n.textContent=msg;n.style.display='block';window.clearTimeout(n._rimTimer);n._rimTimer=window.setTimeout(()=>n.style.display='none',3200)};
const plain=(el,value)=>{if(el)el.textContent=value==null?'':String(value)};
const escapeText=value=>String(value||'');
const readOutbox=()=>{try{return JSON.parse(localStorage.getItem(outboxKey)||'[]')}catch{return []}};
const writeOutbox=items=>{try{localStorage.setItem(outboxKey,JSON.stringify(items))}catch{}};

function renderLiveOutbox(){
  const host=$('outbox');if(!host)return;
  const mine=user?readOutbox().filter(x=>x.sender_id===user.id):[];
  plain($('pendingCount'),mine.length+' رسالة معلّقة');
  host.innerHTML='';
  if(!mine.length){host.textContent='لا توجد رسائل معلّقة على هذا الجهاز.';return}
  mine.forEach(item=>{
    const row=document.createElement('div');row.className='trend';
    row.textContent='إلى '+(item.recipient_name||'عضو اطلعلي')+': '+item.body+' — لم تُرسل بعد';
    host.append(row);
  });
}
async function loadFriends(){
  if(!user)return;
  const host=$('friendList');if(!host)return;
  host.innerHTML='<div class="empty">جارٍ تحميل أعضاء اطلعلي...</div>';
  const [peopleResult,requestsResult,blocksResult]=await Promise.all([
    sb.from('profiles').select('id,display_name,city,avatar_path').neq('id',user.id).order('created_at',{ascending:false}).limit(100),
    sb.from('friend_requests').select('id,sender_id,recipient_id,status,created_at')
      .or('sender_id.eq.'+user.id+',recipient_id.eq.'+user.id).order('created_at',{ascending:false}).limit(300),
    sb.from('user_blocks').select('blocked_id').eq('blocker_id',user.id)
  ]);
  if(peopleResult.error){host.textContent='تعذر تحميل الأعضاء: '+peopleResult.error.message;return}
  if(requestsResult.error){host.textContent='تعذر تحميل طلبات الصداقة: '+requestsResult.error.message;return}
  if(blocksResult.error){host.textContent='تعذر تحميل قائمة الحظر: '+blocksResult.error.message;return}
  const reqs=requestsResult.data||[];
  const blocked=new Set((blocksResult.data||[]).map(x=>x.blocked_id));
  acceptedFriends=new Set();
  const relation=new Map();
  reqs.forEach(r=>{
    const other=r.sender_id===user.id?r.recipient_id:r.sender_id;
    const previous=relation.get(other);
    if(r.status==='accepted'){acceptedFriends.add(other);relation.set(other,{kind:'accepted',request:r});}
    else if(!previous&&r.status==='pending'){
      relation.set(other,{kind:r.sender_id===user.id?'outgoing':'incoming',request:r});
    }
  });
  friendRows=peopleResult.data||[];
  host.innerHTML='';
  if(!friendRows.length){host.innerHTML='<div class="empty">لا يوجد أعضاء آخرون بعد. ادعُ شخصاً لإنشاء حساب تجريبي ثانٍ.</div>';return}
  friendRows.forEach(person=>{
    const row=document.createElement('div');row.className='chatrow';
    const avatar=document.createElement('div');avatar.className='avatar';avatar.dataset.rimProfileId=person.id;avatar.tabIndex=0;avatar.setAttribute('role','button');paintAvatar(avatar,person.avatar_path,person.display_name||'ر');
    const info=document.createElement('div');info.style.flex='1';info.dataset.rimProfileId=person.id;info.tabIndex=0;info.setAttribute('role','button');
    const name=document.createElement('b');name.textContent=person.display_name||'عضو اطلعلي';
    const city=document.createElement('small');city.textContent=person.city||'موريتانيا';
    info.append(name,city);
    const controls=document.createElement('div');controls.style.display='flex';controls.style.gap='5px';controls.style.flexWrap='wrap';
    const rel=relation.get(person.id);
    const action=(label,kind,fn)=>{
      const button=document.createElement('button');button.type='button';button.className=kind==='primary'?'primary':'ghost';
      button.textContent=label;button.addEventListener('click',fn);controls.append(button);return button;
    };
    if(blocked.has(person.id)){
      action('إلغاء الحظر','ghost',async()=>{
        const res=await sb.from('user_blocks').delete().eq('blocker_id',user.id).eq('blocked_id',person.id);
        if(res.error){toast('تعذر إلغاء الحظر: '+res.error.message);return}
        toast('أُلغي الحظر');await loadFriends();
      });
    }else if(rel?.kind==='accepted'){
      action('مراسلة','primary',()=>startConversation(person));
      action('حظر','ghost',async()=>{
        if(!(window.rimConfirm?await window.rimConfirm('هل تريد حظر هذا العضو؟ سيُمنع التواصل بين الحسابين.','حظر'):window.confirm('هل تريد حظر هذا العضو؟ سيُمنع التواصل بين الحسابين.')))return;
        const res=await sb.from('user_blocks').insert({blocker_id:user.id,blocked_id:person.id});
        if(res.error){toast('تعذر الحظر: '+res.error.message);return}
        toast('تم حظر العضو');await loadFriends();await loadChats();
      });
    }else if(rel?.kind==='incoming'){
      action('قبول الطلب','primary',async()=>{
        const res=await sb.from('friend_requests').update({status:'accepted'}).eq('id',rel.request.id);
        if(res.error){toast('تعذر قبول الطلب: '+res.error.message);return}
        toast('أصبحتما صديقين في اطلعلي');await loadFriends();
      });
      action('رفض','ghost',async()=>{
        const res=await sb.from('friend_requests').update({status:'declined'}).eq('id',rel.request.id);
        if(res.error){toast('تعذر رفض الطلب: '+res.error.message);return}
        await loadFriends();
      });
    }else if(rel?.kind==='outgoing'){
      action('طلب مرسل','ghost',async()=>{
        const res=await sb.from('friend_requests').update({status:'cancelled'}).eq('id',rel.request.id);
        if(res.error){toast('تعذر إلغاء الطلب: '+res.error.message);return}
        await loadFriends();
      });
    }else{
      action('إضافة صديق','primary',async()=>{
        const res=await sb.from('friend_requests').insert({sender_id:user.id,recipient_id:person.id,status:'pending'});
        if(res.error){toast('تعذر إرسال الطلب: '+res.error.message);return}
        toast('أُرسل طلب الصداقة');await loadFriends();
      });
    }
    if(!blocked.has(person.id)&&rel?.kind!=='accepted'){action('حظر','ghost',async()=>{if(!(window.rimConfirm?await window.rimConfirm('هل تريد حظر هذا العضو؟ سيُمنع التواصل بين الحسابين.','حظر'):window.confirm('هل تريد حظر هذا العضو؟ سيُمنع التواصل بين الحسابين.')))return;const res=await sb.from('user_blocks').insert({blocker_id:user.id,blocked_id:person.id});if(res.error){toast('تعذر الحظر: '+res.error.message);return}toast('تم حظر العضو');await loadFriends();await loadChats()})}action('إبلاغ عن الحساب','ghost',async()=>{const reason=window.rimPrompt?await window.rimPrompt('ما سبب الإبلاغ عن هذا الحساب؟'):window.prompt('ما سبب الإبلاغ عن هذا الحساب؟');if(!reason||reason.trim().length<3){if(reason!==null)toast('اكتب سبباً لا يقل عن 3 أحرف.');return}const res=await sb.from('reports').insert({reporter_id:user.id,target_type:'profile',target_id:person.id,reason:reason.trim().slice(0,500)});if(res.error){toast('تعذر إرسال البلاغ: '+res.error.message);return}toast('تم تسجيل البلاغ. شكراً لإبلاغنا.')});row.append(avatar,info,controls);host.append(row);
  });
  window.dispatchEvent(new Event('rim:friends-loaded'));
}

function avatarUrl(path,bucket='rim-avatars'){if(!path)return '';if(String(path).startsWith('http://')||String(path).startsWith('https://'))return path;return sb.storage.from(bucket).getPublicUrl(path).data.publicUrl}
function paintAvatar(node,path,fallback){if(!node)return;node.replaceChildren();node.classList.toggle('has-photo',!!path);if(path){const img=document.createElement('img');img.className='rim-avatar-photo';img.alt='';img.loading='lazy';img.src=avatarUrl(path);node.append(img)}else node.textContent=(fallback||'ر').slice(0,1)}
function displayTime(value){try{return new Date(value).toLocaleString('ar-MR',{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'})}catch{return ''}}
function setSignedOut(){
  plain($('chatList'),'سجّل الدخول لعرض محادثاتك الحقيقية.');
  $('chatView').hidden=true;
  plain($('productGrid'),'سجّل الدخول لرؤية المنتجات المنشورة في السوق.');
  plain($('groupList'),'سجّل الدخول لعرض المجموعات والانضمام إليها.');
}
function applyChatFilters(){
 const host=$('chatList');if(!host)return;
 const q=($('chatSearch')?.value||'').trim().toLowerCase();
 const mode=host.dataset.filter||chatFilter||'all';
 const archivedOnly=host.dataset.view==='archived';
 const rows=Array.from(host.querySelectorAll('.rim-chat-row'));
 let visible=0;
 rows.forEach(row=>{
  const matchesText=!q||row.textContent.toLowerCase().includes(q);
  const matchesMode=mode==='all'||(mode==='unread'&&row.dataset.unread==='1')||(mode==='groups'&&row.dataset.group==='1');
  const matchesArchive=archivedOnly?row.dataset.archived==='1':row.dataset.archived!=='1';
  const show=matchesText&&matchesMode&&matchesArchive;
  row.hidden=!show;
  row.setAttribute('aria-hidden',String(!show));
  row.style.display=show?'flex':'none';
  if(show)visible++;
 });
 let empty=host.querySelector('.rim-chat-filter-empty');
 if(rows.length&&visible===0){
  if(!empty){empty=document.createElement('div');empty.className='empty rim-chat-filter-empty';empty.setAttribute('role','status');host.append(empty)}
  empty.textContent=archivedOnly?'لا توجد محادثات مؤرشفة.':mode==='unread'?'لا توجد رسائل غير مقروءة.':mode==='groups'?'لا توجد مجموعات محادثة هنا.':'لا توجد نتائج تطابق البحث.';
 }else if(empty)empty.remove();
}
window.rimApplyChatFilters=applyChatFilters;
async function createSignedUrlMap(bucket,paths){
 const unique=[...new Set((paths||[]).filter(Boolean))],result=new Map();
 for(let i=0;i<unique.length;i+=50){
  const signed=await sb.storage.from(bucket).createSignedUrls(unique.slice(i,i+50),3600);
  if(signed.error){console.warn('[chat avatars] signing failed',signed.error.message);continue}
  (signed.data||[]).forEach(x=>{if(x.path&&x.signedUrl)result.set(x.path,x.signedUrl)});
 }
 return result;
}
function paintSignedAvatar(target,url,label){
 if(!target)return;
 if(!url){paintAvatar(target,null,label);return}
 const img=document.createElement('img');img.className='rim-avatar-photo';img.alt='';img.loading='lazy';img.src=url;
 img.onerror=()=>paintAvatar(target,null,label);
 target.replaceChildren(img);
}
async function loadChats(){
 if(!user)return;const host=$('chatList');if(!host)return;if(!host.querySelector('.rim-chat-row'))host.textContent='جارٍ تحميل محادثاتك...';
 const membership=await sb.from('conversation_members').select('conversation_id,joined_at,conversations(id,title,is_group,group_id,avatar_path,created_at,groups!conversations_group_id_fkey(group_kind,avatar_path))').eq('user_id',user.id).order('joined_at',{ascending:false});
 if(membership.error){host.textContent='تعذر تحميل المحادثات: '+membership.error.message;return}
 const convs=(membership.data||[]).map(x=>{const c=Array.isArray(x.conversations)?x.conversations[0]:x.conversations;if(!c)return null;const groupRow=Array.isArray(c.groups)?c.groups[0]:c.groups;return {...c,groupRow:groupRow||null}}).filter(Boolean);
 const ids=[...new Set(convs.map(x=>x.id))];plain($('chatTotal'),String(ids.length));
 if(!ids.length){host.innerHTML='<div class="empty">لا توجد محادثات بعد. ابدأ محادثة جديدة أو افتح محادثة إحدى مجموعاتك.</div>';return}
 const [readStates,members,messages,chatAvatarUrls,legacyGroupAvatarUrls]=await Promise.all([
  sb.from('conversation_read_state').select('conversation_id,last_read_at').eq('user_id',user.id).in('conversation_id',ids),
  sb.from('conversation_members').select('conversation_id,user_id,profiles(display_name,city,avatar_path)').in('conversation_id',ids).neq('user_id',user.id),
  sb.from('messages').select('conversation_id,body,created_at,sender_id,attachment_path').in('conversation_id',ids).order('created_at',{ascending:false}).limit(250),
  createSignedUrlMap('rim-chat',convs.map(c=>c.avatar_path)),
  createSignedUrlMap('rim-group-media',convs.filter(c=>!c.avatar_path&&c.groupRow?.avatar_path).map(c=>c.groupRow.avatar_path))
 ]);
 const readMap=new Map((readStates.data||[]).map(x=>[x.conversation_id,x.last_read_at]));
 if(members.error){host.textContent='تعذر تحميل أطراف المحادثات: '+members.error.message;return}
 if(messages.error){host.textContent='تعذر تحميل آخر الرسائل: '+messages.error.message;return}
 const peers=new Map();(members.data||[]).forEach(m=>{const p=Array.isArray(m.profiles)?m.profiles[0]:m.profiles||{};if(!peers.has(m.conversation_id))peers.set(m.conversation_id,[]);peers.get(m.conversation_id).push({...m,profile:p})});
 const directConversationMap=new Map();
 convs.forEach(conversation=>{
  const conversationPeers=peers.get(conversation.id)||[];
  if(conversation.is_group||conversation.group_id||conversationPeers.length>1)return;
  const peer=conversationPeers[0];
  if(peer?.user_id)directConversationMap.set(peer.user_id,{id:conversation.id,title:peer.profile?.display_name||'محادثة',avatarPath:peer.profile?.avatar_path||null});
 });
 window.rimDirectConversationByPeer=directConversationMap;
 const last=new Map();(messages.data||[]).forEach(m=>{if(!last.has(m.conversation_id))last.set(m.conversation_id,m)});
 host.innerHTML='';
 convs.forEach(c=>{
  const arr=peers.get(c.id)||[],peer=arr[0]?.profile||{},isGroupChat=!!(c.is_group||c.group_id||arr.length>1),title=isGroupChat?(c.title||'مجموعة اطلعلي'):(peer.display_name||'محادثة جديدة'),m=last.get(c.id),readAt=readMap.has(c.id)?new Date(readMap.get(c.id)).getTime():0;
  const unread=(messages.data||[]).filter(x=>x.conversation_id===c.id&&x.sender_id!==user.id&&new Date(x.created_at).getTime()>readAt).length;
  const row=document.createElement('button');row.type='button';row.className='chatrow rim-chat-row';row.style.width='100%';row.style.border='0';row.dataset.group=isGroupChat?'1':'0';row.dataset.unread=unread?'1':'0';row.dataset.peerId=isGroupChat?'':(arr[0]?.user_id||'');row.dataset.conversationId=c.id;
  const avatarUrl=isGroupChat?(c.avatar_path?chatAvatarUrls.get(c.avatar_path):legacyGroupAvatarUrls.get(c.groupRow?.avatar_path)):null;
  const av=document.createElement('div');av.className='avatar';if(!isGroupChat&&arr[0]?.user_id){av.dataset.rimProfileId=arr[0].user_id;av.tabIndex=0;av.setAttribute('role','button')}if(avatarUrl)paintSignedAvatar(av,avatarUrl,title);else paintAvatar(av,isGroupChat?null:peer.avatar_path,title);
  const info=document.createElement('div');info.className='rim-chat-row-info';if(!isGroupChat&&arr[0]?.user_id){info.dataset.rimProfileId=arr[0].user_id;info.tabIndex=0;info.setAttribute('role','button')}const name=document.createElement('b');name.textContent=title;
  const small=document.createElement('small');small.textContent=m?((m.attachment_path?'📷 ':'')+(m.body||'صورة')+' · '+displayTime(m.created_at)):(isGroupChat?'مجموعة اطلعلي':(peer.city||'محادثة جديدة'));info.append(name,small);
  const meta=document.createElement('span');meta.className='rim-chat-row-meta';meta.textContent=isGroupChat?'مجموعة':'رسالة';if(unread){const badge=document.createElement('span');badge.className='rim-unread-count';badge.textContent=unread>99?'99+':String(unread);meta.append(badge)}
  row.append(av,info,meta);row.addEventListener('click',()=>void openConversation(c.id,title,{groupId:c.group_id,isGroup:isGroupChat,avatarPath:peer.avatar_path,avatarUrl,peerId:isGroupChat?null:(arr[0]?.user_id||null)}));host.append(row);
 });
 applyChatFilters();
}
async function loadMessages(){
 if(!user||!activeConversation)return;const body=$('chatBody');if(!body.children.length)body.innerHTML='<div class="empty">جارٍ تحميل الرسائل...</div>';
 const [result,members]=await Promise.all([
  sb.from('messages').select('id,body,sender_id,created_at,attachment_path,attachment_type,audio_duration_seconds,reply_to_id,edited_at,call_session_id').eq('conversation_id',activeConversation).gte('created_at',(()=>{const p=new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Nouakchott',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());const d={};p.forEach(x=>d[x.type]=x.value);return d.year+'-'+d.month+'-'+d.day+'T00:00:00.000Z'})()).order('created_at',{ascending:true}).limit(1000),
  sb.from('conversation_members').select('user_id,last_read_at,profiles(display_name,avatar_path,city)').eq('conversation_id',activeConversation)
 ]);
 if(result.error){body.textContent='تعذر تحميل الرسائل: '+result.error.message;return}
 const others=(members.data||[]).filter(x=>x.user_id!==user.id);
 const memberProfiles=new Map((members.data||[]).map(item=>{
  const profile=Array.isArray(item.profiles)?item.profiles[0]:item.profiles||{};
  return [item.user_id,{display_name:profile.display_name||'عضو اطلعلي',avatar_path:profile.avatar_path||null,city:profile.city||''}];
 }));
 body.innerHTML='';if((result.data||[]).length){const day=document.createElement('div');day.className='rim-chat-day-divider';day.textContent='رسائل اليوم';body.append(day);}
 for(const m of result.data||[]){
  const mine=m.sender_id===user.id,bubble=document.createElement('div');bubble.className='bubble '+(mine?'mine':'');
  if(activeIsGroup&&!mine){
   const sender=memberProfiles.get(m.sender_id);
   const senderName=document.createElement('small');senderName.className='rim-group-sender-name-v139';senderName.textContent=sender?.display_name||'عضو المجموعة';bubble.append(senderName);
  }
  const copy=document.createElement('div');copy.className='rim-message-copy';copy.textContent=m.body||'';bubble.append(copy);
  if(m.attachment_path){
    const signed=await sb.storage.from('rim-chat').createSignedUrl(m.attachment_path,3600);
    if(!signed.error&&signed.data?.signedUrl){
      const url=signed.data.signedUrl;
      if(m.attachment_type==='image'){
        const img=document.createElement('img');img.className='rim-chat-image';img.loading='lazy';img.alt='صورة مرفقة';img.src=url;bubble.append(img);
      }else if(m.attachment_type==='audio'){
        const box=document.createElement('div');box.className='rim-chat-audio-v66';
        const audio=document.createElement('audio');audio.controls=true;audio.preload='metadata';audio.src=url;audio.setAttribute('aria-label','تشغيل الرسالة الصوتية');
        const label=document.createElement('small');label.textContent='رسالة صوتية'+(m.audio_duration_seconds?' · '+String(Math.floor(m.audio_duration_seconds/60)).padStart(2,'0')+':'+String(m.audio_duration_seconds%60).padStart(2,'0'):'');
        box.append(label,audio);bubble.append(box);
      }else if(m.attachment_type==='video'){
        const video=document.createElement('video');video.className='rim-chat-video-v66';video.controls=true;video.preload='metadata';video.playsInline=true;video.src=url;video.setAttribute('aria-label','تشغيل الفيديو المرفق');bubble.append(video);
      }else{
        const link=document.createElement('a');link.className='rim-chat-file-v66';link.href=url;link.target='_blank';link.rel='noopener';link.textContent='📎 فتح الملف المرفق';bubble.append(link);
      }
    }else{const note=document.createElement('small');note.textContent='تعذر تحميل المرفق';bubble.append(note);}
  }
  const readCount=mine?others.filter(x=>x.last_read_at&&new Date(x.last_read_at).getTime()>=new Date(m.created_at).getTime()).length:0;
  const stamp=document.createElement('small');stamp.className='rim-message-stamp';stamp.textContent=displayTime(m.created_at)+(mine?(readCount?' · قُرئت':' · تم الإرسال'):'');bubble.append(stamp);body.append(bubble);
 }
 readOutbox().filter(x=>x.conversation_id===activeConversation&&x.sender_id===user.id).forEach(m=>{const bubble=document.createElement('div');bubble.className='bubble mine';bubble.textContent=m.text||m.body||'';const s=document.createElement('small');s.textContent='معلّقة على هذا الجهاز — لم تُرسل';bubble.append(s);body.append(bubble)});
 body.scrollTop=body.scrollHeight;const read=await sb.from('conversation_members').update({last_read_at:new Date().toISOString()}).eq('conversation_id',activeConversation).eq('user_id',user.id);
 plain($('msgStatus'),read.error?('تعذر تحديث القراءة: '+read.error.message):(navigator.onLine?'تم تحديث حالة القراءة':'دون اتصال — الرسائل الجديدة تبقى معلّقة على هذا الجهاز'));
 plain($('chatMeta'),activeIsGroup?(String((members.data||[]).length)+' أعضاء · مجموعة خاصة بالأعضاء'):(others[0]?.profiles?.city||'محادثة خاصة'));renderLiveOutbox();
}
let rimConversationOpenSeq=0;
let rimActiveChatRefreshTimer=null;
async function openConversation(id,title,options={}){
 const openSeq=++rimConversationOpenSeq,previousId=activeConversation,changed=previousId!==id;
 if(rimActiveChatRefreshTimer){clearTimeout(rimActiveChatRefreshTimer);rimActiveChatRefreshTimer=null;}
 activeConversation=id;activeTitle=title||'محادثة';activeGroupId=options.groupId||null;activeIsGroup=options.isGroup===true||!!activeGroupId;
 window.rimActiveConversationId=id;
 window.rimActiveConversationIsGroup=activeIsGroup;
 window.rimActiveConversationGroupId=activeGroupId;
 window.rimActiveConversationTitle=activeTitle;
 const row=[...document.querySelectorAll('#chatList .rim-chat-row')].find(node=>node.dataset.conversationId===id);
 window.rimActiveConversationPeerId=activeIsGroup?null:(options.peerId||row?.dataset.peerId||null);
 document.querySelectorAll('.screen').forEach(screen=>screen.classList.toggle('active',screen.id==='messages'));
 document.querySelectorAll('[data-tab]').forEach(button=>button.classList.toggle('active',button.dataset.tab==='messages'));
 $('messages')?.classList.add('active','rim-mobile-chat-open');
 const layout=document.querySelector('#messages .rim-chat-layout');layout?.setAttribute('data-chat-open','1');
 if($('chatList'))$('chatList').hidden=false;
 plain($('chatName'),activeTitle);if(options.avatarUrl)paintSignedAvatar($('chatAvatar'),options.avatarUrl,activeTitle);else paintAvatar($('chatAvatar'),options.avatarPath,activeTitle);
 $('chatView').dataset.conversationType=activeIsGroup?'group':'direct';
 $('chatView').classList.toggle('rim-group-chat-v139',activeIsGroup);
 $('chatView').classList.toggle('rim-direct-chat-v139',!activeIsGroup);
 $('chatAvatar')?.classList.toggle('rim-group-chat-avatar-v139',activeIsGroup);
 plain($('chatDetails'),activeIsGroup?'معلومات وأعضاء المجموعة':'معلومات');$('chatView').hidden=false;
 $('messageFile').value='';$('chatAttachmentPreview').hidden=true;$('chatAttachmentPreview').replaceChildren();
 if(changed){$('chatBody').replaceChildren();const loading=document.createElement('div');loading.className='empty';loading.textContent='جارٍ فتح المحادثة…';$('chatBody').append(loading);}
 void loadMessages().catch(error=>console.error('[chat] message load failed',error));
 if(openSeq!==rimConversationOpenSeq||activeConversation!==id)return true;
 if(activeChannel){const previous=activeChannel;activeChannel=null;void sb.removeChannel(previous);}
 const scheduleChatRefresh=(includeInbox=false)=>{
   if(rimActiveChatRefreshTimer)clearTimeout(rimActiveChatRefreshTimer);
   rimActiveChatRefreshTimer=setTimeout(()=>{
     rimActiveChatRefreshTimer=null;
     if(openSeq!==rimConversationOpenSeq||activeConversation!==id)return;
     void loadMessages();
     if(includeInbox)void loadChats();
   },160);
 };
 activeChannel=sb.channel('rim-chat-'+id)
   .on('postgres_changes',{event:'*',schema:'public',table:'messages',filter:'conversation_id=eq.'+id},()=>scheduleChatRefresh(true))
   .on('postgres_changes',{event:'UPDATE',schema:'public',table:'conversation_members',filter:'conversation_id=eq.'+id},()=>scheduleChatRefresh(false))
   .on('postgres_changes',{event:'*',schema:'public',table:'message_reactions'},payload=>{
     const messageId=payload.new?.message_id||payload.old?.message_id;
     if(messageId&&window.rimV72VisibleMessageIds?.has(messageId))scheduleChatRefresh(false);
   }).subscribe();
 return true;
}
async function startConversation(peer){
  if(!user||!peer||peer.id===user.id)return;
  if(!acceptedFriends.has(peer.id)){
    const [sent,received]=await Promise.all([
      sb.from('friend_requests').select('id,status').eq('sender_id',user.id).eq('recipient_id',peer.id).order('created_at',{ascending:false}).limit(1).maybeSingle(),
      sb.from('friend_requests').select('id,status').eq('sender_id',peer.id).eq('recipient_id',user.id).order('created_at',{ascending:false}).limit(1).maybeSingle()
    ]);
    if(sent.error||received.error){toast('تعذر التحقق من طلب الصداقة');return}
    if(received.data?.status==='pending'){toast('لديك طلب صداقة وارد. اقبله من قائمة الأعضاء أولاً.');await loadFriends();return}
    if(sent.data?.status==='pending'){toast('أرسلت طلب صداقة بالفعل. انتظر قبول الطرف الآخر.');return}
    const request=await sb.from('friend_requests').insert({sender_id:user.id,recipient_id:peer.id,status:'pending'});
    if(request.error){toast('تعذر إرسال طلب الصداقة: '+request.error.message);return}
    toast('أُرسل طلب الصداقة. ستتمكن من المراسلة بعد قبوله.');
    await loadFriends();return;
  }
  const created=await sb.rpc('get_or_create_direct_conversation',{p_peer_id:peer.id});
  if(created.error||!created.data){toast('تعذر فتح المحادثة: '+(created.error?.message||''));return;}
  const id=created.data;
  const made={error:null};
  if(made.error){toast('تعذر إنشاء المحادثة: '+made.error.message);return}
  // The RPC creates both memberships in the same transaction as the conversation.
  toast('تم فتح المحادثة');
  const profileButton=$('rimChatProfile');if(profileButton){profileButton.dataset.rimProfileId=peer.id;profileButton.hidden=false;}
  await openConversation(id,peer.display_name||'عضو اطلعلي');
  void loadChats().catch(()=>{});
}
async function searchChatPeople(term=''){
 if(!user)return;const host=$('chatPeopleList');host.innerHTML='<div class="empty">جارٍ البحث...</div>';
 let query=sb.from('profiles').select('id,display_name,city,avatar_path').neq('id',user.id).order('created_at',{ascending:false}).limit(25);
 const safeTerm=String(term||'').trim().replace(/[,%_()]/g,' ').replace(/\s+/g,' ').slice(0,60);
 if(safeTerm){
  const pattern='%'+safeTerm+'%';
  query=query.or('display_name.ilike.'+pattern+',city.ilike.'+pattern);
 }
 const {data,error}=await query;if(error){host.textContent='تعذر البحث عن الأعضاء: '+error.message;return}
 host.innerHTML='';if(!(data||[]).length){host.innerHTML='<div class="empty">لا توجد نتائج مطابقة.</div>';return}
 data.forEach(p=>{const row=document.createElement('div');row.className='rim-person-row';const av=document.createElement('div');av.className='avatar';av.dataset.rimProfileId=p.id;av.tabIndex=0;av.setAttribute('role','button');paintAvatar(av,p.avatar_path,p.display_name||'ر');const info=document.createElement('div');info.className='rim-person-info';info.dataset.rimProfileId=p.id;info.tabIndex=0;info.setAttribute('role','button');const name=document.createElement('b');name.textContent=p.display_name||'عضو اطلعلي';const city=document.createElement('small');city.textContent=p.city||'موريتانيا';info.append(name,city);const b=document.createElement('button');b.className='primary';b.textContent='مراسلة';b.onclick=async()=>{$('newChatDialog').close();await startConversation(p)};row.append(av,info,b);host.append(row)});
}
async function newConversation(){if(!user){$('authOpen').click();return}$('chatPeopleSearch').value='';$('newChatDialog').showModal();await searchChatPeople('')}
$('chatPeopleSearch').addEventListener('input',()=>searchChatPeople($('chatPeopleSearch').value));
$('chatSearch').addEventListener('input',applyChatFilters);
$('rimChatFilters')?.addEventListener('click',event=>{
 const button=event.target?.closest?.('button[data-filter]');
 if(!button)return;
 event.preventDefault();
 const host=$('chatList');if(!host)return;
 chatFilter=button.dataset.filter||'all';
 host.dataset.filter=chatFilter;
 host.dataset.view='';
 $('rimChatFilters').querySelectorAll('button[data-filter]').forEach(item=>{
  const active=item===button;
  item.classList.toggle('active',active);
  item.setAttribute('aria-pressed',String(active));
 });
 void applyChatFilters();
});

async function sendLiveMessage(){
 const input=$('messageDraft'),body=(input?.value||'').trim(),file=$('messageFile')?.files?.[0];
 if(!user||!activeConversation){toast('افتح محادثة أولاً');return}if(!body&&!file)return;
 if(body.length>5000){toast('الحد الأقصى للرسالة 5000 حرف');return}
 if(file&&(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>15*1024*1024)){toast('اختر صورة JPG أو PNG أو WebP لا تتجاوز 15 ميغابايت');return}
 if(file&&!navigator.onLine){toast('إرسال الصور يحتاج اتصالاً بالإنترنت');return}
 const button=$('sendMessage');button.disabled=true;let attachment_path=null,attachment_type=null;
 try{
  if(file){
   const optimized=await window.rimPrepareImage(file,{maxDimension:1600,maxBytes:4*1024*1024});
   const ext=optimized.type==='image/png'?'png':optimized.type==='image/webp'?'webp':'jpg';
   const path=activeConversation+'/'+user.id+'/'+crypto.randomUUID()+'.'+ext;
   const up=await sb.storage.from('rim-chat').upload(path,optimized,{upsert:false,contentType:optimized.type});
   if(up.error){toast('تعذر رفع الصورة: '+up.error.message);return}
   attachment_path=path;attachment_type='image';
  }
  const messageBody=body||(file?'أرسل صورة':'');
  if(!navigator.onLine){
   const item={id:crypto.randomUUID(),conversation_id:activeConversation,sender_id:user.id,recipient_name:activeTitle,body:messageBody,created_at:new Date().toISOString()};
   const q=readOutbox();q.push(item);writeOutbox(q);input.value='';await loadMessages();renderLiveOutbox();toast('حُفظت الرسالة على جهازك ولم تُرسل بعد');return;
  }
  const send=await sb.from('messages').insert({conversation_id:activeConversation,sender_id:user.id,body:messageBody,attachment_path,attachment_type});
  if(send.error){if(attachment_path)await sb.storage.from('rim-chat').remove([attachment_path]);attachment_path=null;toast('لم تصل الرسالة: '+send.error.message);return}
  input.value='';$('messageFile').value='';$('chatAttachmentPreview').hidden=true;$('chatAttachmentPreview').replaceChildren();await loadMessages();void loadChats();
 }catch(e){
  if(attachment_path)await sb.storage.from('rim-chat').remove([attachment_path]);
  toast('تعذر تجهيز الرسالة أو إرسالها. تحقق من الاتصال وحاول مجدداً.');
 }finally{button.disabled=false}
}
async function flushOutbox(){
  if(!user||!navigator.onLine)return;
  const queue=readOutbox();if(!queue.length)return;
  const remaining=[];
  for(const item of queue){
    if(item.sender_id!==user.id){remaining.push(item);continue}
    const result=await sb.from('messages').insert({conversation_id:item.conversation_id,sender_id:user.id,body:item.body});
    if(result.error)remaining.push(item);
  }
  writeOutbox(remaining);
  renderLiveOutbox();if(queue.length!==remaining.length){toast('أُرسلت الرسائل المعلّقة بعد عودة الاتصال');if(activeConversation)await loadMessages();await loadChats()}
}
function renderProducts(){
  const host=$('productGrid');if(!host)return;host.innerHTML='';
  const q=($('productSearch')?.value||'').trim().toLowerCase();
  let rows=productRows.filter(p=>(productFilter==='الكل'||p.category===productFilter)&&
    (p.title+' '+p.category+' '+p.city+' '+(p.description||'')).toLowerCase().includes(q));
  if(showingProductFavorites)rows=rows.filter(p=>productFavoriteIds.has(p.id));
  if(!rows.length){host.innerHTML='<div class="empty">'+(showingProductFavorites?'لم تحفظ منتجات بعد.':'لا توجد منتجات منشورة بعد. يمكنك إضافة أول إعلان.')+'</div>';return}
  rows.forEach(p=>{
    const card=document.createElement('article');card.className='tile';
    if(p.image_path){const pic=document.createElement('img');pic.className='rim-product-image';pic.loading='lazy';pic.alt='صورة '+p.title;pic.src=window.rimImageUrl?window.rimImageUrl('rim-products',p.image_path):p.image_path;pic.addEventListener('click',()=>window.rimOpenImage?.(pic.currentSrc||pic.src,p.title));pic.onerror=()=>pic.remove();card.append(pic)}
    const emoji=document.createElement('div');emoji.className='emoji';emoji.textContent=({'غذاء':'🥬','ملابس':'👕','إلكترونيات':'📱','منزل':'🏠'})[p.category]||'🛍️';
    const h=document.createElement('h3');h.textContent=p.title;
    const desc=document.createElement('p');desc.textContent=(p.category||'منتج')+' · '+(p.city||'موريتانيا')+(p.description?' — '+p.description.slice(0,135):'');
    const price=document.createElement('div');price.className='price';price.textContent=p.price_mru==null?'السعر غير محدد':Number(p.price_mru).toLocaleString('ar')+' أوقية جديدة';
    const seller=document.createElement('button');seller.type='button';seller.className='ghost';seller.dataset.rimProfileId=p.seller_id;seller.textContent='البائع: '+(p.profiles?.display_name||'عضو اطلعلي');
    const details=document.createElement('button');details.type='button';details.className='ghost';details.textContent='تفاصيل الإعلان';
    details.addEventListener('click',()=>{
      const info=[p.title,p.category,p.city,p.price_mru==null?'السعر غير محدد':Number(p.price_mru).toLocaleString('ar')+' أوقية جديدة',p.description||'لا توجد تفاصيل إضافية'].filter(Boolean);
      const titleNode=$('genericTitle'),bodyNode=$('genericBody');if(titleNode)titleNode.textContent=p.title;if(bodyNode)bodyNode.textContent=info.join('\n');$('genericDialog')?.showModal();
    });
    const contact=document.createElement('button');contact.className='primary';contact.textContent=p.seller_id===user?.id?'إعلانك':(acceptedFriends.has(p.seller_id)?'مراسلة البائع':'إضافة البائع');
    contact.disabled=p.seller_id===user?.id;
    contact.addEventListener('click',()=>startConversation({id:p.seller_id,display_name:p.profiles?.display_name||'البائع'}));
    const favorite=document.createElement('button');favorite.type='button';favorite.className=productFavoriteIds.has(p.id)?'ghost saved':'ghost';favorite.textContent=productFavoriteIds.has(p.id)?'★ محفوظ':'☆ حفظ المنتج';
    favorite.addEventListener('click',async()=>{
      favorite.disabled=true;const wasSaved=productFavoriteIds.has(p.id);
      const change=wasSaved?await sb.from('product_favorites').delete().eq('user_id',user.id).eq('product_id',p.id):await sb.from('product_favorites').insert({user_id:user.id,product_id:p.id});
      if(change.error){favorite.disabled=false;toast('تعذر تحديث قائمة المنتجات المحفوظة: '+change.error.message);return}
      if(wasSaved)productFavoriteIds.delete(p.id);else productFavoriteIds.add(p.id);
      toast(wasSaved?'أُزيل المنتج من المحفوظات':'حُفظ المنتج في قائمتك');renderProducts();
    });
    card.append(emoji,h,desc,price,seller,details,contact,favorite);host.append(card);
  });
}
async function loadProducts(){
  if(!user)return;
  const result=await sb.from('products').select('id,seller_id,title,description,category,price_mru,city,image_path,created_at,profiles(display_name)')
    .eq('status','active').order('created_at',{ascending:false}).limit(100);
  if(result.error){plain($('productGrid'),'تعذر تحميل المنتجات: '+result.error.message);return}
  productRows=result.data||[];
  const favorites=await sb.from('product_favorites').select('product_id').eq('user_id',user.id);
  productFavoriteIds=new Set(favorites.error?[]:(favorites.data||[]).map(x=>x.product_id));
  renderProducts();
}
async function saveLiveProduct(){
  if(!user){$('authOpen').click();return}
  const title=$('newProductName').value.trim(),category=$('newProductCategory').value;
  const rawPrice=$('newProductPrice').value.trim(),city=$('newProductCity').value;
  const price=rawPrice===''?null:Number(rawPrice),file=$('newProductImage')?.files?.[0];
  if(title.length<2||title.length>120){toast('اسم المنتج يجب أن يكون بين حرفين و120 حرفاً');return}
  if(price!==null&&(!Number.isFinite(price)||price<0)){toast('تحقق من السعر');return}
  const button=$('saveProduct');button.disabled=true;let image_path=null;
  try{
   if(file){
    if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>15*1024*1024){toast('اختر صورة JPG أو PNG أو WebP لا تتجاوز 15 ميغابايت');return}
    const optimized=await window.rimPrepareImage(file,{maxDimension:1400,maxBytes:4*1024*1024});
    const ext=optimized.type==='image/png'?'png':optimized.type==='image/webp'?'webp':'jpg';
    image_path=user.id+'/'+crypto.randomUUID()+'.'+ext;
    const up=await sb.storage.from('rim-products').upload(image_path,optimized,{upsert:false,contentType:optimized.type});
    if(up.error){image_path=null;toast('تعذر رفع صورة المنتج: '+up.error.message);return}
   }
   const result=await sb.from('products').insert({
    seller_id:user.id,title,description:'',category,price_mru:price,city,status:'active',image_path
   });
   if(result.error){if(image_path)await sb.storage.from('rim-products').remove([image_path]);image_path=null;toast('تعذر نشر المنتج: '+result.error.message);return}
   $('productDialog').close();$('newProductName').value='';$('newProductPrice').value='';if($('newProductImage'))$('newProductImage').value='';if($('newProductPreview')){$('newProductPreview').hidden=true;$('newProductPreview').replaceChildren()}
   toast('تم نشر إعلان المنتج');await loadProducts();
  }catch(e){if(image_path)await sb.storage.from('rim-products').remove([image_path]);toast('حدث خطأ أثناء حفظ المنتج. حاول مجدداً.')}
  finally{button.disabled=false}
}
function renderGroups(){
 const host=$('groupList');if(!host)return;host.replaceChildren();const term=($('groupSearch')?.value||'').trim().toLowerCase();
 const rows=groupRows.filter(g=>(g.name+' '+(g.description||'')+' '+(g.city||'')+' '+(g.category||'')).toLowerCase().includes(term));
 if(!rows.length){host.append(Object.assign(document.createElement('div'),{className:'empty',textContent:'لا توجد مجتمعات منشورات بعد. أنشئ مجتمعاً وابدأ النشر.'}));return}
 rows.forEach(g=>{
  const card=document.createElement('article');card.className='rim-group-card rim-group-card-v154';card.dataset.groupId=g.id;card.dataset.groupOwner=g.created_by;
  const cover=document.createElement('div');cover.className='rim-group-cover rim-group-cover-v154';
  if(g.cover_url){const img=document.createElement('img');img.alt='غلاف '+g.name;img.loading='lazy';img.src=g.cover_url;img.onerror=()=>img.remove();cover.append(img)}
  const coverFallback=document.createElement('span');coverFallback.className='rim-group-cover-fallback-v154';coverFallback.textContent='👥';cover.append(coverFallback);card.append(cover);
  const identity=document.createElement('div');identity.className='rim-group-identity-v154';
  const avatar=document.createElement('span');avatar.className='rim-community-avatar-v154';avatar.textContent=(g.name||'م').trim().slice(0,1)||'م';
  if(g.avatar_url){const image=document.createElement('img');image.alt='صورة '+g.name;image.loading='lazy';image.src=g.avatar_url;image.onerror=()=>image.remove();avatar.replaceChildren(image)}
  const content=document.createElement('div');content.className='rim-group-content';const name=document.createElement('b');name.textContent=g.name;
  const desc=document.createElement('p');desc.textContent=g.description||g.category||'مجتمع عام';
  const meta=document.createElement('small');meta.textContent=(g.city||'موريتانيا')+' · '+(g.member_count||0)+' عضو · مجتمع منشورات';
  content.append(name,desc,meta);identity.append(avatar,content);card.append(identity);
  const controls=document.createElement('div');controls.className='rim-group-actions';const own=joinedGroups.get(g.id);
  const join=document.createElement('button');join.className=own?'ghost':'primary';join.type='button';join.textContent=own?(own==='owner'?'منشئ المجتمع':'انضممت'):'انضمام';join.disabled=own==='owner';
  if(!own)join.onclick=async()=>{join.disabled=true;const r=await sb.from('group_members').insert({group_id:g.id,user_id:user.id,role:'member'});if(r.error&&r.error.code!=='23505'){join.disabled=false;toast('تعذر الانضمام إلى المجتمع: '+r.error.message);return}toast('انضممت إلى المجتمع ويمكنك الآن مشاهدة منشوراته');await loadGroups()};
  else if(own!=='owner')join.onclick=async()=>{const approved=window.rimConfirm?await window.rimConfirm('هل تريد مغادرة هذا المجتمع؟ ستفقد الوصول إلى منشوراته ومحتواه الخاص.','مغادرة'):false;if(!approved)return;join.disabled=true;const r=await sb.rpc('rim_leave_group_v102',{target_group_id:g.id});if(r.error){join.disabled=false;toast('تعذر مغادرة المجتمع: '+r.error.message);return}toast('غادرت المجتمع');await loadGroups();await loadChats()};
  controls.append(join);
  if(g.created_by===user?.id||own==='owner'){
   const avatarBtn=document.createElement('button');avatarBtn.className='ghost';avatarBtn.type='button';avatarBtn.textContent='تغيير الصورة';avatarBtn.onclick=()=>window.rimPickGroupMedia?.(g.id,'avatar');controls.append(avatarBtn);
   const coverBtn=document.createElement('button');coverBtn.className='ghost';coverBtn.type='button';coverBtn.textContent='تغيير الغلاف';coverBtn.onclick=()=>window.rimPickGroupMedia?.(g.id,'cover');controls.append(coverBtn);
  }
  card.append(controls);host.append(card);
 });
}
window.rimRefreshGroups=loadGroups;
async function uploadGroupMedia(groupId,file,kind){
 if(!file)return;
 const isAvatar=kind==='avatar',field=isAvatar?'avatar_path':'cover_path';
 if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>15*1024*1024){toast('اختر صورة JPG أو PNG أو WebP لا تتجاوز 15 ميغابايت');return}
 let path=null;
 try{
  const current=await sb.from('groups').select('id,avatar_path,cover_path').eq('id',groupId).eq('created_by',user.id).maybeSingle();
  if(current.error||!current.data){toast('لا تملك صلاحية تغيير صور هذا المجتمع.');return}
  const oldPath=current.data[field]||null;
  const optimized=window.rimPrepareImage?await window.rimPrepareImage(file,{maxDimension:isAvatar?720:1600,maxBytes:isAvatar?2*1024*1024:4*1024*1024}):file;
  if(!['image/jpeg','image/png','image/webp'].includes(optimized.type)||optimized.size>5*1024*1024)throw new Error('حجم الصورة بعد التجهيز أكبر من الحد المسموح.');
  const ext=optimized.type==='image/png'?'png':optimized.type==='image/webp'?'webp':'jpg';
  path=groupId+'/'+(isAvatar?'avatar':'cover')+'/'+crypto.randomUUID()+'.'+ext;
  const upload=await sb.storage.from('rim-group-media').upload(path,optimized,{upsert:false,contentType:optimized.type});
  if(upload.error)throw upload.error;
  const newPath=path;
  const update=await sb.from('groups').update({[field]:newPath,edited_at:new Date().toISOString()}).eq('id',groupId).eq('created_by',user.id).select('id').maybeSingle();
  if(update.error||!update.data)throw update.error||new Error('لم يتم تأكيد حفظ الصورة.');
  path=null;
  if(oldPath&&oldPath!==newPath&&oldPath.startsWith(groupId+'/')){
   const removed=await sb.storage.from('rim-group-media').remove([oldPath]);
   if(removed.error)console.warn('[groups] previous image cleanup failed',removed.error.message);
  }
  toast(isAvatar?'تم تحديث صورة المجتمع.':'تم تحديث غلاف المجتمع.');
  await loadGroups();
  window.dispatchEvent(new CustomEvent('rim:groups-refresh'));
  if(window.rimRefreshGroupHubV154)await window.rimRefreshGroupHubV154(groupId);
 }catch(error){
  if(path)await sb.storage.from('rim-group-media').remove([path]).catch(()=>{});
  toast('تعذر تحديث الصورة: '+(error?.message||'حاول مجدداً.'));
 }
}
window.rimPickGroupMedia=function(groupId,kind){
 if(!user||!groupId||!['avatar','cover'].includes(kind)){toast('تعذر فتح اختيار الصورة.');return}
 const input=document.createElement('input');input.type='file';input.accept='image/jpeg,image/png,image/webp';input.hidden=true;
 input.addEventListener('change',async()=>{const file=input.files?.[0];input.remove();if(file)await uploadGroupMedia(groupId,file,kind)},{once:true});
 document.body.append(input);input.click();
};
async function loadGroups(){
 if(!user)return;
 const members=await sb.from('group_members').select('group_id,role').eq('user_id',user.id);
 if(members.error){plain($('groupList'),'تعذر تحميل عضويات المجتمعات: '+members.error.message);return}
 const memberIds=(members.data||[]).map(m=>m.group_id).filter(id=>/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id));
 const groups=await sb.from('groups').select('id,name,description,city,category,group_kind,created_by,cover_path,avatar_path,group_members(user_id),edited_at')
  .eq('group_kind','community')
  .or('visibility.eq.public,created_by.eq.'+user.id+(memberIds.length?',id.in.('+memberIds.join(',')+')':''))
  .order('created_at',{ascending:false}).limit(100);
 if(groups.error){plain($('groupList'),'تعذر تحميل المجتمعات: '+groups.error.message);return}
 joinedGroups=new Map((members.data||[]).map(m=>[m.group_id,m.role]));
 groupRows=(groups.data||[]).map(g=>({...g,member_count:Array.isArray(g.group_members)?g.group_members.length:0,cover_url:'',avatar_url:''}));
 const paths=[...new Set(groupRows.flatMap(g=>[g.cover_path,g.avatar_path]).filter(Boolean))];
 const signedByPath=await createSignedUrlMap('rim-group-media',paths);
 groupRows=groupRows.map(g=>({...g,cover_url:signedByPath.get(g.cover_path)||'',avatar_url:signedByPath.get(g.avatar_path)||''}));
 renderGroups();
}
let groupCreationSource='groups';
function groupInviteSelection(){return Array.from($('groupInviteList')?.querySelectorAll('input[type="checkbox"][data-group-invite-user]:checked')||[]).map(input=>input.value)}
function applyGroupInviteFilter(){
 const query=($('groupInviteSearch')?.value||'').trim().toLowerCase();
 $('groupInviteList')?.querySelectorAll('[data-group-invite-row]').forEach(row=>{row.hidden=!!query&&!row.dataset.search.includes(query)});
}
async function renderGroupInviteChoices(){
 const host=$('groupInviteList');if(!host||!user)return;
 host.innerHTML='<div class="empty">جارٍ تحميل أصدقائك...</div>';
 await loadFriends();
 const blocks=await sb.from('user_blocks').select('blocker_id,blocked_id').or('blocker_id.eq.'+user.id+',blocked_id.eq.'+user.id);
 if(blocks.error){host.textContent='تعذر التحقق من قائمة الحظر.';return}
 const blocked=new Set((blocks.data||[]).flatMap(row=>[row.blocker_id,row.blocked_id]));
 const people=friendRows.filter(person=>acceptedFriends.has(person.id)&&!blocked.has(person.id));
 host.replaceChildren();
 if(!people.length){host.innerHTML='<div class="empty">لا يوجد أصدقاء مقبولون متاحون للدعوة حالياً. أضف أصدقاء أولاً ثم أنشئ المجموعة الخاصة.</div>';return}
 people.forEach(person=>{
  const label=document.createElement('label');label.className='rim-group-invite-row';label.dataset.groupInviteRow='1';label.dataset.search=(person.display_name+' '+(person.city||'')).toLowerCase();
  const check=document.createElement('input');check.type='checkbox';check.value=person.id;check.dataset.groupInviteUser='1';
  const copy=document.createElement('span');const name=document.createElement('b');name.textContent=person.display_name||'عضو اطلعلي';const city=document.createElement('small');city.textContent=person.city||'موريتانيا';copy.append(name,city);label.append(check,copy);host.append(label);
 });
 applyGroupInviteFilter();
}
function syncGroupCreationMode(){
 const visibility=$('newGroupVisibility')?.value||'public',privateMode=visibility==='private';
 $('groupInviteWrap').hidden=!privateMode;
 plain($('groupVisibilityHelp'),privateMode?'مجتمع خاص لا تظهر منشوراته لغير الأعضاء. اختر أصدقاء لدعوتهم، ويمكن للآخرين تقديم طلب انضمام إذا حصلوا على رابط المجتمع.':'المجتمع العام يظهر في دليل المجتمعات ويمكن للأعضاء الانضمام إليه.');
 if(privateMode)void renderGroupInviteChoices();
}
function chatGroupSelection(){return Array.from($('chatGroupFriendList')?.querySelectorAll('input[type="checkbox"][data-chat-group-friend]:checked')||[]).map(input=>input.value)}
function applyChatGroupFriendFilter(){
 const query=($('chatGroupFriendSearch')?.value||'').trim().toLowerCase();
 $('chatGroupFriendList')?.querySelectorAll('[data-chat-group-friend-row]').forEach(row=>{row.hidden=!!query&&!row.dataset.search.includes(query)});
}
async function renderChatGroupFriendChoices(){
 const host=$('chatGroupFriendList');if(!host||!user)return;
 host.innerHTML='<div class="empty">جارٍ تحميل الأصدقاء المقبولين...</div>';
 await loadFriends();
 const blocks=await sb.from('user_blocks').select('blocker_id,blocked_id').or('blocker_id.eq.'+user.id+',blocked_id.eq.'+user.id);
 if(blocks.error){host.textContent='تعذر التحقق من قائمة الحظر.';return}
 const blocked=new Set((blocks.data||[]).flatMap(row=>[row.blocker_id,row.blocked_id]));
 const people=friendRows.filter(person=>acceptedFriends.has(person.id)&&!blocked.has(person.id));
 host.replaceChildren();
 if(!people.length){host.append(Object.assign(document.createElement('div'),{className:'empty',textContent:'لا يوجد أصدقاء مقبولون لإضافتهم. أضف صديقاً أولاً.'}));return}
 people.forEach(person=>{
  const label=document.createElement('label');label.className='rim-group-invite-row';label.dataset.chatGroupFriendRow='1';label.dataset.search=(person.display_name+' '+(person.city||'')).toLowerCase();
  const check=document.createElement('input');check.type='checkbox';check.value=person.id;check.dataset.chatGroupFriend='1';
  const copy=document.createElement('span'),name=document.createElement('b'),city=document.createElement('small');name.textContent=person.display_name||'عضو اطلعلي';city.textContent=person.city||'موريتانيا';copy.append(name,city);label.append(check,copy);host.append(label);
 });
 applyChatGroupFriendFilter();
}
function createChatGroup(){
 if(!user){$('authOpen').click();return}
 $('chatGroupName').value='';$('chatGroupFriendSearch').value='';$('chatGroupCreateStatus').textContent='';
 $('chatGroupFriendList').innerHTML='<div class="empty">جارٍ تحميل الأصدقاء...</div>';
 $('chatGroupDialog').showModal();void renderChatGroupFriendChoices();
}
function createGroup(source='groups'){
 if(source==='messages'){createChatGroup();return}
 if(!user){$('authOpen').click();return}
 groupCreationSource='groups';
 $('newGroupName').value='';$('newGroupDescription').value='';
 $('newGroupCategory').value='عام';$('newGroupCity').value='نواكشوط';
 $('newGroupVisibility').value='public';$('groupInviteSearch').value='';
 $('groupCreateStatus').textContent='';$('groupDescriptionCount').textContent='0';
 syncGroupCreationMode();$('groupDialog').showModal();
}
window.rimOpenGroupCreator=(source='messages')=>createGroup(source);
$('newGroupVisibility')?.addEventListener('change',syncGroupCreationMode);
$('groupInviteSearch')?.addEventListener('input',applyGroupInviteFilter);
$('newGroupDescription').addEventListener('input',()=>plain($('groupDescriptionCount'),String($('newGroupDescription').value.length)));
$('chatGroupFriendSearch')?.addEventListener('input',applyChatGroupFriendFilter);
$('submitGroup').addEventListener('click',async()=>{
 if(!user){$('authOpen').click();return}
 const name=$('newGroupName').value.trim(),description=$('newGroupDescription').value.trim();
 const category=$('newGroupCategory').value,city=$('newGroupCity').value;
 const visibility=$('newGroupVisibility')?.value==='private'?'private':'public';
 const inviteIds=visibility==='private'?groupInviteSelection():[];
 if(name.length<2||name.length>70){plain($('groupCreateStatus'),'اسم المجتمع يجب أن يكون بين حرفين و70 حرفاً.');return}
 if(description.length>500){plain($('groupCreateStatus'),'الوصف لا يتجاوز 500 حرف.');return}
 if(visibility==='private'&&!inviteIds.length){plain($('groupCreateStatus'),'اختر صديقاً واحداً على الأقل لدعوته إلى المجتمع الخاص.');return}
 const button=$('submitGroup');button.disabled=true;plain($('groupCreateStatus'),'جارٍ إنشاء مجتمع المنشورات...');
 const id=crypto.randomUUID();
 const cleanup=async()=>{const removal=await sb.from('groups').delete().eq('id',id);if(removal.error){console.warn('[groups] rollback failed',removal.error.message);return false}return true};
 try{
  const made=await sb.from('groups').insert({id,name,description,city,category,created_by:user.id,visibility,group_kind:'community'});
  if(made.error)throw made.error;
  const member=await sb.from('group_members').insert({group_id:id,user_id:user.id,role:'owner'});
  if(member.error)throw member.error;
  if(inviteIds.length){
   const invitations=await sb.from('group_invites').insert(inviteIds.map(invited_user_id=>({group_id:id,inviter_id:user.id,invited_user_id,status:'pending'})));
   if(invitations.error)throw invitations.error;
  }
  $('groupDialog').close();plain($('groupCreateStatus'),'');
  toast(visibility==='private'?'أُنشئ المجتمع الخاص وأُرسلت الدعوات':'أُنشئ مجتمع المنشورات بنجاح');
  await loadGroups();
  document.querySelectorAll('.screen').forEach(screen=>screen.classList.remove('active'));
  $('groups').classList.add('active');document.querySelectorAll('[data-tab]').forEach(node=>node.classList.toggle('active',node.dataset.tab==='groups'));
  if(typeof window.rimOpenGroupHubV99==='function')await window.rimOpenGroupHubV99(id,'posts');
 }catch(error){
  const cleaned=await cleanup();
  plain($('groupCreateStatus'),cleaned?'تعذر إنشاء المجتمع بالكامل؛ تمت إزالة التسجيل غير المكتمل: '+(error?.message||'حاول مجدداً.'):'تعذر إكمال الإنشاء ولم نتمكن من تأكيد إزالة التسجيل الجزئي. لا تعاود المحاولة قبل التحقق من المجتمع.');
 }finally{button.disabled=false}
});
$('submitChatGroup')?.addEventListener('click',async()=>{
 if(!user){$('authOpen').click();return}
 const name=$('chatGroupName').value.trim(),inviteIds=chatGroupSelection();
 if(name.length<2||name.length>70){plain($('chatGroupCreateStatus'),'اسم مجموعة المحادثة يجب أن يكون بين حرفين و70 حرفاً.');return}
 if(!inviteIds.length){plain($('chatGroupCreateStatus'),'اختر صديقاً واحداً على الأقل لإضافته إلى مجموعة المحادثة.');return}
 if(inviteIds.some(id=>!acceptedFriends.has(id))){plain($('chatGroupCreateStatus'),'تغيّرت قائمة الأصدقاء. حدّثها ثم اختر الأعضاء من جديد.');return}
 const button=$('submitChatGroup');button.disabled=true;plain($('chatGroupCreateStatus'),'جارٍ إنشاء مجموعة المحادثة...');
 const conversationId=crypto.randomUUID();let conversationCreated=false;
 try{
  const conversation=await sb.from('conversations').insert({id:conversationId,created_by:user.id,is_group:true,title:name});
  if(conversation.error)throw conversation.error;
  conversationCreated=true;
  const participants=[user.id,...inviteIds].map(user_id=>({conversation_id:conversationId,user_id}));
  const members=await sb.from('conversation_members').insert(participants);
  if(members.error)throw members.error;
  $('chatGroupDialog').close();plain($('chatGroupCreateStatus'),'');
  toast('أُنشئت مجموعة المحادثة وأُضيف الأعضاء المختارون');
  await loadChats();
  document.querySelectorAll('.screen').forEach(screen=>screen.classList.remove('active'));
  $('messages').classList.add('active');document.querySelectorAll('[data-tab]').forEach(node=>node.classList.toggle('active',node.dataset.tab==='messages'));
  await openConversation(conversationId,name,{isGroup:true});
 }catch(error){
  let cleanup='';
  if(conversationCreated){
   const removal=await sb.from('conversations').delete().eq('id',conversationId).eq('created_by',user.id);
   cleanup=removal.error?' وتعذر تأكيد إزالة المحادثة غير المكتملة؛ حدّث قائمة المحادثات قبل إعادة المحاولة.':' تمت إزالة المحادثة غير المكتملة.';
  }
  plain($('chatGroupCreateStatus'),'تعذر إنشاء مجموعة المحادثة: '+(error?.message||'تحقق من اتصالك وعضوية الأصدقاء ثم حاول مجدداً.')+cleanup);
 }finally{button.disabled=false}
});
async function uploadConversationAvatar(conversationId,file){
 if(!user||!conversationId||!file)return;
 if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>10*1024*1024){toast('اختر صورة JPG أو PNG أو WebP لا تتجاوز 10 ميغابايت');return}
 let uploadedPath=null;
 try{
  const before=await sb.from('conversations').select('id,created_by,is_group,avatar_path').eq('id',conversationId).maybeSingle();
  if(before.error||!before.data||!before.data.is_group||before.data.created_by!==user.id){toast('تغيير صورة مجموعة المحادثة متاح لمنشئ المجموعة فقط.');return}
  const oldPath=before.data.avatar_path||null;
  const optimized=window.rimPrepareImage?await window.rimPrepareImage(file,{maxDimension:720,maxBytes:2*1024*1024}):file;
  if(!['image/jpeg','image/png','image/webp'].includes(optimized.type)||optimized.size>5*1024*1024)throw new Error('حجم الصورة بعد التجهيز أكبر من الحد المسموح.');
  const ext=optimized.type==='image/png'?'png':optimized.type==='image/webp'?'webp':'jpg';
  uploadedPath=conversationId+'/'+user.id+'/avatars/'+crypto.randomUUID()+'.'+ext;
  const upload=await sb.storage.from('rim-chat').upload(uploadedPath,optimized,{upsert:false,contentType:optimized.type});
  if(upload.error)throw upload.error;
  const saved=await sb.rpc('rim_update_conversation_avatar_v154',{p_conversation_id:conversationId,p_avatar_path:uploadedPath});
  if(saved.error)throw saved.error;
  const newPath=uploadedPath;uploadedPath=null;
  if(oldPath&&oldPath!==newPath&&oldPath.startsWith(conversationId+'/'+user.id+'/avatars/')){
   const removed=await sb.storage.from('rim-chat').remove([oldPath]);
   if(removed.error)console.warn('[chat avatar] previous image cleanup failed',removed.error.message);
  }
  const signed=await sb.storage.from('rim-chat').createSignedUrl(newPath,3600);
  if(signed.data?.signedUrl){
   window.rimActiveConversationAvatarPath=newPath;
   if(activeConversation===conversationId)paintSignedAvatar($('chatAvatar'),signed.data.signedUrl,activeTitle);
  }
  toast('تم تحديث صورة مجموعة المحادثة.');
  await loadChats();
  if($('chatInfoDialog')?.open)await showChatInfo();
  const groupInfoPage=$('rimChatGroupInfoPageV139');
  if(groupInfoPage&&!groupInfoPage.hidden&&typeof window.rimOpenChatGroupDetailsV139==='function')await window.rimOpenChatGroupDetailsV139();
 }catch(error){
  if(uploadedPath)await sb.storage.from('rim-chat').remove([uploadedPath]).catch(()=>{});
  toast('تعذر تحديث صورة المجموعة: '+(error?.message||'حاول مجدداً.'));
 }
}
window.rimPickConversationAvatar=function(conversationId){
 if(!user||!conversationId){toast('تعذر فتح اختيار الصورة.');return}
 const input=document.createElement('input');input.type='file';input.accept='image/jpeg,image/png,image/webp';input.hidden=true;
 input.addEventListener('change',async()=>{const file=input.files?.[0];input.remove();if(file)await uploadConversationAvatar(conversationId,file)},{once:true});
 document.body.append(input);input.click();
};
async function appendSignedImage(host,bucket,path,alt,fallback){
 if(!host)return null;
 const wrap=document.createElement('div');wrap.className='rim-chat-group-image-v154';
 const label=document.createElement('span');label.textContent=fallback||'👥';wrap.append(label);
 if(path){
  const signed=await sb.storage.from(bucket).createSignedUrl(path,3600);
  if(!signed.error&&signed.data?.signedUrl){
   const image=document.createElement('img');image.alt=alt||'';image.loading='lazy';image.src=signed.data.signedUrl;
   image.onerror=()=>image.remove();wrap.append(image);
  }
 }
 host.append(wrap);return wrap;
}
async function showChatInfo(){
 const conversationId=activeConversation||window.rimActiveConversationId;
 if(!user||!conversationId){toast('افتح محادثة أولاً لعرض معلوماتها.');return}
 const dialog=$('chatInfoDialog'),summary=$('chatInfoSummary'),host=$('chatInfoMembers'),actions=$('chatInfoActions');
 if(!dialog||!summary||!host||!actions)return;
 summary.replaceChildren();host.replaceChildren(Object.assign(document.createElement('div'),{className:'empty',textContent:'جارٍ تحميل المعلومات والأعضاء...'}));actions.replaceChildren();
 dialog.querySelector('.modalhead b').textContent=activeIsGroup?'معلومات المجموعة':'معلومات المحادثة';
 if(!dialog.open)dialog.showModal();
 let conversationResult;
 try{
  conversationResult=await sb.from('conversations').select('id,title,is_group,group_id,created_by,created_at,avatar_path').eq('id',conversationId).maybeSingle();
 }catch(error){
  console.error('[chat info] conversation lookup failed',error);
  host.textContent='تعذر الاتصال بقاعدة البيانات لتحميل المعلومات. حاول مجدداً.';
  return;
 }
 if(conversationResult.error||!conversationResult.data){host.textContent='تعذر تحميل معلومات المحادثة: '+(conversationResult.error?.message||'المحادثة غير متاحة.');return}
 const conversation=conversationResult.data;
 const isConversationGroup=!!(conversation.is_group||conversation.group_id);
 dialog.querySelector('.modalhead b').textContent=isConversationGroup?'معلومات المجموعة':'معلومات المحادثة';
 if(conversation.group_id){
  const [groupResult,membersResult,chatMembersResult]=await Promise.all([
   sb.from('groups').select('id,name,description,city,category,visibility,group_kind,created_by,created_at,avatar_path,cover_path').eq('id',conversation.group_id).maybeSingle(),
   sb.from('group_members').select('user_id,role,joined_at,profiles(display_name,city,avatar_path)').eq('group_id',conversation.group_id).order('joined_at',{ascending:true}),
   sb.from('conversation_members').select('user_id,joined_at,profiles(display_name,city,avatar_path)').eq('conversation_id',conversationId).order('joined_at',{ascending:true})
  ]);
  if(groupResult.error||!groupResult.data){host.textContent='تعذر تحميل بيانات المجموعة: '+(groupResult.error?.message||'المجموعة غير متاحة.');return}
  const group=groupResult.data,isCommunity=group.group_kind==='community';
  if(isCommunity&&membersResult.error){host.textContent='تعذر تحميل أعضاء المجتمع: '+membersResult.error.message;return}
  if(!isCommunity&&chatMembersResult.error){host.textContent='تعذر تحميل أعضاء مجموعة المحادثة: '+chatMembersResult.error.message;return}
  const memberRows=isCommunity?(membersResult.data||[]):(chatMembersResult.data||[]);
  const card=document.createElement('div');card.className='rim-chat-info-summary';
  if(isCommunity)await appendSignedImage(card,'rim-group-media',group.avatar_path,'صورة '+group.name,group.name?.slice(0,1)||'م');
  else if(conversation.avatar_path)await appendSignedImage(card,'rim-chat',conversation.avatar_path,'صورة مجموعة '+group.name,group.name?.slice(0,1)||'م');
  else await appendSignedImage(card,'rim-group-media',group.avatar_path,'صورة مجموعة '+group.name,group.name?.slice(0,1)||'م');
  const name=document.createElement('b');name.textContent=group.name;
  const about=document.createElement('p');about.textContent=group.description|| (isCommunity?'لا توجد نبذة لهذا المجتمع بعد.':'مجموعة محادثة خاصة.');
  const meta=document.createElement('small');meta.textContent=[group.city||'موريتانيا',group.category||'عام',group.visibility==='private'?'خاصة':'عامة',memberRows.length.toLocaleString('ar-MR')+' أعضاء',isCommunity?'مجتمع منشورات':'مجموعة محادثة'].join(' · ');
  card.append(name,about,meta);summary.append(card);
  if(isCommunity){
   actions.append(Object.assign(document.createElement('button'),{type:'button',className:'primary',textContent:'فتح منشورات المجتمع',onclick:()=>{dialog.close();void window.rimOpenGroupHubV99?.(group.id,'about')}}));
   if(group.created_by===user.id)actions.append(Object.assign(document.createElement('button'),{type:'button',className:'ghost',textContent:'تغيير صورة المجتمع',onclick:()=>window.rimPickGroupMedia?.(group.id,'avatar')}));
   renderChatInfoPeople(host,memberRows,true);
  }else{
   if(conversation.created_by===user.id){
    actions.append(Object.assign(document.createElement('button'),{type:'button',className:'primary',textContent:'تغيير صورة المجموعة',onclick:()=>window.rimPickConversationAvatar?.(conversationId)}));
   }
   if(conversation.created_by===user.id)actions.append(Object.assign(document.createElement('button'),{type:'button',className:'ghost',textContent:'＋ إضافة أعضاء',onclick:()=>window.rimOpenChatGroupAddMembers?.(conversationId)}));
   renderChatInfoPeople(host,memberRows,false);
  }
 }else if(conversation.is_group){
  const membersResult=await sb.from('conversation_members').select('user_id,joined_at,profiles(display_name,city,avatar_path)').eq('conversation_id',conversationId).order('joined_at',{ascending:true});
  if(membersResult.error){host.textContent='تعذر تحميل أعضاء المجموعة: '+membersResult.error.message;return}
  const card=document.createElement('div');card.className='rim-chat-info-summary';
  await appendSignedImage(card,'rim-chat',conversation.avatar_path,'صورة مجموعة '+(conversation.title||activeTitle||''),(conversation.title||activeTitle||'م').slice(0,1));
  const name=document.createElement('b');name.textContent=conversation.title||activeTitle||'مجموعة محادثة';
  const about=document.createElement('p');about.textContent='مجموعة مراسلة خاصة مستقلة عن مجتمعات المنشورات. أعضاؤها هم الأشخاص الذين أضفتهم عند إنشائها.';
  const meta=document.createElement('small');meta.textContent=(membersResult.data||[]).length.toLocaleString('ar-MR')+' أعضاء · مجموعة محادثة خاصة';
  card.append(name,about,meta);summary.append(card);
  if(conversation.created_by===user.id){
   actions.append(Object.assign(document.createElement('button'),{type:'button',className:'primary',textContent:'تغيير صورة المجموعة',onclick:()=>window.rimPickConversationAvatar?.(conversationId)}));
   actions.append(Object.assign(document.createElement('button'),{type:'button',className:'ghost',textContent:'＋ إضافة أعضاء',onclick:()=>window.rimOpenChatGroupAddMembers?.(conversationId)}));
  }
  renderChatInfoPeople(host,membersResult.data||[],false);
 }else{
  const membersResult=await sb.from('conversation_members').select('user_id,joined_at,profiles(display_name,city,avatar_path)').eq('conversation_id',conversationId).order('joined_at',{ascending:true});
  if(membersResult.error){host.textContent='تعذر تحميل معلومات المحادثة: '+membersResult.error.message;return}
  const peer=(membersResult.data||[]).find(row=>row.user_id!==user.id);
  const p=peer?.profiles||{};
  const card=document.createElement('div');card.className='rim-chat-info-summary';
  const name=document.createElement('b');name.textContent=p.display_name||activeTitle||'محادثة خاصة';
  const about=document.createElement('p');about.textContent=p.city||'محادثة خاصة بين حسابين';
  card.append(name,about);summary.append(card);renderChatInfoPeople(host,membersResult.data||[],false);
 }
}
window.rimShowChatInfo=showChatInfo;
function renderChatInfoPeople(host,rows,withRoles){
 host.replaceChildren();
 if(!rows.length){host.append(Object.assign(document.createElement('div'),{className:'empty',textContent:'لا يوجد أعضاء لعرضهم.'}));return}
 rows.forEach(member=>{
  const p=Array.isArray(member.profiles)?member.profiles[0]:member.profiles||{};
  const row=document.createElement('div');row.className='rim-person-row';
  const av=document.createElement('div');av.className='avatar';paintAvatar(av,p.avatar_path,p.display_name||'ر');
  const details=document.createElement('div');details.className='rim-person-info';
  const name=document.createElement('b');name.textContent=p.display_name||'عضو اطلعلي';
  const role=document.createElement('small');role.textContent=(withRoles?({owner:'منشئ المجتمع',admin:'مشرف',moderator:'مشرف مساعد',member:'عضو'}[member.role]||'عضو'):(member.user_id===user.id?'أنت':'عضو'))+(p.city?' · '+p.city:'');
  details.append(name,role);row.append(av,details);host.append(row);
 });
}
$('chatDetails').addEventListener('click',event=>{
 event.preventDefault();
 const open=activeIsGroup?window.rimOpenChatGroupDetailsV139:showChatInfo;
 if(typeof open!=='function'){toast('تعذر تجهيز معلومات المحادثة. حدّث الصفحة وحاول مجدداً.');return}
 Promise.resolve(open()).catch(error=>{
  console.error('[chat info] details button failed',error);
  toast('تعذر تحميل معلومات المحادثة: '+(error?.message||'حاول مجدداً.'));
 });
});
$('attachMessage').addEventListener('click',()=>{if(!activeConversation)return toast('افتح محادثة أولاً');$('messageFile').click()});
$('attachMessage').addEventListener('click',()=>{if(!activeConversation)return toast('افتح محادثة أولاً');$('messageFile').click()});


async function refreshAll(){
  if(!user){setSignedOut();renderLiveOutbox();return}
  await Promise.all([loadChats(),loadProducts(),loadGroups(),loadFriends()]);
  await flushOutbox();
  renderLiveOutbox();
  if(inboxChannel)await sb.removeChannel(inboxChannel);
  inboxChannel=sb.channel('rim-inbox-'+user.id)
    .on('postgres_changes',{event:'INSERT',schema:'public',table:'conversation_members',filter:'user_id=eq.'+user.id},()=>loadChats())
    .on('postgres_changes',{event:'*',schema:'public',table:'friend_requests'},()=>loadFriends())
    .on('postgres_changes',{event:'*',schema:'public',table:'user_blocks',filter:'blocker_id=eq.'+user.id},()=>{loadFriends();loadChats()})
    .on('postgres_changes',{event:'*',schema:'public',table:'products'},()=>loadProducts())
    .on('postgres_changes',{event:'*',schema:'public',table:'groups'},()=>loadGroups())
    .on('postgres_changes',{event:'*',schema:'public',table:'group_members'},()=>loadGroups())
    .subscribe();
}
if($('sendMessage'))$('sendMessage').onclick=null;
if($('messageDraft'))$('messageDraft').onkeydown=null;
if($('backChats'))$('backChats').onclick=null;
if($('saveProduct'))$('saveProduct').onclick=null;
if($('productSearch'))$('productSearch').oninput=null;
if($('showProductFavorites'))$('showProductFavorites').addEventListener('click',()=>{showingProductFavorites=!showingProductFavorites;$('showProductFavorites').classList.toggle('active',showingProductFavorites);$('showProductFavorites').textContent=showingProductFavorites?'★ عرض كل المنتجات':'☆ منتجاتي المحفوظة';renderProducts()});
if($('groupSearch'))$('groupSearch').oninput=null;
$('productFilters')?.querySelectorAll('button').forEach(b=>b.onclick=null);
$('rimNewChat')?.addEventListener('click',newConversation);


$('backChats')?.addEventListener('click',async()=>{
  activeConversation=null;activeIsGroup=false;activeGroupId=null;activeTitle='';
  $('chatView').hidden=true;$('chatList').hidden=false;
  const layout=$('messages')?.querySelector('.rim-chat-layout');
  if(layout)layout.dataset.chatOpen='0';
  document.body.classList.remove('rim-messenger-conversation-open');
  if(activeChannel){await sb.removeChannel(activeChannel);activeChannel=null}
  await loadChats();
});
$('productSearch')?.addEventListener('input',renderProducts);
$('productFilters')?.querySelectorAll('button').forEach(b=>b.addEventListener('click',()=>{
  productFilter=b.dataset.filter||'الكل';
  $('productFilters').querySelectorAll('button').forEach(x=>x.classList.toggle('active',x===b));
  renderProducts();
}));
$('saveProduct')?.addEventListener('click',saveLiveProduct);
$('rimNewGroup')?.addEventListener('click',createGroup);
$('groupSearch')?.addEventListener('input',renderGroups);
document.addEventListener('click',e=>{
  const tab=e.target.closest('[data-tab]')?.dataset.tab;
  if(tab==='messages')loadChats();
  if(tab==='products')loadProducts();
  if(tab==='groups')loadGroups();
});
window.addEventListener('online',flushOutbox);
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&user){if(activeConversation)loadMessages();loadChats()}});
async function acceptSession(session){
  const nextUser=session?.user||null,changed=nextUser?.id!==user?.id;user=nextUser;
  if(!user){await rimStopPresence();if(inboxChannel){await sb.removeChannel(inboxChannel);inboxChannel=null}setSignedOut();renderLiveOutbox();return}
  if(!changed)return;
  await refreshAll();
  await rimStartPresence();
}
sb.auth.onAuthStateChange((_event,session)=>{if(_event==='INITIAL_SESSION')return;setTimeout(()=>{void acceptSession(session).catch(error=>console.error('[auth] messenger session handler failed',error))},0)});
sb.auth.getSession().then(({data})=>acceptSession(data.session));
// v49: reciprocal activity/read/typing controls, message media and voice recording.
// Executed inside the existing private chat IIFE.
let rimV49SignalsChannel = null;
let rimV49TypingTimer = null;
let rimV49TypingWriteAt = 0;
let rimV49Recorder = null;
let rimV49RecorderStream = null;
let rimV49RecorderChunks = [];
let rimV61CancelPending = false;
let rimV49RecorderConversation = null;
let rimV49RecordingHeartbeat = null;
let rimV49RecordingStartedAt = 0;

function rimV49$(id){ return document.getElementById(id); }
function rimV49Toast(message){ if(typeof toast==='function')toast(message); }
function rimV49FileKind(file){
  const type=(file?.type||'').toLowerCase();
  const ext=(file?.name||'').split('.').pop().toLowerCase();
  if(['image/jpeg','image/png','image/webp'].includes(type))return {kind:'image',mime:type,ext:type==='image/png'?'png':type==='image/webp'?'webp':'jpg'};
  if(['video/mp4','video/webm'].includes(type))return {kind:'video',mime:type,ext:type==='video/webm'?'webm':'mp4'};
  if(['audio/webm','audio/ogg','audio/mp4','audio/mpeg'].includes(type))return {kind:'audio',mime:type,ext:({'audio/webm':'webm','audio/ogg':'ogg','audio/mp4':'m4a','audio/mpeg':'mp3'})[type]};
  const docs={
    pdf:['application/pdf','pdf'],txt:['text/plain','txt'],doc:['application/msword','doc'],
    docx:['application/vnd.openxmlformats-officedocument.wordprocessingml.document','docx'],
    xls:['application/vnd.ms-excel','xls'],
    xlsx:['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','xlsx'],
    ppt:['application/vnd.ms-powerpoint','ppt'],
    pptx:['application/vnd.openxmlformats-officedocument.presentationml.presentation','pptx']
  };
  if(docs[ext])return {kind:'file',mime:docs[ext][0],ext};
  return null;
}
function rimV49FileLabel(kind){
  return kind==='image'?'صورة':kind==='video'?'فيديو':kind==='audio'?'رسالة صوتية':'ملف مرفق';
}
async function rimV49GetPrefs(){
  if(!user||!activeConversation)return {show_read_receipts:true,show_composing:true,show_activity:true};
  const [chat,global]=await Promise.all([
    sb.from('conversation_preferences').select('show_read_receipts,show_composing').eq('conversation_id',activeConversation).eq('user_id',user.id).maybeSingle(),
    sb.from('user_presence').select('show_activity').eq('user_id',user.id).maybeSingle()
  ]);
  return {
    show_read_receipts:chat.data?.show_read_receipts!==false,
    show_composing:chat.data?.show_composing!==false,
    show_activity:global.data?.show_activity!==false
  };
}
async function rimV49RefreshPresence(){
  if(!user)return;
  const self=await sb.from('user_presence').select('show_activity').eq('user_id',user.id).maybeSingle();
  const canSee=self.data?.show_activity!==false;
  const rows=Array.from(document.querySelectorAll('#chatList .rim-chat-row[data-peer-id]'));
  const ids=new Set(rows.map(row=>row.dataset.peerId).filter(Boolean));
  if(typeof rimPresencePeerId!=='undefined'&&rimPresencePeerId)ids.add(rimPresencePeerId);
  if(!canSee){
    document.querySelectorAll('#messages .rim-presence-dot,#messages .rim-presence-status').forEach(node=>node.remove());
    return;
  }
  if(!ids.size)return;
  const {data,error}=await sb.from('user_presence').select('user_id,last_seen_at,show_activity').in('user_id',Array.from(ids));
  if(error)return;
  rimPresenceCache=new Map((data||[]).map(row=>[row.user_id,row]));
  const paint=(avatar,info,id)=>{
    const record=rimPresenceCache.get(id);
    if(!record||record.show_activity===false){
      avatar?.querySelector('.rim-presence-dot')?.remove();
      info?.querySelector('.rim-presence-status')?.remove();
      return;
    }
    if(typeof rimSetPresenceDot==='function')rimSetPresenceDot(avatar,id);
    if(typeof rimSetPresenceLabel==='function')rimSetPresenceLabel(info,id);
  };
  rows.forEach(row=>paint(row.querySelector('.avatar'),row.querySelector('.rim-chat-row-info'),row.dataset.peerId));
  if(typeof rimPresencePeerId!=='undefined'&&rimPresencePeerId)paint(rimV49$('chatAvatar'),rimV49$('chatMeta')?.parentElement,rimPresencePeerId);
}
if(typeof rimRefreshChatPresence==='function')rimRefreshChatPresence=rimV49RefreshPresence;

async function rimV49ClearActivity(conversationId=activeConversation){
  if(!user||!conversationId)return;
  if(rimV49TypingTimer){clearTimeout(rimV49TypingTimer);rimV49TypingTimer=null;}
  await sb.from('chat_activity').delete().eq('conversation_id',conversationId).eq('user_id',user.id);
}
async function rimV49SetActivity(type){
  if(!user||!activeConversation)return;
  const prefs=await rimV49GetPrefs();
  if(!prefs.show_composing){await rimV49ClearActivity();return;}
  const now=Date.now();
  if(type==='typing' && now-rimV49TypingWriteAt<900){if(rimV49TypingTimer)clearTimeout(rimV49TypingTimer);rimV49TypingTimer=setTimeout(()=>{void rimV49ClearActivity();},2800);return;}
  rimV49TypingWriteAt=now;
  await sb.from('chat_activity').upsert({
    conversation_id:activeConversation,user_id:user.id,activity_type:type,updated_at:new Date().toISOString()
  },{onConflict:'conversation_id,user_id'});
  if(type==='typing'){
    if(rimV49TypingTimer)clearTimeout(rimV49TypingTimer);
    rimV49TypingTimer=setTimeout(()=>{void rimV49ClearActivity();},2800);
  }
}
async function rimV49RefreshActivity(){
  const host=rimV49$('chatActivityStatus');
  if(!host)return;
  host.textContent='';host.hidden=true;
  if(!user||!activeConversation)return;
  const since=new Date(Date.now()-12000).toISOString();
  const {data,error}=await sb.from('chat_activity').select('user_id,activity_type,updated_at')
    .eq('conversation_id',activeConversation).neq('user_id',user.id).gt('updated_at',since)
    .order('updated_at',{ascending:false}).limit(5);
  if(error||!data?.length)return;
  const ids=data.map(row=>row.user_id);
  const members=await sb.from('conversation_members').select('user_id,profiles(display_name)').eq('conversation_id',activeConversation).in('user_id',ids);
  const names=new Map((members.data||[]).map(row=>{
    const profile=Array.isArray(row.profiles)?row.profiles[0]:row.profiles;
    return [row.user_id,profile?.display_name||'عضو'];
  }));
  const active=data[0],name=names.get(active.user_id)||'عضو';
  host.textContent=active.activity_type==='recording'?name+' يسجّل رسالة صوتية…':name+' يكتب الآن…';
  host.hidden=false;
}
async function rimV49SaveSettings(){
  if(!user||!activeConversation)return;
  const activity=rimV49$('rimShowActivity').checked;
  const receipts=rimV49$('rimShowReceipts').checked;
  const composing=rimV49$('rimShowComposing').checked;
  const globalSave=await sb.from('user_presence').upsert({
    user_id:user.id,last_seen_at:new Date().toISOString(),show_activity:activity
  },{onConflict:'user_id'});
  if(globalSave.error){rimV49Toast('تعذر حفظ إعداد النشاط: '+globalSave.error.message);return;}
  const chatSave=await sb.from('conversation_preferences').upsert({
    conversation_id:activeConversation,user_id:user.id,
    show_read_receipts:receipts,show_composing:composing,updated_at:new Date().toISOString()
  },{onConflict:'conversation_id,user_id'});
  if(chatSave.error){rimV49Toast('تعذر حفظ إعدادات المحادثة: '+chatSave.error.message);return;}
  if(!receipts){
    const ownReads=await sb.from('messages').select('id').eq('conversation_id',activeConversation).neq('sender_id',user.id);
    const messageIds=(ownReads.data||[]).map(row=>row.id);
    if(messageIds.length)await sb.from('message_reads').delete().eq('reader_id',user.id).in('message_id',messageIds);
  }
  if(!composing)await rimV49ClearActivity();
  rimV49$('rimChatPrivacyDialog')?.close();
  await rimV49RefreshPresence();
  await rimV49RefreshActivity();
  await loadMessages();
  rimV49Toast('تم حفظ إعدادات الخصوصية. إيقاف المؤشر يخفي مؤشرات الآخرين من النوع نفسه أيضاً.');
}
async function rimV49OpenSettings(){
  if(!user||!activeConversation){rimV49Toast('افتح محادثة أولاً');return;}
  const conversationId=activeConversation,dialog=rimV49$('rimChatPrivacyDialog');
  if(dialog&&!dialog.open)dialog.showModal();
  const prefs=await rimV49GetPrefs();
  if(activeConversation!==conversationId||!dialog?.open)return;
  rimV49$('rimShowActivity').checked=prefs.show_activity;
  rimV49$('rimShowReceipts').checked=prefs.show_read_receipts;
  rimV49$('rimShowComposing').checked=prefs.show_composing;
}
async function rimV49SendFile(file,kind,bodyText,conversationId=activeConversation,audioDurationSeconds=0){
  if(!user||!conversationId)return;
  if(!navigator.onLine){rimV49Toast('إرسال المرفقات يحتاج اتصالاً بالإنترنت');return;}
  if(file.size>25*1024*1024){rimV49Toast('الحد الأقصى لحجم الملف 25 ميغابايت');return;}
  const button=rimV49$('sendMessage');if(button)button.disabled=true;
  let attachmentPath=null;
  try{
    let payload=file,contentType=kind.mime,extension=kind.ext;
    if(kind.kind==='image'&&typeof window.rimPrepareImage==='function'){
      payload=await window.rimPrepareImage(file,{maxDimension:1600,maxBytes:4*1024*1024});
      contentType=payload.type||contentType;
      extension=contentType==='image/png'?'png':contentType==='image/webp'?'webp':'jpg';
    }
    attachmentPath=conversationId+'/'+user.id+'/'+crypto.randomUUID()+'.'+extension;
    const upload=await sb.storage.from('rim-chat').upload(attachmentPath,payload,{
      upsert:false,contentType,cacheControl:'3600'
    });
    if(upload.error)throw new Error(upload.error.message);
    const caption=(bodyText||'').trim();
    const message=await sb.from('messages').insert({
      conversation_id:conversationId,sender_id:user.id,
      body:caption||rimV49FileLabel(kind.kind),
      attachment_path:attachmentPath,attachment_type:kind.kind,reply_to_id:rimReplyTarget?.id||null,
      audio_duration_seconds:kind.kind==='audio'?(audioDurationSeconds||null):null
    });
    if(message.error)throw new Error(message.error.message);
    if(conversationId===activeConversation)rimClearReply();
    if(conversationId===activeConversation){
      if(rimV49$('messageDraft'))rimV49$('messageDraft').value='';
      if(rimV49$('messageFile'))rimV49$('messageFile').value='';
      const preview=rimV49$('chatAttachmentPreview');
      if(preview){preview.hidden=true;preview.replaceChildren();}
      await rimV49ClearActivity(conversationId);
      await loadMessages();void loadChats();
    }
  }catch(error){
    if(attachmentPath)await sb.storage.from('rim-chat').remove([attachmentPath]);
    rimV49Toast('تعذر إرسال المرفق: '+(error?.message||'تحقق من الاتصال ونوع الملف'));
  }finally{if(button)button.disabled=false;}
}
async function rimV49SendTextOrFile(){
  const input=rimV49$('messageDraft'),body=(input?.value||'').trim();
  const file=rimV49$('messageFile')?.files?.[0];
  if(!user||!activeConversation){rimV49Toast('افتح محادثة أولاً');return;}
  if(body.length>5000){rimV49Toast('الحد الأقصى للرسالة 5000 حرف');return;}
  if(file){
    const kind=rimV49FileKind(file);
    if(!kind){rimV49Toast('الملف غير مدعوم. أرسل صورة أو فيديو أو PDF أو مستند Office أو ملفاً نصياً.');return;}
    await rimV49SendFile(file,kind,body);return;
  }
  if(!body)return;
  if(!navigator.onLine){
    const item={id:crypto.randomUUID(),conversation_id:activeConversation,sender_id:user.id,recipient_name:activeTitle,body,created_at:new Date().toISOString()};
    const queue=readOutbox();queue.push(item);writeOutbox(queue);
    input.value='';await rimV49ClearActivity();await loadMessages();renderLiveOutbox();
    rimV49Toast('حُفظت الرسالة على جهازك ولم تُرسل بعد');return;
  }
  // Optimistic send: the bubble appears at once and the button is never blocked; the server reply only updates its stamp.
  const convo=activeConversation,replyTo=rimReplyTarget?{id:rimReplyTarget.id,body:rimReplyTarget.body}:null;
  const chatBody=rimV49$('chatBody');
  const bubble=document.createElement('div');bubble.className='bubble mine rim-pending';
  if(replyTo){const quote=document.createElement('div');quote.className='rim-message-reply-quote';quote.textContent='رداً على: '+String(replyTo.body||'رسالة').slice(0,80);bubble.append(quote);}
  const copy=document.createElement('div');copy.className='rim-message-copy';copy.textContent=body;bubble.append(copy);
  const stamp=document.createElement('small');stamp.className='rim-message-stamp';stamp.textContent='جارٍ الإرسال…';bubble.append(stamp);
  if(chatBody){chatBody.querySelector('.empty')?.remove();chatBody.append(bubble);chatBody.scrollTop=chatBody.scrollHeight;}
  input.value='';rimClearReply();void rimV49ClearActivity();
  const deliver=async()=>{
    bubble.classList.remove('rim-failed');bubble.classList.add('rim-pending');stamp.textContent='جارٍ الإرسال…';bubble.onclick=null;
    let sent;
    try{sent=await sb.from('messages').insert({conversation_id:convo,sender_id:user.id,body,attachment_path:null,attachment_type:null,reply_to_id:replyTo?.id||null}).select('id,created_at').single();}
    catch(error){sent={error};}
    if(sent.error||!sent.data){
      bubble.classList.remove('rim-pending');bubble.classList.add('rim-failed');stamp.textContent='لم تُرسل — اضغط لإعادة المحاولة';bubble.onclick=()=>{void deliver();};
      rimV49Toast('لم تصل الرسالة: '+(sent.error?.message||'حاول مجدداً'));return;
    }
    bubble.classList.remove('rim-pending');bubble.dataset.messageId=sent.data.id;stamp.textContent='تم الإرسال';
    setTimeout(()=>{if(bubble.isConnected&&activeConversation===convo)void loadMessages();},500);
  };
  await deliver();
}
let rimOlderMessageLimit=250;
let rimOlderScrollAnchor=null;
let rimMessageLoadRequest=0;
let rimRenderedConversationId=null;
loadMessages = async function(){
  if(!user||!activeConversation)return;
  const requestedConversation=activeConversation;
  const requestId=++rimMessageLoadRequest;
  const body=rimV49$('chatBody');
  if(rimRenderedConversationId!==requestedConversation){
    body.replaceChildren();
    const loading=document.createElement('div');
    loading.className='empty';loading.textContent='جارٍ تحميل الرسائل...';body.append(loading);
    rimRenderedConversationId=requestedConversation;
  }else if(!body.children.length){
    const loading=document.createElement('div');
    loading.className='empty';loading.textContent='جارٍ تحميل الرسائل...';body.append(loading);
  }

  const [result,members,prefs]=await Promise.all([
    sb.from('messages').select('id,body,sender_id,created_at,attachment_path,attachment_type,reply_to_id,edited_at,audio_duration_seconds,call_session_id,deleted_at')
      .eq('conversation_id',requestedConversation).order('created_at',{ascending:false}).limit(rimOlderMessageLimit),
    sb.from('conversation_members').select('user_id,profiles(display_name,avatar_path,city)')
      .eq('conversation_id',requestedConversation),
    sb.from('conversation_preferences').select('show_read_receipts').eq('conversation_id',requestedConversation).eq('user_id',user.id).maybeSingle()
  ]);
  if(requestId!==rimMessageLoadRequest||requestedConversation!==activeConversation)return;
  if(result.error){body.textContent='تعذر تحميل الرسائل: '+result.error.message;return;}

  const allRows=(result.data||[]).reverse();
  let hiddenIds=new Set();
  if(allRows.length){
    const hid=await sb.from('message_hidden_for_users').select('message_id').in('message_id',allRows.map(row=>row.id)).limit(1000);
    if(requestId!==rimMessageLoadRequest||requestedConversation!==activeConversation)return;
    if(!hid.error)hiddenIds=new Set((hid.data||[]).map(item=>item.message_id));
  }
  const rows=allRows.filter(row=>!hiddenIds.has(row.id));
  const rowById=new Map(rows.map(row=>[row.id,row]));
  window.rimV78MessageById=new Map(rows.map(row=>[row.id,row]));
  const others=(members.data||[]).filter(row=>row.user_id!==user.id);
  const profileMap=new Map((members.data||[]).map(row=>{
    const value=Array.isArray(row.profiles)?row.profiles[0]:row.profiles;
    return [row.user_id,value||{}];
  }));
  const isGroupConversation=!!activeIsGroup;
  const showReceipts=prefs.data?.show_read_receipts!==false;
  const sentIds=rows.filter(row=>row.sender_id===user.id).map(row=>row.id);
  const incomingIds=rows.filter(row=>row.sender_id!==user.id).map(row=>row.id);
  window.rimV72VisibleMessageIds=new Set(rows.map(row=>row.id));
  window.rimV61SentMessageIds=new Set(sentIds);
  if(showReceipts&&incomingIds.length&&navigator.onLine){
    const receiptRows=incomingIds.map(message_id=>({message_id,reader_id:user.id,read_at:new Date().toISOString()}));
    void sb.from('message_reads').upsert(receiptRows,{onConflict:'message_id,reader_id',ignoreDuplicates:true})
      .then(({error})=>{if(error)console.warn('[chat] read receipt update failed',error.message);});
  }
  if(navigator.onLine){
    void sb.from('conversation_read_state').upsert({
      conversation_id:requestedConversation,user_id:user.id,last_read_at:new Date().toISOString()
    },{onConflict:'conversation_id,user_id'})
      .then(({error})=>{if(error)console.warn('[chat] read state update failed',error.message);});
  }

  // Render message text and interaction targets before waiting for Storage and reactions.
  const atBottom=body.scrollHeight-body.scrollTop-body.clientHeight<100;
  body.replaceChildren();
  if(rows.length>=rimOlderMessageLimit){
    const older=document.createElement('button');
    older.type='button';older.className='rim-load-older-v71';older.textContent='عرض رسائل أقدم';
    older.addEventListener('click',async()=>{
      if(older.disabled)return;
      older.disabled=true;
      rimOlderScrollAnchor={height:body.scrollHeight,top:body.scrollTop};
      rimOlderMessageLimit+=100;
      await loadMessages();
    });
    body.append(older);
  }

  const bubbleById=new Map();
  const mediaSlotById=new Map();
  for(const message of rows){
    const mine=message.sender_id===user.id;
    const bubble=document.createElement('div');
    bubble.className='bubble '+(mine?'mine':'')+(message.deleted_at?' rim-message-withdrawn':'');
    if(isGroupConversation&&!mine&&!message.deleted_at){
      const senderProfile=profileMap.get(message.sender_id)||{};
      const senderName=document.createElement('small');
      senderName.className='rim-group-sender-name-v139';
      senderName.textContent=senderProfile.display_name||'عضو المجموعة';
      bubble.append(senderName);
    }
    if(message.reply_to_id&&rowById.has(message.reply_to_id)&&!message.deleted_at){
      const parent=rowById.get(message.reply_to_id);
      const quote=document.createElement('div');quote.className='rim-message-reply-quote';
      quote.textContent='رداً على: '+(parent.body||'مرفق').slice(0,110);bubble.append(quote);
    }
    if(message.body){
      const copy=document.createElement('div');copy.className='rim-message-copy';
      copy.textContent=message.body;bubble.append(copy);
    }
    if(message.attachment_path&&!message.deleted_at){
      const slot=document.createElement('div');
      slot.className='rim-message-media-pending';slot.textContent='جارٍ تحميل المرفق…';
      mediaSlotById.set(message.id,slot);bubble.append(slot);
    }
    const stamp=document.createElement('small');stamp.className='rim-message-stamp';
    stamp.textContent=displayTime(message.created_at)+(message.edited_at?' · عُدّلت':'');
    bubble.append(stamp);
    if(!message.deleted_at)rimBindMessageInteractions(bubble,message);
    bubbleById.set(message.id,bubble);
    body.append(bubble);
  }
  readOutbox().filter(item=>item.conversation_id===requestedConversation&&item.sender_id===user.id).forEach(item=>{
    const bubble=document.createElement('div');bubble.className='bubble mine';
    bubble.textContent=(item.body||'')+' · لم تُرسل بعد';body.append(bubble);
  });
  if(rimOlderScrollAnchor){
    const anchor=rimOlderScrollAnchor;rimOlderScrollAnchor=null;
    body.scrollTop=Math.max(0,body.scrollHeight-anchor.height+anchor.top);
  }else if(atBottom||rimRenderedConversationId!==requestedConversation){
    body.scrollTop=body.scrollHeight;
  }else if(!body.scrollTop){
    body.scrollTop=body.scrollHeight;
  }
  plain(rimV49$('msgStatus'),navigator.onLine?'تحديث مباشر عند الاتصال بالإنترنت.':'دون اتصال — الرسائل النصية الجديدة تبقى على هذا الجهاز');
  plain(rimV49$('chatMeta'),isGroupConversation?(String((members.data||[]).length).toLocaleString('ar-MR')+' أعضاء · مجموعة دردشة'):(profileMap.get(others[0]?.user_id)?.city||'محادثة خاصة'));
  void rimV49RefreshActivity();
  renderLiveOutbox();

  // Expensive media signing, reactions and read avatars are hydrated after text is visible.
  const attachedRows=rows.filter(row=>row.attachment_path);
  const batches=[];
  for(let offset=0;offset<attachedRows.length;offset+=100)batches.push(attachedRows.slice(offset,offset+100));
  const reactionsPromise=rows.length
    ?sb.from('message_reactions').select('message_id,user_id,emoji').in('message_id',rows.map(row=>row.id))
    :Promise.resolve({data:[],error:null});
  const signedPromise=Promise.all(batches.map(async batch=>{
    try{
      const {data,error}=await sb.storage.from('rim-chat').createSignedUrls(batch.map(row=>row.attachment_path),3600);
      if(error){console.warn('[chat] attachment signing failed',error.message);return [];}
      return (data||[]).map((item,index)=>({path:batch[index]?.attachment_path,url:item?.signedUrl||null}));
    }catch(error){console.warn('[chat] attachment signing failed',error?.message||error);return [];}
  }));
  const readsPromise=showReceipts&&sentIds.length
    ?sb.from('message_reads').select('message_id,reader_id,read_at').in('message_id',sentIds)
    :Promise.resolve({data:[],error:null});
  const [reactionsResult,signedBatches,readsResult]=await Promise.all([reactionsPromise,signedPromise,readsPromise]);
  if(requestId!==rimMessageLoadRequest||requestedConversation!==activeConversation)return;

  const reactionsByMessage=new Map();
  (reactionsResult.data||[]).forEach(reaction=>{
    if(!reactionsByMessage.has(reaction.message_id))reactionsByMessage.set(reaction.message_id,[]);
    reactionsByMessage.get(reaction.message_id).push(reaction);
  });
  const signedMap=new Map();
  signedBatches.flat().forEach(item=>{if(item.path&&item.url)signedMap.set(item.path,item.url);});
  const receiptMap=new Map();
  (readsResult.data||[]).forEach(read=>{
    if(!receiptMap.has(read.message_id))receiptMap.set(read.message_id,[]);
    receiptMap.get(read.message_id).push(read);
  });

  for(const message of rows){
    const bubble=bubbleById.get(message.id);
    if(!bubble?.isConnected)continue;
    if(message.attachment_path){
      const slot=mediaSlotById.get(message.id);
      if(slot?.isConnected){
        const url=signedMap.get(message.attachment_path);
        let mediaNode=null;
        if(url){
          if(message.attachment_type==='image'){
            mediaNode=document.createElement('img');mediaNode.className='rim-chat-image';
            mediaNode.loading='lazy';mediaNode.alt='صورة مرفقة';mediaNode.src=url;
          }else if(message.attachment_type==='video'){
            mediaNode=document.createElement('video');mediaNode.className='rim-chat-video';
            mediaNode.controls=true;mediaNode.playsInline=true;mediaNode.preload='metadata';mediaNode.src=url;
          }else if(message.attachment_type==='audio'){
            mediaNode=window.rimCreateVoicePlayerV70?.(url,message.audio_duration_seconds)||null;
            if(!mediaNode){mediaNode=document.createElement('audio');mediaNode.controls=true;mediaNode.preload='metadata';mediaNode.src=url;}
          }else{
            mediaNode=document.createElement('a');mediaNode.className='rim-chat-file';
            mediaNode.href=url;mediaNode.target='_blank';mediaNode.rel='noopener noreferrer';
            mediaNode.download='';mediaNode.textContent='تنزيل الملف المرفق';
          }
        }else{
          mediaNode=document.createElement('small');mediaNode.textContent='تعذر تحميل المرفق';
        }
        slot.replaceWith(mediaNode);
      }
    }
    rimRenderReactions(bubble,message,reactionsByMessage.get(message.id));
    if(message.sender_id===user.id&&showReceipts){
      const readers=receiptMap.get(message.id)||[];
      if(readers.length){
        const wrap=document.createElement('div');wrap.className='rim-read-avatars';
        wrap.setAttribute('aria-label','قرأ الرسالة');
        readers.forEach(read=>{
          const profile=profileMap.get(read.reader_id)||{};
          const avatar=document.createElement('span');avatar.className='rim-read-avatar';
          avatar.title=profile.display_name||'قرأ الرسالة';
          if(profile.avatar_path){
            const img=document.createElement('img');img.alt='';img.loading='lazy';
            img.src=avatarUrl(profile.avatar_path);avatar.append(img);
          }else avatar.textContent=(profile.display_name||'؟').slice(0,1);
          wrap.append(avatar);
        });
        bubble.after(wrap);
      }
    }
  }
  if(atBottom&&body.isConnected)body.scrollTop=body.scrollHeight;
};

const rimV49OpenConversationBase=openConversation;
openConversation=async function(id,title,options={}){
  const previousId=activeConversation;
  if(previousId!==id){rimOlderMessageLimit=250;rimOlderScrollAnchor=null;}
  if(previousId&&previousId!==id){rimV49StopVoiceRecording();void rimV49ClearActivity(previousId);}
  await rimV49OpenConversationBase(id,title,options);
  if(rimV49SignalsChannel){const old=rimV49SignalsChannel;rimV49SignalsChannel=null;void sb.removeChannel(old);}
  rimV49SignalsChannel=sb.channel('rim-chat-signals-'+id)
    .on('postgres_changes',{event:'*',schema:'public',table:'chat_activity',filter:'conversation_id=eq.'+id},()=>{void rimV49RefreshActivity();})
    .on('postgres_changes',{event:'INSERT',schema:'public',table:'message_reads'},payload=>{
      const messageId=payload.new?.message_id;
      if(!messageId||!window.rimV61SentMessageIds?.has(messageId))return;
      clearTimeout(window.rimV61ReceiptRefreshTimer);
      window.rimV61ReceiptRefreshTimer=setTimeout(()=>{void loadMessages();},700);
    })
    .subscribe();
  void rimV49RefreshActivity();
  return true;
};

async function rimV49StartVoiceRecording(){
  if(!user||!activeConversation){rimV49Toast('افتح محادثة أولاً');return;}
  if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder){rimV49Toast('تسجيل الصوت غير مدعوم في هذا المتصفح');return;}
  rimV61CancelPending=false;
  try{
    rimV49RecorderConversation=activeConversation;
    rimV49RecorderStream=await navigator.mediaDevices.getUserMedia({audio:true});
    const preferred=['audio/webm;codecs=opus','audio/ogg;codecs=opus','audio/mp4'];
    const options=preferred.find(type=>MediaRecorder.isTypeSupported(type));
    rimV49Recorder=options?new MediaRecorder(rimV49RecorderStream,{mimeType:options}):new MediaRecorder(rimV49RecorderStream);
    rimV49RecorderChunks=[];
    rimV49Recorder.ondataavailable=event=>{if(event.data?.size)rimV49RecorderChunks.push(event.data);};
    rimV49Recorder.onstop=async()=>{
      if(rimV49RecordingHeartbeat){clearInterval(rimV49RecordingHeartbeat);rimV49RecordingHeartbeat=null;}
      rimV49RecorderStream?.getTracks().forEach(track=>track.stop());rimV49RecorderStream=null;
      const recordedFor=rimV49RecorderConversation;
      await rimV49ClearActivity(recordedFor);
      const mime=(rimV49Recorder?.mimeType||'audio/webm').split(';')[0];
      const ext=mime==='audio/ogg'?'ogg':mime==='audio/mp4'?'m4a':'webm';
      const blob=new Blob(rimV49RecorderChunks,{type:mime});
      const audioSeconds=Math.max(1,Math.round((Date.now()-rimV49RecordingStartedAt)/1000));rimV49RecordingStartedAt=0;
      rimV49RecorderChunks=[];
      const button=rimV49$('voiceRecord');if(button){button.textContent='🎙️';button.classList.remove('is-recording');}
      const wasCancelled=rimV61CancelPending;
      window.dispatchEvent(new CustomEvent('rim-voice-recording-stop',{detail:{cancelled:wasCancelled}}));
      rimV61CancelPending=false;
      if(blob.size&&!wasCancelled){
        try{await rimV49SendFile(new File([blob],'voice-message.'+ext,{type:mime}),{kind:'audio',mime,ext},'رسالة صوتية',recordedFor,audioSeconds);}
        finally{window.dispatchEvent(new Event('rim-voice-uploaded'));}
      }else{window.dispatchEvent(new Event('rim-voice-uploaded'));}
      rimV49RecorderConversation=null;
    };
    rimV49Recorder.start();
    rimV49RecordingStartedAt=Date.now();
    window.dispatchEvent(new Event('rim-voice-recording-start'));
    await rimV49SetActivity('recording');
    rimV49RecordingHeartbeat=setInterval(()=>{void rimV49SetActivity('recording');},4500);
    const button=rimV49$('voiceRecord');if(button){button.textContent='إنهاء وإرسال';button.classList.add('is-recording');}
  }catch(error){
    const failedConversation=rimV49RecorderConversation||activeConversation;
    if(rimV49RecordingHeartbeat){clearInterval(rimV49RecordingHeartbeat);rimV49RecordingHeartbeat=null;}
    if(rimV49Recorder&&rimV49Recorder.state==='recording'){
      rimV61CancelPending=true;
      try{rimV49Recorder.stop();}catch(_){}
    }else{
      rimV49RecorderChunks=[];
      rimV49RecorderConversation=null;
      rimV49RecordingStartedAt=0;
      rimV61CancelPending=false;
    }
    rimV49RecorderStream?.getTracks().forEach(track=>track.stop());rimV49RecorderStream=null;
    const button=rimV49$('voiceRecord');
    if(button){button.textContent='🎙️';button.classList.remove('is-recording');}
    void rimV49ClearActivity(failedConversation);
    rimV49Toast('لم نتمكن من تشغيل الميكروفون. تحقق من الإذن ثم حاول مجدداً.');
  }
}
function rimV49StopVoiceRecording(){
  if(rimV49Recorder&&rimV49Recorder.state==='recording')rimV49Recorder.stop();
}
window.rimV61VoiceBridge={
  start:()=>{rimV61CancelPending=false;return rimV49StartVoiceRecording();},
  stop:()=>{rimV61CancelPending=false;rimV49StopVoiceRecording();},
  cancel:()=>{rimV61CancelPending=true;rimV49StopVoiceRecording();},
  isRecording:()=>!!rimV49Recorder&&rimV49Recorder.state==='recording'
};
function rimV49PreviewFile(){
  const input=rimV49$('messageFile'),preview=rimV49$('chatAttachmentPreview'),file=input?.files?.[0];
  if(!preview)return;
  preview.replaceChildren();
  if(!file){preview.hidden=true;return;}
  const kind=rimV49FileKind(file);
  if(!kind||file.size>25*1024*1024){input.value='';preview.hidden=true;rimV49Toast('نوع الملف غير مدعوم أو حجمه أكبر من 25 ميغابايت');return;}
  const label=document.createElement('span');label.textContent=(kind.kind==='image'?'🖼️ ':kind.kind==='video'?'🎬 ':kind.kind==='audio'?'🎵 ':'📎 ')+file.name+' · '+Math.ceil(file.size/1024/1024)+' MB';
  const remove=document.createElement('button');remove.type='button';remove.className='ghost';remove.textContent='إزالة';remove.onclick=()=>{input.value='';preview.hidden=true;preview.replaceChildren();};
  preview.append(label,remove);preview.hidden=false;
}

rimV49$('chatPrivacy')?.addEventListener('click',rimV49OpenSettings);
rimV49$('rimSaveChatPrivacy')?.addEventListener('click',event=>{event.preventDefault();void rimV49SaveSettings();});
rimV49$('rimCancelChatPrivacy')?.addEventListener('click',()=>rimV49$('rimChatPrivacyDialog')?.close());
rimV49$('rimCloseChatPrivacy')?.addEventListener('click',()=>rimV49$('rimChatPrivacyDialog')?.close());
rimV49$('attachMessage')?.setAttribute('title','إرفاق صورة أو فيديو أو ملف');
rimV49$('attachMessage')?.setAttribute('aria-label','إرفاق صورة أو فيديو أو ملف');
rimV49$('messageFile')?.addEventListener('change',rimV49PreviewFile);
rimV49$('sendMessage')?.addEventListener('click',rimV49SendTextOrFile);
rimV49$('messageDraft')?.addEventListener('input',()=>{if(activeConversation)void rimV49SetActivity('typing');});
rimV49$('messageDraft')?.addEventListener('blur',()=>{void rimV49ClearActivity();});
rimV49$('voiceRecord')?.addEventListener('click',()=>{
  if(rimV49Recorder&&rimV49Recorder.state==='recording')rimV49StopVoiceRecording();
  else void rimV49StartVoiceRecording();
});
rimV49$('messageDraft')?.addEventListener('keydown',event=>{
  if(event.key==='Enter'){event.preventDefault();void rimV49SendTextOrFile();}
});
rimV49$('backChats')?.addEventListener('click',async()=>{
  rimV49StopVoiceRecording();
  await rimV49ClearActivity();
  if(rimV49SignalsChannel){await sb.removeChannel(rimV49SignalsChannel);rimV49SignalsChannel=null;}
  rimV49$('chatActivityStatus')?.setAttribute('hidden','');
},true);
document.addEventListener('visibilitychange',()=>{if(document.hidden)void rimV49ClearActivity();});

// v50 chat calls, stickers, GIF sending, report/block actions and full workspace behavior.
(() => {
  if (window.__rimChatV50Installed) return;
  window.__rimChatV50Installed = true;
  const $ = id => document.getElementById(id);
  const say = text => { if (typeof toast === 'function') toast(text); };
  let callChannel=null, callPeer=null, callPC=null, callLocal=null, callRemote=null;
  let callConversation=null, callType=null, callPendingOffer=null, callIceQueue=[], callTimer=null;
  let callReady=false, callState='idle';
  let callSessionId=null,callStartedAt=0,callDurationTimer=null,callInboxChannel=null,callInboxUserId=null;
  let peerReadyResolve=null,peerReadyReject=null,peerReadyTimer=null;
  let callMicMuted=false,callCameraDisabled=false,callSpeakerMuted=false;
  let callChannelPromise=null,callChannelPromiseFor=null,callChannelPromiseCancel=null,callAttemptSeq=0;

  const actions=document.createElement('dialog');
  actions.id='rimChatActionsV50';actions.className='rim-chat-privacy-dialog rim-chat-actions-v50';
  actions.innerHTML=[
    '<div class="rim-privacy-head"><b>خيارات المحادثة</b><button type="button" id="rimCloseActionsV50" aria-label="إغلاق">×</button></div>',
    '<div class="rim-privacy-content"><p class="rim-privacy-help">الإبلاغ والحظر يطبّقان على الحساب الآخر، ولا يرسلان محتوى محادثتك إلى أي جهة خارج نظام البلاغات.</p>',
    '<label class="rim-privacy-option" for="rimReportReasonV50">سبب الإبلاغ</label>',
    '<select id="rimReportReasonV50"><option value="محتوى مزعج أو غير مرغوب فيه">محتوى مزعج أو غير مرغوب فيه</option><option value="انتحال شخصية أو معلومات مضللة">انتحال شخصية أو معلومات مضللة</option><option value="مضايقة أو إساءة">مضايقة أو إساءة</option><option value="محتوى مخالف لقواعد المجتمع">محتوى مخالف لقواعد المجتمع</option><option value="سبب آخر">سبب آخر</option></select></div>',
    '<div class="rim-privacy-actions rim-privacy-actions-v66"><button id="rimSearchChatV89" type="button">بحث في المحادثة</button><button id="rimOpenProfileFromActionsV89" type="button">عرض الملف الشخصي</button><button id="rimOpenSettingsFromActionsV66" type="button">إعدادات الخصوصية</button><button id="rimOpenMembersFromActionsV66" type="button">الأعضاء ومعلومات المجموعة</button><button id="rimReportUserV50" type="button">إبلاغ عن الحساب</button><button id="rimBlockUserV50" type="button" class="rim-danger-v50">حظر الحساب</button><button id="rimCloseActionsSecondaryV50" type="button">إغلاق</button></div>'
  ].join('');
  document.body.append(actions);
  const actionMenuNodes=Array.from(actions.children);
  const groupInfoPage=document.createElement('section');
  groupInfoPage.id='rimChatGroupInfoPageV139';
  groupInfoPage.className='rim-chat-group-info-page';
  groupInfoPage.hidden=true;
  actions.append(groupInfoPage);
  let openGroupInfoPage=null;
  const showActionsMenu=()=>{
    groupInfoPage.hidden=true;
    groupInfoPage.replaceChildren();
    actionMenuNodes.forEach(node=>{node.hidden=false;node.removeAttribute('aria-hidden')});
    actions.dataset.page='menu';
    if(typeof syncChatActionsForConversation==='function')syncChatActionsForConversation();
  };
  actions.addEventListener('click',event=>{
    const button=event.target?.closest?.('#rimOpenMembersFromActionsV66');
    if(!button)return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if(typeof openGroupInfoPage==='function')void openGroupInfoPage();
    else say('صفحة معلومات المجموعة لم تجهز بعد. أعد تحميل المحادثة.');
  },true);
  // Close the native modal when the backdrop is tapped and always clear any
  // legacy inline overrides after close(), so the dialog cannot remain stuck.
  actions.addEventListener('cancel',event=>{
    event.preventDefault();
    if(typeof window.rimCloseMoreActionsV88==='function')window.rimCloseMoreActionsV88();
    else if(actions.open)actions.close('escape');
  });

  const callDialog=document.createElement('dialog');
  callDialog.id='rimCallDialogV50';callDialog.className='rim-call-dialog-v50';
  callDialog.innerHTML=[
    '<div class="rim-call-heading"><div class="rim-call-heading-copy"><b id="rimCallTitleV50">مكالمة</b><span id="rimCallModeV88">مكالمة صوتية</span></div><span id="rimCallStateV50">جارٍ الاتصال…</span></div>',
    '<div class="rim-call-media-v50"><div id="rimCallRemotePlaceholderV88" class="rim-call-remote-placeholder-v88"><span class="rim-call-placeholder-icon-v88">◌</span><b>بانتظار الطرف الآخر</b><small>ستظهر صورته هنا عند اتصال الجهاز الآخر</small></div><div id="rimCallAvatarV70" class="rim-call-avatar-v70" aria-hidden="true">ر</div><video id="rimRemoteVideoV50" autoplay playsinline></video><video id="rimLocalVideoV50" autoplay muted playsinline></video><audio id="rimRemoteAudioV50" autoplay></audio></div>',
    '<p id="rimCallHintV88" class="rim-call-hint-v88">سيظهر هنا وضع المكالمة وحالتها.</p>',
    '<div class="rim-call-actions-v50 rim-call-actions-v66"><button id="rimCallAcceptV50" type="button">قبول</button><button id="rimCallRejectV50" type="button" class="rim-danger-v50">رفض</button><button id="rimCallMuteV66" type="button" hidden>كتم الميكروفون</button><button id="rimCallCameraV66" type="button" hidden>إيقاف الكاميرا</button><button id="rimCallFlipV88" type="button" hidden>قلب الكاميرا</button><button id="rimCallSpeakerV66" type="button" hidden>كتم الصوت</button><button id="rimCallHangupV50" type="button" class="rim-danger-v50">إنهاء المكالمة</button></div>'
  ].join('');
  document.body.append(callDialog);
  const callQualityPanel=document.createElement('small');
  callQualityPanel.id='rimCallQualityV132';
  callQualityPanel.hidden=true;
  callQualityPanel.style.cssText='padding:7px 12px;color:#577064;font-size:10px;line-height:1.6;text-align:center;direction:ltr';
  callQualityPanel.textContent='جار قياس جودة الاتصال…';
  callDialog.querySelector('.rim-call-heading')?.insertAdjacentElement('afterend',callQualityPanel);
  callDialog.addEventListener('cancel',event=>{
    event.preventDefault();
    void closeCall(true,'ended');
  });

  const stickerTray=document.createElement('div');
  stickerTray.id='rimStickerTrayV50';stickerTray.hidden=true;stickerTray.setAttribute('aria-label','ملصقات');
  const stickers=['😀','😎','😍','😂','🥰','🤝','👏','👍','❤️','🎉','🌹','🔥','💯','🙌','🤗','✨'];
  stickerTray.innerHTML=stickers.map(s=>'<button type="button" class="rim-sticker-choice-v50" data-sticker="'+s+'" aria-label="إرسال ملصق '+s+'">'+s+'</button>').join('');
  document.body.append(stickerTray);
  const gifInput=document.createElement('input');gifInput.type='file';gifInput.id='rimGifFileV50';gifInput.accept='image/gif';gifInput.hidden=true;document.body.append(gifInput);

  async function activePeer() {
    if(window.rimActiveConversationId===activeConversation&&window.rimActiveConversationPeerId)return {data:{user_id:window.rimActiveConversationPeerId},error:null};
    const result=await sb.from('conversation_members').select('user_id').eq('conversation_id',activeConversation).neq('user_id',user.id).limit(1).maybeSingle();
    if(!result.error&&result.data?.user_id){window.rimActiveConversationId=activeConversation;window.rimActiveConversationPeerId=result.data.user_id;}
    return result;
  }
  async function callSend(kind,extra={}) {
    if(!callChannel||!callReady||!callPeer)throw new Error('قناة المكالمة الخاصة غير جاهزة');
    await callChannel.send({type:'broadcast',event:'signal',payload:{kind,from:user.id,to:callPeer,conversation_id:callConversation,call_session_id:callSessionId,...extra}});
  }
  function callStatus(text){
    const n=$('rimCallStateV50');if(n)n.textContent=text;
    const value=String(text||'');
    if(/متصل/.test(value))callDialog.dataset.state='connected';
    else if(/يرن|يتصل|يتصل بك|بانتظار|ننتظر/.test(value))callDialog.dataset.state='ringing';
    else if(/تعذر|لم يتمكن|انتهت|رفض|فائت/.test(value))callDialog.dataset.state='ended';
    else callDialog.dataset.state='connecting';
  }
  function callButtons(accept=false,reject=false,hangup=false){
    $('rimCallAcceptV50').hidden=!accept;$('rimCallRejectV50').hidden=!reject;$('rimCallHangupV50').hidden=!hangup;
    const mediaReady=hangup&&!!callLocal;
    $('rimCallMuteV66').hidden=!mediaReady;
    $('rimCallSpeakerV66').hidden=!mediaReady;
    $('rimCallCameraV66').hidden=!(mediaReady&&callType==='video');
    $('rimCallFlipV88').hidden=!(mediaReady&&callType==='video');
  }
  function showCallNotice(title,message){
    callDialog.dataset.callRole='notice';
    $('rimCallTitleV50').textContent=title;
    callStatus(message);
    $('rimCallHangupV50').textContent='إغلاق';
    $('rimCallHangupV50').disabled=false;
    callButtons(false,false,true);
    if(!callDialog.open)callDialog.showModal();
    try{callDialog.focus({preventScroll:true});}catch{}
  }
  function setCallStateText(text){callStatus(text);}
  function waitForCallPeer(timeout=15000){return new Promise((resolve,reject)=>{peerReadyResolve=resolve;peerReadyReject=reject;peerReadyTimer=setTimeout(()=>{peerReadyResolve=null;peerReadyReject=null;reject(new Error('لم يتصل الطرف الآخر بعد'))},timeout);});}
  function clearPeerWait(){if(peerReadyTimer){clearTimeout(peerReadyTimer);peerReadyTimer=null;}peerReadyResolve=null;peerReadyReject=null;}
  async function updateCallSession(status,extra={}){if(!callSessionId)return;const result=await sb.from('call_sessions').update({status,...extra}).eq('id',callSessionId);if(result.error)console.warn('[call] session update failed',result.error.message);}
  async function recordCallLog(sessionId){
    if(!sessionId)return;
    try{
      const {error}=await sb.rpc('rim_record_call_log',{p_call_session_id:sessionId});
      if(error)console.warn('[call] call history record failed',error.message);
    }catch(error){console.warn('[call] call history record failed',error?.message||error);}
  }
  async function finalizeIncomingCall(sessionId,status){
    const {error}=await sb.from('call_sessions').update({status,ended_at:new Date().toISOString(),ended_by:user?.id||null}).eq('id',sessionId);
    if(error){console.warn('[call] incoming call finalization failed',error.message);return;}
    await recordCallLog(sessionId);
  }
  function startCallDuration(){if(callDurationTimer)clearInterval(callDurationTimer);if(!callStartedAt)callStartedAt=Date.now();callDurationTimer=setInterval(()=>{if(callState!=='connected')return;const n=Math.floor((Date.now()-callStartedAt)/1000);callStatus('متصل · '+String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0'));},1000);}
  function updateCallMediaButtons(){const muted=callLocal?.getAudioTracks().every(t=>!t.enabled)??false;const camOff=callLocal?.getVideoTracks().every(t=>!t.enabled)??false;$('rimCallMuteV66').textContent=muted?'تشغيل الميكروفون':'كتم الميكروفون';$('rimCallCameraV66').textContent=camOff?'تشغيل الكاميرا':'إيقاف الكاميرا';$('rimCallSpeakerV66').textContent=callSpeakerMuted?'تشغيل الصوت':'كتم الصوت';}
  async function removeCallChannel(){
    const old=callChannel;callChannel=null;callReady=false;
    if(callChannelPromiseCancel)callChannelPromiseCancel();
    callChannelPromise=null;callChannelPromiseFor=null;callChannelPromiseCancel=null;
    if(old){try{await sb.removeChannel(old);}catch{}}
  }
  async function closeCall(sendSignal=true,finalStatus=null,options={}){
    callAttemptSeq++;
    try{window.rimCallToneV131?.stop();}catch{}
    const previousState=callState,sessionId=callSessionId,peer=callPeer,started=callStartedAt;
    const channelToRemove=callChannel;
    const conversationId=callConversation,callId=callSessionId;
    if(callTimer){clearTimeout(callTimer);callTimer=null;}
    clearPeerWait();

    // Stop media and close the peer connection before any network round-trip.
    // The hang-up button therefore reacts immediately even on slow mobile data.
    if(callDurationTimer){clearInterval(callDurationTimer);callDurationTimer=null;}
    stopCallQualityMonitor();
    const qualityPanel=$('rimCallQualityV132');
    if(qualityPanel){qualityPanel.hidden=true;qualityPanel.style.display='none';qualityPanel.textContent='جار قياس جودة الاتصال…';}
    if(callPC){callPC.ontrack=null;callPC.onicecandidate=null;try{callPC.close();}catch{}callPC=null;}
    if(callLocal){callLocal.getTracks().forEach(track=>{try{track.stop();}catch{}});}
    callLocal=null;callRemote=null;callIceQueue=[];callPendingOffer=null;
    callPeer=null;callConversation=null;callType=null;callState='idle';callSessionId=null;
    callStartedAt=0;callMicMuted=false;callCameraDisabled=false;callSpeakerMuted=false;
    callChannel=null;callReady=false;
    if(callChannelPromiseCancel)callChannelPromiseCancel();
    callChannelPromise=null;callChannelPromiseFor=null;callChannelPromiseCancel=null;
    ['rimLocalVideoV50','rimRemoteVideoV50','rimRemoteAudioV50'].forEach(id=>{const n=$(id);if(n){n.pause?.();n.srcObject=null;}});
    if($('rimCallAvatarV70'))$('rimCallAvatarV70').hidden=false;
    callDialog.dataset.mode='notice';callDialog.dataset.remoteVideo='none';
    $('rimLocalVideoV50').hidden=true;$('rimRemoteVideoV50').hidden=true;$('rimRemoteAudioV50').hidden=true;
    $('rimCallRemotePlaceholderV88').hidden=true;

    // Local media is already stopped; now notify the other device without
    // blocking the UI. Keep the channel alive briefly so the broadcast can leave.
    let hangupSignalPromise=Promise.resolve();
    if(sendSignal&&peer&&previousState!=='idle'&&channelToRemove&&conversationId){
      try{
        hangupSignalPromise=Promise.resolve(channelToRemove.send({
          type:'broadcast',event:'signal',
          payload:{kind:'hangup',from:user.id,to:peer,conversation_id:conversationId,call_session_id:callId}
        })).catch(error=>console.warn('[call] hangup signal failed',error));
      }catch(error){console.warn('[call] hangup signal failed',error);}
    }
    if(sessionId){
      const status=finalStatus||(previousState==='incoming'||previousState==='outgoing'?'missed':'ended');
      const seconds=started?Math.max(0,Math.floor((Date.now()-started)/1000)):0;
      const patch={status,ended_at:new Date().toISOString(),duration_seconds:Math.min(86400,seconds)};
      if(user?.id)patch.ended_by=user.id;
      void sb.from('call_sessions').update(patch).eq('id',sessionId)
        .then(updated=>{if(updated.error)console.warn('[call] cleanup update failed',updated.error.message);else void recordCallLog(sessionId);})
        .catch(error=>console.warn('[call] cleanup update failed',error));
    }
    if(channelToRemove){
      const channelSignalPromise=options.signalPromise||hangupSignalPromise;
      const sendWindow=new Promise(resolve=>setTimeout(resolve,900));
      void Promise.race([channelSignalPromise,sendWindow])
        .finally(()=>sb.removeChannel(channelToRemove))
        .catch(error=>console.warn('[call] channel cleanup failed',error));
    }
    if(options.keepOpen){
      callDialog.dataset.callRole='notice';
      $('rimCallTitleV50').textContent=options.title||'حالة المكالمة';
      callStatus(options.message||'انتهت المكالمة');
      $('rimCallHangupV50').textContent='إغلاق';$('rimCallHangupV50').disabled=false;
      callButtons(false,false,true);
      if(!callDialog.open)callDialog.showModal();
      try{callDialog.focus({preventScroll:true});}catch{}
    }else{
      if(callDialog.open)callDialog.close();
      $('rimCallHangupV50').textContent='إنهاء المكالمة';callButtons();
    }
  }
  window.rimCallFailMessage=()=>{
    if(window.rimCallTurnState==='turn')return 'تعذّر إنشاء اتصال ثابت رغم وجود خادم TURN. جرّب شبكة أخرى (واي فاي بدل بيانات الجوال) وتأكد أن الطرف الآخر فتح التطبيق، ثم أعد المحاولة.';
    if(window.rimCallTurnState==='error')return 'تعذّر الوصول إلى خدمة المكالمات (TURN) الآن، فلا تنجح المكالمات بين الشبكات المختلفة. أعد المحاولة بعد قليل.';
    return 'تعذّر الاتصال المباشر بين الشبكتين لأن خادم TURN غير مفعّل في هذا المشروع. فعّله لتعمل المكالمات بين شبكات الجوال المختلفة.';
  };
  async function loadCallIceServers(){
    const stun=[
      {urls:'stun:stun.cloudflare.com:3478'},
      {urls:'stun:stun.l.google.com:19302'},
      {urls:'stun:stun1.l.google.com:19302'}
    ];
    window.rimCallTurnState='stun-only';
    try{
      const {data,error}=await sb.functions.invoke('rim-turn-credentials',{body:{}});
      if(error){
        window.rimCallTurnState='error';
        console.warn('[call] TURN credentials request failed; using STUN fallback',error?.message||error);
      }else if(data?.configured===true&&Array.isArray(data.iceServers)&&data.iceServers.length){
        window.rimCallTurnState='turn';
        return [...data.iceServers,...stun];
      }
    }catch(error){
      window.rimCallTurnState='error';
      console.warn('[call] TURN credentials unavailable; using STUN fallback',error?.message||error);
    }
    return stun;
  }
  window.rimLoadCallIceServersV130 = loadCallIceServers;
  function recordCallAudioSettings(stream, source){
    const track=stream?.getAudioTracks?.()[0];
    if(!track)return null;
    const settings=typeof track.getSettings==='function'?track.getSettings():{};
    const capabilities=typeof track.getCapabilities==='function'?track.getCapabilities():{};
    const snapshot={
      source:source||'call',
      echoCancellation:typeof settings.echoCancellation==='boolean'?settings.echoCancellation:null,
      noiseSuppression:typeof settings.noiseSuppression==='boolean'?settings.noiseSuppression:null,
      autoGainControl:typeof settings.autoGainControl==='boolean'?settings.autoGainControl:null,
      channelCount:settings.channelCount??null,
      echoCancellationSupported:Array.isArray(capabilities.echoCancellation)?capabilities.echoCancellation.slice():null
    };
    window.rimCallAudioProcessingV131=snapshot;
    console.info('[call] active microphone processing settings',snapshot);
    if(snapshot.echoCancellation===false)console.warn('[call] device/browser did not enable echo cancellation');
    return snapshot;
  }
  window.rimRecordCallAudioSettingsV131=recordCallAudioSettings;

  function callVideoConstraints(extra={}){
    return Object.assign({
      width:{ideal:640,max:960},
      height:{ideal:480,max:720},
      frameRate:{ideal:24,max:24}
    },extra||{});
  }
  window.rimCallVideoConstraintsV132=callVideoConstraints;

  async function configureCallSenders(pc,options={}){
    if(!pc?.getSenders)return;
    const maxBitrate=Math.max(120000,Math.min(900000,Number(options.videoMaxBitrate)||600000));
    const maxFramerate=Math.max(12,Math.min(30,Number(options.maxFramerate)||24));
    for(const sender of pc.getSenders()){
      if(sender.track?.kind!=='video')continue;
      try{
        const parameters=sender.getParameters();
        if(!Array.isArray(parameters.encodings)||!parameters.encodings.length)continue;
        parameters.degradationPreference='maintain-framerate';
        parameters.encodings=parameters.encodings.map(encoding=>Object.assign({},encoding,{
          maxBitrate,
          maxFramerate
        }));
        await sender.setParameters(parameters);
      }catch(error){
        console.warn('[call] video sender adaptation unavailable',error?.message||error);
      }
    }
  }
  window.rimConfigureCallSendersV132=configureCallSenders;

  async function readPeerConnectionQuality(pc){
    if(!pc?.getStats)return null;
    const stats=await pc.getStats();
    const records=Array.from(stats.values());
    const byId=new Map(records.map(item=>[item.id,item]));
    let pair=null;
    for(const item of records){
      if(item.type==='transport'&&item.selectedCandidatePairId) pair=byId.get(item.selectedCandidatePairId)||pair;
    }
    if(!pair)pair=records.find(item=>item.type==='candidate-pair'&&item.state==='succeeded'&&(item.selected||item.nominated))||null;
    const local=pair?.localCandidateId?byId.get(pair.localCandidateId):null;
    const remote=pair?.remoteCandidateId?byId.get(pair.remoteCandidateId):null;
    const inboundAudio=records.find(item=>item.type==='inbound-rtp'&&(item.kind==='audio'||item.mediaType==='audio'));
    const inboundVideo=records.find(item=>item.type==='inbound-rtp'&&(item.kind==='video'||item.mediaType==='video'));
    const outboundVideo=records.find(item=>item.type==='outbound-rtp'&&(item.kind==='video'||item.mediaType==='video'));
    const received=Math.max(0,Number(inboundAudio?.packetsReceived)||0);
    const lost=Math.max(0,Number(inboundAudio?.packetsLost)||0);
    return {
      rttMs:Number.isFinite(pair?.currentRoundTripTime)?Math.round(pair.currentRoundTripTime*1000):null,
      audioJitterMs:Number.isFinite(inboundAudio?.jitter)?Math.round(inboundAudio.jitter*1000):null,
      jitterBufferMs:inboundAudio?.jitterBufferEmittedCount>0&&Number.isFinite(inboundAudio.jitterBufferDelay)
        ?Math.round(inboundAudio.jitterBufferDelay/inboundAudio.jitterBufferEmittedCount*1000):null,
      audioPacketLossPct:(received+lost)>0?Math.round(lost/(received+lost)*1000)/10:null,
      videoFps:Number.isFinite(inboundVideo?.framesPerSecond)?Math.round(inboundVideo.framesPerSecond):(
        Number.isFinite(outboundVideo?.framesPerSecond)?Math.round(outboundVideo.framesPerSecond):null
      ),
      videoSize:inboundVideo?.frameWidth&&inboundVideo?.frameHeight?inboundVideo.frameWidth+'×'+inboundVideo.frameHeight:null,
      availableOutgoingKbps:Number.isFinite(pair?.availableOutgoingBitrate)?Math.round(pair.availableOutgoingBitrate/1000):null,
      selectedRoute:local?.candidateType&&remote?.candidateType?local.candidateType+' → '+remote.candidateType:null,
      iceState:pc.iceConnectionState||null,
      connectionState:pc.connectionState||null
    };
  }
  window.rimReadPeerConnectionQualityV132=readPeerConnectionQuality;

  let callQualityTimer=null;
  function stopCallQualityMonitor(){
    if(callQualityTimer){clearInterval(callQualityTimer);callQualityTimer=null;}
  }
  function startCallQualityMonitor(pc,mode){
    stopCallQualityMonitor();
    const panel=$('rimCallQualityV132');
    if(panel){panel.hidden=false;panel.style.display='block';}
    const sample=async()=>{
      if(callPC!==pc&&pc!==null)return;
      try{
        const quality=await readPeerConnectionQuality(pc);
        if(!quality)return;
        window.rimCallQualityV132=Object.assign({
          sampledAt:new Date().toISOString(),
          mode:mode||'direct',
          turnState:window.rimCallTurnState||'unknown'
        },quality);
        const n=$('rimCallQualityV132');
        if(n){
          const val=x=>x==null?'—':String(x);
          n.textContent='RTT '+val(quality.rttMs)+' ms · تقطّع '+val(quality.audioJitterMs)+' ms · فقد صوت '+val(quality.audioPacketLossPct)+'% · فيديو '+val(quality.videoFps)+' fps · ICE '+val(quality.selectedRoute);
        }
      }catch(error){console.warn('[call] quality stats sample failed',error?.message||error);}
    };
    void sample();
    callQualityTimer=setInterval(sample,5000);
  }
  window.rimStopCallQualityMonitorV132=stopCallQualityMonitor;

  async function setupPeerConnection(type){
    callDialog.dataset.mode=type;
    callDialog.dataset.callRole='outgoing';
    callDialog.dataset.remoteVideo=type==='video'?'waiting':'none';
    $('rimCallRemotePlaceholderV88').hidden=false;
    if(callPC){callPC.ontrack=null;callPC.onicecandidate=null;callPC.close();callPC=null;}
    if(callLocal){callLocal.getTracks().forEach(track=>track.stop());callLocal=null;}
    callPC=new RTCPeerConnection({
      iceServers:await loadCallIceServers(),
      iceCandidatePoolSize:2
    });
    callLocal=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true,channelCount:1},video:type==='video'?callVideoConstraints():false});
    recordCallAudioSettings(callLocal,'direct');
    if(!callLocal.getAudioTracks().length)throw new Error('لم يمنح المتصفح إذن الميكروفون');
    if(type==='video'&&!callLocal.getVideoTracks().length)throw new Error('لم يتم تشغيل الكاميرا');
    callRemote=new MediaStream();
    callLocal.getTracks().forEach(track=>callPC.addTrack(track,callLocal));
    await configureCallSenders(callPC,{videoMaxBitrate:600000,maxFramerate:24});
    callPC.ontrack=async event=>{
      const stream=event.streams?.[0];
      if(stream){
        callRemote=stream;
      }else if(!callRemote.getTracks().some(track=>track.id===event.track.id)){
        callRemote.addTrack(event.track);
      }
      if(type==='video'){
        const remoteVideo=$('rimRemoteVideoV50');
        remoteVideo.srcObject=callRemote;
        remoteVideo.muted=true;
        remoteVideo.hidden=false;
        try{await remoteVideo.play();}catch(error){console.warn('[call] remote video autoplay was blocked',error);}
        const remoteAudio=$('rimRemoteAudioV50');
        remoteAudio.srcObject=callRemote;
        remoteAudio.volume=0.9;
        remoteAudio.muted=callSpeakerMuted;
        try{await remoteAudio.play();}catch(error){callSpeakerMuted=true;remoteAudio.muted=true;updateCallMediaButtons();console.warn('[call] remote audio autoplay was blocked; waiting for speaker button',error);}
        if(callRemote.getVideoTracks().length||event.track.kind==='video'){
          callDialog.dataset.remoteVideo='connected';
          $('rimCallRemotePlaceholderV88').hidden=true;
          $('rimCallHintV88').textContent='تم استقبال الفيديو من الطرف الآخر.';
          const avatar=$('rimCallAvatarV70');if(avatar)avatar.hidden=true;
        }else{
          $('rimCallHintV88').textContent='تم ربط الصوت. ننتظر صورة الطرف الآخر…';
        }
      }else{
        $('rimCallHintV88').textContent='تم ربط مسار الصوت من الطرف الآخر.';
        const remoteAudio=$('rimRemoteAudioV50');
        remoteAudio.srcObject=callRemote;
        remoteAudio.volume=0.9;
        remoteAudio.muted=callSpeakerMuted;
        try{await remoteAudio.play();}catch(error){callSpeakerMuted=true;remoteAudio.muted=true;updateCallMediaButtons();console.warn('[call] remote audio autoplay was blocked; waiting for speaker button',error);}
      }
    };
    callPC.onicecandidate=event=>{
      if(event.candidate)void callSend('candidate',{candidate:event.candidate.toJSON()}).catch(error=>console.warn('[call] candidate send failed',error?.message||error));
    };
    callPC.onconnectionstatechange=()=>{
      if(!callPC)return;
      if(callPC.connectionState==='connecting'&&!callPC._rimConnectTimer){
        const watched=callPC;
        watched._rimConnectTimer=setTimeout(()=>{
          if(callPC===watched&&!['connected','closed','failed'].includes(watched.connectionState)){
            void closeCall(false,'failed',{keepOpen:true,title:'تعذّر الاتصال',message:window.rimCallFailMessage()});
          }
        },30000);
      }
      if(callPC.connectionState==='connected'&&callPC._rimConnectTimer){clearTimeout(callPC._rimConnectTimer);callPC._rimConnectTimer=null;}
      if(callPC.connectionState==='connected'){
        try{window.rimCallToneV131?.stop();}catch{}
        callState='connected';startCallDuration();callStatus('متصل');callButtons(false,false,true);
        if(callType==='audio'){
          $('rimCallRemotePlaceholderV88').hidden=false;
          $('rimCallRemotePlaceholderV88').querySelector('b').textContent='المكالمة الصوتية متصلة';
          $('rimCallRemotePlaceholderV88').querySelector('small').textContent='تم ربط الصوت بين الطرفين. يمكنك كتم الميكروفون أو الصوت.';
          $('rimCallHintV88').textContent='المكالمة الصوتية نشطة.';
        }
      }
      if(callPC.connectionState==='disconnected')callStatus('الاتصال غير مستقر، نحاول استعادته…');
      if(callPC.connectionState==='failed'){
        void closeCall(false,'failed',{keepOpen:true,title:'تعذّر الاتصال',message:window.rimCallFailMessage()});
      }
    };
    startCallQualityMonitor(callPC,'direct');
    const localVideo=$('rimLocalVideoV50');
    localVideo.srcObject=type==='video'?callLocal:null;
    localVideo.hidden=type!=='video';
    $('rimCallRemotePlaceholderV88').hidden=false;
    $('rimCallHintV88').textContent=type==='video'
      ?'هذه معاينتك المحلية. الطرف الآخر لا يراك حتى يرد وتكتمل وصلة الاتصال.'
      :'وضع الصوت لا يحتاج إلى كاميرا. سيبدأ الصوت عند اكتمال اتصال الطرفين.';
    $('rimRemoteVideoV50').srcObject=null;
    $('rimRemoteVideoV50').hidden=type!=='video';
    $('rimRemoteAudioV50').srcObject=null;
    $('rimRemoteAudioV50').hidden=type==='video';
    if(type==='video'){
      localVideo.muted=true;localVideo.playsInline=true;
      localVideo.autoplay=true;localVideo.hidden=false;
      try{await localVideo.play();}catch(error){console.warn('[call] local preview autoplay was blocked',error);}
    }
    callMicMuted=false;callCameraDisabled=false;callSpeakerMuted=false;
    updateCallMediaButtons();
  }
  async function applyQueuedIce(){
    if(!callPC?.remoteDescription)return;
    for(const candidate of callIceQueue.splice(0)){try{await callPC.addIceCandidate(candidate);}catch{}}
  }
  async function handleSignal({payload}={}){
    const p=payload||{};
    if(!user||p.to!==user.id||p.from===user.id||p.conversation_id!==callConversation)return;
    if(p.call_session_id&&callSessionId&&p.call_session_id!==callSessionId)return;
    if(p.kind==='ready'&&callState==='outgoing'&&p.from===callPeer){const resolve=peerReadyResolve;clearPeerWait();resolve?.();return;}
    if(p.kind==='offer'&&callState==='incoming'){
      callPendingOffer=p.offer;$('rimCallAcceptV50').disabled=false;callStatus('المكالمة جاهزة — اضغط قبول للاتصال');return;
    }
    if(p.kind==='answer'&&callPC&&callState==='outgoing'){
      try{window.rimCallToneV131?.stop();}catch{}
      await callPC.setRemoteDescription(p.answer);await applyQueuedIce();callState='connecting';callStatus('تم قبول المكالمة، جارٍ ربط الصوت والصورة…');callButtons(false,false,true);
    }else if(p.kind==='candidate'&&p.candidate){
      const c=new RTCIceCandidate(p.candidate);if(callPC?.remoteDescription)await callPC.addIceCandidate(c);else callIceQueue.push(c);
    }else if(p.kind==='reject'){
      await closeCall(false,'rejected',{keepOpen:true,title:'تم رفض المكالمة',message:'رفض الطرف الآخر المكالمة.'});
    }else if(p.kind==='busy'){
      await closeCall(false,'rejected',{keepOpen:true,title:'الطرف الآخر مشغول',message:'الطرف الآخر مشغول الآن.'});
    }else if(p.kind==='hangup'){
      await closeCall(false,'ended',{keepOpen:true,title:'انتهت المكالمة',message:'أنهى الطرف الآخر المكالمة.'});
    }
  }
  async function joinCallChannel(id){
    if(callReady&&callChannel&&callConversation===id)return true;
    if(callChannelPromise&&callChannelPromiseFor===id)return callChannelPromise;
    if(callChannelPromise){
      const previous=callChannel;
      if(callChannelPromiseCancel)callChannelPromiseCancel();
      callChannel=null;callReady=false;callChannelPromise=null;callChannelPromiseFor=null;callChannelPromiseCancel=null;
      if(previous)void sb.removeChannel(previous);
    }
    if(callChannel){const old=callChannel;callChannel=null;callReady=false;void sb.removeChannel(old);}
    callConversation=id;
    const channel=sb.channel('rim-call:'+id,{config:{private:true}}).on('broadcast',{event:'signal'},handleSignal);
    callChannel=channel;
    let resolveReady,rejectReady;
    const pending=new Promise((resolve,reject)=>{resolveReady=resolve;rejectReady=reject;});
    callChannelPromise=pending;callChannelPromiseFor=id;
    let settled=false;
    const timer=setTimeout(()=>{if(!settled){settled=true;callChannelPromiseCancel=null;rejectReady(new Error('انتهت مهلة تفعيل قناة المكالمة'));}},9000);
    const cancel=()=>{
      if(settled)return;
      settled=true;clearTimeout(timer);resolveReady(false);
    };
    callChannelPromiseCancel=cancel;
    channel.subscribe(status=>{
      if(callChannel!==channel||callConversation!==id)return;
      if(status==='SUBSCRIBED'&&!settled){settled=true;clearTimeout(timer);callReady=true;resolveReady(true);}
      else if(['CHANNEL_ERROR','TIMED_OUT','CLOSED'].includes(status)&&!settled){settled=true;clearTimeout(timer);rejectReady(new Error('تعذر تفعيل قناة المكالمة'));}
    });
    try{return await pending;}
    catch(error){
      if(callChannel===channel){callChannel=null;callReady=false;void sb.removeChannel(channel);}
      throw error;
    }finally{
      if(callChannelPromise===pending){callChannelPromise=null;callChannelPromiseFor=null;callChannelPromiseCancel=null;}
    }
  }
  async function startCall(type){
    try{window.rimCallToneV131?.unlock();}catch{}
    if(!user||!activeConversation){say('افتح محادثة أولاً');return;}
    if(activeIsGroup){if(typeof window.rimStartGroupCallV130==='function'){await window.rimStartGroupCallV130(type);return;}showCallNotice('المكالمات الجماعية غير جاهزة','أعد تحميل اطلعلي ثم حاول مرة أخرى.');return;}
    if(!navigator.mediaDevices?.getUserMedia||!window.RTCPeerConnection){
      showCallNotice('المكالمات غير مدعومة','هذا المتصفح لا يتيح الوصول إلى الميكروفون أو WebRTC. افتح التطبيق في متصفح حديث وعلى اتصال آمن.');
      return;
    }
    if(callState!=='idle'){say('هناك مكالمة نشطة بالفعل');return;}
    const attempt=++callAttemptSeq,requestedConversation=activeConversation;
    callConversation=requestedConversation;callType=type;callState='outgoing';callStartedAt=0;callSessionId=null;
    callDialog.dataset.mode=type;
    callDialog.dataset.remoteVideo=type==='video'?'waiting':'none';
    $('rimCallTitleV50').textContent=type==='video'?'مكالمة فيديو صادرة':'مكالمة صوتية صادرة';
    $('rimCallModeV88').textContent=type==='video'?'فيديو · الكاميرا والميكروفون':'صوت · الميكروفون';
    $('rimCallHintV88').textContent=type==='video'?'جهّزنا عرض الكاميرا لك. لن تظهر صورة الطرف الآخر إلا بعد أن يرد.':'المكالمة صوتية. لن تعمل الكاميرا في هذا الوضع.';
    $('rimCallRemotePlaceholderV88').hidden=false;
    $('rimCallHangupV50').textContent='إنهاء المكالمة';$('rimCallHangupV50').disabled=false;
    $('rimCallAvatarV70').textContent=(peerTitle().trim().slice(0,1)||'ر');$('rimCallAvatarV70').hidden=false;
    $('rimLocalVideoV50').hidden=type!=='video';$('rimRemoteVideoV50').hidden=type!=='video';$('rimRemoteAudioV50').hidden=type==='video';
    callStatus(type==='video'?'جارٍ طلب إذن الكاميرا والميكروفون…':'جارٍ طلب إذن الميكروفون…');
    callButtons(false,false,true);
    if(!callDialog.open)callDialog.showModal();
    try{callDialog.focus({preventScroll:true});}catch{}
    try{
      // Prepare local media immediately while the original button gesture is active.
      // This makes the caller's camera preview visible during ringing, not after answer.
      await setupPeerConnection(type);
      if(attempt!==callAttemptSeq||callState!=='outgoing')return;
      callButtons(false,false,true);
      callStatus(type==='video'?'الكاميرا جاهزة · جارٍ الاتصال بالطرف الآخر…':'الميكروفون جاهز · جارٍ الاتصال بالطرف الآخر…');

      const member=await activePeer();
      if(attempt!==callAttemptSeq||callState!=='outgoing')return;
      if(member.error||!member.data?.user_id)throw new Error('تعذر تحديد الطرف الآخر');
      callPeer=member.data.user_id;
      const joined=await joinCallChannel(requestedConversation);
      if(!joined||attempt!==callAttemptSeq||callState!=='outgoing')throw new Error('تعذر تفعيل قناة الاتصال');

      // Subscribe to "ready" before creating the session, so a fast answer
      // cannot race ahead of the waiting promise.
      const ready=waitForCallPeer(35000);
      const created=await sb.from('call_sessions').insert({
        conversation_id:requestedConversation,caller_id:user.id,callee_id:callPeer,call_type:type,status:'ringing'
      }).select('id').single();
      if(created.error||!created.data?.id)throw new Error(created.error?.message||'تعذر إنشاء جلسة المكالمة');
      if(attempt!==callAttemptSeq||callState!=='outgoing'){
        await finalizeIncomingCall(created.data.id,'missed');return;
      }
      callSessionId=created.data.id;
      callTimer=setTimeout(()=>{
        if(callState==='outgoing')void closeCall(true,'missed',{
          keepOpen:true,title:'لم يتم الرد',message:'لم يرد الطرف الآخر على المكالمة.'
        });
      },35000);
      callStatus(type==='video'?'يرن · معاينة الكاميرا ظاهرة لك فقط حتى يرد الطرف الآخر':'يرن · الميكروفون جاهز حتى يرد الطرف الآخر');
      try{window.rimCallToneV131?.start('outgoing');}catch{}
      await ready;
      if(attempt!==callAttemptSeq||callState!=='outgoing')return;
      callStatus('يرن · تم إشعار الطرف الآخر، ننتظر قبوله…');
      const offer=await callPC.createOffer();
      await callPC.setLocalDescription(offer);
      await callSend('offer',{media:type,offer:callPC.localDescription});
      callStatus('تم إرسال العرض · جارٍ ربط الطرفين…');
    }catch(error){
      if(attempt!==callAttemptSeq)return;
      const raw=error?.message||'';
      const detail=/permission denied|notallowederror|permissiondismissed/i.test(raw)?'لم تسمح أذونات المتصفح باستخدام '+(type==='video'?'الكاميرا والميكروفون':'الميكروفون')+'. افتح إعدادات الموقع واسمح بالوصول ثم أعد المحاولة.':(raw||'تحقق من الاتصال والأذونات');
      console.error('[call] start failed',error);
      await closeCall(false,'failed',{
        keepOpen:true,title:'تعذّر بدء المكالمة',message:'لم نتمكن من بدء الاتصال: '+detail
      });
    }
  }
  async function acceptCall(){
    if(callState!=='incoming'||!callPendingOffer)return;
    try{window.rimCallToneV131?.stop();}catch{}
    if(callTimer){clearTimeout(callTimer);callTimer=null;}
    try{
      const updated=await sb.from('call_sessions').update({status:'accepted',answered_at:new Date().toISOString()}).eq('id',callSessionId);
      if(updated.error)throw new Error(updated.error.message);
      callDialog.dataset.callRole='active';
      await setupPeerConnection(callType);callButtons(false,false,true);await callPC.setRemoteDescription(callPendingOffer);await applyQueuedIce();
      const answer=await callPC.createAnswer();await callPC.setLocalDescription(answer);await callSend('answer',{answer:callPC.localDescription});
      callState='connecting';callStatus('تم قبول المكالمة، جارٍ ربط الصوت والصورة…');callButtons(false,false,true);
    }catch(error){
      const raw=error?.message||'';
      const detail=/permission denied|notallowederror|permissiondismissed/i.test(raw)?'لم تسمح أذونات المتصفح باستخدام '+(callType==='video'?'الكاميرا والميكروفون':'الميكروفون')+'. افتح إعدادات الموقع واسمح بالوصول ثم أعد المحاولة.':(raw||'تحقق من إذن الميكروفون والكاميرا');
      console.error('[call] accept failed',error);
      await closeCall(false,'failed',{keepOpen:true,title:'تعذّر قبول المكالمة',message:'تعذّر تشغيل الميكروفون أو الكاميرا: '+detail});
    }
  }
  window.rimStartCallV86 = (kind) => startCall(kind);
  function addToolbarControl(id,label,title,afterId){
    if($(id))return $(id);
    const btn=document.createElement('button');btn.type='button';btn.id=id;btn.className='ghost rim-chat-action-btn-v50';btn.textContent=label;btn.title=title;
    const tools=document.querySelector('#messages .rim-chat-tools'),after=$(afterId);
    if(after?.parentElement===tools)after.insertAdjacentElement('afterend',btn);else tools?.append(btn);
    return btn;
  }
  function installControls(){
    const tools=document.querySelector('#messages .rim-chat-tools');if(!tools)return;
    addToolbarControl('rimCallAudioV50','📞','مكالمة صوتية','chatPrivacy');
    addToolbarControl('rimCallVideoV50','🎥','مكالمة فيديو','rimCallAudioV50');
    addToolbarControl('rimChatMoreV50','⋯','إبلاغ أو حظر','rimCallVideoV50');
    /* v70: leave attachment preview and send status in the message flow, not the header toolbar. */
    const composer=document.querySelector('#messages .rim-composer');
    if(composer&&!$('rimStickerBtnV50')){
      const sticker=document.createElement('button');sticker.type='button';sticker.id='rimStickerBtnV50';sticker.className='ghost rim-composer-action-v50';sticker.textContent='😊';sticker.title='إرسال ملصق';
      const gif=document.createElement('button');gif.type='button';gif.id='rimGifBtnV50';gif.className='ghost rim-composer-action-v50';gif.textContent='GIF';gif.title='إرسال ملف GIF';
      $('sendMessage')?.insertAdjacentElement('beforebegin',sticker);$('sendMessage')?.insertAdjacentElement('beforebegin',gif);
    }
    if($('chatPrivacy'))$('chatPrivacy').textContent='الإعدادات';
    if($('rimChatPrivacyTitle'))$('rimChatPrivacyTitle').textContent='إعدادات النشاط والخصوصية';
    const globalLabel=document.querySelector('.rim-privacy-option input#rimShowActivity + span');if(globalLabel)globalLabel.textContent='إظهار حالة الاتصال وآخر ظهور (عام لكل الحساب)';
  }
  function peerTitle(){return $('chatName')?.textContent||'هذا الحساب';}
  async function reportUser(){
    if(!user||!activeConversation||activeIsGroup){say('الإبلاغ عن الحساب متاح في المحادثات الفردية');return;}
    const member=await activePeer();if(member.error||!member.data?.user_id){say('تعذر تحديد الحساب');return;}
    const result=await sb.from('reports').insert({reporter_id:user.id,target_type:'profile',target_id:member.data.user_id,reason:$('rimReportReasonV50').value});
    if(result.error){say('تعذر إرسال البلاغ: '+result.error.message);return;}
    actions.close();say('تم استلام البلاغ للمراجعة.');
  }
  async function blockUser(){
    if(!user||!activeConversation||activeIsGroup){say('الحظر متاح في المحادثات الفردية');return;}
    const member=await activePeer();if(member.error||!member.data?.user_id){say('تعذر تحديد الحساب');return;}
    if(!(window.rimConfirm?await window.rimConfirm('هل تريد حظر '+peerTitle()+'؟ لن تتمكن من إرسال رسائل مباشرة إليه.','حظر'):window.confirm('هل تريد حظر '+peerTitle()+'؟ لن تتمكن من إرسال رسائل مباشرة إليه.')))return;
    const result=await sb.from('user_blocks').insert({blocker_id:user.id,blocked_id:member.data.user_id});
    if(result.error&&result.error.code!=='23505'){say('تعذر حظر الحساب: '+result.error.message);return;}
    actions.close();say('تم حظر الحساب.');$('backChats')?.click();
  }
  async function sendSticker(sticker){
    if(!user||!activeConversation)return;
    const result=await sb.from('messages').insert({conversation_id:activeConversation,sender_id:user.id,body:'__rim_sticker__:'+sticker,attachment_path:null,attachment_type:null});
    if(result.error){say('تعذر إرسال الملصق');return;}
    stickerTray.hidden=true;await loadMessages();void loadChats();
  }
  window.rimSendStickerV86 = (sticker) => sendSticker(sticker);
  const previousLoadMessages=loadMessages;
  loadMessages=async function(...args){
    const result=await previousLoadMessages.apply(this,args);
    document.querySelectorAll('#chatBody .rim-message-copy').forEach(node=>{
      if(node.textContent.startsWith('__rim_sticker__:')){node.textContent=node.textContent.slice('__rim_sticker__:'.length);node.classList.add('rim-sticker-message-v50');node.closest('.bubble')?.classList.add('rim-sticker-bubble-v50');}
    });
    return result;
  };

  installControls();
  $('rimCallAudioV50')?.addEventListener('click',()=>void startCall('audio'));
  $('rimCallVideoV50')?.addEventListener('click',()=>void startCall('video'));
  $('rimChatMoreV50')?.setAttribute('aria-label','المزيد من خيارات المحادثة');
  // Use the browser's native modal top-layer. A handmade backdrop had
  // competing click handlers and could intercept taps without dismissing it.
  const closeMoreActions=()=>{
    try{if(actions.open)actions.close('dismiss');}
    catch(error){console.warn('[chat] dialog close fallback',error);actions.removeAttribute('open');}
    document.body.style.removeProperty('overflow');
  };
  const syncChatActionsForConversation=()=>{
    const group=!!activeIsGroup;
    const members=$('rimOpenMembersFromActionsV66');
    const profile=$('rimOpenProfileFromActionsV89');
    const report=$('rimReportUserV50');
    const block=$('rimBlockUserV50');
    const setVisible=(button,visible)=>{
      if(!button)return;
      button.hidden=!visible;
      button.setAttribute('aria-hidden',String(!visible));
      if(visible)button.style.removeProperty('display');
      else button.style.setProperty('display','none','important');
    };
    setVisible(members,group);
    if(members&&group)members.textContent='الأعضاء ومعلومات المجموعة';
    setVisible(profile,!group);
    setVisible(report,!group);
    setVisible(block,!group);
    actions.dataset.conversationType=group?'group':'direct';
  };
  const openMoreActions=()=>{
    if(actions.open){showActionsMenu();return}
    showActionsMenu();
    try{actions.showModal();}
    catch(error){
      console.error('[chat] could not open actions',error);
      say('تعذر فتح خيارات المحادثة. أعد تحميل الصفحة ثم جرّب مجدداً.');
    }
  };
  window.rimOpenMoreActionsV86=openMoreActions;
  window.rimCloseMoreActionsV88=closeMoreActions;
  actions.addEventListener('close',()=>{
    actions.removeAttribute('open');
    document.body.style.removeProperty('overflow');
  });
  $('rimCloseActionsV50')?.addEventListener('click',closeMoreActions);
  $('rimCloseActionsSecondaryV50')?.addEventListener('click',closeMoreActions);
  document.addEventListener('keydown',event=>{
    if(event.key==='Escape'&&actions.open)closeMoreActions();
  },true);
  $('rimSearchChatV89')?.addEventListener('click',()=>{actions.close();if(window.rimOpenChatSearch){window.rimOpenChatSearch();return}const query=window.prompt('ابحث في الرسائل الظاهرة في هذه المحادثة');if(query===null)return;const term=query.trim().toLocaleLowerCase('ar');if(!term)return;const bubbles=[...document.querySelectorAll('#chatBody .bubble[data-message-id]')];const matches=bubbles.filter(b=>b.textContent.toLocaleLowerCase('ar').includes(term));bubbles.forEach(b=>b.classList.remove('rim-search-hit-v89'));if(!matches.length){say('لم نعثر على تطابق ضمن الرسائل المحمّلة حالياً');return;}matches[0].classList.add('rim-search-hit-v89');matches[0].scrollIntoView({behavior:'smooth',block:'center'});say('عُثر على '+matches.length+' نتيجة ضمن الرسائل المحمّلة');});
  $('rimOpenProfileFromActionsV89')?.addEventListener('click',()=>{actions.close();if(activeIsGroup){say('هذه محادثة جماعية؛ استخدم خيار الأعضاء لعرض المشاركين');return;}const profile=$('rimChatProfile');if(profile&&!profile.hidden)profile.click();else say('الملف الشخصي غير متاح لهذا الحساب حالياً');});
  $('rimOpenSettingsFromActionsV66')?.addEventListener('click',()=>{actions.close();void rimV49OpenSettings();});
  openGroupInfoPage=async()=>{
    const conversationId=activeConversation||window.rimActiveConversationId;
    if(!user||!conversationId){say('افتح مجموعة محادثة أولاً.');return false}
    if(!actions.open)openMoreActions();
    actionMenuNodes.forEach(node=>{node.hidden=true;node.setAttribute('aria-hidden','true')});
    groupInfoPage.hidden=false;
    actions.dataset.page='group-info';
    groupInfoPage.replaceChildren();
    const head=document.createElement('div');head.className='rim-group-info-head-v139';
    const back=document.createElement('button');back.type='button';back.className='rim-group-info-back-v139';back.textContent='‹ خيارات المحادثة';
    back.addEventListener('click',showActionsMenu);
    head.append(back);
    const title=document.createElement('b');title.textContent='معلومات وأعضاء المجموعة';head.append(title);
    groupInfoPage.append(head);
    const summary=document.createElement('div');summary.className='rim-group-info-summary-v139';
    summary.textContent='جارٍ تحميل معلومات المجموعة...';groupInfoPage.append(summary);
    const content=document.createElement('div');content.className='rim-group-info-body-v139';
    content.append(Object.assign(document.createElement('div'),{className:'empty',textContent:'جارٍ تحميل الأعضاء...'}));
    groupInfoPage.append(content);
    const feedback=document.createElement('p');feedback.className='rim-group-info-status-v139';feedback.setAttribute('role','status');feedback.setAttribute('aria-live','polite');groupInfoPage.append(feedback);
    const conversationResult=await sb.from('conversations').select('id,title,is_group,group_id,created_by,created_at,avatar_path').eq('id',conversationId).maybeSingle();
    if(conversationResult.error||!conversationResult.data){
      summary.textContent='تعذر تحميل معلومات المجموعة.';
      content.replaceChildren(Object.assign(document.createElement('div'),{className:'empty',textContent:conversationResult.error?.message||'المحادثة غير متاحة.'}));
      return false;
    }
    const conversation=conversationResult.data;
    if(!conversation.is_group&&!conversation.group_id){
      summary.textContent='هذه محادثة ثنائية وليست مجموعة.';
      content.replaceChildren(Object.assign(document.createElement('div'),{className:'empty',textContent:'افتح محادثة جماعية لعرض قائمة الأعضاء.'}));
      return false;
    }
    const renderPeople=(rows,linkedCommunity)=>{
      content.replaceChildren();
      const heading=document.createElement('div');heading.className='rim-group-info-section-title-v139';
      heading.append(Object.assign(document.createElement('b'),{textContent:'الأعضاء'}));
      heading.append(Object.assign(document.createElement('span'),{textContent:rows.length.toLocaleString('ar-MR')}));
      content.append(heading);
      if(!rows.length){content.append(Object.assign(document.createElement('div'),{className:'empty',textContent:'لا يوجد أعضاء لعرضهم.'}));return}
      rows.forEach(member=>{
        const profile=Array.isArray(member.profiles)?member.profiles[0]:member.profiles||{};
        const row=document.createElement('div');row.className='rim-group-info-member-v139';
        const avatar=document.createElement('div');avatar.className='avatar';
        paintAvatar(avatar,profile.avatar_path,profile.display_name||'ر');
        const copy=document.createElement('div');copy.className='rim-person-info';
        const name=document.createElement('b');name.textContent=profile.display_name||'عضو اطلعلي';
        const role=document.createElement('small');
        role.textContent=linkedCommunity?(({owner:'منشئ المجتمع',admin:'مسؤول',moderator:'مشرف',member:'عضو'}[member.role])||'عضو'):(member.user_id===conversation.created_by?'منشئ المجموعة':member.user_id===user.id?'أنت':'عضو');
        if(profile.city)role.textContent+=' · '+profile.city;
        copy.append(name,role);row.append(avatar,copy);content.append(row);
         if(conversation.group_id){
      const [groupResult,communityMembersResult,chatMembersResult]=await Promise.all([
        sb.from('groups').select('id,name,description,city,category,group_kind,visibility,created_by,avatar_path,cover_path').eq('id',conversation.group_id).maybeSingle(),
        sb.from('group_members').select('user_id,role,joined_at,profiles(display_name,city,avatar_path)').eq('group_id',conversation.group_id).order('joined_at',{ascending:true}).limit(500),
        sb.from('conversation_members').select('user_id,joined_at,profiles(display_name,city,avatar_path)').eq('conversation_id',conversationId).order('joined_at',{ascending:true})
      ]);
      if(groupResult.error||!groupResult.data){
        summary.textContent='تعذر تحميل بيانات المجموعة المرتبطة بهذه المحادثة.';
        content.replaceChildren(Object.assign(document.createElement('div'),{className:'empty',textContent:groupResult.error?.message||'المجموعة غير متاحة.'}));
        return false;
      }
      const group=groupResult.data,isCommunity=group.group_kind==='community';
      if(isCommunity&&communityMembersResult.error){
        summary.textContent=group.name;
        content.replaceChildren(Object.assign(document.createElement('div'),{className:'empty',textContent:'تعذر تحميل أعضاء المجتمع: '+communityMembersResult.error.message}));
        return false;
      }
      if(!isCommunity&&chatMembersResult.error){
        summary.textContent=group.name;
        content.replaceChildren(Object.assign(document.createElement('div'),{className:'empty',textContent:'تعذر تحميل أعضاء مجموعة المحادثة: '+chatMembersResult.error.message}));
        return false;
      }
      const rows=isCommunity?(communityMembersResult.data||[]):(chatMembersResult.data||[]);
      summary.replaceChildren();
      if(isCommunity){
        await appendSignedImage(summary,'rim-group-media',group.avatar_path,'صورة '+group.name,(group.name||'م').slice(0,1));
      }else{
        await appendSignedImage(
          summary,
          conversation.avatar_path?'rim-chat':'rim-group-media',
          conversation.avatar_path||group.avatar_path,
          'صورة مجموعة '+group.name,
          (group.name||'م').slice(0,1)
        );
      }
      summary.append(
        Object.assign(document.createElement('b'),{textContent:group.name}),
        Object.assign(document.createElement('p'),{textContent:group.description||(isCommunity?'مجتمع منشورات ومحادثات للأعضاء.':'مجموعة دردشة خاصة.')}),
        Object.assign(document.createElement('small'),{textContent:[isCommunity?(group.visibility==='private'?'مجتمع خاص':'مجتمع عام'):'مجموعة محادثة خاصة',group.city||'موريتانيا',rows.length.toLocaleString('ar-MR')+' أعضاء'].join(' · ')})
      );
      renderPeople(rows,isCommunity);
      if(isCommunity){
        const openCommunity=document.createElement('button');openCommunity.type='button';openCommunity.className='primary rim-group-info-primary-v139';openCommunity.textContent='إدارة المجتمع والأعضاء';
        openCommunity.addEventListener('click',()=>{closeMoreActions();void window.rimOpenGroupHubV99?.(group.id,'about')});
        content.append(openCommunity);
        if(group.created_by===user.id){
          const changeCommunityAvatar=document.createElement('button');changeCommunityAvatar.type='button';changeCommunityAvatar.className='ghost rim-group-info-primary-v139';changeCommunityAvatar.textContent='تغيير صورة المجتمع';
          changeCommunityAvatar.addEventListener('click',()=>window.rimPickGroupMedia?.(group.id,'avatar'));
          const changeCommunityCover=document.createElement('button');changeCommunityCover.type='button';changeCommunityCover.className='ghost rim-group-info-primary-v139';changeCommunityCover.textContent='تغيير غلاف المجتمع';
          changeCommunityCover.addEventListener('click',()=>window.rimPickGroupMedia?.(group.id,'cover'));
          content.append(changeCommunityAvatar,changeCommunityCover);
        }
      }else if(conversation.created_by===user.id){
        const changeChatAvatar=document.createElement('button');changeChatAvatar.type='button';changeChatAvatar.className='primary rim-group-info-primary-v139';changeChatAvatar.textContent='تغيير صورة المجموعة';
        changeChatAvatar.addEventListener('click',()=>window.rimPickConversationAvatar?.(conversationId));
        content.append(changeChatAvatar);
      }
      return true;
    }
true;
    }
    const membersResult=await sb.from('conversation_members').select('user_id,joined_at,profiles(display_name,city,avatar_path)').eq('conversation_id',conversationId).order('joined_at',{ascending:true});
    if(membersResult.error){
      summary.textContent=conversation.title||'مجموعة محادثة';
      content.replaceChildren(Object.assign(document.createElement('div'),{className:'empty',textContent:'تعذر تحميل أعضاء المجموعة: '+membersResult.error.message}));
      return false;
    }
    let rows=membersResult.data||[];
    const owner=rows.find(row=>row.user_id===conversation.created_by);
    const ownerProfile=owner?.profiles||{};
    summary.replaceChildren();
    await appendSignedImage(summary,'rim-chat',conversation.avatar_path,'صورة مجموعة '+(conversation.title||activeTitle||''),(conversation.title||activeTitle||'م').slice(0,1));
    summary.append(
      Object.assign(document.createElement('b'),{textContent:conversation.title||activeTitle||'مجموعة محادثة'}),
      Object.assign(document.createElement('p'),{textContent:'مجموعة دردشة خاصة. يمكنك رؤية الأعضاء وإضافة أصدقائك المقبولين من هنا.'}),
      Object.assign(document.createElement('small'),{textContent:rows.length.toLocaleString('ar-MR')+' أعضاء · '+(ownerProfile.display_name||'منشئ المجموعة')+' · مجموعة خاصة'})
    );
    renderPeople(rows,false);
    if(conversation.created_by===user.id){
      const changeAvatar=document.createElement('button');changeAvatar.type='button';changeAvatar.className='primary rim-group-info-primary-v139';changeAvatar.textContent='تغيير صورة المجموعة';
      changeAvatar.addEventListener('click',()=>window.rimPickConversationAvatar?.(conversationId));
      content.append(changeAvatar);
      const add=document.createElement('button');add.type='button';add.className='ghost rim-group-info-primary-v139';add.textContent='＋ إضافة أعضاء';
      add.addEventListener('click',async()=>{
        feedback.textContent='جارٍ تحميل الأصدقاء...';
        add.disabled=true;
        const friends=window.rimGetFriends?.()||[];
        const acceptedValue=window.rimGetAcceptedFriends?.();
        const accepted=acceptedValue instanceof Set?acceptedValue:new Set(acceptedValue||[]);
        const current=new Set(rows.map(row=>row.user_id));
        const blockResult=await sb.from('user_blocks').select('blocker_id,blocked_id').or('blocker_id.eq.'+user.id+',blocked_id.eq.'+user.id);
        if(blockResult.error){feedback.textContent='تعذر التحقق من إعدادات الحظر: '+blockResult.error.message;add.disabled=false;return}
        const blocked=new Set((blockResult.data||[]).flatMap(row=>[row.blocker_id,row.blocked_id]));
        const choices=friends.filter(person=>person?.id&&person.id!==user.id&&accepted.has(person.id)&&!current.has(person.id)&&!blocked.has(person.id));
        const picker=document.createElement('div');picker.className='rim-group-inline-picker-v139';
        const search=document.createElement('input');search.type='search';search.placeholder='ابحث عن صديق لإضافته...';search.setAttribute('aria-label','ابحث عن صديق');
        const list=document.createElement('div');list.className='rim-group-inline-picker-list-v139';
        const confirm=document.createElement('button');confirm.type='button';confirm.className='primary';confirm.textContent='إضافة المحددين';
        const cancel=document.createElement('button');cancel.type='button';cancel.className='ghost';cancel.textContent='إلغاء';
        const selected=()=>Array.from(list.querySelectorAll('input[type="checkbox"]:checked')).map(node=>node.value);
        if(!choices.length)list.append(Object.assign(document.createElement('div'),{className:'empty',textContent:'لا يوجد أصدقاء مقبولون جدد يمكن إضافتهم.'}));
        choices.forEach(person=>{
          const label=document.createElement('label');label.className='rim-group-inline-choice-v139';label.dataset.search=((person.display_name||'')+' '+(person.city||'')).toLocaleLowerCase('ar');
          const check=document.createElement('input');check.type='checkbox';check.value=person.id;
          const copy=document.createElement('span');copy.append(Object.assign(document.createElement('b'),{textContent:person.display_name||'عضو اطلعلي'}),Object.assign(document.createElement('small'),{textContent:person.city||'موريتانيا'}));
          label.append(check,copy);list.append(label);
        });
        search.addEventListener('input',()=>{const q=search.value.trim().toLocaleLowerCase('ar');list.querySelectorAll('.rim-group-inline-choice-v139').forEach(row=>row.hidden=!!q&&!row.dataset.search.includes(q))});
        confirm.addEventListener('click',async()=>{
          const ids=selected();
          if(!ids.length){feedback.textContent='اختر عضواً واحداً على الأقل.';return}
          confirm.disabled=true;cancel.disabled=true;feedback.textContent='جارٍ إضافة الأعضاء...';
          const inserted=await sb.from('conversation_members').insert(ids.map(user_id=>({conversation_id:conversationId,user_id})));
          confirm.disabled=false;cancel.disabled=false;
          if(inserted.error){feedback.textContent='تعذرت إضافة الأعضاء: '+inserted.error.message;return}
          toast('أُضيف '+ids.length.toLocaleString('ar-MR')+' من الأعضاء إلى المجموعة');
          if(typeof loadChats==='function')await loadChats();
          await openGroupInfoPage();
        });
        cancel.addEventListener('click',()=>{picker.remove();add.disabled=false;feedback.textContent=''});
        picker.append(search,list,confirm,cancel);
        add.after(picker);feedback.textContent='اختر الأصدقاء المقبولين الذين تريد إضافتهم.';
        add.disabled=false;search.focus({preventScroll:true});
      });
      content.append(add);
    }else{
      const leave=document.createElement('button');
      leave.type='button';leave.className='danger rim-group-info-primary-v139';leave.textContent='مغادرة المجموعة';
      leave.addEventListener('click',async()=>{
        if(typeof window.rimConfirm!=='function'){feedback.textContent='تعذر فتح نافذة التأكيد. أعد تحميل الصفحة وحاول مجدداً.';return}
        const confirmed=await window.rimConfirm('هل تريد مغادرة هذه المجموعة؟ لن تظهر محادثاتها في قائمتك بعد ذلك.','مغادرة المجموعة');
        if(!confirmed)return;
        leave.disabled=true;feedback.textContent='جارٍ مغادرة المجموعة...';
        const result=await sb.from('conversation_members').delete().eq('conversation_id',conversationId).eq('user_id',user.id);
        leave.disabled=false;
        if(result.error){feedback.textContent='تعذر مغادرة المجموعة: '+result.error.message;return}
        closeMoreActions();
        activeConversation=null;activeIsGroup=false;activeGroupId=null;activeTitle='';
        window.rimActiveConversationId=null;window.rimActiveConversationIsGroup=false;window.rimActiveConversationGroupId=null;
        $('chatView').hidden=true;$('chatList').hidden=false;
        const layout=document.querySelector('#messages .rim-chat-layout');if(layout)layout.dataset.chatOpen='0';
        if(typeof loadChats==='function')await loadChats();
        toast('غادرت المجموعة');
      });
      content.append(leave);
    }
    return true;
  };
  window.rimOpenChatGroupDetailsV139=()=>{
    if(!actions.open)openMoreActions();
    return openGroupInfoPage();
  };
  actions.dataset.page='menu';
  $('rimReportUserV50')?.addEventListener('click',()=>void reportUser());
  $('rimBlockUserV50')?.addEventListener('click',()=>void blockUser());
  $('rimCallAcceptV50').addEventListener('click',()=>void acceptCall());
  let rimRejectPointerHandledAt=0;
  const rejectIncomingCallImmediately=()=>{
    if(callState!=='incoming')return;
    const channel=callChannel,peer=callPeer,conversation=callConversation,session=callSessionId;
    let rejectSignalPromise=Promise.resolve();
    if(channel&&peer&&callReady){
      try{
        rejectSignalPromise=Promise.resolve(channel.send({type:'broadcast',event:'signal',payload:{kind:'reject',from:user.id,to:peer,conversation_id:conversation,call_session_id:session}}))
          .catch(error=>console.warn('[call] reject signal failed',error));
      }catch(error){console.warn('[call] reject signal failed',error);}
    }
    rimRejectPointerHandledAt=Date.now();
    void closeCall(false,'rejected',{signalPromise:rejectSignalPromise});
  };
  $('rimCallRejectV50').addEventListener('pointerdown',event=>{
    if(event.pointerType==='mouse'&&event.button!==0)return;
    event.preventDefault();event.stopImmediatePropagation();
    rejectIncomingCallImmediately();
  });
  $('rimCallRejectV50').addEventListener('click',event=>{
    if(Date.now()-rimRejectPointerHandledAt<1000){event.preventDefault();event.stopImmediatePropagation();}
    else rejectIncomingCallImmediately();
  });
  let rimHangupPointerHandledAt=0;
  $('rimCallHangupV50').addEventListener('pointerdown',event=>{
    if(event.pointerType==='mouse'&&event.button!==0)return;
    if(callState==='idle'&&!callDialog.open)return;
    event.preventDefault();event.stopImmediatePropagation();
    rimHangupPointerHandledAt=Date.now();
    void closeCall(true,'ended');
  });
  $('rimCallHangupV50').addEventListener('click',event=>{
    if(Date.now()-rimHangupPointerHandledAt<1000){
      event.preventDefault();event.stopImmediatePropagation();return;
    }
    void closeCall(true,'ended');
  });
  $('rimCallMuteV66').addEventListener('click',()=>{callMicMuted=!callMicMuted;(callLocal?.getAudioTracks()||[]).forEach(t=>t.enabled=!callMicMuted);updateCallMediaButtons();});
  $('rimCallCameraV66').addEventListener('click',()=>{callCameraDisabled=!callCameraDisabled;(callLocal?.getVideoTracks()||[]).forEach(t=>t.enabled=!callCameraDisabled);updateCallMediaButtons();});
  $('rimCallSpeakerV66').addEventListener('click',()=>{callSpeakerMuted=!callSpeakerMuted;const remoteVideo=$('rimRemoteVideoV50'),remoteAudio=$('rimRemoteAudioV50');if(remoteVideo)remoteVideo.muted=true;if(remoteAudio){remoteAudio.muted=callSpeakerMuted;if(!callSpeakerMuted)void remoteAudio.play().catch(error=>console.warn('[call] remote audio playback is still blocked',error));}updateCallMediaButtons();});
  let callCameraSwitching=false;
  async function rimSwitchCameraV90(){
    if(callType!=='video'||!callLocal||!callPC||callCameraSwitching)return;
    const oldTrack=callLocal.getVideoTracks()[0];
    if(!oldTrack)return;
    const sender=callPC.getSenders().find(item=>item.track?.kind==='video');
    if(!sender){say('مسار الفيديو غير جاهز بعد');return;}
    callCameraSwitching=true;
    const button=$('rimCallFlipV88');if(button)button.disabled=true;
    const settings=oldTrack.getSettings?.()||{};
    const allDevices=await (navigator.mediaDevices.enumerateDevices?.()||Promise.resolve([])).catch(()=>[]);
    const cameras=allDevices.filter(device=>device.kind==='videoinput');
    const currentDevice=cameras.find(device=>device.deviceId===settings.deviceId);
    const currentLabel=currentDevice?.label||'';
    const currentFacing=settings.facingMode||
      (/front|user|selfie|أمامي/i.test(currentLabel)?'user':
       /back|rear|environment|خلف/i.test(currentLabel)?'environment':'user');
    const nextFacing=currentFacing==='environment'?'user':'environment';
    const targetPattern=nextFacing==='environment'?/(back|rear|environment|خلف)/i:/(front|user|selfie|أمام)/i;
    const otherCameras=cameras.filter(device=>device.deviceId&&device.deviceId!==settings.deviceId);
    const preferred=otherCameras.find(device=>targetPattern.test(device.label||''))||
      (currentFacing==='user'?otherCameras[otherCameras.length-1]:otherCameras[0])||null;
    const constraints=[];
    if(preferred?.deviceId)constraints.push(callVideoConstraints({deviceId:{exact:preferred.deviceId}}));
    constraints.push(callVideoConstraints({facingMode:{exact:nextFacing}}),callVideoConstraints({facingMode:{ideal:nextFacing}}));
    let nextStream=null,nextTrack=null,oldReleased=false,lastError=null;
    const acquire=async()=>{
      for(const video of constraints){
        try{
          const stream=await navigator.mediaDevices.getUserMedia({audio:false,video});
          const track=stream.getVideoTracks()[0];
          if(track){nextStream=stream;nextTrack=track;return true;}
          stream.getTracks().forEach(track=>track.stop());
        }catch(error){lastError=error;}
      }
      return false;
    };
    try{
      // First attempt without interrupting the current preview.
      let acquired=await acquire();
      // Many Android camera providers lock a physical camera to one stream.
      // Release the old video track and retry only after those first attempts fail.
      if(!acquired){
        oldTrack.stop();
        callLocal.removeTrack(oldTrack);
        oldReleased=true;
        await new Promise(resolve=>setTimeout(resolve,180));
        acquired=await acquire();
      }
      if(!acquired||!nextTrack)throw lastError||new Error('لم يعثر الجهاز على كاميرا بديلة');
      nextTrack.enabled=!callCameraDisabled;
      await sender.replaceTrack(nextTrack);
      if(!oldReleased){
        callLocal.removeTrack(oldTrack);
        oldTrack.stop();
      }
      callLocal.addTrack(nextTrack);
      const preview=$('rimLocalVideoV50');
      if(preview){
        preview.srcObject=callLocal;
        preview.muted=true;preview.playsInline=true;
        try{await preview.play();}catch(error){console.warn('[call] preview restart blocked',error);}
      }
      const actualFacing=nextTrack.getSettings?.().facingMode;
      const label=actualFacing==='environment'?'الخلفية':
        actualFacing==='user'?'الأمامية':
        (targetPattern.test(preferred?.label||'')?'الخلفية':'الأمامية');
      say('تم التبديل إلى الكاميرا '+label);
    }catch(error){
      if(nextStream)nextStream.getTracks().forEach(track=>{if(track!==oldTrack)track.stop();});
      // A failed rear/front switch must not silently leave the call without a camera.
      if(oldReleased){
        try{
          const restoreConstraints=settings.deviceId
            ?{deviceId:{exact:settings.deviceId}}
            :{facingMode:{ideal:currentFacing}};
          const restore=await navigator.mediaDevices.getUserMedia({audio:false,video:restoreConstraints});
          const restoredTrack=restore.getVideoTracks()[0];
          if(!restoredTrack)throw new Error('تعذرت استعادة الكاميرا السابقة');
          restoredTrack.enabled=!callCameraDisabled;
          await sender.replaceTrack(restoredTrack);
          callLocal.addTrack(restoredTrack);
          const preview=$('rimLocalVideoV50');
          if(preview){preview.srcObject=callLocal;try{await preview.play();}catch{}}
        }catch(restoreError){console.error('[call] previous camera could not be restored',restoreError);}
      }
      say('تعذر تبديل الكاميرا: '+(error?.message||'لا توجد كاميرا بديلة متاحة'));
    }finally{
      callCameraSwitching=false;
      if(button)button.disabled=false;
    }
  }
  window.rimSwitchCameraV90=rimSwitchCameraV90;
  $('rimCallFlipV88')?.addEventListener('click',()=>void rimSwitchCameraV90());
  $('rimStickerBtnV50')?.addEventListener('click',()=>{stickerTray.hidden=!stickerTray.hidden;});
  $('rimGifBtnV50')?.addEventListener('click',()=>gifInput.click());
  stickerTray.addEventListener('click',event=>{const b=event.target.closest('[data-sticker]');if(b)void sendSticker(b.dataset.sticker);});
  gifInput.addEventListener('change',async()=>{
    const file=gifInput.files?.[0];if(!file)return;
    if(file.size>25*1024*1024){say('الحد الأقصى لحجم GIF هو 25 ميغابايت');gifInput.value='';return;}
    await rimV49SendFile(file,{kind:'image',mime:'image/gif',ext:'gif'},'');gifInput.value='';
  });
  const previousOpenConversation=openConversation;
  openConversation=async function(id,title,options={}){
    if(callState!=='idle')await closeCall(true);
    await previousOpenConversation(id,title,options);
    const layout=document.querySelector('#messages .rim-chat-layout');if(layout)layout.dataset.chatOpen='1';
    if($('chatList'))$('chatList').hidden=false;
    void joinCallChannel(id).catch(error=>say('تعذر تفعيل استقبال المكالمات لهذه المحادثة حالياً'));
    installControls();
    return true;
  };
  $('backChats')?.addEventListener('click',()=>{const layout=document.querySelector('#messages .rim-chat-layout');if(layout)layout.removeAttribute('data-chat-open');},true);
  document.addEventListener('click',event=>{if(!event.target.closest('#rimStickerTrayV50,#rimStickerBtnV50'))stickerTray.hidden=true;});
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&callState==='idle')stickerTray.hidden=true;});
  async function receiveIncomingCall(row){
    if(!user||!row||row.callee_id!==user.id||row.status!=='ringing')return;
    if(Date.now()-new Date(row.created_at).getTime()>60000){await finalizeIncomingCall(row.id,'missed');return;}
    if(callSessionId===row.id)return;
    if(callState!=='idle'){await finalizeIncomingCall(row.id,'rejected');return;}
    callSessionId=row.id;callConversation=row.conversation_id;callPeer=row.caller_id;callType=row.call_type==='video'?'video':'audio';callState='incoming';callStartedAt=0;
    callDialog.dataset.mode=callType;callDialog.dataset.callRole='incoming';callDialog.dataset.remoteVideo=callType==='video'?'waiting':'none';
    const incomingSession=row.id,defaultCaller='أحد جهات اتصالك';
    $('rimCallTitleV50').textContent=(callType==='video'?'مكالمة فيديو واردة من ':'مكالمة صوتية واردة من ')+defaultCaller;
    callDialog.dataset.mode=callType;
    $('rimCallModeV88').textContent=callType==='video'?'فيديو · مكالمة واردة':'صوت · مكالمة واردة';
    $('rimCallHintV88').textContent=callType==='video'?'اضغط قبول بعد التأكد من أذونات الكاميرا والميكروفون.':'اضغط قبول للرد باستخدام الميكروفون.';
    $('rimCallRemotePlaceholderV88').hidden=false;
    $('rimCallAvatarV70').textContent='ر';$('rimCallAvatarV70').hidden=false;
    callStatus('يتصل بك الآن');callButtons(true,true,false);$('rimCallAcceptV50').disabled=true;
    $('rimCallHangupV50').textContent='إنهاء المكالمة';
    if(!callDialog.open)callDialog.showModal();
    if(document.visibilityState==='visible'){try{window.rimCallToneV131?.start('incoming');}catch{}}
    callTimer=setTimeout(()=>{if(callState==='incoming'&&callSessionId===incomingSession)void closeCall(false,'missed',{keepOpen:true,title:'مكالمة فائتة',message:'انتهت مهلة الرد على المكالمة الواردة.'});},35000);
    void sb.from('profiles').select('display_name').eq('id',row.caller_id).maybeSingle().then(profileResult=>{
      if(callSessionId!==incomingSession||callState!=='incoming')return;
      const callerName=profileResult.data?.display_name||defaultCaller;
      $('rimCallTitleV50').textContent=(callType==='video'?'مكالمة فيديو واردة من ':'مكالمة صوتية واردة من ')+callerName;
      $('rimCallModeV88').textContent=callType==='video'?'فيديو · مكالمة واردة':'صوت · مكالمة واردة';
      $('rimCallAvatarV70').textContent=(callerName.trim().slice(0,1)||'ر');
    }).catch(()=>{});
    try{const joined=await joinCallChannel(callConversation);if(joined&&callSessionId===incomingSession)await callSend('ready');}
    catch(error){if(callSessionId===incomingSession){console.error('[call] incoming setup failed',error);await closeCall(false,'failed',{keepOpen:true,title:'تعذّر استقبال المكالمة',message:'تعذّر تفعيل قناة الاتصال: '+(error?.message||'تحقق من الإنترنت')});}return;}
  }
  window.rimOpenCallFromNotificationV131=async function(sessionId){
    if(!sessionId||!user)return;
    try{
      const result=await sb.from('call_sessions').select('id,conversation_id,caller_id,callee_id,call_type,status,created_at').eq('id',sessionId).maybeSingle();
      if(!result.error&&result.data)await receiveIncomingCall(result.data);
    }catch(error){console.warn('[call] notification session lookup failed',error?.message||error);}
  };
  async function startCallInbox(userId){
    if(!userId)return;if(callInboxChannel&&callInboxUserId===userId)return;
    if(callInboxChannel){const old=callInboxChannel;callInboxChannel=null;try{await sb.removeChannel(old);}catch{}}
    callInboxUserId=userId;
    let resolveInboxReady;
    const inboxReady=new Promise(resolve=>{resolveInboxReady=resolve;});
    let inboxSettled=false;
    const inboxTimeout=setTimeout(()=>{if(!inboxSettled){inboxSettled=true;resolveInboxReady(false);}},9000);
    callInboxChannel=sb.channel('rim-call-inbox:'+userId,{config:{private:true}})
      .on('postgres_changes',{event:'INSERT',schema:'public',table:'call_sessions',filter:'callee_id=eq.'+userId},payload=>{void receiveIncomingCall(payload.new).catch(error=>{console.error('[call] incoming call failed',error);say('تعذر إظهار المكالمة الواردة');});})
      .subscribe(status=>{
        if(status==='SUBSCRIBED'&&!inboxSettled){inboxSettled=true;clearTimeout(inboxTimeout);resolveInboxReady(true);}
        else if(['CHANNEL_ERROR','TIMED_OUT','CLOSED'].includes(status)){
          console.warn('[call] inbox channel status',status);
          if(!inboxSettled){inboxSettled=true;clearTimeout(inboxTimeout);resolveInboxReady(false);}
        }
      });
    if(!await inboxReady){
      const failed=callInboxChannel;callInboxChannel=null;callInboxUserId=null;
      if(failed)try{await sb.removeChannel(failed);}catch{}
      return;
    }
    const recent=await sb.from('call_sessions').select('id,conversation_id,caller_id,callee_id,call_type,status,created_at')
      .eq('callee_id',userId).eq('status','ringing')
      .gte('created_at',new Date(Date.now()-60000).toISOString())
      .order('created_at',{ascending:false}).limit(3);
    if(recent.error)console.warn('[call] pending incoming call lookup failed',recent.error.message);
    else for(const row of recent.data||[])await receiveIncomingCall(row);
  }
  async function stopCallInbox(){if(callInboxChannel){const old=callInboxChannel;callInboxChannel=null;try{await sb.removeChannel(old);}catch{}}callInboxUserId=null;if(callState!=='idle')await closeCall(false,'ended');}
  sb.auth.getSession().then(({data})=>{if(data.session?.user?.id)void startCallInbox(data.session.user.id);}).catch(error=>console.warn('[call] inbox init failed',error));
  sb.auth.onAuthStateChange((event,session)=>{setTimeout(()=>{if(session?.user?.id)void startCallInbox(session.user.id);else void stopCallInbox();},0);});
  window.addEventListener('pagehide',()=>{if(callLocal)callLocal.getTracks().forEach(track=>track.stop());});

  installControls();
})();

window.rimStartConversation=startConversation;
/* v79: opening people search is an overlay action, not a navigation action.
   Keep the current screen and selected conversation untouched so closing X returns there. */
let rimNewChatHistoryArmed=false;
function rimReleaseNewChatHistory(reason='close'){
  if(!rimNewChatHistoryArmed)return false;
  rimNewChatHistoryArmed=false;
  if(reason!=='history-back'){
    try{history.back();}catch{}
  }
  return true;
}
window.rimOpenNewConversation=()=>{
  const pending=newConversation();
  // newConversation() opens the dialog synchronously before its first await.
  // Only add a history entry when the dialog actually opened (not when auth is required).
  if(rimNewChatDialog?.open&&!rimNewChatHistoryArmed){
    try{
      history.pushState({...history.state,__otlaalyNewChatModal:true},'',location.href);
      rimNewChatHistoryArmed=true;
    }catch{}
  }
  return pending;
};
const rimNewChatDialog=document.getElementById('newChatDialog');
const rimNewChatCloseButton=rimNewChatDialog?.querySelector('[data-close="newChatDialog"]');
let rimNewChatCloseAt=0;
function rimCloseNewChatSearch(reason='close'){
  if(!rimNewChatDialog)return;
  rimNewChatCloseAt=Date.now();
  const shouldPopHistory=rimNewChatHistoryArmed&&reason!=='history-back';
  rimNewChatHistoryArmed=false;
  try{
    if(rimNewChatDialog.open)rimNewChatDialog.close(reason);
    else rimNewChatDialog.removeAttribute('open');
  }catch{
    rimNewChatDialog.removeAttribute('open');
  }
  rimNewChatDialog.removeAttribute('open');
  rimNewChatDialog.querySelector('#chatPeopleSearch')?.blur();
  if(window.__rimModalFallbackActive===rimNewChatDialog){
    document.getElementById('rimModalFallbackBackdropV77')?.remove();
    window.__rimModalFallbackActive=null;
    document.body.style.removeProperty('overflow');
  }
  // Close the dialog first; only then remove its temporary browser-history entry.
  if(shouldPopHistory){try{history.back();}catch{}}
  try{document.getElementById('userSearchOpen')?.focus({preventScroll:true});}catch{}
}
window.rimCloseNewChatSearch=(reason='close')=>rimCloseNewChatSearch(reason);
if(rimNewChatCloseButton){
  // Replace the generic data-close handler with a dedicated, touch-first close path.
  rimNewChatCloseButton.onclick=null;
  rimNewChatCloseButton.addEventListener('pointerup',event=>{
    event.preventDefault();event.stopPropagation();rimCloseNewChatSearch('close-button');
  },{capture:true});
  rimNewChatCloseButton.addEventListener('touchend',event=>{
    event.preventDefault();event.stopPropagation();rimCloseNewChatSearch('touch-close');
  },{capture:true,passive:false});
  rimNewChatCloseButton.addEventListener('click',event=>{
    event.preventDefault();event.stopPropagation();rimCloseNewChatSearch('close-button');
  },{capture:true});
}
rimNewChatDialog?.addEventListener('cancel',event=>{
  event.preventDefault();rimCloseNewChatSearch('escape-or-back');
});
document.addEventListener('keydown',event=>{
  if(!rimNewChatDialog?.open)return;
  const target=event.target;
  const editable=target?.closest?.('input,textarea,select,[contenteditable="true"]');
  if(event.key==='Escape'||event.key==='BrowserBack'||(event.key==='Backspace'&&!editable)){
    event.preventDefault();event.stopImmediatePropagation();
    rimCloseNewChatSearch('escape-or-back');
  }
},true);
window.addEventListener('popstate',()=>{
  if(rimNewChatDialog?.open)rimCloseNewChatSearch('history-back');
});
rimNewChatDialog?.addEventListener('click',event=>{
  if(event.target===rimNewChatDialog)rimCloseNewChatSearch('backdrop');
});
rimNewChatDialog?.addEventListener('close',()=>{
  rimReleaseNewChatHistory('close');
  rimNewChatDialog.removeAttribute('open');
  rimNewChatDialog.querySelector('#chatPeopleSearch')?.blur();
  try{document.getElementById('userSearchOpen')?.focus({preventScroll:true});}
  catch{document.getElementById('userSearchOpen')?.focus();}
});

/* v83: one outside-tap manager for every native popup/dialog. */
(function rimInstallOutsideDismissV83(){
  if(window.__rimOutsideDismissV83)return;
  window.__rimOutsideDismissV83=true;
  const getTopDialog=()=>{
    const opened=[...document.querySelectorAll('dialog[open]')];
    return opened[opened.length-1]||null;
  };
  const closeDialog=(dialog,reason)=>{
    if(!dialog?.open)return;
    if(dialog.id==='newChatDialog'){
      rimCloseNewChatSearch(reason);
      return;
    }
    // An active call must not disappear because the user touches outside its full-screen UI.
    if(dialog.id==='rimCallDialogV50')return;
    try{dialog.close(reason);}
    catch{dialog.removeAttribute('open');}
    if(dialog.open)dialog.removeAttribute('open');
  };
  const closeSearchButton=event=>{
    const target=event.target?.nodeType===1?event.target:event.target?.parentElement;
    const button=target?.closest?.('#newChatDialog [data-close="newChatDialog"]');
    if(!button||!rimNewChatDialog?.open)return false;
    event.preventDefault();
    event.stopImmediatePropagation();
    rimCloseNewChatSearch('close-button');
    return true;
  };
  document.addEventListener('pointerup',event=>{
    if(closeSearchButton(event))return;
    const dialog=getTopDialog();
    if(dialog&&(event.target===dialog||!dialog.contains(event.target))){
      event.preventDefault();
      event.stopPropagation();
      closeDialog(dialog,'outside-pointer');
    }
  },true);
  document.addEventListener('touchend',event=>{
    if(closeSearchButton(event))return;
    const dialog=getTopDialog();
    if(dialog&&(event.target===dialog||!dialog.contains(event.target))){
      event.preventDefault();
      event.stopPropagation();
      closeDialog(dialog,'outside-touch');
    }
  },{capture:true,passive:false});
  document.addEventListener('click',event=>{
    if(closeSearchButton(event))return;
    const dialog=getTopDialog();
    if(dialog&&(event.target===dialog||!dialog.contains(event.target))){
      event.preventDefault();
      event.stopPropagation();
      closeDialog(dialog,'outside-click');
    }
  },true);
  // The fallback backdrop used in older browsers is a sibling of the dialog.
  document.addEventListener('click',event=>{
    if(event.target?.id!=='rimModalFallbackBackdropV77')return;
    const dialog=window.__rimModalFallbackActive;
    if(dialog?.open)closeDialog(dialog,'outside-fallback');
  },true);
})();
document.getElementById('chatAvatar')?.addEventListener('click',()=>{
  document.getElementById('rimChatProfile')?.click();
});
document.getElementById('chatAvatar')?.setAttribute('role','button');
document.getElementById('chatAvatar')?.setAttribute('tabindex','0');
document.getElementById('chatAvatar')?.addEventListener('keydown',event=>{
  if(event.key==='Enter'||event.key===' '){event.preventDefault();document.getElementById('rimChatProfile')?.click();}
});
window.rimRefreshChats=loadChats;
window.rimActiveChatV140=()=>({id:activeConversation,title:activeTitle,isGroup:!!activeIsGroup,groupId:activeGroupId||null,userId:user?.id||null});
// Private, conversation-scoped last-seen status. This runs inside the existing live-data IIFE.
let rimPresenceChannel = null;
let rimPresenceHeartbeat = null;
let rimPresenceRefreshTimer = null;
let rimPresencePeerId = null;
let rimPresenceCache = new Map();

function rimArabicNumber(value){
  try { return new Intl.NumberFormat('ar-MR',{maximumFractionDigits:0}).format(value); }
  catch { return String(value); }
}
function rimPresenceAge(lastSeen){
  if(!lastSeen) return 'غير متصل · آخر ظهور غير متاح';
  const elapsed=Math.max(0,Date.now()-new Date(lastSeen).getTime());
  if(!Number.isFinite(elapsed)) return 'آخر ظهور غير متاح';
  if(elapsed<120000) return 'متصل الآن';
  const minutes=Math.floor(elapsed/60000);
  if(minutes<60){
    const unit=minutes===1?'دقيقة':minutes===2?'دقيقتين':minutes<=10?'دقائق':'دقيقة';
    return 'غير متصل · آخر ظهور منذ '+rimArabicNumber(Math.max(1,minutes))+' '+unit;
  }
  const hours=Math.floor(minutes/60);
  if(hours<24){
    const unit=hours===1?'ساعة':hours===2?'ساعتين':hours<=10?'ساعات':'ساعة';
    return 'غير متصل · آخر ظهور منذ '+rimArabicNumber(hours)+' '+unit;
  }
  const days=Math.floor(hours/24);
  const unit=days===1?'يوم':days===2?'يومين':days<=10?'أيام':'يوم';
  return 'غير متصل · آخر ظهور منذ '+rimArabicNumber(days)+' '+unit;
}
function rimPresenceRecord(id){return id?rimPresenceCache.get(id)||null:null;}
function rimPresenceIsOnline(record){
  if(!record?.last_seen_at) return false;
  const age=Date.now()-new Date(record.last_seen_at).getTime();
  return Number.isFinite(age)&&age>=-30000&&age<120000;
}
function rimSetPresenceDot(avatar,id){
  if(!avatar||!id)return;
  avatar.style.position='relative';
  let dot=avatar.querySelector('.rim-presence-dot');
  if(!dot){dot=document.createElement('span');dot.className='rim-presence-dot';dot.setAttribute('aria-hidden','true');avatar.append(dot);}
  const record=rimPresenceRecord(id);
  const online=rimPresenceIsOnline(record);
  const label=rimPresenceAge(record?.last_seen_at);
  dot.classList.toggle('is-online',online);
  dot.classList.toggle('is-offline',!online);
  dot.title=label;
}
function rimSetPresenceLabel(container,id){
  if(!container)return;
  let label=container.querySelector('.rim-presence-status');
  if(!label){label=document.createElement('small');label.className='rim-presence-status';container.append(label);}
  const record=rimPresenceRecord(id);
  label.textContent=rimPresenceAge(record?.last_seen_at);
  label.classList.toggle('is-online',rimPresenceIsOnline(record));
}
async function rimRefreshChatPresence(){
  if(!user)return;
  const rows=Array.from(document.querySelectorAll('#chatList .rim-chat-row[data-peer-id]'));
  const ids=new Set(rows.map(row=>row.dataset.peerId).filter(Boolean));
  if(rimPresencePeerId)ids.add(rimPresencePeerId);
  if(ids.size){
    const {data,error}=await sb.from('user_presence').select('user_id,last_seen_at').in('user_id',Array.from(ids));
    if(!error){
      rimPresenceCache=new Map((data||[]).map(item=>[item.user_id,item]));
    }
  }
  for(const row of rows){
    const id=row.dataset.peerId;
    if(!id)continue;
    rimSetPresenceDot(row.querySelector('.avatar'),id);
    rimSetPresenceLabel(row.querySelector('.rim-chat-row-info'),id);
  }
  if(rimPresencePeerId){
    rimSetPresenceDot($('chatAvatar'),rimPresencePeerId);
    rimSetPresenceLabel($('chatMeta')?.parentElement,rimPresencePeerId);
  }else{
    const header=$('chatMeta');
    if(header){
      header.textContent=activeIsGroup?'محادثة جماعية':'محادثة خاصة';
      header.classList.remove('rim-presence-status','is-online');
      const stale=header.parentElement?.querySelector('.rim-presence-status');
      if(stale&&stale!==header)stale.remove();
    }
  }
}
async function rimTouchMyPresence(){
  if(!user||document.hidden)return;
  const {error}=await sb.from('user_presence').upsert({
    user_id:user.id,
    last_seen_at:new Date().toISOString()
  },{onConflict:'user_id'});
  if(error){console.warn('تعذر تحديث حالة الاتصال:',error.message);return;}
  await rimRefreshChatPresence();
}
async function rimStopPresence(){
  if(rimPresenceHeartbeat){clearInterval(rimPresenceHeartbeat);rimPresenceHeartbeat=null;}
  if(rimPresenceRefreshTimer){clearInterval(rimPresenceRefreshTimer);rimPresenceRefreshTimer=null;}
  if(rimPresenceChannel){await sb.removeChannel(rimPresenceChannel);rimPresenceChannel=null;}
  rimPresencePeerId=null;
  rimPresenceCache=new Map();
}
async function rimStartPresence(){
  if(!user)return;
  if(rimPresenceChannel){await sb.removeChannel(rimPresenceChannel);rimPresenceChannel=null;}
  rimPresenceChannel=sb.channel('rim-user-presence-'+user.id)
    .on('postgres_changes',{event:'*',schema:'public',table:'user_presence'},()=>{void rimRefreshChatPresence();})
    .subscribe();
  if(rimPresenceHeartbeat)clearInterval(rimPresenceHeartbeat);
  if(rimPresenceRefreshTimer)clearInterval(rimPresenceRefreshTimer);
  await rimTouchMyPresence();
  rimPresenceHeartbeat=setInterval(()=>{if(!document.hidden)void rimTouchMyPresence();},60000);
  rimPresenceRefreshTimer=setInterval(()=>{if(!document.hidden)void rimRefreshChatPresence();},30000);
}

// Keep the conversation list visible beside the open chat on desktop.
const rimOriginalLoadChats=loadChats;
loadChats=async function(){await rimOriginalLoadChats();await rimRefreshChatPresence();};
const rimOriginalOpenConversation=openConversation;
openConversation=async function(id,title,options={}){
  await rimOriginalOpenConversation(id,title,options);
  const layout=document.querySelector('#messages .rim-chat-layout');
  layout?.setAttribute('data-chat-open','1');
  $('messages')?.classList.add('rim-mobile-chat-open');
  if($('chatList'))$('chatList').hidden=false;
  rimPresencePeerId=options.peerId||window.rimActiveConversationPeerId||null;
  void rimRefreshChatPresence();
  return true;
};
$('backChats')?.addEventListener('click',()=>{
  rimPresencePeerId=null;
  document.querySelector('#messages .rim-chat-layout')?.removeAttribute('data-chat-open');
  $('messages')?.classList.remove('rim-mobile-chat-open');
});
document.addEventListener('visibilitychange',()=>{
  if(!user)return;
  if(!document.hidden)void rimTouchMyPresence();
  else void rimRefreshChatPresence();
});

window.rimRefreshFriends=loadFriends;window.rimStartConversation=startConversation;window.rimOpenConversation=openConversation;
window.rimGetCurrentUser=()=>user;
window.rimGetFriends=()=>friendRows;
window.rimGetAcceptedFriends=()=>acceptedFriends;
window.rimOpenDirectConversation=async(peerId,title,avatarPath)=>{
  if(!user||!peerId||peerId===user.id)return false;
  const profileButton=$('rimChatProfile');
  const cached=window.rimDirectConversationByPeer?.get(peerId);
  if(cached?.id){
    if(profileButton){profileButton.dataset.rimProfileId=peerId;profileButton.hidden=false;}
    void openConversation(cached.id,title||cached.title||'محادثة',{avatarPath:avatarPath||cached.avatarPath,peerId});
    return true;
  }
  const created=await sb.rpc('get_or_create_direct_conversation',{p_peer_id:peerId});
  if(created.error||!created.data){toast('تعذر فتح المحادثة: '+(created.error?.message||''));return false;}
  if(profileButton){profileButton.dataset.rimProfileId=peerId;profileButton.hidden=false;}
  void openConversation(created.data,title||'محادثة',{avatarPath,peerId});
  void loadChats().catch(()=>{});
  return true;
};

/* Otlaaly Messenger actions and calls v65 */
let rimReplyTarget=null;
function rimClearReply(){
  rimReplyTarget=null;
  document.getElementById('rimReplyBannerV66')?.remove();
}
function rimSetReply(message){
  if(!message?.id)return;
  rimReplyTarget={id:message.id,body:message.body||'',sender_id:message.sender_id};
  let banner=document.getElementById('rimReplyBannerV66');
  if(!banner){
    banner=document.createElement('div');banner.id='rimReplyBannerV66';banner.className='rim-reply-banner';
    const text=document.createElement('span');text.id='rimReplyTextV66';
    const close=document.createElement('button');close.type='button';close.textContent='×';close.setAttribute('aria-label','إلغاء الرد');close.addEventListener('click',rimClearReply);
    banner.append(text,close);
    const composer=document.querySelector('#messages .rim-composer');if(composer?.parentElement)composer.parentElement.insertBefore(banner,composer);
  }
  const label=document.getElementById('rimReplyTextV66');if(label)label.textContent='الرد على: '+(message.body||'مرفق').slice(0,110);
  document.getElementById('messageDraft')?.focus();
  rimRemoveMessageMenu();
}
window.rimSetReplyV85 = rimSetReply;

document.addEventListener('click',event=>{
  const save=event.target.closest('#rimSaveChatPrivacy');
  if(save){event.preventDefault();event.stopImmediatePropagation();void rimV49SaveSettings();return;}
  const cancel=event.target.closest('#rimCancelChatPrivacy,#rimCloseChatPrivacy');
  if(cancel){event.preventDefault();event.stopImmediatePropagation();document.getElementById('rimChatPrivacyDialog')?.close();return;}
},true);

/* v66: one voice recorder, routed through the existing attachment uploader. */
window.rimV61VoiceBridge={
  start:()=>{rimV61CancelPending=false;return rimV49StartVoiceRecording();},
  stop:()=>{rimV61CancelPending=false;rimV49StopVoiceRecording();},
  cancel:()=>{rimV61CancelPending=true;rimV49StopVoiceRecording();},
  isRecording:()=>!!rimV49Recorder&&rimV49Recorder.state==='recording'
};

async function rimToggleReaction(messageId,emoji){
  if(!user||!messageId)return;
  const existing=await sb.from('message_reactions').select('emoji').eq('message_id',messageId).eq('user_id',user.id).maybeSingle();
  if(existing.error){rimV49Toast('تعذر قراءة التفاعلات');return;}
  let result;
  if(existing.data?.emoji===emoji)result=await sb.from('message_reactions').delete().eq('message_id',messageId).eq('user_id',user.id);
  else result=await sb.from('message_reactions').upsert({message_id:messageId,user_id:user.id,emoji},{onConflict:'message_id,user_id'});
  if(result.error)rimV49Toast('تعذر حفظ التفاعل: '+result.error.message);else await loadMessages();
}
window.rimToggleReactionV85 = rimToggleReaction;
function rimRemoveMessageMenu(){document.getElementById('rimMessageMenu')?.remove();}
function rimMenuButton(label,fn,extra=''){
  const b=document.createElement('button');b.type='button';b.className='rim-message-menu-item '+extra;b.textContent=label;b.addEventListener('click',async()=>{rimRemoveMessageMenu();await fn();});return b;
}
function rimForwardPicker(message,menu){
  menu.replaceChildren();const h=document.createElement('strong');h.textContent='إعادة توجيه إلى';menu.append(h);
  const rows=[...document.querySelectorAll('#chatList .rim-chat-row')].filter(row=>row.dataset.conversationId!==activeConversation);
  if(!rows.length){const empty=document.createElement('p');empty.textContent='لا توجد محادثات أخرى لإعادة التوجيه إليها.';menu.append(empty);return;}
  rows.slice(0,20).forEach(row=>{const b=document.createElement('button');b.type='button';b.className='rim-message-menu-item';b.textContent=row.querySelector('.rim-chat-row-info b')?.textContent||'محادثة';b.addEventListener('click',async()=>{rimRemoveMessageMenu();await rimForwardMessage(message,row.dataset.conversationId);});menu.append(b);});
}
async function rimForwardMessage(message,targetConversation){
  if(!user||!targetConversation)return;
  let path=null;
  try{
    if(message.attachment_path){
      const signed=await sb.storage.from('rim-chat').createSignedUrl(message.attachment_path,3600);
      if(signed.error||!signed.data?.signedUrl)throw new Error('تعذر فتح المرفق الأصلي');
      const response=await fetch(signed.data.signedUrl);if(!response.ok)throw new Error('تعذر تنزيل المرفق');
      const blob=await response.blob();if(blob.size>25*1024*1024)throw new Error('المرفق أكبر من حد إعادة التوجيه');
      const ext=(message.attachment_path.split('.').pop()||'bin').toLowerCase().replace(/[^a-z0-9]/g,'').slice(0,8)||'bin';
      path=targetConversation+'/'+user.id+'/'+crypto.randomUUID()+'.'+ext;
      const up=await sb.storage.from('rim-chat').upload(path,blob,{upsert:false,contentType:blob.type||'application/octet-stream'});
      if(up.error)throw new Error(up.error.message);
    }
    const inserted=await sb.from('messages').insert({conversation_id:targetConversation,sender_id:user.id,body:message.body||'مرفق معاد توجيهه',attachment_path:path,attachment_type:message.attachment_type||null});
    if(inserted.error){if(path)await sb.storage.from('rim-chat').remove([path]);throw new Error(inserted.error.message);}
    rimV49Toast('تمت إعادة توجيه الرسالة');void loadChats();
  }catch(error){rimV49Toast('تعذرت إعادة التوجيه: '+(error?.message||''));}
}
function rimOpenMessageMenu(message,x,y){
  rimRemoveMessageMenu();const menu=document.createElement('div');menu.id='rimMessageMenu';menu.className='rim-message-menu';menu.setAttribute('role','menu');
  const place=()=>{
    const rect=menu.getBoundingClientRect(),width=rect.width||250,height=rect.height||300;
    menu.style.left=Math.max(8,Math.min(x,innerWidth-width-8))+'px';
    menu.style.top=Math.max(8,Math.min(y,innerHeight-height-8))+'px';
  };
  const reactions=document.createElement('div');reactions.className='rim-message-menu-reactions';
  ['👍','❤️','😂','😮','😢','🙏'].forEach(emoji=>{const b=document.createElement('button');b.type='button';b.textContent=emoji;b.setAttribute('aria-label','تفاعل '+emoji);b.addEventListener('click',()=>{rimRemoveMessageMenu();void rimToggleReaction(message.id,emoji);});reactions.append(b);});
  menu.append(reactions);
  menu.append(rimMenuButton('رد على الرسالة',()=>rimSetReply(message)));
  menu.append(rimMenuButton('نسخ النص',async()=>{try{await navigator.clipboard.writeText(message.body||'');rimV49Toast('تم نسخ النص');}catch{rimV49Toast('تعذر النسخ في هذا المتصفح');}}));
  menu.append(rimMenuButton('إعادة توجيه',async()=>{rimForwardPicker(message,menu);}));
  if(message.sender_id===user?.id){
    const createdAt=new Date(message.created_at).getTime();
    const canEdit=Number.isFinite(createdAt)&&Date.now()>=createdAt&&Date.now()-createdAt<=15*60*1000;
    if(canEdit)menu.append(rimMenuButton('تعديل الرسالة',async()=>{if(!message.body)return;const value=window.rimPrompt?await window.rimPrompt('عدّل نص الرسالة',message.body):prompt('عدّل نص الرسالة',message.body);if(value===null)return;const body=value.trim();if(!body||body.length>5000){rimV49Toast('النص غير صالح أو تجاوز 5000 حرف');return;}const changed=await sb.from('messages').update({body,edited_at:new Date().toISOString()}).eq('id',message.id).eq('sender_id',user.id);if(changed.error)rimV49Toast('تعذر تعديل الرسالة: '+changed.error.message);else await loadMessages();}));
    menu.append(rimMenuButton('إلغاء الإرسال للجميع',async()=>{if(!(window.rimConfirm?await window.rimConfirm('إلغاء إرسال هذه الرسالة للجميع؟','إلغاء الإرسال'):confirm('إلغاء إرسال هذه الرسالة للجميع؟')))return;const withdrawn=await sb.from('messages').update({deleted_at:new Date().toISOString(),deleted_by:user.id}).eq('id',message.id).eq('sender_id',user.id);if(withdrawn.error){rimV49Toast(/48 hours|expired/i.test(withdrawn.error.message||'')?'انتهت مدة إلغاء الإرسال (48 ساعة)':'تعذر إلغاء الإرسال: '+withdrawn.error.message);return;}if(message.attachment_path)void sb.storage.from('rim-chat').remove([message.attachment_path]);rimV49Toast('أُلغي إرسال الرسالة');await loadMessages();},'danger'));
  }
  menu.append(rimMenuButton('حذف لدي فقط',async()=>{const hidden=await sb.from('message_hidden_for_users').insert({message_id:message.id,user_id:user.id});if(hidden.error&&hidden.error.code!=='23505'){rimV49Toast('تعذر الحذف: '+hidden.error.message);return;}rimV49Toast('حُذفت الرسالة من عندك فقط');await loadMessages();}));
  document.body.append(menu);
  requestAnimationFrame(place);
  const closeOutside=event=>{
    if(!menu.isConnected){document.removeEventListener('pointerdown',closeOutside,true);return;}
    if(!menu.contains(event.target)){rimRemoveMessageMenu();document.removeEventListener('pointerdown',closeOutside,true);}
  };
  requestAnimationFrame(()=>document.addEventListener('pointerdown',closeOutside,true));
  menu.addEventListener('keydown',event=>{if(event.key==='Escape')rimRemoveMessageMenu();});
}
window.rimOpenMessageMenuV86 = (id,x,y) => {
  const message = window.rimV78MessageById?.get(id);
  if (!message) return false;
  const current = document.getElementById("rimMessageMenu");
  if (current?.dataset.messageId === id) return true;
  rimOpenMessageMenu(message,x,y);
  const menu = document.getElementById("rimMessageMenu");
  if (menu) menu.dataset.messageId = id;
  return !!menu;
};
function rimBindMessageInteractions(bubble,message){
  bubble.dataset.messageId=message.id;
  bubble.style.touchAction='pan-y';
  bubble.style.webkitTouchCallout='none';
  bubble.style.webkitUserSelect='none';
  bubble.style.userSelect='none';

  // Bind to the actual rendered bubble. This avoids relying on delegated
  // document events in mobile WebViews and uses the message object already
  // available during rendering instead of looking it up later by id.
  if(bubble.dataset.rimDirectLongPressV111!=='1'){
    bubble.dataset.rimDirectLongPressV111='1';
    let gesture=null;
    const clearGesture=()=>{
      if(gesture?.timer)clearTimeout(gesture.timer);
      gesture=null;
    };
    const openForMessage=(x,y)=>{
      if(!bubble.isConnected)return false;
      const existing=document.getElementById('rimMessageMenu');
      if(existing?.dataset.messageId===message.id)return true;
      rimOpenMessageMenu(message,x,y);
      const menu=document.getElementById('rimMessageMenu');
      if(menu)menu.dataset.messageId=message.id;
      return !!menu;
    };
    const startGesture=(x,y,kind,pointerId)=>{
      clearGesture();
      const current={x,y,kind,pointerId,timer:null};
      gesture=current;
      current.timer=setTimeout(()=>{
        if(gesture!==current||!bubble.isConnected)return;
        gesture=null;
        openForMessage(current.x,current.y);
      },520);
    };
    const moveGesture=(x,y)=>{
      if(!gesture)return;
      if(Math.hypot(x-gesture.x,y-gesture.y)>20)clearGesture();
    };
    bubble.addEventListener('touchstart',event=>{
      if(event.touches?.length!==1){clearGesture();return;}
      const touch=event.touches[0];
      startGesture(touch.clientX,touch.clientY,'touch',touch.identifier);
    },{passive:true});
    bubble.addEventListener('touchmove',event=>{
      if(!gesture||gesture.kind!=='touch')return;
      const touch=Array.from(event.touches||[]).find(item=>item.identifier===gesture.pointerId);
      if(!touch){clearGesture();return;}
      moveGesture(touch.clientX,touch.clientY);
    },{passive:true});
    bubble.addEventListener('touchend',event=>{
      if(gesture?.kind==='touch'&&Array.from(event.changedTouches||[]).some(item=>item.identifier===gesture.pointerId))clearGesture();
    },{passive:true});
    bubble.addEventListener('touchcancel',()=>clearGesture(),{passive:true});
    bubble.addEventListener('pointerdown',event=>{
      if(event.pointerType==='touch'||event.button!==0)return;
      startGesture(event.clientX,event.clientY,'pointer',event.pointerId);
    });
    bubble.addEventListener('pointermove',event=>{
      if(gesture?.kind==='pointer'&&event.pointerId===gesture.pointerId)moveGesture(event.clientX,event.clientY);
    });
    bubble.addEventListener('pointerup',event=>{
      if(gesture?.kind==='pointer'&&event.pointerId===gesture.pointerId)clearGesture();
    });
    bubble.addEventListener('pointercancel',()=>{if(gesture?.kind==='pointer')clearGesture();});
    bubble.addEventListener('contextmenu',event=>{
      event.preventDefault();
      event.stopPropagation();
      openForMessage(event.clientX,event.clientY);
    });
  }
}
function rimInstallMessageGesturesV78(){
  if(window.__otla3liMessengerV86Gestures){window.__rimMessageGesturesV78=true;return;}
  if(window.__rimMessageGesturesV78)return;
  window.__rimMessageGesturesV78=true;
  const active={timer:null,x:0,y:0,id:null,bubble:null,kind:null,lastOpen:0,lastMessage:null};
  const elementOf=target=>target?.nodeType===1?target:target?.parentElement||null;
  const findBubble=target=>elementOf(target)?.closest?.('#chatBody .bubble[data-message-id]')||null;
  const ignored=target=>elementOf(target)?.closest?.('a,button,input,select,textarea,.rim-reaction-chip,audio,video,[contenteditable="true"]');
  const clear=()=>{
    if(active.timer){clearTimeout(active.timer);active.timer=null;}
    active.id=null;active.bubble=null;active.kind=null;
  };
  const show=(bubble,x,y)=>{
    if(!bubble?.isConnected)return;
    const id=bubble.dataset.messageId;
    const message=window.rimV78MessageById?.get(id);
    if(!message)return;
    const now=Date.now();
    if(active.lastMessage===id&&now-active.lastOpen<420)return;
    active.lastMessage=id;active.lastOpen=now;
    rimOpenMessageMenu(message,x,y);
  };
  const begin=(bubble,x,y,kind,id=null)=>{
    clear();
    active.bubble=bubble;active.x=x;active.y=y;active.kind=kind;active.id=id;
    active.timer=setTimeout(()=>{
      const target=active.bubble,px=active.x,py=active.y;
      active.timer=null;active.bubble=null;active.id=null;active.kind=null;
      show(target,px,py);
    },480);
  };
  // Capture-phase touch delegation catches touches on text, images and nested
  // media wrappers without requiring each message to retain its own listeners.
  document.addEventListener('touchstart',event=>{
    const bubble=findBubble(event.target);
    if(!bubble||ignored(event.target)||event.touches?.length!==1)return;
    const touch=event.touches[0];
    begin(bubble,touch.clientX,touch.clientY,'touch',touch.identifier);
  },{capture:true,passive:true});
  document.addEventListener('touchmove',event=>{
    if(!active.timer||active.kind!=='touch')return;
    const touch=[...(event.touches||[])].find(item=>item.identifier===active.id);
    if(!touch){clear();return;}
    if(Math.hypot(touch.clientX-active.x,touch.clientY-active.y)>20)clear();
  },{capture:true,passive:true});
  document.addEventListener('touchend',event=>{
    if(active.kind!=='touch')return;
    const ended=[...(event.changedTouches||[])].some(item=>item.identifier===active.id);
    if(ended)clear();
  },{capture:true,passive:true});
  document.addEventListener('touchcancel',()=>{if(active.kind==='touch')clear();},{capture:true,passive:true});

  // Mouse and stylus keep desktop/context-menu support; touch is handled above.
  document.addEventListener('pointerdown',event=>{
    if(event.pointerType==='touch'||event.button!==0)return;
    const bubble=findBubble(event.target);
    if(!bubble||ignored(event.target))return;
    begin(bubble,event.clientX,event.clientY,'pointer',event.pointerId);
  },{capture:true,passive:true});
  document.addEventListener('pointermove',event=>{
    if(!active.timer||active.kind!=='pointer'||event.pointerId!==active.id)return;
    if(Math.hypot(event.clientX-active.x,event.clientY-active.y)>20)clear();
  },{capture:true,passive:true});
  document.addEventListener('pointerup',event=>{
    if(active.kind==='pointer'&&event.pointerId===active.id)clear();
  },{capture:true,passive:true});
  document.addEventListener('pointercancel',()=>{if(active.kind==='pointer')clear();},{capture:true,passive:true});

  // Android Chrome may raise contextmenu for a force/long press. Treat it as
  // the same native message action, and suppress the browser text-selection menu.
  document.addEventListener('contextmenu',event=>{
    const bubble=findBubble(event.target);
    if(!bubble)return;
    event.preventDefault();
    event.stopPropagation();
    show(bubble,event.clientX,event.clientY);
  },true);
}
function rimRenderReactions(bubble,message,reactionRows){
  if(!reactionRows?.length)return;const host=document.createElement('div');host.className='rim-message-reactions';
  const grouped=new Map();reactionRows.forEach(row=>{const key=row.emoji;grouped.set(key,(grouped.get(key)||[]).concat(row));});
  grouped.forEach((rows,emoji)=>{const chip=document.createElement('button');chip.type='button';chip.className='rim-reaction-chip'+(rows.some(row=>row.user_id===user?.id)?' mine':'');chip.textContent=emoji+' '+rows.length;chip.title='إضافة أو إزالة التفاعل';chip.addEventListener('click',()=>rimToggleReaction(message.id,emoji));host.append(chip);});bubble.append(host);
}

/* Native v50 WebRTC controls remain the single call implementation. */

})();
/* v68: wire the top search shortcut to the existing new-conversation people search. */
document.getElementById('userSearchOpen')?.addEventListener('click',()=>{
  if(typeof window.rimOpenNewConversation==='function') void window.rimOpenNewConversation();
});

/* v77: one modal layer, correct block layout for non-call dialogs, and a real fallback backdrop. */
(function rimInstallModalStackV77(){
  const proto=window.HTMLDialogElement?.prototype;
  if(!proto||proto.__rimModalStackV77)return;
  const nativeShow=proto.showModal,nativeClose=proto.close;
  const fallbackBackdropId='rimModalFallbackBackdropV77';
  const removeFallbackBackdrop=dialog=>{
    const layer=document.getElementById(fallbackBackdropId);
    if(layer&&(!dialog||layer.dataset.forDialog===dialog.id)){
      layer.remove();
      document.body.style.removeProperty('overflow');
    }
    if(window.__rimModalFallbackActive===dialog)window.__rimModalFallbackActive=null;
  };
  const ensureFallbackBackdrop=dialog=>{
    removeFallbackBackdrop();
    const layer=document.createElement('div');
    layer.id=fallbackBackdropId;
    layer.dataset.forDialog=dialog.id||'dialog';
    layer.setAttribute('aria-hidden','true');
    layer.style.cssText='position:fixed;inset:0;z-index:2147483500;background:rgba(5,14,20,.58);backdrop-filter:blur(5px);';
    layer.addEventListener('click',()=>{if(dialog.open)dialog.close('backdrop');});
    document.body.append(layer);
    document.body.style.setProperty('overflow','hidden');
    window.__rimModalFallbackActive=dialog;
  };
  Object.defineProperty(proto,'showModal',{configurable:true,writable:true,value:function(...args){
    document.getElementById('rimMessageMenu')?.remove();
    document.getElementById('rimStickerTrayV50')?.setAttribute('hidden','');
    document.querySelectorAll('dialog[open]').forEach(other=>{
      if(other===this)return;
      try{other.close('superseded');}catch{other.removeAttribute('open');}
    });
    if(this.parentElement!==document.body)document.body.append(this);
    if(this.open){try{this.close('reopened');}catch{this.removeAttribute('open');}}
    try{
      if(typeof nativeShow==='function')return nativeShow.apply(this,args);
      throw new Error('showModal is unavailable');
    }catch(error){
      console.warn('[modal] using visible fallback dialog',this.id,error);
      ensureFallbackBackdrop(this);
      this.setAttribute('open','');
      this.setAttribute('aria-modal','true');
      this.dataset.rimModalFallback='1';
      this.style.setProperty('position','fixed','important');
      this.style.setProperty('inset','0','important');
      this.style.setProperty('transform','none','important');
      this.style.setProperty('margin','auto','important');
      this.style.setProperty('z-index','2147483600','important');
      this.style.setProperty('display',this.id==='rimCallDialogV50'?'flex':'block','important');
      if(this.id==='rimCallDialogV50')this.style.setProperty('flex-direction','column','important');
      this.style.setProperty('width',this.id==='rimCallDialogV50'?'min(560px,calc(100vw - 24px))':'min(440px,calc(100vw - 28px))','important');
      this.style.setProperty('max-width','calc(100vw - 28px)','important');
      this.style.setProperty('max-height','min(86dvh,760px)','important');
      this.style.setProperty('overflow','auto','important');
      this.style.setProperty('box-sizing','border-box','important');
      return undefined;
    }
  }});
  Object.defineProperty(proto,'close',{configurable:true,writable:true,value:function(...args){
    const wasFallback=this.dataset.rimModalFallback==='1';
    try{
      if(typeof nativeClose==='function')return nativeClose.apply(this,args);
      this.removeAttribute('open');
    }catch(error){this.removeAttribute('open');}
    finally{
      if(wasFallback){
        removeFallbackBackdrop(this);
        delete this.dataset.rimModalFallback;
        ['position','inset','transform','margin','z-index','display','flex-direction','width','max-width','max-height','overflow','box-sizing'].forEach(key=>this.style.removeProperty(key));
        this.removeAttribute('aria-modal');
      }
    }
  }});
  proto.__rimModalStackV77=true;
})();