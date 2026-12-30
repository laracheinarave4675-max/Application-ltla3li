
(function(){
'use strict';
const sb=window.rimSupabase;if(!sb)return;
const $=id=>document.getElementById(id);
let user=null,profile=null,feedRows=[],savedIds=new Set(),savedMode=false,feedMode='all',activePostId=null,reportPostId=null,placeRows=[],placeFilter='الكل',feedChannel=null,noticeChannel=null,feedLoadSequence=0;
const toast=msg=>{const n=$('toast');if(!n)return;n.textContent=msg;n.style.display='block';window.clearTimeout(n._rimCommunityTimer);n._rimCommunityTimer=window.setTimeout(()=>n.style.display='none',3000)};
const text=(el,value)=>{if(el)el.textContent=value==null?'':String(value)};
const openAuth=()=>{const d=$('rimAuthDialog');if(d&&!d.open)d.showModal()};
const openDialog=id=>{const d=$(id);if(d&&!d.open)d.showModal()};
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
 let items=Array.isArray(post.post_media)?[...post.post_media].sort((a,b)=>(a.position||0)-(b.position||0)):[];
 if(!items.length){
  const fallbackPath=post.primary_media_path||post.image_path;
  if(fallbackPath)items=[{media_path:fallbackPath,media_type:post.primary_media_type||'image',position:0}];
 }
 if(!items.length)return;
 const gallery=document.createElement('div');gallery.className='rim-post-media-grid';
 items.forEach((item,index)=>{
  if(!item||!item.media_path)return;
  const wrap=document.createElement('div');wrap.className='rim-post-media-item';
  if(item.media_type==='video'){
   const video=document.createElement('video');video.className='rim-post-video';window.rimSetPostMedia(video,item.media_path);video.controls=true;video.playsInline=true;video.preload='metadata';video.setAttribute('aria-label','فيديو المنشور '+(index+1));wrap.append(video);
   const badge=document.createElement('span');badge.className='rim-media-kind';badge.textContent='فيديو';wrap.append(badge);
  }else{
   const img=document.createElement('img');img.className='postpic rim-gallery-image';img.loading='lazy';window.rimSetPostMedia(img,item.media_path);img.alt='صورة المنشور '+(index+1);img.tabIndex=0;img.addEventListener('click',()=>window.rimOpenImage?.(img.currentSrc||img.src,'صورة المنشور'));img.onerror=()=>wrap.remove();wrap.append(img);
  }
  gallery.append(wrap);
 });
 if(gallery.childElementCount)host.append(gallery);
}
function renderPostCard(p,options={}){
 const likes=Array.isArray(p.post_likes)?p.post_likes:[],comments=Array.isArray(p.comments)?p.comments:[];
 const liked=likes.some(x=>x.user_id===user.id&&!x.actor_page_id);
 const isSaved=!!options.saved;
 const page=Array.isArray(p.pages)?p.pages[0]:p.pages||null;
 const relGroup=Array.isArray(p.groups)?p.groups[0]:p.groups||null;
 const group=relGroup||options.group||null;
 const card=document.createElement('article');card.className='post';card.dataset.postId=p.id;
 if(p.group_id||group?.id)card.dataset.groupPost='1';
 if(p._repost&&window.rimRepostHeaderV119)card.append(window.rimRepostHeaderV119(p._repost));
 if(group&&group.group_kind==='community'){
  const context=document.createElement('div');context.className='rim-post-group-context';
  const mark=document.createElement('span');mark.className='rim-post-group-mark';mark.setAttribute('aria-hidden','true');mark.textContent='👥';
  const details=document.createElement('div');details.className='rim-post-group-details';
  const groupName=document.createElement('button');groupName.type='button';groupName.className='rim-post-group-name';groupName.textContent=group.name||'مجتمع اطلعلي';groupName.setAttribute('aria-label','فتح مجتمع '+(group.name||'اطلعلي'));
  groupName.addEventListener('click',()=>{if(group.id&&typeof window.rimOpenGroupHubV99==='function')void window.rimOpenGroupHubV99(group.id,'posts')});
  const groupInfo=document.createElement('small');groupInfo.className='rim-post-group-subtitle';groupInfo.textContent='منشور داخل مجتمع '+(group.visibility==='private'?'خاص':'عام');
  details.append(groupName,groupInfo);
  const badge=document.createElement('span');badge.className='rim-post-group-badge';badge.textContent=group.visibility==='private'?'خاص':'عام';
  context.append(mark,details,badge);card.append(context);
 }
 const top=document.createElement('div');top.className='posttop';
 const authorWrap=document.createElement('div');authorWrap.className='rim-post-author';
 const av=document.createElement('div');av.className='avatar';
 if(!page){av.dataset.rimProfileId=p.author_id;av.tabIndex=0;av.setAttribute('role','button')}
 paintProfileAvatar(av,page?null:p.profiles?.avatar_path,(page?.name||p.profiles?.display_name||'عضو').slice(0,1));
 const authorMeta=document.createElement('div');authorMeta.className='postmeta';
 if(!page){authorMeta.dataset.rimProfileId=p.author_id;authorMeta.tabIndex=0;authorMeta.setAttribute('role','button')}
 const authorName=document.createElement('b');authorName.textContent=page?.name||p.profiles?.display_name||'عضو اطلعلي';
 const stamp=document.createElement('small');
 const city=p.profiles?.city||p.city||'موريتانيا';
 stamp.textContent=(p.visibility==='friends'?'للأصدقاء · ':p.visibility==='only_me'?'أنا فقط · ':'')+(page?'صفحة @'+page.handle:city)+' · '+fmt(p.created_at);
 authorMeta.append(authorName,stamp);authorWrap.append(av,authorMeta);
 const menu=document.createElement('button');menu.className='rim-post-menu';menu.type='button';menu.textContent='⋯';menu.title='خيارات المنشور';menu.setAttribute('aria-label','خيارات المنشور');
 const refresh=typeof options.onChange==='function'?options.onChange:loadFeed;
 menu.onclick=async()=>{
  if(window.rimOpenPostMenu){
   window.rimOpenPostMenu({id:p.id,body:p.body||'',visibility:p.visibility||'public',mine:p.author_id===user.id,onChange:refresh,onReport:()=>{reportPostId=p.id;$('reportReason').value='محتوى مزعج أو غير مرغوب';openDialog('reportDialog')}});
   return;
  }
  if(p.author_id===user.id){
   if(!(window.rimConfirm?await window.rimConfirm('هل تريد إخفاء هذا المنشور من المجتمع؟','إخفاء'):window.confirm('هل تريد إخفاء هذا المنشور من المجتمع؟')))return;
   menu.disabled=true;const result=await sb.from('posts').update({status:'hidden'}).eq('id',p.id);
   if(result.error){toast('تعذر إخفاء المنشور: '+result.error.message);menu.disabled=false;return}
   toast('أُخفي المنشور من المجتمع');await refresh();
  }else{reportPostId=p.id;$('reportReason').value='محتوى مزعج أو غير مرغوب';openDialog('reportDialog')}
 };
 top.append(authorWrap,menu);card.append(top);
 const body=document.createElement('p');body.className='posttext';body.textContent=p.body||'';card.append(body);
 renderPostAttachments(p,card);
 const stats=document.createElement('div');stats.className='poststats';
 const likeCount=document.createElement('span');likeCount.textContent=likes.length.toLocaleString('ar-MR')+' إعجاب';
 const commentCount=document.createElement('span');commentCount.textContent=comments.length.toLocaleString('ar-MR')+' تعليق';
 stats.append(likeCount,commentCount);card.append(stats);
 const actions=document.createElement('div');actions.className='actions';
 const like=document.createElement('button');like.className=liked?'liked':'';like.textContent=liked?'♥ أعجبك':'♡ إعجاب';
 like.onclick=async()=>{like.disabled=true;const result=liked?await sb.from('post_likes').delete().eq('post_id',p.id).eq('user_id',user.id).is('actor_page_id',null):await sb.from('post_likes').insert({post_id:p.id,user_id:user.id});if(result.error){toast('تعذر تسجيل التفاعل: '+result.error.message);like.disabled=false;return}await refresh()};
 const comment=document.createElement('button');comment.textContent='◯ تعليق';comment.onclick=async()=>{activePostId=p.id;await loadComments(p.id);openDialog('commentDialog')};
 const share=document.createElement('button');share.textContent='↗ مشاركة';share.onclick=async()=>{const shareText='من اطلعلي: '+(p.body||''),shareUrl=window.rimPostUrl?window.rimPostUrl(p.id):'';if(navigator.share){try{await navigator.share(shareUrl?{text:shareText,url:shareUrl}:{text:shareText})}catch(e){}}else if(navigator.clipboard){try{await navigator.clipboard.writeText(shareText+(shareUrl?' '+shareUrl:''));toast(shareUrl?'نُسخ رابط المنشور':'نُسخ نص المنشور')}catch(e){toast('تعذّر النسخ في هذا المتصفح')}}else toast(shareUrl||shareText)};
 const save=document.createElement('button');save.className=isSaved?'saved':'';save.textContent=isSaved?'★ محفوظ':'☆ حفظ';
 save.onclick=async()=>{save.disabled=true;const result=isSaved?await sb.from('saved_posts').delete().eq('post_id',p.id).eq('user_id',user.id):await sb.from('saved_posts').insert({post_id:p.id,user_id:user.id});if(result.error){toast('تعذر تحديث المحفوظات: '+result.error.message);save.disabled=false;return}await refresh()};
 actions.append(like,comment,share,save);card.append(actions);
 return card;
}
window.rimRenderPostCard=renderPostCard;
function renderFeed(){
 const host=$('feed');if(!host)return;host.innerHTML='';
 if(savedMode){const bar=document.createElement('div');bar.className='rim-empty-action';const label=document.createElement('span');label.textContent='المنشورات التي حفظتها';const exit=document.createElement('button');exit.className='ghost';exit.textContent='العودة للمنشورات';exit.onclick=()=>{savedMode=false;feedMode='all';document.querySelectorAll('#rimFeedFilters button').forEach(x=>x.classList.toggle('active',x.dataset.filter==='all'));loadFeed()};bar.append(label,exit);host.append(bar)}
 if(!feedRows.length){const empty=document.createElement('div');empty.className='empty';empty.textContent=savedMode?'لا توجد منشورات محفوظة بعد.':feedMode==='following'?'لا توجد منشورات من اشتراكاتك بعد. تابع أعضاء وصفحات ومجتمعات لتظهر منشوراتهم هنا.':'لا توجد منشورات بعد. كن أول من يشارك المجتمع لحظة أو فكرة.';host.append(empty);text($('postCount'),'0 منشورات');return}
 feedRows.forEach(p=>{
  try{const card=renderPostCard(p,{saved:savedIds.has(p.id),onChange:loadFeed});if(card)host.append(card)}
  catch(error){console.error('[community] post rendering failed',p?.id,error);const fallback=document.createElement('article');fallback.className='post rim-post-render-fallback';fallback.dataset.postId=p?.id||'';const note=document.createElement('p');note.className='posttext';note.textContent='تعذر عرض جزء من هذا المنشور، لكن بقية المنشورات ستظل ظاهرة.';fallback.append(note);host.append(fallback)}
 });
 text($('postCount'),feedRows.length.toLocaleString('ar-MR')+(savedMode?' منشورات محفوظة':' منشورات'));
}
const FEED_SELECT='id,author_id,body,image_path,primary_media_path,primary_media_type,city,created_at,page_id,visibility,group_id,pages!posts_page_id_fkey(name,handle),groups!posts_group_id_fkey(id,name,visibility,group_kind),profiles!posts_author_id_fkey(display_name,city,avatar_path,cover_path,username),post_media(id,media_path,media_type,mime_type,position),post_likes(user_id,actor_page_id),comments(id)';
async function loadFeed(options={}){
 const host=$('feed');
 if(!user){appendEmpty('سجّل الدخول لرؤية المنشورات المشتركة والمشاركة مع المجتمع.','تسجيل الدخول',openAuth);return false}
 const requestId=++feedLoadSequence;
 const postIsRendered=()=>!!(options.postId&&host&&Array.from(host.querySelectorAll('.post[data-post-id]')).some(node=>node.dataset.postId===options.postId));
 if(options.afterPublish){
  savedMode=false;feedMode='all';
  document.querySelectorAll('#rimFeedFilters button').forEach(node=>node.classList.toggle('active',node.dataset.filter==='all'));
 }
 if(savedMode){const ok=await loadSavedIds();if(requestId!==feedLoadSequence)return postIsRendered();if(!ok)return false;if(!savedIds.size){feedRows=[];renderFeed();return true}}
 let query=sb.from('posts').select(FEED_SELECT).eq('status','published').order('created_at',{ascending:false}).limit(60);
 const cityFilter=options.afterPublish?'':(window.rimFeedCity||'');if(cityFilter&&!savedMode&&feedMode!=='mine')query=query.eq('city',cityFilter);
 if(savedMode)query=query.in('id',Array.from(savedIds));
 else if(feedMode==='mine')query=query.eq('author_id',user.id);
 else if(feedMode==='friends'){
  const relation=await sb.from('friend_requests').select('sender_id,recipient_id,status').or('sender_id.eq.'+user.id+',recipient_id.eq.'+user.id).limit(300);
  if(requestId!==feedLoadSequence)return postIsRendered();
  if(relation.error){appendEmpty('تعذر تحميل قائمة الأصدقاء: '+relation.error.message,'إعادة المحاولة',loadFeed);return false}
  const friends=[...new Set((relation.data||[]).filter(x=>x.status==='accepted').map(x=>x.sender_id===user.id?x.recipient_id:x.sender_id))];
  if(!friends.length){feedRows=[];renderFeed();return true}
  query=query.in('author_id',[user.id,...friends]);
 }else if(feedMode==='following'){
  const fl=window.rimFollowingIds?await window.rimFollowingIds():null;
  if(requestId!==feedLoadSequence)return postIsRendered();
  if(!fl){appendEmpty('تعذر تحميل اشتراكاتك حالياً.','إعادة المحاولة',loadFeed);return false}
  const terms=[];
  if(fl.users.length)terms.push('and(author_id.in.('+fl.users.join(',')+'),page_id.is.null)');
  if(fl.pages.length)terms.push('page_id.in.('+fl.pages.join(',')+')');
  if(!terms.length){feedRows=[];renderFeed();return true}
  query=query.or(terms.join(','));
 }
 const blocked=await sb.from('user_blocks').select('blocked_id').eq('blocker_id',user.id);
 if(requestId!==feedLoadSequence)return postIsRendered();
 if(!blocked.error){const ids=(blocked.data||[]).map(x=>x.blocked_id).filter(Boolean);if(ids.length)query=query.not('author_id','in','('+ids.join(',')+')')}
 const {data,error}=await query;
 if(requestId!==feedLoadSequence)return postIsRendered();
 if(error){appendEmpty('تعذر تحميل المنشورات حالياً: '+error.message,'إعادة المحاولة',loadFeed);return false}
 feedRows=data||[];if(window.rimRepostFeedV119&&!savedMode&&feedMode!=='mine'&&!options.postId)feedRows=await window.rimRepostFeedV119(feedRows,{mode:feedMode,select:FEED_SELECT,userId:user.id});if(requestId!==feedLoadSequence)return postIsRendered();await window.rimPreparePostMediaUrls?.(feedRows);if(requestId!==feedLoadSequence)return postIsRendered();renderFeed();
 if(options.postId){
  let card=host?.querySelector('.post[data-post-id="'+CSS.escape(options.postId)+'"]');
  if(!card){
   // A newly published item must not be hidden by a stale city/audience filter.
   const {data:ownPost,error:ownError}=await sb.from('posts').select(FEED_SELECT).eq('id',options.postId).maybeSingle();
   if(requestId!==feedLoadSequence)return postIsRendered();
   if(!ownError&&ownPost){feedRows=[ownPost,...feedRows.filter(row=>row.id!==ownPost.id)];await window.rimPreparePostMediaUrls?.([ownPost]);if(requestId!==feedLoadSequence)return postIsRendered();renderFeed();card=host?.querySelector('.post[data-post-id="'+CSS.escape(options.postId)+'"]')}
  }
  if(card){card.scrollIntoView?.({behavior:'smooth',block:'center'});card.classList.add('rim-post-just-published');return true}
  return false;
 }
 return true;
}

async function loadComments(postId){
 const host=$('commentList');host.innerHTML='<div class="empty">جارٍ تحميل التعليقات...</div>';
 if(window.rimCommentsV110&&await window.rimCommentsV110.render(host,postId,{composer:$('commentText')}))return;
 const {data,error}=await sb.from('comments').select('id,author_id,body,created_at,author:profiles!comments_author_id_fkey(display_name)').eq('post_id',postId).order('created_at',{ascending:true}).limit(100);
 if(error){host.textContent='تعذر تحميل التعليقات: '+error.message;return}
 host.innerHTML='';if(!(data||[]).length){host.innerHTML='<div class="empty">لا توجد تعليقات بعد. ابدأ الحوار باحترام.</div>';return}
 data.forEach(c=>{const row=document.createElement('div');row.className='bubble';const who=document.createElement('b');who.textContent=c.author?.display_name||'عضو اطلعلي';const body=document.createElement('span');body.textContent=c.body;const stamp=document.createElement('small');stamp.textContent=fmt(c.created_at);row.append(who,body,stamp);host.append(row)});
}
window.rimOpenPostCommentsV139=async function(postId){
 if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(postId||'')))return false;
 if(!user){openAuth();return false}
 activePostId=postId;
 await loadComments(postId);
 openDialog('commentDialog');
 return true;
};

