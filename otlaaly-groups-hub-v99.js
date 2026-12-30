/* اطلعلي v99: محتوى المجموعة — إعلانات واستطلاعات وفعاليات. يعتمد على جداول group_* ودوال rim_group_*_v102 وسياسات RLS الحالية (القراءة لأعضاء المجموعة فقط). */
(function(){
'use strict';
var sb=window.rimSupabase;
var $=function(id){return document.getElementById(id)};
var list=$('groupList'),hub=$('ghHub'),section=$('groups');
if(!sb||!list||!hub||!section)return;
var uid=null,roles=new Map(),cur=null,tab='posts',seq=0,timer=null;
var RESP={going:'سأحضر',maybe:'ربما',not_going:'لن أحضر'};
function el(tag,cls,text){var e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e}
function toast(t){var n=$('toast');if(!n)return;n.textContent=t;n.style.display='block';clearTimeout(n._ghTimer);n._ghTimer=setTimeout(function(){n.style.display='none'},3000)}
function uuid(){return(window.crypto&&crypto.randomUUID)?crypto.randomUUID():undefined}
function btn(cls,text,fn){var b=el('button',cls,text);b.type='button';if(fn)b.addEventListener('click',fn);return b}
function note(host,text){host.replaceChildren(el('div','empty',text))}
function isAdmin(){return !!(cur&&(cur.role==='owner'||cur.role==='admin'||cur.role==='moderator'))}
function when(iso){
 var s=Math.round((Date.now()-new Date(iso).getTime())/1000);
 if(!isFinite(s)||s<60)return 'قبل قليل';
 if(s<3600)return 'قبل '+Math.floor(s/60).toLocaleString('ar-MR')+' د';
 if(s<86400)return 'قبل '+Math.floor(s/3600).toLocaleString('ar-MR')+' س';
 return 'قبل '+Math.floor(s/86400).toLocaleString('ar-MR')+' يوم';
}
function stamp(iso){try{return new Date(iso).toLocaleString('ar-MR',{weekday:'long',day:'numeric',month:'long',hour:'2-digit',minute:'2-digit'})}catch(e){return iso}}
async function session(){
 if(uid)return uid;
 var s=await sb.auth.getSession();
 uid=s&&s.data&&s.data.session?s.data.session.user.id:null;
 return uid;
}
async function loadRoles(){
 var r=await sb.from('group_members').select('group_id,role').eq('user_id',uid);
 if(r.error)return;
 roles=new Map((r.data||[]).map(function(m){return [m.group_id,m.role]}));
}
async function decorate(){
 if(!await session())return;
 await loadRoles();
 Array.prototype.forEach.call(list.querySelectorAll('.rim-group-card[data-group-id]'),function(card){
  var id=card.dataset.groupId,box=card.querySelector('.rim-group-actions');
  if(!box||card.querySelector('.gh-open-btn')||!roles.has(id))return;
  var name=(card.querySelector('.rim-group-content b')||{}).textContent||'المجموعة';
  var b=btn('primary gh-open-btn','فتح المجتمع',function(){void window.rimOpenGroupHubV99(id,'posts')});
  var about=btn('ghost gh-open-btn','حول والأعضاء',function(){void window.rimOpenGroupHubV99(id,'about')});
  box.append(b,about);
 });
}
function openHub(g,initialTab){cur=g;tab=['posts','announcements','polls','events','about'].indexOf(initialTab)>-1?initialTab:'posts';section.classList.add('gh-open');hub.hidden=false;shell();window.scrollTo({top:0})}
window.rimRefreshGroupPostsV139=async function(postId){
 if(cur&&tab==='posts'){await loadTab();return true}
 return false;
};
window.rimOpenGroupHubV99=async function(groupId,initialTab){
 if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(groupId||'')))return false;
 var me=await session();if(!me)return false;
 var out=await Promise.all([
  sb.from('groups').select('id,name,description,city,category,group_kind,visibility,created_by,created_at,cover_path,avatar_path').eq('id',groupId).eq('group_kind','community').maybeSingle(),
  sb.from('group_members').select('role').eq('group_id',groupId).eq('user_id',me).maybeSingle()
 ]);
 if(out[0].error||!out[0].data||out[1].error||!out[1].data)return false;
 if(out[0].data.group_kind!=='community')return false;
 openHub({...out[0].data,role:out[1].data.role},initialTab);
 return true;
};
function closeHub(){cur=null;section.classList.remove('gh-open');hub.hidden=true;hub.replaceChildren()}
window.rimRefreshGroupHubV154=async function(groupId){
 if(!cur||cur.id!==groupId)return false;
 const result=await sb.from('groups').select('id,name,description,city,category,group_kind,visibility,created_by,created_at,cover_path,avatar_path').eq('id',groupId).eq('group_kind','community').maybeSingle();
 if(result.error||!result.data)return false;
 cur={...result.data,role:cur.role};
 shell();
 return true;
};
function shell(){
 hub.replaceChildren();
 hub.append(btn('ghost gh-back','→ كل المجتمعات',closeHub));
 var hero=el('section','gh-community-hero');
 var cover=el('div','gh-community-cover');
 cover.append(el('div','gh-community-cover-fallback','👥'));
 if(cur.cover_path){
  var image=el('img','');image.alt='غلاف '+(cur.name||'المجتمع');image.loading='eager';cover.append(image);
  sb.storage.from('rim-group-media').createSignedUrl(cur.cover_path,3600).then(function(result){
   if(cur&&cur.id===hero.dataset.groupId&&result.data&&result.data.signedUrl)image.src=result.data.signedUrl;
   else if(result.error)image.remove();
  }).catch(function(){image.remove()});
 }
 hero.dataset.groupId=cur.id;
 var identity=el('div','gh-community-identity');
 var avatar=el('span','gh-community-avatar gh-community-avatar-v154',(cur.name||'م').trim().slice(0,1)||'م');
 if(cur.avatar_path){
  var avatarImage=el('img','');avatarImage.alt='صورة '+(cur.name||'المجتمع');avatarImage.loading='eager';avatar.append(avatarImage);
  sb.storage.from('rim-group-media').createSignedUrl(cur.avatar_path,3600).then(function(result){
   if(cur&&cur.id===hero.dataset.groupId&&result.data&&result.data.signedUrl)avatarImage.src=result.data.signedUrl;
   else if(result.error)avatarImage.remove();
  }).catch(function(){avatarImage.remove()});
 }
 var details=el('div','gh-community-details');
 details.append(el('h2','gh-community-title',cur.name||'مجتمع اطلعلي'));
 details.append(el('p','gh-community-description',cur.description||'مساحة للنقاش ومشاركة المنشورات مع أعضاء المجتمع.'));
 var meta=el('div','gh-community-meta');
 [cur.city||'موريتانيا',cur.category||'عام',cur.visibility==='private'?'مجتمع خاص':'مجتمع عام'].forEach(function(value){meta.append(el('span','',value))});
 details.append(meta);identity.append(avatar,details);hero.append(cover,identity);hub.append(hero);
 if(cur.created_by===uid){
  var mediaActions=el('div','gh-community-media-actions-v154');
  mediaActions.append(btn('ghost','تغيير صورة المجتمع',function(){window.rimPickGroupMedia?.(cur.id,'avatar')}));
  mediaActions.append(btn('ghost','تغيير الغلاف',function(){window.rimPickGroupMedia?.(cur.id,'cover')}));
  hub.append(mediaActions);
 }
 var tabs=el('div','rim-explore-tabs gh-community-tabs');tabs.setAttribute('role','tablist');
 [['posts','المنشورات'],['announcements','الإعلانات'],['polls','الاستطلاعات'],['events','الفعاليات'],['about','حول والأعضاء']].forEach(function(t){
  var b=btn(t[0]===tab?'active':'',t[1],function(){tab=t[0];Array.prototype.forEach.call(tabs.children,function(x){x.classList.toggle('active',x===b);x.setAttribute('aria-selected',x===b?'true':'false')});loadTab()});
  b.setAttribute('role','tab');b.setAttribute('aria-selected',t[0]===tab?'true':'false');tabs.append(b);
 });
 hub.append(tabs,el('div','rim-explore-results gh-body'));
 loadTab();
}
async function loadTab(){
 var my=++seq,body=hub.querySelector('.gh-body');if(!body||!cur)return;
 if(window.rimSkeleton)window.rimSkeleton(body,3);else note(body,'جارٍ التحميل…');
 try{
  if(tab==='posts')await tabPosts(body,my);
  else if(tab==='announcements')await tabAnnouncements(body,my);
  else if(tab==='polls')await tabPolls(body,my);
  else if(tab==='events')await tabEvents(body,my);
  else await tabAbout(body,my);
 }catch(e){if(my===seq)note(body,'تعذر التحميل الآن. حاول مرة أخرى.')}
}
function form(){var f=el('div','gh-form');return f}
function field(label,node){var l=el('label','rim-pg-field',label);l.append(node);return l}
async function openGroupPostComposer(){
 var id=cur&&cur.id,dialog=document.getElementById('postDialog'),audience=document.getElementById('postVisibility'),select=document.getElementById('postGroup');
 if(!id||!dialog||!audience||!select){toast('محرر المنشورات غير متاح الآن.');return}
 if(typeof window.rimSetActivePublisher==='function')window.rimSetActivePublisher(null);
 var membership=await sb.from('group_members').select('group_id,groups!group_members_group_id_fkey(name,group_kind)').eq('user_id',uid).limit(200);
 if(membership.error){toast('تعذر التحقق من عضوية المجتمع: '+membership.error.message);return}
 var mine=membership.data||[];
 if(!mine.some(function(item){return item.group_id===id&&item.groups&&item.groups.group_kind==='community'})){toast('يجب الانضمام إلى المجتمع قبل النشر فيه.');return}
 select.replaceChildren(new Option('اختر مجموعة',''));
 mine.forEach(function(item){if(item.groups&&item.groups.group_kind==='community'&&item.groups.name)select.add(new Option(item.groups.name,item.group_id))});
 audience.value='group';audience.dispatchEvent(new Event('change',{bubbles:true}));
 select.hidden=false;if(document.getElementById('postGroupLabel'))document.getElementById('postGroupLabel').hidden=false;
 select.value=id;
 if(select.value!==id){toast('تعذر تحديد هذا المجتمع في محرر المنشورات. حدّث الصفحة وحاول مجدداً.');return}
 document.getElementById('postText').value='';
 var media=document.getElementById('postImage');if(media)media.value='';
 var onClose=function(){
  dialog.removeEventListener('close',onClose);
  audience.value='public';audience.dispatchEvent(new Event('change',{bubbles:true}));
  select.value='';select.hidden=true;
  if(document.getElementById('postGroupLabel'))document.getElementById('postGroupLabel').hidden=true;
  if(media){media.value='';media.dispatchEvent(new Event('change',{bubbles:true}))}
  document.getElementById('postText').value='';
  if(typeof window.rimSetActivePublisher==='function')window.rimSetActivePublisher(null);
  if(cur&&cur.id===id&&tab==='posts')loadTab();
 };
 dialog.addEventListener('close',onClose);dialog.showModal();
}
async function tabPosts(body,my){
 var r=await sb.from('posts').select('id,author_id,body,created_at,image_path,primary_media_path,primary_media_type,visibility,post_media(media_path,media_type,position),post_likes(post_id,user_id,actor_page_id,reaction),comments(id),profiles!posts_author_id_fkey(display_name,avatar_path,city)').eq('group_id',cur.id).eq('status','published').order('created_at',{ascending:false}).limit(30);
 if(my!==seq)return;if(r.error)throw r.error;
 body.replaceChildren();
 var composer=el('section','gh-compose-card');
 var prompt=el('div','gh-compose-prompt');
 prompt.append(el('span','gh-compose-avatar',(window.rimGetCurrentUser?.()?.display_name||'أنت').trim().slice(0,1)||'أ'));
 prompt.append(btn('gh-compose-trigger','شارك شيئاً مع أعضاء المجتمع...',openGroupPostComposer));
 composer.append(prompt,btn('primary gh-compose-publish','＋ إنشاء منشور أو إضافة صور أو فيديو',openGroupPostComposer));
 body.append(composer);
 if(!(r.data||[]).length){body.append(el('div','empty','لا توجد منشورات في هذا المجتمع بعد. ابدأ النقاش أو شارك صورة أو فيديو.'));return}
 r.data.forEach(function(p){
  var profile=p.profiles||{},name=profile.display_name||'عضو اطلعلي';
  var likes=Array.isArray(p.post_likes)?p.post_likes:[],comments=Array.isArray(p.comments)?p.comments:[];
  var ownLike=likes.some(function(x){return x.user_id===uid&&!x.actor_page_id});
  var card=el('article','post gh-post-card');card.dataset.postId=p.id;
  var top=el('div','posttop'),author=el('div','rim-post-author');
  var avatar=el('div','avatar');avatar.dataset.rimProfileId=p.author_id;avatar.tabIndex=0;avatar.setAttribute('role','button');
  if(profile.avatar_path){
   var avatarImage=el('img','rim-avatar-photo');avatarImage.alt='';avatarImage.loading='lazy';
   avatarImage.src=sb.storage.from('rim-avatars').getPublicUrl(profile.avatar_path).data.publicUrl;
   avatarImage.onerror=function(){avatar.replaceChildren();avatar.textContent=name.slice(0,1)};
   avatar.append(avatarImage);
  }else avatar.textContent=name.slice(0,1);
  var meta=el('div','postmeta');meta.dataset.rimProfileId=p.author_id;meta.tabIndex=0;meta.setAttribute('role','button');
  meta.append(el('b','',name),el('small','',(profile.city||'موريتانيا')+' · '+when(p.created_at)));
  author.append(avatar,meta);
  var menu=btn('rim-post-menu','⋯',function(){
   if(window.rimOpenPostMenu){
    window.rimOpenPostMenu({id:p.id,body:p.body||'',visibility:'group',mine:p.author_id===uid,onChange:function(){if(cur&&tab==='posts')loadTab()},onReport:function(){toast('يمكنك الإبلاغ عن المنشور من صفحة تفاصيله.')}});
   }else toast('خيارات المنشور غير متاحة حالياً.');
  });
  menu.title='خيارات المنشور';menu.setAttribute('aria-label','خيارات المنشور');
  top.append(author,menu);card.append(top);
  if(p.body)card.append(el('p','posttext',p.body));
  var media=Array.isArray(p.post_media)?p.post_media.slice().sort(function(a,b){return (a.position||0)-(b.position||0)}):[];
  if(!media.length&&p.primary_media_path)media=[{media_path:p.primary_media_path,media_type:p.primary_media_type||'image'}];
  if(!media.length&&p.image_path)media=[{media_path:p.image_path,media_type:'image'}];
  if(media.length){
   var gallery=el('div','rim-post-media-grid');
   media.forEach(function(item,index){
    if(!item.media_path)return;
    var wrap=el('div','rim-post-media-item');
    if(item.media_type==='video'){
     var video=el('video','rim-post-video');video.controls=true;video.playsInline=true;video.preload='metadata';video.setAttribute('aria-label','فيديو المنشور '+(index+1));
     void window.rimSetPostMedia?.(video,item.media_path);wrap.append(video);
    }else{
     var image=el('img','postpic rim-gallery-image');image.alt='صورة من منشور المجتمع';image.loading='lazy';image.tabIndex=0;
     void window.rimSetPostMedia?.(image,item.media_path);
     image.addEventListener('click',function(){window.rimOpenImage?.(image.currentSrc||image.src,'صورة من منشور المجتمع')});
     image.onerror=function(){wrap.remove()};wrap.append(image);
    }
    gallery.append(wrap);
   });
   card.append(gallery);
  }
  var stats=el('div','poststats');
  stats.append(el('span','',likes.length.toLocaleString('ar-MR')+' إعجاب'),el('span','',comments.length.toLocaleString('ar-MR')+' تعليق'));
  card.append(stats);
  var actions=el('div','actions');
  var like=btn(ownLike?'liked':'',ownLike?'♥ أعجبك':'♡ إعجاب',async function(){
   like.disabled=true;
   var result=ownLike
    ?await sb.from('post_likes').delete().eq('post_id',p.id).eq('user_id',uid).is('actor_page_id',null)
    :await sb.from('post_likes').insert({post_id:p.id,user_id:uid});
   like.disabled=false;
   if(result.error){toast('تعذر تسجيل التفاعل: '+result.error.message);return}
   await loadTab();
  });
  var comment=btn('','◯ تعليق',function(){
   if(typeof window.rimOpenPostCommentsV139==='function')void window.rimOpenPostCommentsV139(p.id);
   else toast('تعليقات المنشورات غير متاحة الآن. أعد تحميل الصفحة.');
  });
  var share=btn('','↗ مشاركة',async function(){
   var url=window.rimPostUrl?window.rimPostUrl(p.id):location.href;
   var shareText='من مجتمع '+(cur?.name||'اطلعلي')+': '+(p.body||'');
   if(navigator.share){try{await navigator.share({title:cur?.name||'اطلعلي',text:shareText,url:url})}catch(error){}}
   else if(navigator.clipboard){try{await navigator.clipboard.writeText(shareText+' '+url);toast('نُسخ رابط المنشور')}catch(error){toast(url)}}
   else toast(url);
  });
  actions.append(like,comment,share);
  var controls=actions;
  if(p.author_id===uid)controls.append(btn('danger gh-post-delete','حذف',async function(){
   var confirmed=window.rimConfirm?await window.rimConfirm('هل تريد حذف هذا المنشور من المجتمع؟','حذف المنشور'):window.confirm('هل تريد حذف هذا المنشور من المجتمع؟');
   if(!confirmed)return;
   var remove=await sb.from('posts').update({status:'hidden'}).eq('id',p.id).eq('author_id',uid).eq('group_id',cur.id);
   if(remove.error){toast('تعذر حذف المنشور: '+remove.error.message);return}
   toast('حُذف المنشور');await loadTab();
  }));
  card.append(actions);body.append(card);
 });
}
async function tabAbout(body,my){
 var out=await Promise.all([
  sb.from('groups').select('id,name,description,city,category,visibility,created_by,created_at,cover_path,avatar_path').eq('id',cur.id).maybeSingle(),
  sb.from('group_members').select('user_id,role,joined_at,profiles(display_name,city,avatar_path)').eq('group_id',cur.id).order('joined_at',{ascending:true}).limit(500)
 ]);
 if(my!==seq)return;
 if(out[0].error||!out[0].data)throw out[0].error||new Error('المجتمع غير متاح');
 if(out[1].error)throw out[1].error;
 var group=out[0].data,members=out[1].data||[];
 body.replaceChildren();
 var hero=el('section','gh-about-card'),cover=el('div','gh-about-cover'),name=el('h3','gh-title',group.name),desc=el('p','posttext',group.description||'لم يضف منشئ المجتمع وصفاً بعد.');
 var avatar=el('div','gh-about-avatar-v154',(group.name||'م').slice(0,1));
 if(group.avatar_path){var avatarImage=el('img','');avatarImage.alt='صورة '+group.name;avatarImage.loading='lazy';avatar.append(avatarImage);var signedAvatar=await sb.storage.from('rim-group-media').createSignedUrl(group.avatar_path,3600);if(my!==seq)return;if(!signedAvatar.error&&signedAvatar.data?.signedUrl)avatarImage.src=signedAvatar.data.signedUrl;}
 if(group.created_by===uid){hero.append(btn('ghost','تغيير صورة المجتمع',function(){window.rimPickGroupMedia?.(group.id,'avatar')}),btn('ghost','تغيير الغلاف',function(){window.rimPickGroupMedia?.(group.id,'cover')}));}
 if(group.cover_path){
  var coverImage=el('img','');coverImage.alt='غلاف '+group.name;coverImage.loading='lazy';cover.append(coverImage);
  var signedCover=await sb.storage.from('rim-group-media').createSignedUrl(group.cover_path,3600);
  if(my!==seq)return;
  if(!signedCover.error&&signedCover.data?.signedUrl)coverImage.src=signedCover.data.signedUrl;else cover.replaceChildren(el('div','gh-about-cover-fallback','👥'));
 }else cover.append(el('div','gh-about-cover-fallback','👥'));
 hero.append(cover,avatar,name,desc);
 var meta=el('div','gh-about-meta');
 [group.category||'عام',group.city||'موريتانيا',group.visibility==='private'?'مجتمع خاص':'مجتمع عام',members.length.toLocaleString('ar-MR')+' أعضاء'].forEach(function(x){meta.append(el('span','',x))});
 hero.append(meta);body.append(hero);
 body.append(el('h4','gh-about-heading','الأعضاء والإدارة'));
 var search=el('input','gh-member-search');search.type='search';search.placeholder='ابحث عن عضو في المجتمع...';search.setAttribute('aria-label','ابحث عن عضو في المجتمع');body.append(search);
 if(!members.length){body.append(el('div','empty','لا توجد بيانات أعضاء لعرضها.'));return}
 var list=el('div','gh-member-list');
 members.forEach(function(member){
  var person=Array.isArray(member.profiles)?member.profiles[0]:member.profiles||{};
  var row=el('div','rim-person-row gh-member-row'),avatar=el('div','avatar',(person.display_name||'ر').slice(0,1)),details=el('div','rim-person-info');
  row.dataset.search=((person.display_name||'')+' '+(person.city||'')+' '+(member.role||'')).toLowerCase();
  if(person.avatar_path){var img=el('img','rim-avatar-photo');img.alt='';img.src=sb.storage.from('rim-avatars').getPublicUrl(person.avatar_path).data.publicUrl;avatar.replaceChildren(img)}
  details.append(el('b','',person.display_name||'عضو اطلعلي'),el('small','',({owner:'منشئ المجتمع',admin:'مشرف',moderator:'مشرف مساعد',member:'عضو'}[member.role]||'عضو')+(person.city?' · '+person.city:'')));
  row.append(avatar,details);
  if(isAdmin()&&member.user_id!==uid&&member.role!=='owner'&&(cur.role==='owner'||member.role==='member')){
   row.append(btn('ghost','إزالة',async function(){
    if(!window.rimConfirm||!(await window.rimConfirm('هل تريد إزالة هذا العضو من المجتمع؟ سيفقد الوصول إلى محتواه الخاص.','إزالة العضو')))return;
    var removal=await sb.rpc('rim_remove_group_member_v102',{target_group_id:cur.id,target_user_id:member.user_id});
    if(removal.error){toast('تعذرت إزالة العضو: '+removal.error.message);return}
    toast('أُزيل العضو من المجتمع');loadTab();
   }));
  }
  list.append(row);
 });
 search.addEventListener('input',function(){var q=search.value.trim().toLowerCase();list.querySelectorAll('.gh-member-row').forEach(function(row){row.hidden=!!q&&!row.dataset.search.includes(q)})});
 body.append(list);
 if(isAdmin())body.append(el('small','gh-meta','تُدار طلبات الانضمام والدعوات من لوحة إدارة المجموعات في صفحة المجتمعات.'));
}
async function tabAnnouncements(body,my){
 var r=await sb.from('group_announcements').select('id,content,is_pinned,created_at').eq('group_id',cur.id).order('is_pinned',{ascending:false}).order('created_at',{ascending:false}).limit(30);
 if(my!==seq)return;if(r.error)throw r.error;
 body.replaceChildren();
 if(isAdmin()){
  var f=form(),ta=el('textarea');ta.maxLength=1600;ta.rows=3;ta.placeholder='اكتب إعلاناً لأعضاء المجموعة...';ta.setAttribute('aria-label','إعلان جديد');
  f.append(ta,btn('primary','نشر الإعلان',async function(){
   var content=ta.value.trim();if(!content){toast('اكتب نص الإعلان أولاً');return}
   var x=await sb.from('group_announcements').insert({group_id:cur.id,author_id:uid,content:content,is_pinned:false});
   if(x.error){toast('تعذر النشر: '+x.error.message);return}
   toast('نُشر الإعلان');loadTab();
  }));
  body.append(f);
 }
 if(!(r.data||[]).length){body.append(el('div','empty','لا توجد إعلانات بعد.'));return}
 r.data.forEach(function(a){
  var c=el('article','gh-card');
  var top=el('small','gh-meta',(a.is_pinned?'📌 مثبّت · ':'')+when(a.created_at));
  c.append(top,el('p','posttext',a.content));
  if(isAdmin()){
   var ctl=el('div','rim-pg-actions');
   ctl.append(btn('ghost',a.is_pinned?'إلغاء التثبيت':'تثبيت',async function(){var x=await sb.from('group_announcements').update({is_pinned:!a.is_pinned}).eq('id',a.id);if(x.error){toast('تعذر التحديث: '+x.error.message);return}loadTab()}),
    btn('ghost','حذف',async function(){if(!(window.rimConfirm?await window.rimConfirm('حذف هذا الإعلان؟','حذف'):window.confirm('حذف هذا الإعلان؟')))return;var x=await sb.from('group_announcements').delete().eq('id',a.id);if(x.error){toast('تعذر الحذف: '+x.error.message);return}loadTab()}));
   c.append(ctl);
  }
  body.append(c);
 });
}
function pollClosed(p){return p.is_closed||(p.closes_at&&new Date(p.closes_at)<new Date())}
async function tabPolls(body,my){
 var out=await Promise.all([
  sb.from('group_polls').select('id,question,is_closed,closes_at,created_by,created_at').eq('group_id',cur.id).order('created_at',{ascending:false}).limit(20),
  sb.rpc('rim_group_poll_results_v102',{target_group_id:cur.id}),
  sb.from('group_poll_votes').select('poll_id,option_id').eq('user_id',uid)
 ]);
 if(my!==seq)return;
 if(out[0].error)throw out[0].error;if(out[1].error)throw out[1].error;if(out[2].error)throw out[2].error;
 var polls=out[0].data||[],ids=polls.map(function(p){return p.id}),opts=[];
 if(ids.length){var o=await sb.from('group_poll_options').select('id,poll_id,label,sort_order').in('poll_id',ids).order('sort_order',{ascending:true});if(my!==seq)return;if(o.error)throw o.error;opts=o.data||[]}
 var counts={};(out[1].data||[]).forEach(function(r){counts[r.option_id]=Number(r.vote_count)||0});
 var mine={};(out[2].data||[]).forEach(function(v){mine[v.poll_id]=v.option_id});
 body.replaceChildren();
 body.append(pollForm());
 if(!polls.length){body.append(el('div','empty','لا توجد استطلاعات بعد.'));return}
 polls.forEach(function(p){
  var c=el('article','gh-card'),closed=pollClosed(p);
  c.append(el('b','gh-q',p.question));
  var mo=opts.filter(function(x){return x.poll_id===p.id}),total=mo.reduce(function(s,x){return s+(counts[x.id]||0)},0);
  mo.forEach(function(op){
   var n=counts[op.id]||0,pct=total?Math.round(n*100/total):0;
   var b=el('button','gh-opt'+(mine[p.id]===op.id?' mine':''));b.type='button';b.style.setProperty('--w',pct+'%');
   b.append(el('span','',op.label),el('span','gh-count',n.toLocaleString('ar-MR')+' · '+pct.toLocaleString('ar-MR')+'٪'));
   b.disabled=closed;b.setAttribute('aria-pressed',mine[p.id]===op.id?'true':'false');
   b.addEventListener('click',async function(){
    if(mine[p.id]===op.id)return;
    b.disabled=true;
    var x=mine[p.id]?await sb.from('group_poll_votes').update({option_id:op.id}).eq('poll_id',p.id).eq('user_id',uid):await sb.from('group_poll_votes').insert({poll_id:p.id,option_id:op.id,user_id:uid});
    if(x.error){toast('تعذر تسجيل صوتك: '+x.error.message);b.disabled=false;return}
    loadTab();
   });
   c.append(b);
  });
  var foot=el('small','gh-meta',total.toLocaleString('ar-MR')+' صوت · '+(closed?'مغلق':'مفتوح'));c.append(foot);
  if(!closed&&(p.created_by===uid||isAdmin()))c.append(btn('ghost','إغلاق الاستطلاع',async function(){var x=await sb.from('group_polls').update({is_closed:true}).eq('id',p.id);if(x.error){toast('تعذر الإغلاق: '+x.error.message);return}loadTab()}));
  body.append(c);
 });
}
function pollForm(){
 var wrap=el('div','gh-form'),panel=el('div','rim-pg-panel');panel.hidden=true;
 var q=el('input');q.maxLength=180;q.setAttribute('aria-label','سؤال الاستطلاع');
 var os=[];for(var i=0;i<4;i++){var o=el('input');o.maxLength=100;o.placeholder='الخيار '+(i+1).toLocaleString('ar-MR')+(i>1?' (اختياري)':'');os.push(o)}
 var st=el('p','rim-pg-status');st.setAttribute('role','status');
 var send=btn('primary','نشر الاستطلاع',async function(){
  var question=q.value.trim(),labels=os.map(function(x){return x.value.trim()}).filter(Boolean);
  if(question.length<3||question.length>180){st.textContent='السؤال بين 3 و180 حرفاً.';return}
  if(labels.length<2){st.textContent='أضف خيارين على الأقل.';return}
  send.disabled=true;st.textContent='جارٍ النشر…';
  var id=uuid();
  var p=await sb.from('group_polls').insert({id:id,group_id:cur.id,created_by:uid,question:question});
  if(p.error){send.disabled=false;st.textContent='تعذر إنشاء الاستطلاع: '+p.error.message;return}
  var o=await sb.from('group_poll_options').insert(labels.map(function(label,i){return {poll_id:id,label:label,sort_order:i}}));
  if(o.error){await sb.from('group_polls').update({is_closed:true}).eq('id',id);send.disabled=false;st.textContent='تعذر حفظ الخيارات: '+o.error.message;return}
  toast('نُشر الاستطلاع');loadTab();
 });
 panel.append(field('السؤال',q));os.forEach(function(x){panel.append(field('',x))});panel.append(st,send);
 wrap.append(btn('primary','＋ استطلاع جديد',function(){panel.hidden=!panel.hidden}),panel);return wrap;
}
async function tabEvents(body,my){
 var since=new Date(Date.now()-86400000).toISOString();
 var out=await Promise.all([
  sb.from('group_events').select('id,title,description,location,starts_at,created_by').eq('group_id',cur.id).eq('status','scheduled').gte('starts_at',since).order('starts_at',{ascending:true}).limit(30),
  sb.rpc('rim_group_event_response_counts_v102',{target_group_id:cur.id}),
  sb.from('group_event_responses').select('event_id,response').eq('user_id',uid)
 ]);
 if(my!==seq)return;
 if(out[0].error)throw out[0].error;if(out[1].error)throw out[1].error;if(out[2].error)throw out[2].error;
 var counts={};(out[1].data||[]).forEach(function(r){(counts[r.event_id]=counts[r.event_id]||{})[r.response]=Number(r.response_count)||0});
 var mine={};(out[2].data||[]).forEach(function(r){mine[r.event_id]=r.response});
 body.replaceChildren();body.append(eventForm());
 if(!(out[0].data||[]).length){body.append(el('div','empty','لا توجد فعاليات قادمة.'));return}
 out[0].data.forEach(function(ev){
  var c=el('article','gh-card');
  c.append(el('b','gh-q',ev.title),el('small','gh-meta','🗓 '+stamp(ev.starts_at)+(ev.location?' · 📍 '+ev.location:'')));
  if(ev.description)c.append(el('p','posttext',ev.description));
  var row=el('div','gh-resp'),cc=counts[ev.id]||{};
  Object.keys(RESP).forEach(function(k){
   var b=el('button',mine[ev.id]===k?'mine':'',RESP[k]+(cc[k]?' ('+cc[k].toLocaleString('ar-MR')+')':''));b.type='button';b.setAttribute('aria-pressed',mine[ev.id]===k?'true':'false');
   b.addEventListener('click',async function(){
    if(mine[ev.id]===k)return;b.disabled=true;
    var x=mine[ev.id]?await sb.from('group_event_responses').update({response:k}).eq('event_id',ev.id).eq('user_id',uid):await sb.from('group_event_responses').insert({event_id:ev.id,user_id:uid,response:k});
    if(x.error){toast('تعذر تسجيل ردك: '+x.error.message);b.disabled=false;return}
    loadTab();
   });
   row.append(b);
  });
  c.append(row);
  if(ev.created_by===uid||isAdmin())c.append(btn('ghost','إلغاء الفعالية',async function(){if(!(window.rimConfirm?await window.rimConfirm('إلغاء هذه الفعالية؟','إلغاء الفعالية'):window.confirm('إلغاء هذه الفعالية؟')))return;var x=await sb.from('group_events').update({status:'cancelled'}).eq('id',ev.id);if(x.error){toast('تعذر الإلغاء: '+x.error.message);return}loadTab()}));
  body.append(c);
 });
}
function eventForm(){
 var wrap=el('div','gh-form'),panel=el('div','rim-pg-panel');panel.hidden=true;
 var t=el('input');t.maxLength=120;var d=el('input');d.type='datetime-local';var l=el('input');l.maxLength=180;var ds=el('textarea');ds.maxLength=800;ds.rows=3;
 var st=el('p','rim-pg-status');st.setAttribute('role','status');
 var send=btn('primary','نشر الفعالية',async function(){
  var title=t.value.trim(),when_=d.value?new Date(d.value):null;
  if(title.length<2||title.length>120){st.textContent='العنوان بين حرفين و120 حرفاً.';return}
  if(!when_||isNaN(when_.getTime())){st.textContent='اختر تاريخ الفعالية ووقتها.';return}
  if(when_.getTime()<Date.now()){st.textContent='اختر وقتاً في المستقبل.';return}
  send.disabled=true;st.textContent='جارٍ النشر…';
  var x=await sb.from('group_events').insert({id:uuid(),group_id:cur.id,created_by:uid,title:title,description:ds.value.trim(),location:l.value.trim(),starts_at:when_.toISOString(),status:'scheduled'});
  send.disabled=false;
  if(x.error){st.textContent='تعذر إنشاء الفعالية: '+x.error.message;return}
  toast('نُشرت الفعالية');loadTab();
 });
 panel.append(field('العنوان',t),field('التاريخ والوقت',d),field('المكان (اختياري)',l),field('وصف (اختياري)',ds),st,send);
 wrap.append(btn('primary','＋ فعالية جديدة',function(){panel.hidden=!panel.hidden}),panel);return wrap;
}
new MutationObserver(function(){clearTimeout(timer);timer=setTimeout(decorate,150)}).observe(list,{childList:true});
decorate();
sb.auth.onAuthStateChange(function(_e,s){uid=s&&s.user?s.user.id:null;roles=new Map();closeHub()});
})();
