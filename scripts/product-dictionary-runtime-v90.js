
(function(){
'use strict';
const sb=window.rimSupabase;if(!sb)return;
const $=id=>document.getElementById(id);
let user=null,myProfile=null,publicId=null,publicData=null,publicPosts=[],publicTab='posts',publicProducts=[],storyGroups=[],storyOwner=null,storyItems=[],storyIndex=0;
const toast=message=>{const el=$('toast');if(!el)return;el.textContent=message;el.style.display='block';clearTimeout(el._rimDictionaryTimer);el._rimDictionaryTimer=setTimeout(()=>el.style.display='none',3400)};
const avatarUrl=path=>window.rimImageUrl?window.rimImageUrl('rim-avatars',path):'';
const imageUrl=path=>path||'';
function switchScreen(id){window.rimDismissTransientLayers?.('screen-navigation');document.querySelectorAll('.screen').forEach(node=>node.classList.toggle('active',node.id===id));document.querySelectorAll('[data-tab]').forEach(node=>node.classList.toggle('active',node.dataset.tab===id));window.scrollTo({top:0,behavior:'smooth'})}
function paintAvatar(node,path,label){
 if(!node)return;node.replaceChildren();node.classList.toggle('has-photo',!!path);
 if(path){const img=document.createElement('img');img.className='rim-avatar-photo';img.alt='';img.loading='lazy';img.src=avatarUrl(path);img.onerror=()=>{node.classList.remove('has-photo');node.textContent=(label||'ر').slice(0,1)};node.append(img)}
 else node.textContent=(label||'ر').slice(0,1);
}
function paintCover(node,path){
 if(!node)return;
 if(path){const url=avatarUrl(path);node.style.backgroundImage='linear-gradient(100deg,rgba(3,48,35,.20),rgba(3,48,35,.02)),url("'+url.replace(/"/g,'%22')+'")';node.style.backgroundSize='cover';node.style.backgroundPosition='center'}
 else{node.style.backgroundImage='';node.style.backgroundSize='';node.style.backgroundPosition=''}
}
function formatDate(value){try{return new Date(value).toLocaleString('ar-MR',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})}catch{return ''}}
async function loadOwnProfile(){
 if(!user)return;
 const result=await sb.from('profiles').select('id,display_name,city,bio,avatar_path,cover_path,username').eq('id',user.id).maybeSingle();
 if(result.error){toast('تعذر تحديث غلاف الحساب: '+result.error.message);return}
 myProfile=result.data||null;paintCover(document.querySelector('.rim-profile-cover'),myProfile?.cover_path);
}
$('changeProfileCover')?.addEventListener('click',()=>{if(!user){$('authOpen')?.click();return}$('profileCoverFile')?.click()});
$('removeProfileCover')?.addEventListener('click',async()=>{
 if(!user||!myProfile?.cover_path){toast('لا توجد صورة غلاف لإزالتها.');return}
 const button=$('removeProfileCover');button.disabled=true;const old=myProfile.cover_path;
 const update=await sb.from('profiles').update({cover_path:null}).eq('id',user.id);
 if(update.error){button.disabled=false;toast('تعذر إزالة الغلاف: '+update.error.message);return}
 myProfile.cover_path=null;paintCover(document.querySelector('.rim-profile-cover'),null);
 if(old&&String(old).startsWith(user.id+'/'))await sb.storage.from('rim-avatars').remove([old]);
 button.disabled=false;toast('أُزيلت صورة الغلاف.');
});
$('profileCoverFile')?.addEventListener('change',async()=>{
 const input=$('profileCoverFile'),file=input.files?.[0];input.value='';if(!file||!user)return;
 if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>15*1024*1024){toast('اختر صورة JPG أو PNG أو WebP لا تتجاوز 15 ميغابايت.');return}
 let path=null;const button=$('changeProfileCover');if(button)button.disabled=true;
 try{
  const optimized=await window.rimPrepareImage(file,{maxDimension:1600,maxBytes:1800*1024});
  const ext=optimized.type==='image/png'?'png':optimized.type==='image/webp'?'webp':'jpg';
  path=user.id+'/covers/'+crypto.randomUUID()+'.'+ext;
  const upload=await sb.storage.from('rim-avatars').upload(path,optimized,{upsert:false,contentType:optimized.type});
  if(upload.error){path=null;toast('تعذر رفع صورة الغلاف: '+upload.error.message);return}
  const old=myProfile?.cover_path||null;
  const saved=await sb.from('profiles').update({cover_path:path}).eq('id',user.id).select('id,cover_path').single();
  if(saved.error){await sb.storage.from('rim-avatars').remove([path]);path=null;toast('تعذر حفظ صورة الغلاف: '+saved.error.message);return}
  myProfile=myProfile||{id:user.id};myProfile.cover_path=path;paintCover(document.querySelector('.rim-profile-cover'),path);
  if(old&&old!==path&&String(old).startsWith(user.id+'/'))await sb.storage.from('rim-avatars').remove([old]);
  toast('تم تحديث صورة الغلاف.');
 }catch(error){if(path)await sb.storage.from('rim-avatars').remove([path]);toast(error?.message||'تعذر تجهيز صورة الغلاف.')}
 finally{if(button)button.disabled=false}
});

async function renderStories(){
 const host=$('rimStories');if(!host)return;const add=$('rimAddStory');host.replaceChildren();if(add)host.append(add);
 if(!user){const hint=document.createElement('span');hint.className='rim-stories-loading';hint.textContent='سجّل الدخول لمشاهدة القصص وإضافتها.';host.append(hint);return}
 const result=await sb.from('stories').select('id,user_id,body,media_path,created_at,expires_at').gt('expires_at',new Date().toISOString()).order('created_at',{ascending:false}).limit(120);
 if(result.error){const hint=document.createElement('span');hint.className='rim-stories-loading';hint.textContent='تعذر تحميل القصص حالياً.';host.append(hint);return}
 const rows=result.data||[],ids=[...new Set(rows.map(x=>x.user_id))];
 if(!ids.length){const hint=document.createElement('span');hint.className='rim-stories-loading';hint.textContent='لا توجد قصص نشطة بعد.';host.append(hint);storyGroups=[];return}
 const people=await sb.from('profiles').select('id,display_name,avatar_path').in('id',ids);
 const profileMap=new Map((people.data||[]).map(person=>[person.id,person]));
 const grouped=new Map();rows.forEach(item=>{if(!grouped.has(item.user_id))grouped.set(item.user_id,[]);grouped.get(item.user_id).push(item)});
 storyGroups=[...grouped.entries()].map(([id,items])=>({id,items,profile:profileMap.get(id)||{display_name:'عضو اطلعلي'}}));
 storyGroups.forEach(group=>{
  const button=document.createElement('button');button.type='button';button.className='rim-story-user';button.dataset.storyOwner=group.id;
  const ring=document.createElement('span');ring.className='ring';const av=document.createElement('span');av.className='avatar';paintAvatar(av,group.profile.avatar_path,group.profile.display_name);ring.append(av);
  const name=document.createElement('small');name.textContent=group.id===user.id?'قصتك':group.profile.display_name||'عضو اطلعلي';button.append(ring,name);host.append(button);
 });
}
function renderStoryViewer(){
 const item=storyItems[storyIndex];if(!item)return;const profile=storyOwner?.profile||{};
 paintAvatar($('rimStoryViewerAvatar'),profile.avatar_path,profile.display_name||'ر');
 $('rimStoryViewerName').textContent=profile.display_name||'عضو اطلعلي';
 $('rimStoryViewerTime').textContent=formatDate(item.created_at)+' · تنتهي خلال 24 ساعة من النشر';
 $('rimStoryViewerBody').textContent=item.body||'';
 const image=$('rimStoryViewerImage');if(item.media_path){image.hidden=false;window.rimSetPostMedia(image,item.media_path);image.onerror=()=>{image.hidden=true}}else{image.hidden=true;image.removeAttribute('src')}
 $('rimStoryProgress').style.background='linear-gradient(90deg,#22c58d '+Math.round((storyIndex+1)/storyItems.length*100)+'%,#ffffff35 0)';
 $('rimStoryPrev').disabled=storyIndex===0;$('rimStoryNext').textContent=storyIndex===storyItems.length-1?'إغلاق':'التالي';$('rimStoryDelete').hidden=item.user_id!==user?.id;
 document.dispatchEvent(new CustomEvent('rim:story-render',{detail:{id:item.id,ownerId:item.user_id,mine:item.user_id===user?.id}}));
}
function openStoryGroup(ownerId){storyOwner=storyGroups.find(group=>group.id===ownerId);if(!storyOwner)return;storyItems=storyOwner.items;storyIndex=0;renderStoryViewer();$('rimStoryViewerDialog')?.showModal()}
$('rimStories')?.addEventListener('click',async event=>{const button=event.target.closest('[data-story-owner]');if(!button)return;const ownerId=button.dataset.storyOwner;if(typeof window.rimOpenStatusViewerV140==='function'){try{if(await window.rimOpenStatusViewerV140(ownerId))return}catch(error){console.warn('[status-v140]',error?.message||error)}}openStoryGroup(ownerId)});
$('rimAddStory')?.addEventListener('click',()=>{if(!user){$('authOpen')?.click();return}$('rimStoryBody').value='';$('rimStoryFile').value='';$('rimStoryFileHint').textContent='تختفي القصة تلقائياً بعد 24 ساعة.';$('rimStoryCreateDialog').showModal()});
$('rimPublishStory')?.addEventListener('click',async()=>{
 if(!user){$('authOpen')?.click();return}const body=$('rimStoryBody').value.trim(),file=$('rimStoryFile').files?.[0];
 if(!body&&!file){toast('اكتب نصاً أو أرفق صورة للقصة.');return}if(body.length>500){toast('الحد الأقصى للقصة 500 حرف.');return}
 if(file&&(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>15*1024*1024)){toast('اختر صورة JPG أو PNG أو WebP لا تتجاوز 15 ميغابايت.');return}
 const button=$('rimPublishStory');button.disabled=true;let path=null;
 try{
  if(file){
   const optimized=await window.rimPrepareImage(file,{maxDimension:1600,maxBytes:4*1024*1024});
   const ext=optimized.type==='image/png'?'png':optimized.type==='image/webp'?'webp':'jpg';path=user.id+'/stories/'+crypto.randomUUID()+'.'+ext;
   const upload=await sb.storage.from('rim-posts').upload(path,optimized,{upsert:false,contentType:optimized.type});
   if(upload.error){path=null;toast('تعذر رفع صورة القصة: '+upload.error.message);return}
  }
  const saved=await sb.from('stories').insert({user_id:user.id,body,media_path:path});
  if(saved.error){if(path)await sb.storage.from('rim-posts').remove([path]);path=null;toast('تعذر نشر القصة: '+saved.error.message);return}
  $('rimStoryCreateDialog').close();toast('نُشرت قصتك وستنتهي بعد 24 ساعة.');await renderStories();
 }catch(error){if(path)await sb.storage.from('rim-posts').remove([path]);toast(error?.message||'حدث خطأ أثناء نشر القصة.')}
 finally{button.disabled=false}
});
$('rimStoryFile')?.addEventListener('change',()=>{const file=$('rimStoryFile').files?.[0];$('rimStoryFileHint').textContent=file?'الصورة المختارة: '+file.name+' — ستنتهي القصة بعد 24 ساعة.':'تختفي القصة تلقائياً بعد 24 ساعة.'});
$('rimStoryPrev')?.addEventListener('click',()=>{if(storyIndex>0){storyIndex--;renderStoryViewer()}});
$('rimStoryNext')?.addEventListener('click',()=>{if(storyIndex<storyItems.length-1){storyIndex++;renderStoryViewer()}else $('rimStoryViewerDialog').close()});
$('rimStoryDelete')?.addEventListener('click',async()=>{
 const item=storyItems[storyIndex];if(!item||item.user_id!==user?.id)return;
 const removed=await sb.from('stories').delete().eq('id',item.id).eq('user_id',user.id);
 if(removed.error){toast('تعذر حذف القصة: '+removed.error.message);return}
 if(item.media_path)await sb.storage.from('rim-posts').remove([item.media_path]);
 toast('حُذفت القصة.');$('rimStoryViewerDialog').close();await renderStories();
});

function publicButtons(relation,blocked){
 $('rimPublicFriend').disabled=blocked||relation.kind==='accepted';
 $('rimPublicFriend').textContent=blocked?'محظور':relation.kind==='accepted'?'صديقان':relation.kind==='incoming'?'قبول طلب الصداقة':relation.kind==='outgoing'?'إلغاء الطلب':'إضافة صديق';
 $('rimPublicMessage').disabled=blocked||relation.kind!=='accepted';
 $('rimPublicMessage').textContent=relation.kind==='accepted'?'مراسلة':'المراسلة بعد الصداقة';
 $('rimPublicBlock').textContent=blocked?'إلغاء الحظر':'حظر الحساب';
}
async function getRelationship(targetId){
 const [blocks,requests]=await Promise.all([
  sb.from('user_blocks').select('blocked_id').eq('blocker_id',user.id).eq('blocked_id',targetId).maybeSingle(),
  sb.from('friend_requests').select('id,sender_id,recipient_id,status,created_at').or('sender_id.eq.'+user.id+',recipient_id.eq.'+user.id).order('created_at',{ascending:false}).limit(300)
 ]);
 const related=(requests.data||[]).filter(row=>(row.sender_id===user.id&&row.recipient_id===targetId)||(row.sender_id===targetId&&row.recipient_id===user.id));
 const accepted=related.find(row=>row.status==='accepted'),incoming=related.find(row=>row.sender_id===targetId&&row.status==='pending'),outgoing=related.find(row=>row.sender_id===user.id&&row.status==='pending');
 return {blocked:!!blocks.data,relation:accepted?{kind:'accepted',item:accepted}:incoming?{kind:'incoming',item:incoming}:outgoing?{kind:'outgoing',item:outgoing}:{kind:'none',item:null},error:blocks.error||requests.error};
}
async function loadPublicContent(kind){
 if(!publicId)return;publicTab=kind;$('rimPublicTabs').querySelectorAll('button').forEach(button=>button.classList.toggle('active',button.dataset.tabKind===kind));
 const host=$('rimPublicContent');host.innerHTML='<div class="empty">جارٍ تحميل المحتوى...</div>';
 if(kind==='products'){
  const result=await sb.from('products').select('id,title,description,category,price_mru,city,image_path,created_at').eq('seller_id',publicId).eq('status','active').order('created_at',{ascending:false}).limit(60);
  if(result.error){host.textContent='تعذر تحميل المنتجات العامة.';return}
  publicProducts=result.data||[];host.innerHTML='';if(!publicProducts.length){host.innerHTML='<div class="empty">لا توجد منتجات نشطة لهذا البائع.</div>';return}
  const grid=document.createElement('div');grid.className='rim-public-product-grid';
  publicProducts.forEach(product=>{
   const card=document.createElement('article');card.className='tile';
   if(product.image_path){const image=document.createElement('img');image.className='rim-product-image';image.src=window.rimImageUrl('rim-products',product.image_path);image.alt='صورة '+product.title;image.addEventListener('click',()=>window.rimOpenImage?.(image.src,product.title));card.append(image)}
   const title=document.createElement('h3');title.textContent=product.title;const desc=document.createElement('p');desc.textContent=(product.description||product.category||'منتج محلي').slice(0,150);
   const price=document.createElement('div');price.className='price';price.textContent=product.price_mru==null?'السعر غير محدد':Number(product.price_mru).toLocaleString('ar-MR')+' أوقية جديدة';
   card.append(title,desc,price);grid.append(card);
  });host.append(grid);return;
 }
 const result=await sb.from('posts').select('id,author_id,body,image_path,city,created_at,post_media(id,media_path,media_type,mime_type,position)').eq('author_id',publicId).eq('status','published').neq('visibility','group').is('page_id',null).order('created_at',{ascending:false}).limit(60);
 if(result.error){host.textContent='تعذر تحميل المنشورات.';return}
 publicPosts=result.data||[];const rows=kind==='photos'?publicPosts.filter(post=>post.image_path||(post.post_media||[]).some(item=>item.media_type==='image')):publicPosts;host.innerHTML='';
 if(!rows.length){host.innerHTML='<div class="empty">'+(kind==='photos'?'لا توجد صور عامة منشورة بعد.':'لا توجد منشورات عامة بعد.')+'</div>';return}
 rows.forEach(post=>{
  const card=document.createElement('article');card.className='rim-public-post';const meta=document.createElement('small');meta.className='muted';meta.textContent=formatDate(post.created_at);
  const body=document.createElement('p');body.textContent=post.body||'';card.append(meta,body);
  const media=Array.isArray(post.post_media)?[...post.post_media].sort((a,b)=>(a.position||0)-(b.position||0)):[];
  if(media.length){
   const gallery=document.createElement('div');gallery.className='rim-post-media-grid';
   media.forEach((item,index)=>{
    const wrap=document.createElement('div');wrap.className='rim-post-media-item';
    if(item.media_type==='video'){
     const video=document.createElement('video');video.className='rim-post-video';window.rimSetPostMedia(video,item.media_path);video.controls=true;video.playsInline=true;video.preload='metadata';video.setAttribute('aria-label','فيديو المنشور '+(index+1));wrap.append(video);
    }else{
     const image=document.createElement('img');image.className='postpic rim-gallery-image';image.loading='lazy';window.rimSetPostMedia(image,item.media_path);image.alt='صورة المنشور '+(index+1);image.addEventListener('click',()=>window.rimOpenImage?.(image.src,'صورة منشور'));wrap.append(image);
    }
    gallery.append(wrap);
   });
   card.append(gallery);
  }else if(post.image_path){
   const image=document.createElement('img');image.loading='lazy';window.rimSetPostMedia(image,post.image_path);image.alt='صورة منشور';image.addEventListener('click',()=>window.rimOpenImage?.(image.src,'صورة منشور'));card.append(image);
  }
  host.append(card);
 });
}
async function openPublicProfile(id){
 if(!user){$('authOpen')?.click();toast('سجّل الدخول لعرض ملفات الأعضاء.');return}window.rimPublicReturnScreen=document.querySelector('.screen.active')?.id||'home';if(!id)return;
 document.querySelectorAll('dialog[open]').forEach(d=>{try{d.close()}catch(_){}});
 if(id===user.id){switchScreen('profile');await loadOwnProfile();return}
 const result=await sb.from('profiles').select('id,display_name,city,bio,avatar_path,cover_path,username,created_at').eq('id',id).maybeSingle();
 if(result.error||!result.data){toast('هذا الملف الشخصي غير متاح أو لا تملك صلاحية عرضه.');return}
 publicId=id;publicData=result.data;
 $('rimPublicName').textContent=publicData.display_name||'عضو اطلعلي';$('rimPublicCity').textContent=publicData.city||'موريتانيا';
 $('rimPublicUsername').textContent=publicData.username?'@'+publicData.username:'';$('rimPublicBio').textContent=publicData.bio||'';
 paintAvatar($('rimPublicAvatar'),publicData.avatar_path,publicData.display_name||'ر');paintCover($('rimPublicCover'),publicData.cover_path);
 const relation=await getRelationship(id);if(relation.error){toast('تعذر تحميل علاقة الصداقة والخصوصية.');return}publicButtons(relation.relation,relation.blocked);window.rimPublicProfileId=id;document.dispatchEvent(new CustomEvent('rim:public-profile',{detail:{id:id}}));
 $('rimPublicFriend').onclick=async()=>{
  const current=await getRelationship(id);if(current.error){toast('تعذر تحديث طلب الصداقة.');return}
  let response;
  if(current.relation.kind==='incoming')response=await sb.from('friend_requests').update({status:'accepted'}).eq('id',current.relation.item.id);
  else if(current.relation.kind==='outgoing')response=await sb.from('friend_requests').update({status:'cancelled'}).eq('id',current.relation.item.id);
  else response=await sb.from('friend_requests').insert({sender_id:user.id,recipient_id:id,status:'pending'});
  if(response.error){toast('تعذر تحديث طلب الصداقة: '+response.error.message);return}
  await window.rimRefreshFriends?.();toast('تم تحديث طلب الصداقة.');await openPublicProfile(id);
 };
 $('rimPublicMessage').onclick=async()=>{
  const current=await getRelationship(id);if(current.blocked||current.relation.kind!=='accepted'){toast('تحتاجان إلى قبول طلب الصداقة قبل المراسلة.');return}
  await window.rimStartConversation?.({id,display_name:publicData.display_name||'عضو اطلعلي'});
 };
 $('rimPublicBlock').onclick=async()=>{
  const current=await getRelationship(id);if(current.error){toast('تعذر التحقق من حالة الحظر.');return}
  const result=current.blocked?await sb.from('user_blocks').delete().eq('blocker_id',user.id).eq('blocked_id',id):await sb.from('user_blocks').insert({blocker_id:user.id,blocked_id:id});
  if(result.error){toast('تعذر تحديث الحظر: '+result.error.message);return}
  toast(current.blocked?'أُلغي الحظر.':'تم حظر الحساب.');await window.rimRefreshFriends?.();document.dispatchEvent(new Event('rim:feed-refresh'));await openPublicProfile(id);
 };
 $('rimPublicReport').onclick=()=>$('rimReportProfileDialog').showModal();
 switchScreen('publicProfile');await loadPublicContent('posts');
 const photos=publicPosts.filter(post=>post.image_path).length;$('rimPublicStats').innerHTML='';
 [['المنشورات',publicPosts.length],['الصور',photos]].forEach(([label,value])=>{const stat=document.createElement('span');stat.textContent=label+': '+value;$('rimPublicStats').append(stat)});
}
$('rimPublicBack')?.addEventListener('click',()=>switchScreen(window.rimPublicReturnScreen||'home'));
$('rimPublicTabs')?.querySelectorAll('button').forEach(button=>button.addEventListener('click',()=>loadPublicContent(button.dataset.tabKind)));
document.addEventListener('click',event=>{
 const target=event.target.closest('[data-rim-profile-id]');if(!target||target.closest('#publicProfile')||target.closest('#chatList,#friendList'))return;
 event.preventDefault();event.stopPropagation();event.stopImmediatePropagation();void openPublicProfile(target.dataset.rimProfileId);
},true);
document.addEventListener('keydown',event=>{if((event.key==='Enter'||event.key===' ')&&event.target?.matches('[data-rim-profile-id]')&&!event.target.closest('#chatList,#friendList')){event.preventDefault();void openPublicProfile(event.target.dataset.rimProfileId)}});
$('rimSendProfileReport')?.addEventListener('click',async()=>{
 if(!user||!publicId){$('authOpen')?.click();return}
 const button=$('rimSendProfileReport');button.disabled=true;
 const report=await sb.from('reports').insert({reporter_id:user.id,target_type:'profile',target_id:publicId,reason:$('rimReportProfileReason').value||'سبب آخر'});
 button.disabled=false;if(report.error){toast('تعذر إرسال البلاغ: '+report.error.message);return}
 $('rimReportProfileDialog').close();toast('تم تسجيل البلاغ لمراجعته.');
});
$('mySaved')?.addEventListener('click',()=>{document.querySelectorAll('#rimFeedFilters button').forEach(button=>button.classList.toggle('active',button.dataset.filter==='saved'))});
document.addEventListener('click',event=>{if(event.target.closest('[data-tab]')?.dataset.tab==='home')void renderStories()});
async function onSession(session){const nextUser=session?.user||null,changed=nextUser?.id!==user?.id;user=nextUser;if(!changed&&user)return;await loadOwnProfile();await renderStories()}
sb.auth.onAuthStateChange((_event,session)=>{if(_event==='INITIAL_SESSION')return;setTimeout(()=>{void onSession(session).catch(error=>console.error('[auth] stories session handler failed',error))},0)});
sb.auth.getSession().then(({data})=>onSession(data.session));
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&user){void renderStories();void loadOwnProfile()}});
window.rimOpenPublicProfile=openPublicProfile;
})();