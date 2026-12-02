(function(){
'use strict';const sb=window.rimSupabase;if(!sb)return;const $=id=>document.getElementById(id);let user=null,profile=null;
const toast=msg=>{const el=$('toast');if(el){el.textContent=window.rimT?window.rimT(msg):msg;el.style.display='block';clearTimeout(el._rimSettingsTimer);el._rimSettingsTimer=setTimeout(()=>el.style.display='none',3000)}};
const say=(id,msg)=>{const el=$(id);if(el)el.textContent=window.rimT?window.rimT(msg):msg};
function normalizePhone(value){let raw=String(value||'').trim().replace(/[^\d+]/g,'');if(raw.startsWith('00'))raw='+'+raw.slice(2);if(!raw.startsWith('+')){raw=raw.replace(/\D/g,'');if(raw.length===8)raw='+222'+raw;else if(raw.startsWith('222'))raw='+'+raw;else return ''}return /^\+[1-9]\d{7,14}$/.test(raw)?raw:''}
let themePref='system';try{themePref=localStorage.getItem('rim_theme')||'system'}catch{}
function applyTheme(pref){themePref=['light','dark','system'].includes(pref)?pref:'system';let dark=themePref==='dark';if(themePref==='system')dark=!!window.matchMedia?.('(prefers-color-scheme: dark)').matches;document.documentElement.dataset.theme=dark?'dark':'light';try{localStorage.setItem('rim_theme',themePref)}catch{}if($('themePreference'))$('themePreference').value=themePref}
applyTheme(themePref);window.matchMedia?.('(prefers-color-scheme: dark)').addEventListener?.('change',()=>{if(themePref==='system')applyTheme('system')});
$('themePreference')?.addEventListener('change',e=>applyTheme(e.target.value));$('settingsLanguage')?.addEventListener('click',()=>$('languageToggle')?.click());
$('settingsMessages')?.addEventListener('click',()=>{document.querySelectorAll('.screen').forEach(x=>x.classList.remove('active'));$('messages').classList.add('active');document.querySelectorAll('[data-tab]').forEach(x=>x.classList.toggle('active',x.dataset.tab==='messages'));$('chatList').hidden=false;$('chatView').hidden=true;window.scrollTo({top:0,behavior:'smooth'})});
$('settingsNotifications')?.addEventListener('click',()=>$('notifications')?.click());$('settingsEditProfile')?.addEventListener('click',()=>$('editProfile')?.click());
function openSettings(){document.querySelectorAll('.screen').forEach(x=>x.classList.remove('active'));$('settings').classList.add('active');document.querySelectorAll('[data-tab]').forEach(x=>x.classList.toggle('active',x.dataset.tab==='settings'));window.scrollTo({top:0,behavior:'smooth'});renderAccount()}
$('openAccountSettings')?.addEventListener('click',openSettings);
function renderAccount(){
 const phone=profile?.phone||'';
 if(!user){say('settingsPhoneDisplay','سجّل الدخول لإدارة رقم هاتفك');say('settingsPhoneStatus','لا يوجد حساب نشط.');return}
 say('settingsPhoneDisplay',phone||'غير مربوط بعد');
 say('settingsPhoneStatus',phone?'رقم الهاتف محفوظ لحسابك':'لم تتم إضافة رقم هاتف إلى الحساب.');
}
function normalizeAccountPhone(value){
 let raw=String(value||'').trim().replace(/[\s().-]/g,'');
 if(/^\d{8}$/.test(raw))raw='+222'+raw;
 else if(raw.startsWith('00222'))raw='+'+raw.slice(2);
 else if(raw.startsWith('222'))raw='+'+raw;
 return /^\+[1-9]\d{7,14}$/.test(raw)?raw:'';
}
$('changePhoneOpen')?.addEventListener('click',()=>{
 if(!user){$('authOpen').click();return}
 $('changePhoneInput').value=profile?.phone||'';
 $('changePhoneCurrentPassword').value='';
 say('phoneChangeStatus','');
 $('changePhoneDialog').showModal()
});
$('savePhoneChange')?.addEventListener('click',async()=>{
 if(!user){$('authOpen').click();return}
 const phone=normalizeAccountPhone($('changePhoneInput').value);
 const password=$('changePhoneCurrentPassword').value;
 if(!phone){say('phoneChangeStatus','أدخل رقم هاتف دولياً صحيحاً.');return}
 if(!password){say('phoneChangeStatus','أدخل كلمة المرور الحالية.');return}
 const b=$('savePhoneChange');b.disabled=true;say('phoneChangeStatus','جارٍ تحديث رقم الهاتف...');
 try{
  const {data,error}=await sb.functions.invoke('rim-username-auth',{body:{action:'change_phone',phone,password}});
  if(error||data?.error){
   let message=data?.error||'تعذر تحديث رقم الهاتف. حاول مجدداً.';
   if(error&&!data?.error){try{const j=await error.context?.json?.();if(j?.error)message=j.error}catch{}}
   say('phoneChangeStatus',message);return;
  }
  profile={...(profile||{}),phone:data.phone||phone};
  renderAccount();
  $('changePhoneDialog').close();
  toast('تم تحديث رقم الهاتف.');
 }catch(e){say('phoneChangeStatus','تعذر تحديث رقم الهاتف. تحقق من الاتصال وحاول مجدداً.')}
 finally{b.disabled=false}
});
$('changePasswordOpen')?.addEventListener('click',()=>{if(!user){$('authOpen').click();return}['currentAccountPassword','newAccountPassword','confirmAccountPassword'].forEach(id=>$(id).value='');say('passwordChangeStatus','');$('changePasswordDialog').showModal()});
$('saveNewAccountPassword')?.addEventListener('click',async()=>{if(!user){$('authOpen').click();return}const old=$('currentAccountPassword').value,next=$('newAccountPassword').value,confirm=$('confirmAccountPassword').value;if(!old)return say('passwordChangeStatus','أدخل كلمة المرور الحالية.');if(next!==confirm)return say('passwordChangeStatus','كلمتا المرور غير متطابقتين.');const b=$('saveNewAccountPassword');b.disabled=true;say('passwordChangeStatus','جارٍ التحقق من كلمة المرور الحالية...');try{const credentials=user.phone?{phone:user.phone,password:old}:user.email?{email:user.email,password:old}:null;if(!credentials){say('passwordChangeStatus','لا يمكن إعادة التحقق من هذا الحساب بهذه الطريقة.');return}const check=await sb.auth.signInWithPassword(credentials);if(check.error){say('passwordChangeStatus','كلمة المرور الحالية غير صحيحة.');return}const update=await sb.auth.updateUser({password:next});if(update.error){say('passwordChangeStatus',update.error.message);return}$('changePasswordDialog').close();toast('تم تحديث كلمة المرور.')}catch(e){say('passwordChangeStatus','تعذر تحديث كلمة المرور. حاول لاحقاً.')}finally{b.disabled=false}});
function avatarUrl(path){if(!path)return '';return String(path).startsWith('http://')||String(path).startsWith('https://')?path:sb.storage.from('rim-avatars').getPublicUrl(path).data.publicUrl}
function setAvatar(node,path,fallback){if(!node)return;node.replaceChildren();node.classList.toggle('has-photo',!!path);if(path){const img=document.createElement('img');img.className='rim-avatar-photo';img.alt='';img.loading='lazy';img.src=avatarUrl(path);node.append(img)}else node.textContent=(fallback||'ر').slice(0,1)}
$('changeProfileAvatar')?.addEventListener('click',()=>{if(!user){$('authOpen').click();return}$('profileAvatarFile').click()});
$('profileAvatarFile')?.addEventListener('change',async()=>{
 const file=$('profileAvatarFile').files?.[0];$('profileAvatarFile').value='';if(!file||!user)return;
 if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>15*1024*1024){toast('اختر صورة JPG أو PNG أو WebP لا تتجاوز 15 ميغابايت');return}
 let path=null;
 try{
  const optimized=await window.rimPrepareImage(file,{maxDimension:640,maxBytes:450*1024});
  const ext=optimized.type==='image/png'?'png':optimized.type==='image/webp'?'webp':'jpg';path=user.id+'/'+crypto.randomUUID()+'.'+ext;
  const up=await sb.storage.from('rim-avatars').upload(path,optimized,{upsert:false,contentType:optimized.type});
  if(up.error){path=null;toast('تعذر رفع الصورة: '+up.error.message);return}
  const saved=await sb.from('profiles').update({avatar_path:path}).eq('id',user.id).select('id,display_name,city,bio,avatar_path').single();
  if(saved.error){await sb.storage.from('rim-avatars').remove([path]);toast('تعذر حفظ الصورة الشخصية: '+saved.error.message);return}
  profile=saved.data;['profileAvatar','sideAvatar','composeAvatar'].forEach(id=>setAvatar($(id),path,profile.display_name||'ر'));
  window.dispatchEvent(new CustomEvent('rim:profile-updated'));toast('تم تحديث صورتك الشخصية.');
 }catch(e){if(path)await sb.storage.from('rim-avatars').remove([path]);toast('حدث خطأ أثناء تجهيز الصورة الشخصية. حاول مجدداً.')}
});
async function onSession(session){
 const nextUser=session?.user||null,changed=nextUser?.id!==user?.id;user=nextUser;
 if(!user){profile=null;renderAccount();return}
 if(!changed)return;
 const currentId=user.id;
 try{
  const {data,error}=await sb.from('account_private').select('phone_e164').eq('user_id',currentId).maybeSingle();
  if(user?.id!==currentId)return;
  if(error){say('settingsPhoneStatus','تعذر تحميل رقم الهاتف حالياً.');return}
  profile={phone:data?.phone_e164||''};
  renderAccount();
 }catch(e){say('settingsPhoneStatus','تعذر تحميل رقم الهاتف حالياً.')}
}
sb.auth.onAuthStateChange((_event,session)=>{if(_event==='INITIAL_SESSION')return;setTimeout(()=>{void onSession(session).catch(error=>console.error('[auth] settings session handler failed',error))},0)});sb.auth.getSession().then(({data})=>onSession(data.session)).catch(error=>console.error('[auth] settings initial session failed',error));
document.addEventListener('click',e=>{if(e.target.closest('[data-tab]')?.dataset.tab==='settings')renderAccount()});
})();