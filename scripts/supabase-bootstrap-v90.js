
window.__otla3liMessengerV86Gestures = true;
(async function(){
 const URL='https://rkrrbbjnqutuclicxdck.supabase.co';
 const KEY='sb_publishable_d6ZVYHT-C7xgxZ1Rq-5PMg_rE5CBf-j';
 const sb=window.supabase.createClient(URL,KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});window.rimSupabase=sb;

// Shared resolver for private post media. The rim-posts bucket is private;
// signed URLs preserve the existing Storage read policy and expire after one hour.
const rimPostMediaUrlCache=new Map();
const rimPostMediaUrlLifetime=3600;
window.rimPreparePostMediaUrls=async function(posts){
 const paths=new Set();
 (Array.isArray(posts)?posts:[]).forEach(post=>{
  if(post?.image_path&&!/^https?:\/\//i.test(String(post.image_path)))paths.add(String(post.image_path));
  (Array.isArray(post?.post_media)?post.post_media:[]).forEach(media=>{if(media?.media_path&&!/^https?:\/\//i.test(String(media.media_path)))paths.add(String(media.media_path));});
 });
 const now=Date.now();
 const pending=[...paths].filter(path=>{const cached=rimPostMediaUrlCache.get(path);return !cached||cached.expiresAt<=now;});
 if(!pending.length)return true;
 try{
  const {data,error}=await sb.storage.from('rim-posts').createSignedUrls(pending,rimPostMediaUrlLifetime);
  if(error)throw error;
  (data||[]).forEach((item,index)=>{
   const path=item?.path||pending[index],url=item?.signedUrl;
   if(path&&url)rimPostMediaUrlCache.set(path,{url,expiresAt:Date.now()+(rimPostMediaUrlLifetime-60)*1000});
  });
  return pending.every(path=>rimPostMediaUrlCache.has(path));
 }catch(error){console.warn('[post-media] batch signing failed',error?.message||error);return false;}
};
window.rimSetPostMedia=function(element,objectPath){
 if(!element||!objectPath)return Promise.resolve(false);
 const token=String((Number(element.dataset.rimMediaRequest)||0)+1);
 element.dataset.rimMediaRequest=token;
 const applyUrl=url=>{
  if(element.dataset.rimMediaRequest!==token||!url)return false;
  element.src=url;element.dataset.rimMediaState='ready';
  if(element.tagName==='VIDEO'){try{element.load()}catch(_){}}
  return true;
 };
 const path=String(objectPath).trim();
 if(/^https?:\/\//i.test(path)||/^(blob:|data:)/i.test(path))return Promise.resolve(applyUrl(path));
 const cached=rimPostMediaUrlCache.get(path);
 if(cached&&cached.expiresAt>Date.now())return Promise.resolve(applyUrl(cached.url));
 return sb.storage.from('rim-posts').createSignedUrl(path,rimPostMediaUrlLifetime).then(({data,error})=>{
  if(error)throw error;if(!data?.signedUrl)throw new Error('لم يُنشأ رابط آمن للملف');
  rimPostMediaUrlCache.set(path,{url:data.signedUrl,expiresAt:Date.now()+(rimPostMediaUrlLifetime-60)*1000});
  return applyUrl(data.signedUrl);
 }).catch(error=>{
  if(element.dataset.rimMediaRequest===token){
   element.dataset.rimMediaState='error';
   if(element.tagName==='IMG')element.alt=element.alt||'تعذر تحميل صورة المنشور';
   else element.setAttribute('aria-label','تعذر تحميل فيديو المنشور');
   try{element.dispatchEvent(new Event('error'))}catch(_){}
  }
  console.warn('[post-media] signed URL failed',error?.message||error);return false;
 });
};
 const $=id=>document.getElementById(id);
 let user=null, profile=null, livePosts=[],postSelectedFiles=[];

 const tr=(ar,fr)=>window.rimT?window.rimT(ar,fr):ar;

 const status=t=>{$('rimAuthStatus').textContent=window.rimT?window.rimT(t):t};
 const toast=t=>{const n=$('toast');if(n){n.textContent=window.rimT?window.rimT(t):t;n.style.display='block';setTimeout(()=>n.style.display='none',3000)}};
 const openAuth=()=>{if(!$('rimAuthDialog').open)$('rimAuthDialog').showModal()};
 let authMode='signin';

 function setAuthMode(mode){authMode=mode==='signup'?'signup':'signin';const signup=authMode==='signup';$('authSignupFields').hidden=!signup;$('authSignupCredentials').hidden=!signup;$('authLoginFields').hidden=signup;$('rimSignIn').hidden=signup;$('rimSignUp').hidden=!signup;$('authModeSignIn').classList.toggle('active',!signup);$('authModeSignUp').classList.toggle('active',signup);$('rimAuthStatus').textContent=''}
 async function signIn(){
  const password=$('rimAuthPassword').value;
  const phone=$('rimAuthLoginPhone').value.trim();
  if(!phone){status('أدخل رقم الهاتف.');return}
  if(!password){status('كلمة المرور مطلوبة.');return}
  const b=$('rimSignIn');b.disabled=true;status('جارٍ التحقق من بيانات الدخول...');
  try{
   const {data,error}=await sb.functions.invoke('rim-username-auth',{body:{action:'signin',password,phone}});
   if(error||data?.error){let msg=data?.error||'بيانات الدخول غير صحيحة. تحقق من كلمة المرور ورقم الهاتف.';if(error&&!data?.error){try{const j=await error.context?.json?.();if(j?.error)msg=j.error}catch{}}status(msg);return}
   if(!data?.session?.access_token||!data?.session?.refresh_token){status('لم يتم استلام جلسة تسجيل دخول صالحة. حاول مجدداً.');return}
   const {error:sessionError}=await sb.auth.setSession({access_token:data.session.access_token,refresh_token:data.session.refresh_token});
   if(sessionError)status('تعذر إكمال تسجيل الدخول. حاول مجدداً.');else status('تم تسجيل الدخول بنجاح.');
  }catch(e){status('تعذر تسجيل الدخول الآن. تحقق من الاتصال وحاول مجدداً.')}
  finally{b.disabled=false}
 }
 async function signUp(){
  const username=$('rimAuthNewUsername').value.trim();
  const password=$('rimAuthNewPassword').value;if(password.length<10||password.length>128){status('كلمة المرور يجب أن تتكون من 10 إلى 128 حرفاً.');return}
  const phone=$('rimAuthPhone').value.trim();
  const display_name=$('rimAuthName').value.trim();
  const city=$('rimAuthCity').value;const birthDate=$('rimAuthBirthDate').value;const gender=$('rimAuthGender').value;
  if(!username){status('أدخل اسم المستخدم.');return}
  if(!password){status('كلمة المرور مطلوبة.');return}
  if(display_name.length<2||display_name.length>48){status('الاسم الظاهر يجب أن يكون بين حرفين و48 حرفاً.');return}
  if(!phone){status('أدخل رقم هاتفك.');return}if(!birthDate){status('تاريخ الميلاد مطلوب.');return}const parts=birthDate.split('-').map(Number);const birth=new Date(Date.UTC(parts[0],parts[1]-1,parts[2]));const today=new Date();let age=today.getUTCFullYear()-parts[0];if(today.getUTCMonth()<parts[1]-1||(today.getUTCMonth()===parts[1]-1&&today.getUTCDate()<parts[2]))age--;if(parts.length!==3||!Number.isFinite(birth.getTime())||birth.toISOString().slice(0,10)!==birthDate||age<13||age>120){status('تاريخ الميلاد غير صالح.');return}
  const b=$('rimSignUp');b.disabled=true;status('جارٍ إنشاء حسابك...');
  try{
   const {data,error}=await sb.functions.invoke('rim-register',{body:{username,phone,password,display_name,city,birth_date:birthDate,gender}});
   if(error){
    let msg='تعذر إنشاء الحساب. تحقق من الاتصال وحاول مجدداً.';
    try{const j=await error.context?.json?.();if(j?.error)msg=j.error}catch{}
    status(msg);return;
   }
   if(data?.error){status(data.error);return}
   const {data:loginData,error:loginError}=await sb.auth.signInWithPassword({email:data.email,password});
   if(loginError){
    status('تم إنشاء الحساب. أدخل بيانات الدخول للمتابعة.');
    setAuthMode('signin');
    
    $('rimAuthLoginPhone').value=phone;
    return;
   }
   const {data:privateRow,error:privateError}=await sb.from('profile_private_details').update({birth_date:birthDate,gender,city}).eq('user_id',loginData.user.id).select('user_id').maybeSingle();if(privateError||!privateRow){await sb.auth.signOut();status('تم إنشاء الحساب لكن تعذر حفظ بياناته الخاصة. أعد المحاولة أو تواصل مع الدعم.');return}status('مرحباً بك في اطلعلي! تم إنشاء حسابك.');
  }catch(e){status('تعذر إنشاء الحساب. تحقق من الاتصال وحاول مجدداً.')}
  finally{b.disabled=false}
 }
 $('authOpen').onclick=()=>{if(user){document.querySelectorAll('.screen').forEach(x=>x.classList.remove('active'));$('profile').classList.add('active');window.scrollTo({top:0,behavior:'smooth'});return}setAuthMode('signin');openAuth()};
 $('authClose').onclick=()=>$('rimAuthDialog').close();$('authModeSignIn').onclick=()=>setAuthMode('signin');$('authModeSignUp').onclick=()=>setAuthMode('signup');$('rimSignIn').onclick=signIn;$('rimSignUp').onclick=signUp;
 $('rimSignOut').onclick=async()=>{const {error}=await sb.auth.signOut();status(error?error.message:'تم تسجيل الخروج.')};
 $('profileSignOut').onclick=()=>$('rimSignOut').click();
 setAuthMode('signin');
 async function loadProfile(){
  if(!user)return;
  const {data,error}=await sb.from('profiles').select('*').eq('id',user.id).maybeSingle();
  if(error){status('تعذر تحميل الملف الشخصي: '+error.message);return}
  profile=data;
  if(profile){
   const n=profile.display_name||'عضو اطلعلي',c=profile.city||'نواكشوط';
   ['sideName','profileName'].forEach(id=>{if($(id))$(id).textContent=n});
   if($('sideCity'))$('sideCity').textContent=c+' · حساب اطلعلي';
   if($('profileCity'))$('profileCity').textContent=c+' · حساب اطلعلي';
   if($('sideAvatar'))$('sideAvatar').textContent=n.slice(0,1);
   if($('profileAvatar'))$('profileAvatar').textContent=n.slice(0,1);
   if($('composeAvatar'))$('composeAvatar').textContent=n.slice(0,1);
  }
 }
 function escapeHTML(s){return String(s||'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
 async function loadFeed(){
  if(!user)return;
  const {data,error}=await sb.from('posts').select('id,author_id,body,image_path,city,created_at,profiles(display_name,city),post_likes(user_id),comments(id)').eq('status','published').eq('visibility','public').order('created_at',{ascending:false}).limit(50);
  if(error){toast('تعذر تحميل المنشورات: '+error.message);return}
  livePosts=data||[];
  const feed=$('feed');feed.innerHTML='';
  if(!livePosts.length){feed.innerHTML='<div class="empty">لا توجد منشورات حقيقية بعد. ابدأ أول منشور في اطلعلي.</div>';$('postCount').textContent='0 منشورات';return}
  livePosts.forEach(p=>{
   const author=p.profiles?.display_name||'عضو اطلعلي',city=p.profiles?.city||p.city||'موريتانيا';
   const liked=(p.post_likes||[]).some(x=>x.user_id===user.id);
   const card=document.createElement('article');card.className='post';
   const top=document.createElement('div');top.className='posttop';
   const av=document.createElement('div');av.className='avatar';av.textContent=author.slice(0,1);
   const meta=document.createElement('div');meta.className='postmeta';const b=document.createElement('b');b.textContent=author;const sm=document.createElement('small');sm.textContent=city+' · '+new Date(p.created_at).toLocaleString('ar');meta.append(b,sm);top.append(av,meta);card.append(top);
   const body=document.createElement('p');body.className='posttext';body.textContent=p.body;card.append(body);
   if(p.image_path){const img=document.createElement('img');img.className='postpic';img.src=p.image_path;img.alt='صورة منشور';card.append(img)}
   const stats=document.createElement('div');stats.className='poststats';const l=document.createElement('span');l.textContent=(p.post_likes||[]).length+' إعجاب';const c=document.createElement('span');c.textContent=(p.comments||[]).length+' تعليق';stats.append(l,c);card.append(stats);
   const actions=document.createElement('div');actions.className='actions';
   const like=document.createElement('button');like.className=liked?'liked':'';like.textContent=liked?'♥ أعجبني':'♡ إعجاب';like.onclick=async()=>{like.disabled=true;const res=liked?await sb.from('post_likes').delete().eq('post_id',p.id).eq('user_id',user.id):await sb.from('post_likes').insert({post_id:p.id,user_id:user.id});like.disabled=false;if(res.error)toast(res.error.message);else loadFeed()};
   const comment=document.createElement('button');comment.textContent='◯ تعليق';comment.onclick=async()=>{const text=window.rimPrompt?await window.rimPrompt('اكتب تعليقك'):prompt('اكتب تعليقك');if(!text||!text.trim())return;const res=await sb.from('comments').insert({post_id:p.id,author_id:user.id,body:text.trim()});if(res.error)toast(res.error.message);else{toast('تم نشر التعليق');loadFeed()}};
   const share=document.createElement('button');share.textContent='↗ مشاركة';share.onclick=()=>{const text='من اطلعلي: '+p.body;if(navigator.share)navigator.share({text}).catch(()=>{});else navigator.clipboard?.writeText(text).then(()=>toast('نُسخ المنشور'))};
   actions.append(like,comment,share);card.append(actions);feed.append(card);
  });
  $('postCount').textContent=livePosts.length+' منشورات';
 }

 const postMediaPreview=$('postImagePreview');let postPreviewUrls=[];
 function clearPostPreviewUrls(){postPreviewUrls.forEach(url=>window.URL.revokeObjectURL(url));postPreviewUrls=[]}
 function renderPostMediaPreview(){
  if(!postMediaPreview)return;clearPostPreviewUrls();postMediaPreview.replaceChildren();
  if(!postSelectedFiles.length){postMediaPreview.hidden=true;return}
  postSelectedFiles.forEach((file,index)=>{
   const item=document.createElement('div');item.className='rim-post-preview-item';
   const url=window.URL.createObjectURL(file);postPreviewUrls.push(url);
   if(file.type.startsWith('video/')){const video=document.createElement('video');video.src=url;video.muted=true;video.playsInline=true;video.preload='metadata';video.controls=true;video.className='rim-preview-video';item.append(video)}
   else{const img=document.createElement('img');img.src=url;img.alt='معاينة الصورة '+(index+1);img.className='rim-preview-image';item.append(img)}
   const meta=document.createElement('div');meta.className='rim-preview-meta';
   const name=document.createElement('span');name.textContent=(file.type.startsWith('video/')?'فيديو · ':'صورة · ')+file.name;
   const size=document.createElement('small');size.textContent=(file.size/1024/1024).toFixed(1)+' MB';meta.append(name,size);
   const remove=document.createElement('button');remove.type='button';remove.className='ghost';remove.textContent='إزالة';remove.setAttribute('aria-label','إزالة '+file.name);
   remove.addEventListener('click',()=>{postSelectedFiles.splice(index,1);renderPostMediaPreview()});item.append(meta,remove);postMediaPreview.append(item);
  });
  postMediaPreview.hidden=false;
 }
 $('postImage')?.addEventListener('change',()=>{
  const chosen=Array.from($('postImage').files||[]),images=chosen.filter(x=>x.type.startsWith('image/')),videos=chosen.filter(x=>x.type.startsWith('video/'));
  if(chosen.length>5||images.length>4||videos.length>1){$('postImage').value='';postSelectedFiles=[];renderPostMediaPreview();toast('الحد الأقصى 4 صور وفيديو واحد في المنشور.');return}
  if(!chosen.every(x=>['image/jpeg','image/png','image/webp','video/mp4','video/webm'].includes(x.type))){$('postImage').value='';postSelectedFiles=[];renderPostMediaPreview();toast('الصور JPG أو PNG أو WebP، والفيديو MP4 أو WebM فقط.');return}
  const tooLarge=chosen.find(x=>x.type.startsWith('video/')?x.size>25*1024*1024:x.size>15*1024*1024);
  if(tooLarge){$('postImage').value='';postSelectedFiles=[];renderPostMediaPreview();toast(tooLarge.type.startsWith('video/')?'حجم الفيديو يتجاوز 25 ميغابايت.':'حجم الصورة قبل الضغط يتجاوز 15 ميغابايت.');return}
  postSelectedFiles=chosen;renderPostMediaPreview();
 });
 function getPostVideoDuration(file){
  return new Promise((resolve,reject)=>{
   const url=window.URL.createObjectURL(file),video=document.createElement('video');video.preload='metadata';video.muted=true;
   const done=()=>window.URL.revokeObjectURL(url);
   video.onloadedmetadata=()=>{const duration=video.duration;done();if(!Number.isFinite(duration)||duration<=0)reject(new Error('تعذر قراءة مدة الفيديو.'));else resolve(duration)};
   video.onerror=()=>{done();reject(new Error('تعذر قراءة الفيديو. اختر MP4 أو WebM صالحاً.'))};video.src=url;
  });
 }
 async function uploadPostVideo(file,path){
  const {data,error}=await sb.auth.getSession();if(error||!data?.session?.access_token)throw new Error('انتهت جلسة الدخول. سجّل الدخول مجدداً.');
  if(file.size>6*1024*1024&&window.tus?.Upload){
   const token=data.session.access_token;
   await new Promise((resolve,reject)=>{
    const upload=new window.tus.Upload(file,{
     endpoint:'https://rkrrbbjnqutuclicxdck.storage.supabase.co/storage/v1/upload/resumable',
     retryDelays:[0,3000,5000,10000,20000],headers:{authorization:'Bearer '+token},
     uploadDataDuringCreation:true,removeFingerprintOnSuccess:true,
     metadata:{bucketName:'rim-posts',objectName:path,contentType:file.type,cacheControl:'3600'},
     chunkSize:6*1024*1024,
     onError:reject,
     onProgress:(sent,total)=>{const status=$('postMediaStatus');if(status)status.textContent='رفع الفيديو: '+Math.min(100,Math.round(sent/total*100))+'%'},
     onSuccess:resolve
    });
    upload.findPreviousUploads().then(previous=>{if(previous.length)upload.resumeFromPreviousUpload(previous[0]);upload.start()}).catch(reject);
   });
   return;
  }
  const result=await sb.storage.from('rim-posts').upload(path,file,{upsert:false,contentType:file.type,cacheControl:'3600'});
  if(result.error)throw result.error;
 }
 async function uploadPostImage(file,path){
  const optimized=await window.rimPrepareImage(file,{maxDimension:1600,maxBytes:4*1024*1024});
  const ext=optimized.type==='image/png'?'png':optimized.type==='image/webp'?'webp':'jpg';
  const dot=path.lastIndexOf('.'),finalPath=(dot>0?path.slice(0,dot):path)+'.'+ext;
  const result=await sb.storage.from('rim-posts').upload(finalPath,optimized,{upsert:false,contentType:optimized.type,cacheControl:'3600'});
  if(result.error)throw result.error;return {path:finalPath,mime:optimized.type,size:optimized.size};
 }
 $('publishPost').onclick=async()=>{
  if(!user){openAuth();toast('سجّل الدخول أولاً لنشر محتوى مشترك');return}
  const textBody=$('postText').value.trim(),files=postSelectedFiles.slice();
  if(!textBody&&!files.length){toast('اكتب منشوراً أو أرفق صورة أو فيديو.');return}
  if(textBody.length>5000){toast('الحد الأقصى للمنشور 5000 حرف.');return}
  if(files.length>5||files.filter(x=>x.type.startsWith('video/')).length>1){toast('يمكن إضافة 4 صور وفيديو واحد كحد أقصى.');return}
  const publisher=window.rimGetActivePublisher?.()||window.rimActivePublisher||{};
  const pageId=publisher.pageId||null;
  const selectedAudience=$('postVisibility')?.value||'public';
  const groupId=!pageId&&selectedAudience==='group'?($('postGroup')?.value||null):null;
  if(pageId&&!['owner','admin','editor'].includes(publisher.role)){toast('ليست لديك صلاحية النشر باسم هذه الصفحة.');return}
  if(selectedAudience==='group'&&!pageId&&!groupId){toast('اختر المجموعة التي تريد النشر فيها.');$('postGroup')?.focus();return}
  if(groupId){
   const membership=await sb.from('group_members').select('group_id').eq('group_id',groupId).eq('user_id',user.id).maybeSingle();
   if(membership.error||!membership.data){toast('لم نتمكن من التحقق من عضويتك في المجموعة. حدّث قائمة المجموعات وحاول مجدداً.');return}
  }
  // Preserve the personal-audience allowlist; group/page scope is applied separately in the row insert.
  const button=$('publishPost');button.disabled=true;const status=$('postMediaStatus');if(status)status.textContent='جارٍ تجهيز المنشور...';
  const postId=crypto.randomUUID(),uploadedPaths=[],mediaRows=[];let postCreated=false;
  try{
   for(let position=0;position<files.length;position++){
    const file=files[position];let row;
    if(file.type.startsWith('video/')){
     if(!['video/mp4','video/webm'].includes(file.type)||file.size>25*1024*1024)throw new Error('الفيديو يجب أن يكون MP4 أو WebM ولا يتجاوز 25 ميغابايت.');
     if(await getPostVideoDuration(file)>45)throw new Error('مدة الفيديو تتجاوز 45 ثانية.');
     const path=user.id+'/'+postId+'/'+crypto.randomUUID()+(file.type==='video/webm'?'.webm':'.mp4');
     if(status)status.textContent='جارٍ رفع الفيديو...';await uploadPostVideo(file,path);uploadedPaths.push(path);
     row={post_id:postId,owner_id:user.id,media_path:path,media_type:'video',mime_type:file.type,file_size_bytes:file.size,position};
    }else{
     if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>15*1024*1024)throw new Error('اختر صورة JPG أو PNG أو WebP لا تتجاوز 15 ميغابايت.');
     const path=user.id+'/'+postId+'/'+crypto.randomUUID()+'.jpg';
     if(status)status.textContent='جارٍ ضغط ورفع الصورة '+(position+1)+'...';
     const optimized=await uploadPostImage(file,path);uploadedPaths.push(optimized.path);
     row={post_id:postId,owner_id:user.id,media_path:optimized.path,media_type:'image',mime_type:optimized.mime,file_size_bytes:optimized.size,position};
    }
    mediaRows.push(row);
   }
   const legacyImage=mediaRows.find(item=>item.media_type==='image')?.media_path||null;
   const primary=mediaRows[0]||null;
   const post=await sb.from('posts').insert({
    id:postId,author_id:user.id,body:textBody,image_path:legacyImage,
    primary_media_path:primary?.media_path||null,primary_media_type:primary?.media_type||null,
    city:profile?.city||'نواكشوط',page_id:pageId,group_id:groupId,visibility:(['public','friends','only_me'].includes(document.getElementById('postVisibility')?.value)?(pageId?'public':document.getElementById('postVisibility').value):(groupId?'group':(['friends_except','specific_friends'].includes(document.getElementById('postVisibility')?.value)&&window.rimAudienceV120?.ready()?'only_me':'public'))),status:'published'
   }).select('id,status,visibility').single();
   if(post.error)throw post.error;postCreated=true;
    if(window.rimAudienceV120?.needsAudience())await window.rimAudienceV120.finishPublish(postId);
   if(mediaRows.length){const saved=await sb.from('post_media').insert(mediaRows);if(saved.error)throw saved.error}
   const verified=await sb.from('posts').select('id,status,visibility').eq('id',postId).single();if(verified.error||!verified.data)throw new Error(verified.error?.message||'تعذر التحقق من حفظ المنشور');
   $('postText').value='';$('postImage').value='';postSelectedFiles=[];renderPostMediaPreview();$('postDialog').close();if(status)status.textContent='';
   const rendered=typeof window.rimRefreshFeed==='function'?await window.rimRefreshFeed({postId,afterPublish:true}):false;
   if(rendered)toast('تم نشر المنشور وظهر في الخلاصة');else toast('تم حفظ المنشور، لكن تعذر عرضه الآن. أعد فتح الخلاصة للمحاولة مجدداً.');
  }catch(error){
   if(uploadedPaths.length)await sb.storage.from('rim-posts').remove(uploadedPaths);
   if(postCreated)await sb.from('posts').delete().eq('id',postId);
   if(status)status.textContent='';
   toast('تعذر نشر المحتوى: '+(error?.message||'تحقق من الملفات والاتصال ثم حاول مجدداً.'));
  }finally{button.disabled=false}
 };
 $('openPost').addEventListener('click',()=>{if(!user){openAuth();toast('سجّل الدخول أولاً');}},true);
 $('bottomCreate').addEventListener('click',()=>{if(!user){openAuth();toast('سجّل الدخول أولاً');}},true);
 async function onAuth(session){
  const nextUser=session?.user||null,changed=nextUser?.id!==user?.id;user=nextUser;
  $('authOpen').textContent=user?'حسابي':'دخول';
  $('rimSignOut').hidden=!user;
  if(user){$('rimAuthDialog').close();if(changed){await loadProfile();toast('مرحباً بك في اطلعلي');}}
  else {livePosts=[];$('feed').innerHTML='<div class="empty">سجّل الدخول لرؤية المنشورات المشتركة والمشاركة مع المجتمع.</div>';$('postCount').textContent='';}
 }
 sb.auth.onAuthStateChange((_event,session)=>{if(_event==='INITIAL_SESSION')return;setTimeout(()=>{void onAuth(session).catch(error=>console.error('[auth] main session handler failed',error))},0)});
 const {data:{session}}=await sb.auth.getSession();await onAuth(session);
 // Refresh feed when returning to foreground.
 document.addEventListener('visibilitychange',()=>{if(!document.hidden&&user)loadProfile()});
})();
