
(function(){
'use strict';
const sb=window.rimSupabase;if(!sb)return;
const $=id=>document.getElementById(id);
let user=null,profile=null,feedRows=[],savedIds=new Set(),savedMode=false,feedMode='all',activePostId=null,reportPostId=null,placeRows=[],placeFilter='الكل',feedChannel=null,noticeChannel=null;
const toast=msg=>{const n=$('toast');if(!n)return;n.textContent=msg;n.style.display='block';window.clearTimeout(n._rimCommunityTimer);n._rimCommunityTimer=window.setTimeout(()=>n.style.display='none',3000)};
const text=(el,value)=>{if(el)el.textContent=value==null?'':String(value)};
const openAuth=()=>{const d=$('rimAuthDialog');if(d&&!d.open)d.showModal()};
const openDialog=id=>{const d=$(id);if(d&&!d.open)d.showModal()};
const activeActorPageId=()=>window.rimGetActivePublisher?.().pageId||null;
const fmt=value=>{try{return new Date(value).toLocaleString('ar-MR',{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'})}catch{return ''}};
const showTab=id=>{window.rimDismissTransientLayers?.('screen-navigation');document.querySelectorAll('.screen').forEach(x=>x.classList.toggle('active',x.id===id));document.querySelectorAll('[data-tab]').forEach(x=>x.classList.toggle('active',x.dataset.tab===id));window.scrollTo({top:0,behavior:'smooth'})};
document.addEventListener('click',event=>{const button=event.target.closest('#profileBtn');if(!button)return;event.preventDefault();event.stopImmediatePropagation();showTab('profile');},true);
function paintProfileAvatar(node,path,fallback){
 if(!node)return;node.replaceChildren();node.classList.toggle('has-photo',!!path);
 if(path){const src=String(path).startsWith('http://')||String(path).startsWith('https://')?path:sb.storage.from('rim-avatars').getPublicUrl(path).data.publicUrl;const img=document.createElement('img');img.className='rim-avatar-photo';img.alt='';img.src=src;img.loading='lazy';img.onerror=()=>{node.classList.remove('has-photo');node.textContent=(fallback||'ر').slice(0,1)};img.addEventListener('click',e=>{e.stopPropagation();window.rimOpenImage?.(src,'الصورة الشخصية')});node.append(img)}
 else node.textContent=(fallback||'ر').slice(0,1);
}
function syncProfile(){if(!profile)return;const name=profile.display_name||'عضو اطلعلي',city=profile.city||'نواكشوط';['sideName','profileName'].forEach(id=>text($(id),name));['sideCity','profileCity'].forEach(id=>text($(id),city));text($('profileBio'),profile.bio||'');['sideAvatar','profileAvatar','composeAvatar'].forEach(id=>paintProfileAvatar($(id),profile.avatar_path,name.slice(0,1)))}
async function loadProfile(){if(!user)return;const {data,error}=await sb.from('profiles').select('id,display_name,city,bio,avatar_path,cover_path,username').eq('id',user.id).maybeSingle();if(error){toast('تعذر تحديث ملفك الشخصي: '+error.message);return}profile=data||{id:user.id,display_name:'عضو اطلعلي',city:'نواكشوط',bio:''};syncProfile()}
async function loadSavedIds(){const {data,error}=await sb.from('saved_posts').select('post_id').eq('user_id',user.id);if(error){toast('تعذر تحميل المحفوظات: '+error.message);return false}savedIds=new Set((data||[]).map(x=>x.post_id));return true}
function appendEmpty(message,actionLabel,action){const host=$('feed');host.innerHTML='';const box=document.createElement('div');box.className='rim-empty-action';box.textContent=message;if(actionLabel){const b=document.createElement('button');b.className='primary';b.type='button';b.textContent=actionLabel;b.onclick=action;box.append(b)}host.append(box)}
function renderPostAttachments(post,host){
 const items=Array.isArray(post.post_media)?[...post.post_media].sort((a,b)=>(a.position||0)-(b.position||0)):[];
 if(!items.length){
  if(post.image_path){const img=document.createElement('img');img.className='postpic';img.loading='lazy';window.rimSetPostMedia(img,post.image_path);img.alt='صورة منشور';img.tabIndex=0;img.addEventListener('click',()=>window.rimOpenImage?.(img.currentSrc||img.src,'صورة منشور'));img.onerror=()=>img.remove();host.append(img)}
  return;
 }
 const gallery=document.createElement('div');gallery.className='rim-post-media-grid';
 items.forEach((item,index)=>{
  const wrap=document.createElement('div');wrap.className='rim-post-media-item';
  if(item.media_type==='video'){
   const video=document.createElement('video');video.className='rim-post-video';window.rimSetPostMedia(video,item.media_path);video.controls=true;video.playsInline=true;video.preload='metadata';video.setAttribute('aria-label','فيديو المنشور '+(index+1));wrap.append(video);
   const badge=document.createElement('span');badge.className='rim-media-kind';badge.textContent='فيديو';wrap.append(badge);
  }else{
   const img=document.createElement('img');img.className='postpic rim-gallery-image';img.loading='lazy';window.rimSetPostMedia(img,item.media_path);img.alt='صورة المنشور '+(index+1);img.tabIndex=0;img.addEventListener('click',()=>window.rimOpenImage?.(img.currentSrc||img.src,'صورة المنشور'));img.onerror=()=>wrap.remove();wrap.append(img);
  }
  gallery.append(wrap);
 });
 host.append(gallery);
}
function renderFeed(){
 const host=$('feed');if(!host)return;host.innerHTML='';
 if(savedMode){const bar=document.createElement('div');bar.className='rim-empty-action';const label=document.createElement('span');label.textContent='المنشورات التي حفظتها';const exit=document.createElement('button');exit.className='ghost';exit.textContent='العودة للمنشورات';exit.onclick=()=>{savedMode=false;feedMode='all';document.querySelectorAll('#rimFeedFilters button').forEach(x=>x.classList.toggle('active',x.dataset.filter==='all'));loadFeed()};bar.append(label,exit);host.append(bar)}
 if(!feedRows.length){const empty=document.createElement('div');empty.className='empty';empty.textContent=savedMode?'لا توجد منشورات محفوظة بعد.':feedMode==='pages'?'لا توجد منشورات من الصفحات بعد. اكتشف الصفحات وتابع ما يهمك.':feedMode==='groups'?'لا توجد منشورات جديدة في مجموعاتك.':'لا توجد منشورات عامة بعد. كن أول من يشارك المجتمع لحظة أو فكرة.';host.append(empty);text($('postCount'),'0 منشورات');return}
 feedRows.forEach(p=>{
  const author=p.page?.name||p.profiles?.display_name||'عضو اطلعلي',city=p.page?('صفحة عامة · '+(p.page.category||'مجتمع')):(p.profiles?.city||p.city||'موريتانيا'),likes=p.post_likes||[],comments=p.comments||[],reposts=p.post_reposts||[],actorPageId=activeActorPageId(),reposted=reposts.some(x=>x.user_id===user.id&&(x.actor_page_id||null)===(actorPageId||null)),liked=likes.some(x=>x.user_id===user.id&&(x.actor_page_id||null)===(actorPageId||null)),isSaved=savedIds.has(p.id);
  const card=document.createElement('article');card.className='post';card.dataset.postId=p.id;
  const top=document.createElement('div');top.className='posttop';
  const authorWrap=document.createElement('div');authorWrap.className='rim-post-author';const av=document.createElement('div');av.className='avatar';if(p.page)av.dataset.rimPageId=p.page.id;else av.dataset.rimProfileId=p.author_id;av.tabIndex=0;av.setAttribute('role','button');paintProfileAvatar(av,p.page?.avatar_path||p.profiles?.avatar_path,author.slice(0,1));
  const meta=document.createElement('div');meta.className='postmeta';if(p.page)meta.dataset.rimPageId=p.page.id;else meta.dataset.rimProfileId=p.author_id;meta.tabIndex=0;meta.setAttribute('role','button');const name=document.createElement('b');name.textContent=author;const stamp=document.createElement('small');stamp.textContent=(p.page?'@'+p.page.handle+' · صفحة عامة':city)+' · '+fmt(p.created_at);meta.append(name,stamp);authorWrap.append(av,meta);
  const menu=document.createElement('button');menu.className='rim-post-menu';menu.type='button';menu.textContent='⋯';menu.title='خيارات المنشور';
  menu.onclick=async()=>{if(p.page?p._canManagePage:p.author_id===user.id){if(!window.confirm('هل تريد إخفاء هذا المنشور من المجتمع؟'))return;menu.disabled=true;const r=await sb.from('posts').update({status:'hidden'}).eq('id',p.id);if(r.error){toast('تعذر إخفاء المنشور: '+r.error.message);menu.disabled=false;return}toast('أُخفي المنشور من المجتمع');await loadFeed()}else{reportPostId=p.id;$('reportReason').value='محتوى مزعج أو غير مرغوب';openDialog('reportDialog')}};
  top.append(authorWrap,menu);card.append(top);
  const body=document.createElement('p');body.className='posttext';body.textContent=p.body||'';card.append(body);
  renderPostAttachments(p,card);
  const stats=document.createElement('div');stats.className='poststats';const likeCount=document.createElement('span');likeCount.textContent=likes.length.toLocaleString('ar-MR')+' إعجاب';const commentCount=document.createElement('span');commentCount.textContent=comments.length.toLocaleString('ar-MR')+' تعليق';const repostCount= document.createElement('span');repostCount.textContent=reposts.length.toLocaleString('ar-MR')+' إعادة نشر';stats.append(likeCount,commentCount,repostCount);card.append(stats);
  const actions=document.createElement('div');actions.className='actions';
  const like=document.createElement('button');like.className=liked?'liked':'';like.textContent=liked?'♥ أعجبك':'♡ إعجاب';
  like.onclick=async()=>{like.disabled=true;let q=sb.from('post_likes').delete().eq('post_id',p.id).eq('user_id',user.id);if(actorPageId)q=q.eq('actor_page_id',actorPageId);else q=q.is('actor_page_id',null);const r=liked?await q:await sb.from('post_likes').insert({post_id:p.id,user_id:user.id,actor_page_id:actorPageId});if(r.error){toast('تعذر تسجيل الإعجاب: '+r.error.message);like.disabled=false;return}await loadFeed()};
  const comment=document.createElement('button');comment.textContent='◯ تعليق';comment.onclick=async()=>{activePostId=p.id;await loadComments(p.id);openDialog('commentDialog')};
  const share=document.createElement('button');share.textContent='↗ مشاركة';share.onclick=async()=>{const shareText='من اطلعلي: '+(p.body||'');if(navigator.share){try{await navigator.share({text:shareText})}catch(e){}}else if(navigator.clipboard){try{await navigator.clipboard.writeText(shareText);toast('نُسخ نص المنشور')}catch(e){toast('تعذّر النسخ في هذا المتصفح')}}else toast(shareText)};
  const save=document.createElement('button');save.className=isSaved?'saved':'';save.textContent=isSaved?'★ محفوظ':'☆ حفظ';
  save.onclick=async()=>{save.disabled=true;const r=isSaved?await sb.from('saved_posts').delete().eq('post_id',p.id).eq('user_id',user.id):await sb.from('saved_posts').insert({post_id:p.id,user_id:user.id});if(r.error){toast('تعذر تحديث المحفوظات: '+r.error.message);save.disabled=false;return}await loadFeed()};
  const repost=document.createElement('button');repost.className=reposted?'saved':'';repost.textContent=reposted?'↻ أعدت النشر':'↻ إعادة نشر';
  repost.onclick=async()=>{repost.disabled=true;let q=sb.from('post_reposts').delete().eq('post_id',p.id).eq('user_id',user.id);if(actorPageId)q=q.eq('actor_page_id',actorPageId);else q=q.is('actor_page_id',null);const r=reposted?await q:await sb.from('post_reposts').insert({post_id:p.id,user_id:user.id,actor_page_id:actorPageId});if(r.error){toast('تعذر تحديث إعادة النشر: '+r.error.message);repost.disabled=false;return}await loadFeed()};
  actions.append(like,comment,repost,share,save);card.append(actions);host.append(card);
 });
 text($('postCount'),feedRows.length.toLocaleString('ar-MR')+(savedMode?' منشورات محفوظة':' منشورات'));
}
async function loadFeed(){
 if(!user){appendEmpty('سجّل الدخول لرؤية المنشورات المشتركة والمشاركة مع المجتمع.','تسجيل الدخول',openAuth);return}
 if(savedMode){const ok=await loadSavedIds();if(!ok)return;if(!savedIds.size){feedRows=[];renderFeed();return}}
 const pageOnlyFeed=!savedMode&&(feedMode==='all'||feedMode==='pages');
 let query=sb.from('posts').select(pageOnlyFeed
  ?'id,body,image_path,city,created_at,visibility,page_id,group_id,page:pages!posts_page_id_fkey(id,name,handle,avatar_path,category),post_media(id,media_path,media_type,mime_type,position),post_likes(user_id,actor_page_id),comments(id,actor_page_id),post_reposts(user_id,actor_page_id)'
  :'id,author_id,body,image_path,city,created_at,visibility,page_id,group_id,profiles!posts_author_id_fkey(display_name,city,avatar_path,cover_path,username),page:pages!posts_page_id_fkey(id,name,handle,avatar_path,category),post_media(id,media_path,media_type,mime_type,position),post_likes(user_id,actor_page_id),comments(id,actor_page_id),post_reposts(user_id,actor_page_id)'
 ).eq('status','published').order('created_at',{ascending:false}).limit(60);
 if(savedMode)query=query.in('id',Array.from(savedIds));
 else if(feedMode==='mine')query=query.eq('author_id',user.id).is('page_id',null).is('group_id',null);
 else if(feedMode==='all')query=query.eq('visibility','public').not('page_id','is',null);
 else if(feedMode==='pages'){
  const followed=await sb.from('page_followers').select('page_id').eq('user_id',user.id).limit(500);
  if(followed.error){appendEmpty('تعذر تحميل الصفحات التي تتابعها: '+followed.error.message,'إعادة المحاولة',loadFeed);return}
  const pageIds=[...new Set((followed.data||[]).map(x=>x.page_id))];
  if(!pageIds.length){feedRows=[];renderFeed();return}
  query=query.eq('visibility','public').in('page_id',pageIds);
 }else if(feedMode==='groups')query=query.eq('visibility','group').not('group_id','is',null);
 else if(feedMode==='friends'){
  const relation=await sb.from('friend_requests').select('sender_id,recipient_id,status').or('sender_id.eq.'+user.id+',recipient_id.eq.'+user.id).limit(300);
  if(relation.error){appendEmpty('تعذر تحميل قائمة الأصدقاء: '+relation.error.message,'إعادة المحاولة',loadFeed);return}
  const friends=[...new Set((relation.data||[]).filter(x=>x.status==='accepted').map(x=>x.sender_id===user.id?x.recipient_id:x.sender_id))];
  if(!friends.length){feedRows=[];renderFeed();return}
  query=query.in('visibility',['public','friends']).is('page_id',null).is('group_id',null).in('author_id',[user.id,...friends]);
 }else query=query.eq('visibility','public').not('page_id','is',null);
 let managedPageIds=new Set();
 if(pageOnlyFeed){
  const managed=await sb.from('page_members').select('page_id').eq('user_id',user.id).limit(300);
  if(!managed.error)managedPageIds=new Set((managed.data||[]).map(x=>x.page_id));
 }else{
  const blocked=await sb.from('user_blocks').select('blocked_id').eq('blocker_id',user.id);
  if(!blocked.error){const ids=(blocked.data||[]).map(x=>x.blocked_id).filter(Boolean);if(ids.length)query=query.not('author_id','in','('+ids.join(',')+')')}
 }
 const {data,error}=await query;
 if(error){appendEmpty('تعذر تحميل المنشورات حالياً: '+error.message,'إعادة المحاولة',loadFeed);return}
 feedRows=data||[];feedRows.forEach(p=>{p._canManagePage=!!p.page_id&&managedPageIds.has(p.page_id)});renderFeed();
}
window.rimOpenPostComments=async postId=>{activePostId=postId;await loadComments(postId);openDialog('commentDialog')};
async function loadComments(postId){
 const host=$('commentList');host.innerHTML='<div class="empty">جارٍ تحميل التعليقات...</div>';
 const {data,error}=await sb.from('comments').select('id,author_id,body,created_at,author:profiles!comments_author_id_fkey(display_name),page:pages!comments_actor_page_id_fkey(name,handle)').eq('post_id',postId).order('created_at',{ascending:true}).limit(100);
 if(error){host.textContent='تعذر تحميل التعليقات: '+error.message;return}
 host.innerHTML='';if(!(data||[]).length){host.innerHTML='<div class="empty">لا توجد تعليقات بعد. ابدأ الحوار باحترام.</div>';return}
 data.forEach(c=>{const row=document.createElement('div');row.className='bubble';const who=document.createElement('b');who.textContent=c.page?.name||c.author?.display_name||'عضو اطلعلي';const body=document.createElement('span');body.textContent=c.body;const stamp=document.createElement('small');stamp.textContent=fmt(c.created_at);row.append(who,body,stamp);host.append(row)});
}
$('addComment').onclick=async()=>{
 if(!user){openAuth();return}const input=$('commentText'),body=input.value.trim();if(!body)return toast('اكتب تعليقاً أولاً');if(body.length>2000)return toast('الحد الأقصى للتعليق 2000 حرف');
 const button=$('addComment');button.disabled=true;const {error}=await sb.from('comments').insert({post_id:activePostId,author_id:user.id,actor_page_id:activeActorPageId(),body});button.disabled=false;
 if(error){toast('تعذر نشر التعليق: '+error.message);return}input.value='';toast('تم نشر تعليقك');await loadComments(activePostId);await loadFeed();
};
$('rimFeedFilters')?.querySelectorAll('button').forEach(b=>b.addEventListener('click',()=>{feedMode=b.dataset.filter||'all';savedMode=feedMode==='saved';$('rimFeedFilters').querySelectorAll('button').forEach(x=>x.classList.toggle('active',x===b));loadFeed()}));
$('mySaved')?.addEventListener('click',()=>{feedMode='saved';savedMode=true;document.querySelectorAll('#rimFeedFilters button').forEach(x=>x.classList.toggle('active',x.dataset.filter==='saved'));showTab('home');loadFeed()});
$('sendReport').onclick=async()=>{
 if(!user){openAuth();return}if(!reportPostId)return;const reason=$('reportReason').value||'سبب آخر',button=$('sendReport');button.disabled=true;
 const {error}=await sb.from('reports').insert({reporter_id:user.id,target_type:'post',target_id:reportPostId,reason});button.disabled=false;
 if(error){toast('تعذر إرسال البلاغ: '+error.message);return}reportPostId=null;$('reportDialog').close();toast('تم تسجيل البلاغ للمراجعة. شكراً لمساعدتك في حماية المجتمع.');
};
async function renderPlaces(){
 const host=$('placeGrid');if(!host)return;host.innerHTML='';const q=($('placeSearch')?.value||'').trim().toLowerCase();
 const rows=placeRows.filter(p=>(placeFilter==='الكل'||p.category===placeFilter)&&[p.name,p.category,p.city,p.address_text,p.description].filter(Boolean).join(' ').toLowerCase().includes(q));
 if(!rows.length){host.innerHTML='<div class="empty">لا توجد أماكن مطابقة بعد. يمكنك اقتراح مكان عام ليُراجع قبل اعتماده.</div>';return}
 rows.forEach(p=>{
  const card=document.createElement('article');card.className='tile';card.dataset.placeId=p.id;card.dataset.placeOwner=p.submitted_by;card.dataset.placeStatus=p.verification_status;const icon=document.createElement('div');icon.className='emoji';icon.textContent=({'مطاعم':'🍽️','مكتبات':'📚','أسواق':'🛒','صيانة':'🔧','خدمات':'🧰','مساحات عامة':'🌳'})[p.category]||'📍';
  const title=document.createElement('h3');title.textContent=p.name;const info=document.createElement('p');info.textContent=(p.category||'مكان')+' · '+(p.city||'موريتانيا');
  const status=document.createElement('span');status.className='rim-place-status'+(p.verification_status==='pending'?' pending':'');status.textContent=p.verification_status==='verified'?'✓ مكان معتمد':'بانتظار المراجعة';
  const details=document.createElement('button');details.className='ghost';details.textContent='التفاصيل';details.onclick=()=>{text($('genericTitle'),p.name);const lines=[p.category,p.city,p.address_text,p.description,p.phone?'هاتف المكان: '+p.phone:'',p.profiles?.display_name?'أضيف بواسطة: '+p.profiles.display_name:''].filter(Boolean);text($('genericBody'),lines.join('\n'));openDialog('genericDialog')};
  card.append(icon,title,info,status,details);host.append(card);
 });
}
async function loadPlaces(){
 const host=$('placeGrid');if(!user){if(host)host.innerHTML='<div class="empty">سجّل الدخول لرؤية دليل الأماكن واقتراح مكان جديد.</div>';return}
 if(host)host.innerHTML='<div class="empty">جارٍ تحميل دليل الأماكن...</div>';
 const {data,error}=await sb.from('places').select('id,name,category,city,address_text,phone,description,verification_status,created_at,edited_at,submitted_by,profiles!places_submitted_by_fkey(display_name)').order('created_at',{ascending:false}).limit(100);
 if(error){if(host)host.textContent='تعذر تحميل الأماكن: '+error.message;return}placeRows=data||[];await renderPlaces();
}
$('placeSearch').oninput=renderPlaces;
document.querySelectorAll('#placeFilters [data-filter]').forEach(b=>{b.onclick=()=>{placeFilter=b.dataset.filter||'الكل';document.querySelectorAll('#placeFilters [data-filter]').forEach(x=>x.classList.toggle('active',x===b));renderPlaces()}});
$('addPlace').onclick=()=>{if(!user){openAuth();toast('سجّل الدخول لاقتراح مكان');return}$('placeName').value='';$('placeAddress').value='';if($('placePhone'))$('placePhone').value='';$('placeDescription').value='';openDialog('placeDialog')};
$('submitPlace').onclick=async()=>{
 if(!user){openAuth();return}const name=$('placeName').value.trim(),category=$('placeCategory').value,city=$('placeCity').value,address_text=$('placeAddress').value.trim(),phone=$('placePhone')?.value.trim()||'',description=$('placeDescription').value.trim();
 if(name.length<2)return toast('اكتب اسم المكان بصورة صحيحة');const button=$('submitPlace');button.disabled=true;
 const {error}=await sb.from('places').insert({submitted_by:user.id,name,category,city,address_text:address_text||null,phone:phone||null,description:description||null,verification_status:'pending'});button.disabled=false;
 if(error){toast('تعذر إرسال الاقتراح: '+error.message);return}$('placeDialog').close();toast('وصل اقتراحك وسيظهر لك بانتظار المراجعة');await loadPlaces();
};
function notificationText(n){const actor=n.actor?.display_name||'عضو اطلعلي';const items={like:actor+' أعجب بمنشورك',comment:actor+' علّق على منشورك',friend_request:actor+' أرسل إليك طلب صداقة',friend_accepted:actor+' قبل طلب الصداقة',message:actor+' أرسل إليك رسالة',group_invite:actor+' دعاك للانضمام إلى مجموعة',group_announcement:actor+' نشر إعلاناً في إحدى مجموعاتك',group_mention:actor+' نادى جميع أعضاء المجموعة',group_join_request:actor+' طلب الانضمام إلى إحدى مجموعاتك'};return items[n.kind]||'لديك نشاط جديد في اطلعلي'}
function updateNotificationBadge(rows){
 const button=$('notifications');if(!button)return;let badge=$('rimNotificationCount');if(!badge){badge=document.createElement('span');badge.id='rimNotificationCount';button.append(badge)}
 const unread=(rows||[]).filter(n=>!n.read_at).length;badge.hidden=!unread;badge.textContent=unread>99?'99+':String(unread);
}
async function loadNotifications(isOpen){
 const host=$('notificationList');if(!user){if(host)host.innerHTML='<div class="empty">سجّل الدخول لمشاهدة الإشعارات.</div>';return}
 if(host&&isOpen)host.innerHTML='<div class="empty">جارٍ تحميل الإشعارات...</div>';
 const {data,error}=await sb.from('notifications').select('id,recipient_id,actor_id,kind,entity_id,read_at,created_at,actor:profiles!notifications_actor_id_fkey(display_name)').eq('recipient_id',user.id).order('created_at',{ascending:false}).limit(60);
 if(error){if(host)host.textContent='تعذر تحميل الإشعارات: '+error.message;return}
 const rows=data||[];updateNotificationBadge(rows);text($('notificationSummary'),rows.filter(n=>!n.read_at).length+' إشعار غير مقروء');if(!host)return;host.innerHTML='';
 if(!rows.length){host.innerHTML='<div class="empty">لا توجد إشعارات بعد. ستظهر هنا التفاعلات الجديدة مع حسابك.</div>';return}
 rows.forEach(n=>{
  const row=document.createElement('button');row.type='button';row.className='rim-notification'+(!n.read_at?' unread':'');
  const icon=document.createElement('span');icon.className='rim-notification-icon';icon.textContent=({like:'♥',comment:'💬',friend_request:'👤',friend_accepted:'🤝',message:'✉️',group_invite:'👥',group_announcement:'📣',group_mention:'@',group_join_request:'📥'})[n.kind]||'🔔';
  const copy=document.createElement('span');copy.className='rim-notification-copy';const msg=document.createElement('span');msg.textContent=notificationText(n);const stamp=document.createElement('small');stamp.textContent=fmt(n.created_at);copy.append(msg,stamp);row.append(icon,copy);
  row.onclick=async()=>{if(!n.read_at)await sb.from('notifications').update({read_at:new Date().toISOString()}).eq('id',n.id).eq('recipient_id',user.id);$('notificationDialog').close();if(n.kind==='message')showTab('messages');else if(n.kind==='friend_request'||n.kind==='friend_accepted'){showTab('profile');window.dispatchEvent(new Event('rim:open-friend-center'))}else if(n.kind==='group_invite'||n.kind==='group_announcement'||n.kind==='group_mention'||n.kind==='group_join_request'){showTab('groups');if(n.kind==='group_join_request')void window.rimOpenGroupById?.(n.entity_id,'requests');else if(n.kind==='group_announcement')void window.rimOpenGroupById?.(n.entity_id,'announcements');else if(n.kind==='group_mention')void window.rimOpenGroupById?.(n.entity_id)}else showTab('home');await loadNotifications(false)};
  host.append(row);
 });
}
$('notifications').onclick=()=>{if(!user){openAuth();toast('سجّل الدخول لمشاهدة إشعاراتك');return}openDialog('notificationDialog');loadNotifications(true)};
$('markNotificationsRead').onclick=async()=>{if(!user)return;const {error}=await sb.from('notifications').update({read_at:new Date().toISOString()}).eq('recipient_id',user.id).is('read_at',null);if(error){toast('تعذر تحديث الإشعارات: '+error.message);return}toast('تم تحديد الإشعارات كمقروءة');await loadNotifications(true)};
$('editProfile').onclick=async()=>{if(!user){openAuth();return}await loadProfile();$('editName').value=profile?.display_name||'';$('editCity').value=profile?.city||'نواكشوط';$('editBio').value=profile?.bio||'';openDialog('profileDialog')};
$('saveProfile').onclick=async()=>{
 if(!user){openAuth();return}const display_name=$('editName').value.trim(),city=$('editCity').value,bio=$('editBio').value.trim();
 if(display_name.length<1||display_name.length>48)return toast('اسم العرض يجب أن يكون بين حرف و48 حرفاً');if(bio.length>180)return toast('النبذة لا تتجاوز 180 حرفاً');
 const button=$('saveProfile');button.disabled=true;const {data,error}=await sb.from('profiles').update({display_name,city,bio}).eq('id',user.id).select('id,display_name,city,bio,avatar_path,phone').single();button.disabled=false;
 if(error){toast('تعذر حفظ الملف الشخصي: '+error.message);return}profile=data;syncProfile();$('profileDialog').close();toast('تم تحديث ملفك الشخصي');await loadFeed();
};
$('mySaved').onclick=()=>{if(!user){openAuth();return}savedMode=true;showTab('home');loadFeed();toast('هذه منشوراتك المحفوظة')};
$('myOutbox').onclick=()=>showTab('messages');
async function startCommunityRealtime(){
 if(feedChannel)await sb.removeChannel(feedChannel);if(noticeChannel)await sb.removeChannel(noticeChannel);
 feedChannel=sb.channel('rim-community-'+user.id)
  .on('postgres_changes',{event:'*',schema:'public',table:'posts'},()=>loadFeed())
  .on('postgres_changes',{event:'*',schema:'public',table:'post_likes'},()=>loadFeed())
  .on('postgres_changes',{event:'*',schema:'public',table:'comments'},()=>loadFeed())
  .on('postgres_changes',{event:'*',schema:'public',table:'places'},()=>loadPlaces()).subscribe();
 noticeChannel=sb.channel('rim-notifications-'+user.id)
  .on('postgres_changes',{event:'INSERT',schema:'public',table:'notifications',filter:'recipient_id=eq.'+user.id},()=>loadNotifications(false)).subscribe();
}
async function applySession(session){
 const next=session?.user||null,changed=next?.id!==user?.id;user=next;
 if(!user){
  if(feedChannel){await sb.removeChannel(feedChannel);feedChannel=null}if(noticeChannel){await sb.removeChannel(noticeChannel);noticeChannel=null}
  savedMode=false;feedRows=[];placeRows=[];appendEmpty('سجّل الدخول لرؤية المنشورات المشتركة والمشاركة مع المجتمع.','تسجيل الدخول',openAuth);
  if($('placeGrid'))$('placeGrid').innerHTML='<div class="empty">سجّل الدخول لرؤية دليل الأماكن.</div>';updateNotificationBadge([]);return;
 }
 if(!changed)return;savedMode=false;await loadProfile();await Promise.all([loadFeed(),loadPlaces(),loadNotifications(false)]);await startCommunityRealtime();
}
window.addEventListener('rim:publisher-changed',()=>{if(user)void loadFeed()});
sb.auth.onAuthStateChange((_event,session)=>{if(_event==='INITIAL_SESSION')return;setTimeout(()=>{void applySession(session).catch(error=>console.error('[auth] community session handler failed',error))},0)});
sb.auth.getSession().then(({data})=>applySession(data.session));
window.addEventListener('visibilitychange',()=>{if(!document.hidden&&user){loadFeed();loadPlaces();loadNotifications(false)}});
window.addEventListener('rim:refresh-feed',()=>loadFeed());
window.rimRefreshFeed=loadFeed;window.rimRefreshPlaces=loadPlaces;
document.addEventListener('rim:feed-refresh',()=>{if(user)loadFeed()});
document.addEventListener('click',e=>{const tab=e.target.closest('[data-tab]')?.dataset.tab;if(tab==='home')loadFeed();if(tab==='places')loadPlaces();if(tab==='profile'&&user)loadProfile()});
})();
