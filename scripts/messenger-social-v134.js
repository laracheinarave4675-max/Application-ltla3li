/* Otla3li Messenger + social groups UX v134.
 * Story circles, working story viewer/text story composer, independent group-chat member picker.
 * This file only enhances UI flows; authorization remains enforced by Supabase RLS. */
(()=>{
 'use strict';
 const sb=window.rimSupabase;
 if(!sb)return;
 const $=id=>document.getElementById(id);
 const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n};
 const toast=message=>{const n=$('toast');if(!n)return;n.textContent=message;n.style.display='block';clearTimeout(n._rimSocial134Timer);n._rimSocial134Timer=setTimeout(()=>n.style.display='none',3200)};
 const validId=value=>/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(value||''));
 const profilePhoto=path=>path?(String(path).startsWith('http')?path:sb.storage.from('rim-avatars').getPublicUrl(path).data.publicUrl):'';
 let storyRows=[],storyProfiles=new Map(),storyIndex=0,activeStoryUser=null,peopleRequest=0,storiesChannel=null,authUserId=null;
 let storyRenderSeq=0,storyProgressFrame=0,storyProgressCleanup=null;
 let storyCurrentVideo=null,storyHoldActive=false,storyAutoRemaining=0,storyAutoDuration=7000,storyAutoStarted=0,storyPointer=null,storyHoldTimer=0;
 function currentUser(){return window.rimGetCurrentUser?.()||null}
 function acceptedFriendIds(){const value=window.rimGetAcceptedFriends?.();return value instanceof Set?value:new Set(value||[])}
 function storyDialog(){return $('storyViewerDialog')}
 function storyOwnerRows(userId){return storyRows.filter(row=>row.user_id===userId)}
 function buildAvatar(profile,sizeClass){
  const avatar=el('span','rim-inbox-avatar '+(sizeClass||''));const path=profile?.avatar_path;
  if(path){const img=el('img');img.alt='';img.loading='lazy';img.src=profilePhoto(path);avatar.append(img)}
  else avatar.textContent=(profile?.display_name||'ر').trim().slice(0,1)||'ر';
  return avatar;
 }
 function renderInboxPeople(){
  const host=$('rimInboxPeople');if(!host)return;
  const me=currentUser(),friends=window.rimGetFriends?.()||[],accepted=acceptedFriendIds();
  if(!me){host.replaceChildren(el('div','rim-inbox-people-empty','سجّل الدخول لرؤية الأشخاص والقصص.'));return}
  const activeByUser=new Map();
  storyRows.forEach(row=>{if(!activeByUser.has(row.user_id))activeByUser.set(row.user_id,[]);activeByUser.get(row.user_id).push(row)});
  const selfProfile=storyProfiles.get(me.id)||{id:me.id,display_name:'قصتي'};
  const people=friends.filter(person=>accepted.has(person.id)&&person.id!==me.id&&validId(person.id)&&activeByUser.has(person.id));
  people.sort((a,b)=>{
   const aTime=Math.max(...activeByUser.get(a.id).map(row=>new Date(row.created_at).getTime()||0));
   const bTime=Math.max(...activeByUser.get(b.id).map(row=>new Date(row.created_at).getTime()||0));
   return bTime-aTime||(a.display_name||'').localeCompare(b.display_name||'','ar');
  });
  host.replaceChildren();
  const own=el('button','rim-inbox-person rim-inbox-own-story');own.type='button';own.setAttribute('aria-label',activeByUser.has(me.id)?'عرض قصتك':'إضافة قصة');
  const ownAvatar=buildAvatar(selfProfile);const plus=el('span','rim-inbox-story-plus','＋');ownAvatar.append(plus);
  const ownStories=activeByUser.get(me.id)||[];if(ownStories.length)own.classList.add('has-story');
  own.append(ownAvatar,el('span','rim-inbox-person-name',ownStories.length?'قصتك':'أضف قصة'));
  own.addEventListener('click',()=>{if(ownStories.length)openStoryViewer(me.id,0);else openStoryComposer()});
  host.append(own);
  people.slice(0,40).forEach(person=>{
   const rows=activeByUser.get(person.id)||[],button=el('button','rim-inbox-person'+(rows.length?' has-story':''));button.type='button';
   button.setAttribute('aria-label',(person.display_name||'صديق')+' لديه قصة');
   button.append(buildAvatar(person),el('span','rim-inbox-person-name',person.display_name||'صديق'));
   button.addEventListener('click',()=>{
    openStoryViewer(person.id,0);
   });
   host.append(button);
  });
  if(!people.length)host.append(el('span','rim-inbox-people-hint','لا توجد قصص نشطة لدى أصدقائك الآن.'));
 }
 async function loadInboxStories(){
  const me=currentUser();if(!me)return;
  const ticket=++peopleRequest,accepted=acceptedFriendIds();
  const people=(window.rimGetFriends?.()||[]).filter(person=>accepted.has(person.id)&&validId(person.id));
  const ids=[me.id,...people.map(person=>person.id)];
  const [storiesResult,ownProfileResult]=await Promise.all([
   sb.from('stories').select('id,user_id,body,media_path,created_at,expires_at').in('user_id',ids).gt('expires_at',new Date().toISOString()).order('created_at',{ascending:true}).limit(500),
   sb.from('profiles').select('id,display_name,avatar_path,city').eq('id',me.id).maybeSingle()
  ]);
  if(ticket!==peopleRequest)return;
  if(storiesResult.error){
   storyRows=[];storyProfiles.clear();
   const host=$('rimInboxPeople');if(host){host.replaceChildren(el('div','rim-inbox-people-empty','تعذر تحميل القصص الآن. يمكنك استخدام قائمة المحادثات كالمعتاد.'))}
   console.warn('[messenger-v134] stories query failed',storiesResult.error.message);return;
  }
  storyRows=storiesResult.data||[];storyProfiles=new Map();
  if(ownProfileResult.data)storyProfiles.set(me.id,ownProfileResult.data);
  people.forEach(person=>storyProfiles.set(person.id,person));
  renderInboxPeople();
 }
 function openStoryComposer(){
  if(typeof window.rimOpenStoryComposerV135==='function'){window.rimOpenStoryComposerV135();return}
  if(!currentUser()){ $('authOpen')?.click();return}
  $('storyCreateText').value='';$('storyCreateStatus').textContent='';
  $('storyCreateDialog')?.showModal();
 }
 async function publishStory(){
  const me=currentUser(),text=$('storyCreateText')?.value.trim()||'',button=$('submitStory');
  if(!me){$('authOpen')?.click();return}
  if(text.length<1||text.length>700){$('storyCreateStatus').textContent='اكتب قصة من حرف واحد إلى 700 حرف.';return}
  button.disabled=true;$('storyCreateStatus').textContent='جارٍ نشر القصة...';
  const id=crypto.randomUUID(),now=Date.now();
  const result=await sb.from('stories').insert({id,user_id:me.id,body:text,expires_at:new Date(now+24*60*60*1000).toISOString()});
  button.disabled=false;
  if(result.error){$('storyCreateStatus').textContent='تعذر نشر القصة: '+result.error.message;return}
  $('storyCreateDialog').close();toast('نُشرت قصتك لمدة 24 ساعة');await loadInboxStories();
 }
 function stopStoryProgress(){
  if(storyHoldTimer){clearTimeout(storyHoldTimer);storyHoldTimer=0}
  storyPointer=null;storyHoldActive=false;storyAutoStarted=0;storyAutoRemaining=0;storyCurrentVideo=null;
  if(storyProgressFrame){cancelAnimationFrame(storyProgressFrame);storyProgressFrame=0}
  if(storyProgressCleanup){try{storyProgressCleanup()}catch(error){console.warn('[stories] progress cleanup failed',error)}storyProgressCleanup=null}
 }
 function runTimedStoryProgress(fill){
  if(!fill||storyHoldActive||!storyAutoRemaining)return;
  if(storyProgressFrame){cancelAnimationFrame(storyProgressFrame);storyProgressFrame=0}
  const startingRemaining=storyAutoRemaining;
  storyAutoStarted=performance.now();
  const started=storyAutoStarted;
  const tick=now=>{
   if(!storyDialog()?.open||storyHoldActive){storyProgressFrame=0;return}
   const elapsed=Math.max(0,now-started);
   const remaining=Math.max(0,startingRemaining-elapsed);
   const complete=storyAutoDuration-remaining;
   fill.style.width=(Math.min(1,complete/storyAutoDuration)*100).toFixed(2)+'%';
   if(remaining<=0){
    storyAutoRemaining=0;storyAutoStarted=0;storyProgressFrame=0;moveStory(1);return;
   }
   storyProgressFrame=requestAnimationFrame(tick);
  };
  storyProgressFrame=requestAnimationFrame(tick);
 }
 function pauseStoryPlayback(){
  if(storyHoldActive)return;
  storyHoldActive=true;
  if(storyHoldTimer){clearTimeout(storyHoldTimer);storyHoldTimer=0}
  if(storyProgressFrame){
   if(!storyCurrentVideo&&storyAutoStarted)storyAutoRemaining=Math.max(0,storyAutoRemaining-(performance.now()-storyAutoStarted));
   storyAutoStarted=0;cancelAnimationFrame(storyProgressFrame);storyProgressFrame=0;
  }
  if(storyCurrentVideo&&!storyCurrentVideo.paused)storyCurrentVideo.pause();
  storyDialog()?.classList.add('rim-story-held');
  if(navigator.vibrate)try{navigator.vibrate(10)}catch(error){}
 }
 function resumeStoryPlayback(){
  if(!storyHoldActive)return;
  storyHoldActive=false;
  storyDialog()?.classList.remove('rim-story-held');
  if(storyCurrentVideo){
   if(storyCurrentVideo.paused)Promise.resolve(storyCurrentVideo.play()).catch(()=>{});
  }else if(storyAutoRemaining>0)runTimedStoryProgress($('storyViewerProgress')?.querySelector('.rim-story-progress-track i.current'));
 }
 function renderStoryProgress(rows,index){
  const host=$('storyViewerProgress');host.replaceChildren();
  let currentFill=null;
  rows.forEach((row,i)=>{
   const track=el('span','rim-story-progress-track'),fill=el('i','');
   if(i<index)fill.classList.add('done');
   if(i===index){fill.classList.add('current');currentFill=fill}
   track.append(fill);host.append(track);
  });
  return currentFill;
 }
 function startTimedStoryProgress(fill,duration=7000){
  if(!fill)return;
  storyCurrentVideo=null;storyAutoDuration=duration;storyAutoRemaining=duration;storyAutoStarted=0;
  fill.style.width='0%';
  if(!storyHoldActive)runTimedStoryProgress(fill);
 }
 function startVideoStoryProgress(video,fill){
  if(!video||!fill)return;
  storyCurrentVideo=video;storyAutoRemaining=0;storyAutoStarted=0;
  let frame=0,ended=false;
  const playOverlay=document.createElement('button');
  playOverlay.type='button';playOverlay.className='rim-story-play-button-v139';playOverlay.textContent='▶ تشغيل الفيديو';playOverlay.hidden=true;
  const mediaHost=video.parentElement;if(mediaHost)mediaHost.append(playOverlay);
  playOverlay.addEventListener('click',async()=>{
   try{await video.play();playOverlay.hidden=true}
   catch(error){toast('تعذر تشغيل الفيديو. حاول مرة أخرى.')}
  });
  const update=()=>{
   const duration=Number(video.duration);
   const current=Number(video.currentTime)||0;
   const progress=Number.isFinite(duration)&&duration>0?Math.min(1,current/duration):0;
   fill.style.width=(progress*100).toFixed(2)+'%';
  };
  const stopFrame=()=>{if(frame){cancelAnimationFrame(frame);frame=0}};
  const tick=()=>{
   update();
   if(!video.paused&&!video.ended)frame=requestAnimationFrame(tick);
   else frame=0;
  };
  const onPlay=()=>{playOverlay.hidden=true;stopFrame();tick()};
  const onPause=()=>{stopFrame();update()};
  const onEnded=()=>{
   if(ended)return;
   ended=true;stopFrame();fill.style.width='100%';moveStory(1);
  };
  video.addEventListener('play',onPlay);
  video.addEventListener('pause',onPause);
  video.addEventListener('timeupdate',update);
  video.addEventListener('loadedmetadata',update);
  video.addEventListener('seeking',update);
  video.addEventListener('ended',onEnded);
  storyProgressCleanup=()=>{
   stopFrame();
   video.removeEventListener('play',onPlay);
   video.removeEventListener('pause',onPause);
   video.removeEventListener('timeupdate',update);
   video.removeEventListener('loadedmetadata',update);
   video.removeEventListener('seeking',update);
   video.removeEventListener('ended',onEnded);
   playOverlay.remove();
   try{video.pause();video.currentTime=0}catch(error){console.warn('[stories] could not stop previous video',error)}
  };
  update();
  if(!video.paused)onPlay();
  else{
   // The story viewer was opened by a user gesture; attempt autoplay, but keep controls if blocked.
   Promise.resolve(video.play()).then(()=>{playOverlay.hidden=true}).catch(()=>{update();playOverlay.hidden=false});
  }
 }
 async function renderCurrentStory(){
  stopStoryProgress();
  const renderSeq=++storyRenderSeq;
  const me=currentUser(),rows=storyOwnerRows(activeStoryUser),story=rows[storyIndex],host=$('storyViewerContent');
  if(!story||!host){storyDialog()?.close();return}
  const owner=storyProfiles.get(activeStoryUser)||{display_name:'عضو اطلعلي'},mine=!!me&&story.user_id===me.id;
  let storyVideo=null;
  host.replaceChildren();
  const header=el('div','rim-story-owner');header.append(buildAvatar(owner),el('div','rim-story-owner-copy',owner.display_name||'عضو اطلعلي'),el('small','',new Date(story.created_at).toLocaleString('ar-MR',{hour:'2-digit',minute:'2-digit'})));host.append(header);
  const content=el('div','rim-story-content');
  if(story.media_path){
   const isVideo=/\.(mp4|webm)(?:$|\?)/i.test(story.media_path),media=el(isVideo?'video':'img','rim-story-media');
   if(isVideo){media.controls=false;media.playsInline=true;media.preload='auto';media.disablePictureInPicture=true;media.setAttribute('aria-label','فيديو القصة');media.setAttribute('controlslist','nodownload noplaybackrate');storyVideo=media}else{media.alt='وسائط الحالة';media.loading='eager'}
   if(window.rimSetPostMedia)await window.rimSetPostMedia(media,story.media_path);
   else{const signed=await sb.storage.from('rim-posts').createSignedUrl(story.media_path,3600);if(signed.data?.signedUrl)media.src=signed.data.signedUrl}
   if(renderSeq!==storyRenderSeq)return;
   content.append(media);
  }
  if(story.body)content.append(el('p','rim-story-body',story.body));
  if(!story.body&&!story.media_path)content.append(el('p','rim-story-body','لا يحتوي هذا التحديث على نص.'));
  host.append(content);
  if(renderSeq!==storyRenderSeq)return;
  const storyCount=$('storyViewerCount');
  if(storyCount)storyCount.textContent=(storyIndex+1).toLocaleString('ar-MR')+' / '+rows.length.toLocaleString('ar-MR');
  const progressFill=renderStoryProgress(rows,storyIndex);
  if(storyVideo)startVideoStoryProgress(storyVideo,progressFill);
  else startTimedStoryProgress(progressFill,story.media_path?6500:7000);
  const deleteButton=$('storyDeleteV135'),ownerActions=$('storyOwnerActionsV139'),moreButton=$('storyViewerMore'),replyBar=$('storyReplyBarV139');
  if(ownerActions)ownerActions.hidden=true;
  if(moreButton)moreButton.hidden=!mine;
  if(replyBar)replyBar.hidden=mine;
  if(deleteButton){
   deleteButton.hidden=!mine;
   deleteButton.onclick=async()=>{
    if(!mine||!currentUser()||currentUser().id!==story.user_id)return;
    const confirmed=window.rimConfirm?await window.rimConfirm('هل تريد حذف هذه القصة؟','حذف القصة'):window.confirm('هل تريد حذف هذه القصة؟');
    if(!confirmed)return;
    deleteButton.disabled=true;
    const removal=await sb.from('stories').delete().eq('id',story.id).eq('user_id',me.id);
    deleteButton.disabled=false;
    if(removal.error){toast('تعذر حذف القصة: '+removal.error.message);return}
    if(story.media_path){const mediaCleanup=await sb.storage.from('rim-posts').remove([story.media_path]);if(mediaCleanup.error)console.warn('[stories] deleted story media cleanup failed',mediaCleanup.error.message)}
    storyRows=storyRows.filter(row=>row.id!==story.id);
    const remaining=storyOwnerRows(activeStoryUser);
    if(remaining.length){storyIndex=Math.min(storyIndex,remaining.length-1);await renderCurrentStory()}
    else storyDialog()?.close();
    renderInboxPeople();toast('حُذفت القصة');
   };
  }
  document.dispatchEvent(new CustomEvent('rim:story-render',{detail:{id:story.id,mine:mine}}));
 }
 function openStoryViewer(userId,index){
  const rows=storyOwnerRows(userId);if(!rows.length)return;
  activeStoryUser=userId;storyIndex=Math.max(0,Math.min(index,rows.length-1));
  const dialog=storyDialog();if(!dialog)return;
  if(!dialog.open)dialog.showModal();void renderCurrentStory();
 }
 function storyUserOrder(){
  const me=currentUser(),available=new Set(storyRows.map(row=>row.user_id)),order=[];
  if(me?.id&&available.has(me.id))order.push(me.id);
  const accepted=acceptedFriendIds();
  const friends=(window.rimGetFriends?.()||[]).filter(person=>person?.id&&person.id!==me?.id&&accepted.has(person.id)&&available.has(person.id));
  const latest=userId=>Math.max(0,...storyOwnerRows(userId).map(row=>new Date(row.created_at).getTime()||0));
  friends.sort((a,b)=>latest(b.id)-latest(a.id)||(a.display_name||'').localeCompare(b.display_name||'','ar'));
  friends.forEach(person=>{if(!order.includes(person.id))order.push(person.id)});
  return order;
 }
 function moveStory(direction){
  if(direction!==1&&direction!==-1)return;
  const rows=storyOwnerRows(activeStoryUser),next=storyIndex+direction;
  if(next>=0&&next<rows.length){storyIndex=next;void renderCurrentStory();return}
  const owners=storyUserOrder(),ownerIndex=owners.indexOf(activeStoryUser),nextOwner=owners[ownerIndex+direction];
  if(!nextOwner){if(direction>0)storyDialog()?.close();return}
  activeStoryUser=nextOwner;
  const nextRows=storyOwnerRows(nextOwner);
  storyIndex=direction>0?0:Math.max(0,nextRows.length-1);
  void renderCurrentStory();
 }
 async function openAddMembers(conversationId){
  const me=currentUser();if(!me||!validId(conversationId))return;
  const conv=await sb.from('conversations').select('id,created_by,is_group,group_id').eq('id',conversationId).maybeSingle();
  if(conv.error||!conv.data||!conv.data.is_group||conv.data.group_id||conv.data.created_by!==me.id){toast('إضافة الأعضاء متاحة لمنشئ مجموعة المحادثة فقط.');return}
  const existing=await sb.from('conversation_members').select('user_id').eq('conversation_id',conversationId);
  if(existing.error){toast('تعذر تحميل أعضاء المجموعة.');return}
  const already=new Set((existing.data||[]).map(row=>row.user_id));
  const friends=window.rimGetFriends?.()||[],accepted=acceptedFriendIds();
  const blocks=await sb.from('user_blocks').select('blocker_id,blocked_id').or('blocker_id.eq.'+me.id+',blocked_id.eq.'+me.id);
  if(blocks.error){toast('تعذر التحقق من قائمة الحظر.');return}
  const blocked=new Set((blocks.data||[]).flatMap(row=>[row.blocker_id,row.blocked_id]));
  const choices=friends.filter(person=>accepted.has(person.id)&&!already.has(person.id)&&!blocked.has(person.id));
  const host=$('chatGroupAddList');host.replaceChildren();
  if(!choices.length)host.append(el('div','empty','لا يوجد أصدقاء جدد يمكن إضافتهم حالياً.'));
  choices.forEach(person=>{
   const label=el('label','rim-group-invite-row');label.dataset.chatGroupAddRow='1';label.dataset.search=(person.display_name+' '+(person.city||'')).toLowerCase();
   const check=el('input');check.type='checkbox';check.value=person.id;check.dataset.chatGroupAddUser='1';
   const copy=el('span');copy.append(el('b','',person.display_name||'عضو اطلعلي'),el('small','',person.city||'موريتانيا'));label.append(check,copy);host.append(label);
  });
  $('chatGroupAddSearch').value='';$('chatGroupAddStatus').textContent='';
  $('chatGroupAddSearch').oninput=()=>{const q=$('chatGroupAddSearch').value.trim().toLowerCase();host.querySelectorAll('[data-chat-group-add-row]').forEach(row=>row.hidden=!!q&&!row.dataset.search.includes(q))};
  $('submitChatGroupAdd').onclick=async()=>{
   const ids=Array.from(host.querySelectorAll('input[data-chat-group-add-user]:checked')).map(node=>node.value);
   if(!ids.length){$('chatGroupAddStatus').textContent='اختر عضواً واحداً على الأقل.';return}
   const button=$('submitChatGroupAdd');button.disabled=true;$('chatGroupAddStatus').textContent='جارٍ إضافة الأعضاء...';
   const insert=await sb.from('conversation_members').insert(ids.map(user_id=>({conversation_id:conversationId,user_id})));
   button.disabled=false;
   if(insert.error){$('chatGroupAddStatus').textContent='تعذرت إضافة الأعضاء: '+insert.error.message;return}
   $('chatGroupAddDialog').close();toast('أُضيف الأعضاء إلى مجموعة المحادثة');
   $('chatInfoDialog')?.close();$('chatDetails')?.click();
  };
  $('chatGroupAddDialog').showModal();
 }
 window.rimRefreshInboxPeople=loadInboxStories;
 window.rimOpenStatusViewerV140=async function(userId){if(!userId)return false;if(!storyRows.some(row=>row.user_id===userId))await loadInboxStories();if(!storyRows.some(row=>row.user_id===userId))return false;openStoryViewer(userId,0);return true};
 window.rimOpenChatGroupAddMembers=openAddMembers;
 document.querySelectorAll('[data-action="story"]').forEach(button=>{button.onclick=event=>{event.preventDefault();openStoryComposer()}});
 // Story publishing is owned by the v135 shared text/media composer.
 $('storyViewerDialog')?.addEventListener('close',stopStoryProgress);
 $('storyViewerMore')?.addEventListener('click',event=>{event.preventDefault();event.stopPropagation();const ownerActions=$('storyOwnerActionsV139');if(ownerActions)ownerActions.hidden=!ownerActions.hidden});
 $('storyViewerDialog')?.addEventListener('pointerdown',event=>{
  const dialog=storyDialog(),target=event.target?.nodeType===1?event.target:event.target?.parentElement;
  if(!dialog||!target||target.closest('button,input,textarea,select,a,[contenteditable="true"],#storyReplyBarV139'))return;
  if(!target.closest('#storyViewerContent'))return;
  if(storyPointer){if(storyHoldTimer)clearTimeout(storyHoldTimer);if(storyPointer.held)resumeStoryPlayback()}
  storyPointer={pointerId:event.pointerId,x:event.clientX,y:event.clientY,held:false};
  storyHoldTimer=setTimeout(()=>{
   if(!storyPointer||storyPointer.pointerId!==event.pointerId)return;
   storyPointer.held=true;pauseStoryPlayback();
  },220);
 });
 $('storyViewerDialog')?.addEventListener('pointerup',event=>{
  if(!storyPointer)return;
  const pointer=storyPointer,dialog=storyDialog(),target=event.target?.nodeType===1?event.target:event.target?.parentElement;
  if(storyHoldTimer){clearTimeout(storyHoldTimer);storyHoldTimer=0}
  storyPointer=null;
  if(pointer.held){resumeStoryPlayback();event.preventDefault();return}
  if(!dialog||!target||target.closest('button,input,textarea,select,a,[contenteditable="true"],#storyReplyBarV139'))return;
  if(!target.closest('#storyViewerContent'))return;
  const dx=event.clientX-pointer.x,dy=event.clientY-pointer.y;
   if(Math.abs(dy)>70&&Math.abs(dy)>Math.abs(dx)*1.5){
    event.preventDefault();
    if(dy>0){try{dialog.close()}catch(_){}stopStoryProgress();return}
    const ownerActions=$('storyOwnerActionsV139');
    if(ownerActions&&activeStoryUser===currentUser()?.id){ownerActions.hidden=false;return}
    const replyInput=$('storyReplyTextV139');if(replyInput)replyInput.focus();
    return;
   }
   if(Math.abs(event.clientX-pointer.x)>20||Math.abs(event.clientY-pointer.y)>20)return;
  event.preventDefault();
  const rect=dialog.getBoundingClientRect();
  moveStory(event.clientX>=rect.left+rect.width/2?1:-1);
 });
 ['pointercancel','lostpointercapture'].forEach(name=>$('storyViewerDialog')?.addEventListener(name,()=>{
  if(storyHoldTimer){clearTimeout(storyHoldTimer);storyHoldTimer=0}
  storyPointer=null;resumeStoryPlayback();
 }));
 $('storyViewerDialog')?.addEventListener('contextmenu',event=>event.preventDefault());
 document.addEventListener('keydown',event=>{
  if(!storyDialog()?.open)return;
  if(event.key==='ArrowRight')moveStory(1);
  if(event.key==='ArrowLeft')moveStory(-1);
  if(event.key==='Escape'&&storyDialog()?.open)stopStoryProgress();
 });
 async function sendStoryReply(value){
  const me=currentUser(),text=String(value||'').trim(),peerId=activeStoryUser;
  if(!me||!peerId){toast('سجّل الدخول للرد على الحالة.');return false}
  if(peerId===me.id){toast('هذه حالتك. يمكنك الاطلاع على المشاهدات أو حذفها.');return false}
  if(!text)return false;
  const button=$('storySendReplyV139');if(button)button.disabled=true;
  try{
   const conversation=await sb.rpc('get_or_create_direct_conversation',{p_peer_id:peerId});
   if(conversation.error||!conversation.data){toast('تعذر فتح محادثة للرد: '+(conversation.error?.message||'حاول مجدداً.'));return false}
   const sent=await sb.from('messages').insert({conversation_id:conversation.data,sender_id:me.id,body:text});
   if(sent.error){toast('تعذر إرسال الرد: '+sent.error.message);return false}
   $('storyReplyTextV139').value='';
   storyDialog()?.close();
   toast('أُرسل ردك إلى المحادثة');
   const owner=storyProfiles.get(peerId)||{};
   if(typeof window.rimOpenConversation==='function')await window.rimOpenConversation(conversation.data,owner.display_name||'محادثة',{peerId:peerId});
   return true;
  }finally{if(button)button.disabled=false}
 }
 $('storySendReplyV139')?.addEventListener('click',()=>void sendStoryReply($('storyReplyTextV139')?.value));
 $('storyReplyTextV139')?.addEventListener('keydown',event=>{if(event.key==='Enter'&&!event.shiftKey){event.preventDefault();void sendStoryReply($('storyReplyTextV139').value)}});
 document.querySelectorAll('#storyReplyBarV139 [data-story-reaction]').forEach(button=>button.addEventListener('click',()=>void sendStoryReply(button.dataset.storyReaction)));
 document.addEventListener('visibilitychange',()=>{if(document.hidden)pauseStoryPlayback();else if(storyDialog()?.open)resumeStoryPlayback()});
 const pending=$('pendingCount');
 if(pending)new MutationObserver(()=>{const badge=$('pendingCountBadge');if(badge)badge.textContent=(pending.textContent.match(/\d+/)||['0'])[0]}).observe(pending,{childList:true,characterData:true,subtree:true});
 window.addEventListener('rim:friends-loaded',()=>void loadInboxStories());
 sb.auth.onAuthStateChange((_event,session)=>{
  const next=session?.user?.id||null;
  if(next!==authUserId){authUserId=next;storyRows=[];storyProfiles.clear();if(storiesChannel)sb.removeChannel(storiesChannel);storiesChannel=null;
   if(next){storiesChannel=sb.channel('rim-inbox-stories-v134-'+next).on('postgres_changes',{event:'*',schema:'public',table:'stories'},()=>void loadInboxStories()).subscribe();void loadInboxStories()}
   else renderInboxPeople();
  }
 });
 document.addEventListener('visibilitychange',()=>{if(!document.hidden&&currentUser())void loadInboxStories()});
 if(currentUser()){authUserId=currentUser().id;void loadInboxStories();storiesChannel=sb.channel('rim-inbox-stories-v134-'+authUserId).on('postgres_changes',{event:'*',schema:'public',table:'stories'},()=>void loadInboxStories()).subscribe()}
 else renderInboxPeople();
})();