$('addComment').onclick=async()=>{
 if(!user){openAuth();return}const input=$('commentText'),body=input.value.trim();if(!body)return toast('اكتب تعليقاً أولاً');if(body.length>2000)return toast('الحد الأقصى للتعليق 2000 حرف');
 const button=$('addComment');button.disabled=true;const {error}=await sb.from('comments').insert(Object.assign({post_id:activePostId,author_id:user.id,body},window.rimCommentExtra?window.rimCommentExtra(activePostId):{}));button.disabled=false;
 if(error){toast('تعذر نشر التعليق: '+error.message);return}input.value='';window.rimCommentSent?.();toast('تم نشر تعليقك');await loadComments(activePostId);await loadFeed();await window.rimRefreshGroupPostsV139?.(activePostId);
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
async function openGroupMentionConversation(groupId){
 const fallback=function(){showTab('groups');setTimeout(()=>void window.rimOpenGroupHubV99?.(groupId,'posts'),400)};
 if(!groupId||!window.rimOpenConversation){fallback();return}
 const {data,error}=await sb.from('conversations').select('id,title,group_id').eq('group_id',groupId).eq('is_group',true).limit(1).maybeSingle();
 if(error||!data){fallback();return}
 showTab('messages');
 await window.rimOpenConversation(data.id,data.title||'محادثة المجموعة',{groupId:data.group_id});
}
function notificationText(n){const actor=n.actor?.display_name||'عضو اطلعلي';const items={like:actor+' أعجب بمنشورك',comment:actor+' علّق على منشورك',follow:actor+' بدأ بمتابعتك',group_invite:actor+' دعاك إلى الانضمام إلى مجموعة',group_join_request:actor+' طلب الانضمام إلى إحدى مجموعاتك',group_announcement:'إعلان جديد في إحدى مجموعاتك',group_mention:actor+' أشار إليك في محادثة مجموعة',friend_request:actor+' أرسل إليك طلب صداقة',friend_accepted:actor+' قبل طلب الصداقة',message:actor+' أرسل إليك رسالة'};return items[n.kind]||'لديك نشاط جديد في اطلعلي'}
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
  const icon=document.createElement('span');icon.className='rim-notification-icon';icon.textContent=({like:'♥',comment:'💬',follow:'➕',group_invite:'👥',group_join_request:'👥',friend_request:'👤',friend_accepted:'🤝',message:'✉️'})[n.kind]||'🔔';
  const copy=document.createElement('span');copy.className='rim-notification-copy';const msg=document.createElement('span');msg.textContent=notificationText(n);const stamp=document.createElement('small');stamp.textContent=fmt(n.created_at);copy.append(msg,stamp);row.append(icon,copy);
  row.onclick=async()=>{if(!n.read_at)await sb.from('notifications').update({read_at:new Date().toISOString()}).eq('id',n.id).eq('recipient_id',user.id);$('notificationDialog').close();if(n.kind==='message')showTab('messages');else if(n.kind==='friend_request'||n.kind==='friend_accepted'){showTab('profile');window.dispatchEvent(new Event('rim:open-friend-center'))}else if(n.kind==='group_invite'||n.kind==='group_join_request'){showTab('groups');setTimeout(()=>window.dispatchEvent(new Event('rim:open-group-access')),400)}else if(n.kind==='group_announcement'){showTab('groups');setTimeout(()=>void window.rimOpenGroupHubV99?.(n.entity_id,'announcements'),400)}else if(n.kind==='group_mention'){await openGroupMentionConversation(n.entity_id)}else if(n.kind==='follow'){showTab('home');await window.rimOpenPublicProfile?.(n.actor_id)}else showTab('home');await loadNotifications(false)};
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
$('myOutbox').onclick=()=>{showTab('messages');const dialog=$('rimOutboxDialog');if(dialog&&!dialog.open)dialog.showModal()};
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
sb.auth.onAuthStateChange((_event,session)=>{if(_event==='INITIAL_SESSION')return;setTimeout(()=>{void applySession(session).catch(error=>console.error('[auth] community session handler failed',error))},0)});
sb.auth.getSession().then(({data})=>applySession(data.session));
window.addEventListener('visibilitychange',()=>{if(!document.hidden&&user){loadFeed();loadPlaces();loadNotifications(false)}});
window.addEventListener('rim:refresh-feed',event=>loadFeed(event.detail||{}));
window.rimRefreshFeed=loadFeed;window.rimRefreshPlaces=loadPlaces;
document.addEventListener('rim:feed-refresh',()=>{if(user)loadFeed()});
document.addEventListener('click',e=>{const tab=e.target.closest('[data-tab]')?.dataset.tab;if(tab==='home')loadFeed();if(tab==='places')loadPlaces();if(tab==='profile'&&user)loadProfile()});
})();
