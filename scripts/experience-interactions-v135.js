/* Otla3li experience interaction fixes v135 */
(()=>{
 'use strict';
 if(window.__rimExperienceV135Installed)return;
 window.__rimExperienceV135Installed=true;
 const $=id=>document.getElementById(id),MAX_STORY_BYTES=25*1024*1024;
 const toast=message=>{const node=$('toast');if(node){node.textContent=message;node.style.display='block';clearTimeout(node._rimV135Toast);node._rimV135Toast=setTimeout(()=>node.style.display='none',3500)}};
 const currentUser=()=>window.rimGetCurrentUser?.()||null;
 const showDialog=id=>{
  const dialog=$(id);if(!dialog){toast('تعذر فتح النافذة المطلوبة. أعد تحميل الصفحة.');return false}
  if(!dialog.open){try{dialog.showModal()}catch(error){console.error('[experience v135] showModal failed',id,error);toast('تعذر فتح النافذة. حاول مجدداً.');return false}}
  return true;
 };
 function openDirectChat(){
  if(typeof window.rimOpenNewConversation==='function'){try{void window.rimOpenNewConversation()}catch(error){console.error('[experience v135] direct chat open failed',error);toast('تعذر بدء محادثة جديدة. حاول مجدداً.')}return}
  $('userSearchOpen')?.click()||$('authOpen')?.click();
 }
 function openChatGroup(){
  if(typeof window.rimOpenGroupCreator==='function'){try{void window.rimOpenGroupCreator('messages')}catch(error){console.error('[experience v135] chat group open failed',error);toast('تعذر فتح إنشاء مجموعة المحادثة.')}return}
  if(currentUser())showDialog('chatGroupDialog');else $('authOpen')?.click();
 }
 function openSocialCommunity(){
  if(typeof window.rimOpenGroupCreator==='function'){try{void window.rimOpenGroupCreator('groups')}catch(error){console.error('[experience v135] community open failed',error);toast('تعذر فتح إنشاء المجتمع.')}return}
  if(currentUser())showDialog('groupDialog');else $('authOpen')?.click();
 }
 function exitMessenger(){
  const home=document.querySelector('#bottomNav [data-tab="home"],#sideNav [data-tab="home"]');
  if(home){home.click();return}
  document.querySelectorAll('.screen').forEach(screen=>screen.classList.toggle('active',screen.id==='home'));
  document.body.classList.remove('rim-messenger-open','rim-messenger-conversation-open');
 }
 let previewUrl=null,storyBusy=false;
 function revokePreview(){if(previewUrl){URL.revokeObjectURL(previewUrl);previewUrl=null}}
 function setStoryStatus(message){const status=$('storyCreateStatus');if(status)status.textContent=message||''}
 function resetStoryComposer(){
  revokePreview();const text=$('storyCreateText'),file=$('storyCreateFile'),preview=$('storyCreatePreview'),button=$('submitStory');
  if(text)text.value='';if(file)file.value='';
  if(preview){preview.replaceChildren();preview.hidden=true}
  setStoryStatus('');if(button)button.disabled=false;storyBusy=false;
 }
 function openStoryComposer(){
  if(!currentUser()){$('authOpen')?.click();return false}
  resetStoryComposer();const opened=showDialog('storyCreateDialog');
  // Keep the composer closed to the keyboard until the user taps its text field.
  return opened;
 }
 function previewStoryFile(){
  const input=$('storyCreateFile'),host=$('storyCreatePreview');if(!input||!host)return;
  revokePreview();host.replaceChildren();host.hidden=true;setStoryStatus('');
  const file=input.files?.[0];if(!file)return;
  const allowed=['image/jpeg','image/png','image/webp','video/mp4','video/webm'];
  if(!allowed.includes(file.type)){input.value='';setStoryStatus('اختر صورة JPG أو PNG أو WebP أو فيديو MP4 أو WebM.');return}
  if(file.size>MAX_STORY_BYTES){input.value='';setStoryStatus('حجم الملف أكبر من 25 ميغابايت. اختر ملفاً أصغر.');return}
  previewUrl=URL.createObjectURL(file);
  const media=document.createElement(file.type.startsWith('video/')?'video':'img');
  media.src=previewUrl;media.className='rim-story-preview-media';
  if(media.tagName==='VIDEO'){media.controls=true;media.playsInline=true;media.preload='metadata'}else media.alt='معاينة صورة القصة';
  const details=document.createElement('div');details.className='rim-story-preview-details';
  const label=document.createElement('b');label.textContent=file.name||'الوسائط المحددة';
  const size=document.createElement('small');size.textContent=(file.size/1024/1024).toFixed(1)+' ميغابايت';
  const remove=document.createElement('button');remove.type='button';remove.className='ghost';remove.textContent='إزالة';
  remove.addEventListener('click',()=>{revokePreview();input.value='';host.replaceChildren();host.hidden=true;setStoryStatus('')});
  details.append(label,size,remove);host.append(media,details);host.hidden=false;
 }
 async function publishStory(){
  if(storyBusy)return;
  const me=currentUser(),sb=window.rimSupabase,button=$('submitStory');
  const body=$('storyCreateText')?.value.trim()||'',file=$('storyCreateFile')?.files?.[0]||null;
  if(!me?.id){$('authOpen')?.click();return}
  if(body.length>700){setStoryStatus('النص أطول من الحد المسموح.');return}
  if(!body&&!file){setStoryStatus('اكتب شيئاً أو أضف صورة أو فيديو قبل النشر.');return}
  if(!sb?.from||!sb?.storage){setStoryStatus('خدمة القصص غير متاحة الآن. أعد تحميل الصفحة.');return}
  storyBusy=true;if(button)button.disabled=true;setStoryStatus(file?'جارٍ تجهيز الوسائط ورفعها...':'جارٍ نشر القصة...');
  let mediaPath=null;
  try{
   if(file){
    if(file.size>MAX_STORY_BYTES)throw new Error('حجم الملف أكبر من 25 ميغابايت.');
    let uploadFile=file;
    if(file.type.startsWith('image/')&&typeof window.rimPrepareImage==='function')uploadFile=await window.rimPrepareImage(file,{maxDimension:1920,maxBytes:8*1024*1024});
    if(uploadFile.size>MAX_STORY_BYTES)throw new Error('حجم الملف بعد التجهيز أكبر من 25 ميغابايت.');
    const extByType={'image/jpeg':'jpg','image/png':'png','image/webp':'webp','video/mp4':'mp4','video/webm':'webm'},extension=extByType[uploadFile.type];
    if(!extension)throw new Error('صيغة الملف الناتج غير مدعومة.');
    mediaPath=me.id+'/stories/'+crypto.randomUUID()+'.'+extension;
    const uploaded=await sb.storage.from('rim-posts').upload(mediaPath,uploadFile,{cacheControl:'3600',upsert:false,contentType:uploadFile.type});
    if(uploaded.error)throw uploaded.error;
   }
   setStoryStatus('جارٍ حفظ القصة...');
   const row={id:crypto.randomUUID(),user_id:me.id,body,expires_at:new Date(Date.now()+24*60*60*1000).toISOString()};
   if(mediaPath)row.media_path=mediaPath;
   const saved=await sb.from('stories').insert(row);
   if(saved.error)throw saved.error;
   const dialog=$('storyCreateDialog');if(dialog?.open)dialog.close();
   resetStoryComposer();toast('نُشرت قصتك. ستختفي تلقائياً بعد 24 ساعة.');
   try{await window.rimRefreshInboxPeople?.()}catch(error){console.warn('[experience v135] story refresh failed',error)}
  }catch(error){
   console.error('[experience v135] story publish failed',error);
   if(mediaPath){try{await sb.storage.from('rim-posts').remove([mediaPath])}catch(cleanupError){console.warn('[experience v135] failed story upload cleanup',cleanupError)}}
   setStoryStatus(error?.message?'تعذر نشر القصة: '+error.message:'تعذر نشر القصة. تحقق من الاتصال وحاول مجدداً.');
  }finally{storyBusy=false;if(button)button.disabled=false}
 }
 function installExitButton(){
  const heading=document.querySelector('#messages .rim-inbox-heading');
  if(!heading||$('rimExitMessengerV135'))return;
  const button=document.createElement('button');
  button.id='rimExitMessengerV135';button.type='button';
  button.className='rim-exit-messenger-v135';button.textContent='×';
  button.title='العودة إلى الرئيسية';button.setAttribute('aria-label','العودة إلى الرئيسية');
  heading.append(button);
 }
 function installLabels(){
  installExitButton();
  const exit=$('rimExitMessengerV135');
  if(exit){exit.title='العودة إلى الرئيسية';exit.setAttribute('aria-label','العودة إلى الرئيسية')}
  const direct=$('rimNewChatV85')||$('rimNewChatV86');
  if(direct){direct.title='بدء محادثة جديدة';direct.setAttribute('aria-label','بدء محادثة جديدة')}
  const group=$('rimNewGroupChatV133');
  if(group){group.title='إنشاء مجموعة محادثة';group.setAttribute('aria-label','إنشاء مجموعة محادثة')}
  const back=$('backChats');
  if(back){back.title='العودة إلى قائمة المحادثات';back.setAttribute('aria-label','العودة إلى قائمة المحادثات')}
  const plus=$('rimInboxPeople')?.querySelector('.rim-inbox-own-story .rim-inbox-story-plus');
  if(plus){plus.title='إضافة قصة جديدة';plus.setAttribute('aria-label','إضافة قصة جديدة')}
 }
 function install(){
  installLabels();
  $('storyCreateFile')?.addEventListener('change',previewStoryFile);
  $('submitStory')?.addEventListener('click',()=>void publishStory());
  $('storyCreateDialog')?.addEventListener('close',()=>{if(!storyBusy)resetStoryComposer()});
  $('rimHomeCreateCommunity')?.addEventListener('click',openSocialCommunity);
  document.addEventListener('click',event=>{
   const target=event.target?.nodeType===1?event.target:event.target?.parentElement;if(!target)return;
   const chatInfo=target.closest('#chatDetails');
   if(chatInfo){
    event.preventDefault();event.stopImmediatePropagation();
    const show=window.rimActiveConversationIsGroup?window.rimOpenChatGroupDetailsV139:window.rimShowChatInfo;
    if(typeof show==='function')Promise.resolve(show()).catch(error=>{console.error('[chat info] details action failed',error);toast('تعذر تحميل معلومات المحادثة. حاول مجدداً.')});
    else toast('معلومات المحادثة لم تجهز بعد. أعد تحميل الصفحة.');
    return;
   }
   const exit=target.closest('#rimExitMessengerV135');
   if(exit){event.preventDefault();event.stopImmediatePropagation();exitMessenger();return}
   const direct=target.closest('#rimNewChatV85,#rimNewChatV86');
   if(direct){event.preventDefault();event.stopImmediatePropagation();openDirectChat();return}
   const group=target.closest('#rimNewGroupChatV133');
   if(group){event.preventDefault();event.stopImmediatePropagation();openChatGroup();return}
   const plus=target.closest('#rimInboxPeople .rim-inbox-own-story .rim-inbox-story-plus');
   if(plus){event.preventDefault();event.stopImmediatePropagation();openStoryComposer();return}
   const homeStory=target.closest('#rimAddStory');
   if(homeStory){event.preventDefault();event.stopImmediatePropagation();openStoryComposer();return}
   const homeCommunity=target.closest('#rimHomeCreateCommunity');
   if(homeCommunity){event.preventDefault();event.stopImmediatePropagation();openSocialCommunity();return}
   if(target.closest('#backChats')){
    const layout=$('messages')?.querySelector('.rim-chat-layout');if(layout)layout.dataset.chatOpen='0';
    if($('chatView'))$('chatView').hidden=true;if($('chatList'))$('chatList').hidden=false;
    document.body.classList.remove('rim-messenger-conversation-open');
   }
  },true);
  const observer=new MutationObserver(installLabels);
  if(document.body)observer.observe(document.body,{childList:true,subtree:true});
  window.addEventListener('pagehide',revokePreview);
 }
 window.rimOpenStoryComposerV135=openStoryComposer;
 window.rimPublishStoryV135=publishStory;
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',install,{once:true});else install();
})();