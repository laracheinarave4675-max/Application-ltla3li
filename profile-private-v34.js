(()=>{'use strict';
const sb=window.rimSupabase;if(!sb?.auth||window.__otlaalyProfileV34)return;window.__otlaalyProfileV34=true;
const $=id=>document.getElementById(id),cities=['نواكشوط','نواذيبو','روصو','كيهيدي','كيفه','ألاك','تجكجة','أطار','ازويرات','أكجوجت','سيليبابي','العيون','النعمة','بوتلميت','مقطع لحجار','المذرذرة','أركيز','واد الناقة'];
function cityInput(sel,listId){if(!sel)return null;if(sel.tagName!=='SELECT')return sel;const value=sel.value==='مدينة أخرى'?'':sel.value;const input=document.createElement('input');input.id=sel.id;input.type='text';input.value=value;input.required=true;input.autocomplete='address-level2';input.placeholder='اكتب مدينتك أو اختر اقتراحاً';input.setAttribute('list',listId);const list=document.createElement('datalist');list.id=listId;cities.forEach(c=>list.append(new Option(c,c)));sel.replaceWith(input,list);return input}
function control(tag,id,label,attrs={}){const wrap=document.createElement('div');wrap.className='rim-v34-field';const l=document.createElement('label');l.htmlFor=id;l.textContent=label;const input=document.createElement(tag);input.id=id;Object.entries(attrs).forEach(([k,v])=>input.setAttribute(k,v));wrap.append(l,input);return {wrap,input}}
const birth=control('input','rimAuthBirthDate','تاريخ الميلاد',{type:'date',required:'required',autocomplete:'bday'});
const gender=control('select','rimAuthGender','الجنس (اختياري)');
[['prefer_not_to_say','أفضل عدم الإجابة'],['female','أنثى'],['male','ذكر'],['other','غير ذلك']].forEach(([v,t])=>gender.input.add(new Option(t,v)));
const authCity=cityInput($('rimAuthCity'),'rimAuthCitySuggestions');
if(authCity&&!$('rimAuthBirthDate')){authCity.insertAdjacentElement('afterend',birth.wrap);birth.wrap.insertAdjacentElement('afterend',gender.wrap);const hint=document.createElement('small');hint.className='filehint';hint.textContent='نستخدم تاريخ الميلاد لحساب عمرك وتطبيق إعدادات الخصوصية. لن يظهر على ملفك إلا باختيارك.';gender.wrap.insertAdjacentElement('afterend',hint)}
const profileCity=cityInput($('editCity'),'profileCitySuggestions');
const editBirth=control('input','editBirthDate','تاريخ الميلاد',{type:'date'});
const editGender=control('select','editGender','الجنس');
[['prefer_not_to_say','أفضل عدم الإجابة'],['female','أنثى'],['male','ذكر'],['other','غير ذلك']].forEach(([v,t])=>editGender.input.add(new Option(t,v)));
if(profileCity&&!$('editBirthDate')){profileCity.insertAdjacentElement('afterend',editBirth.wrap);editBirth.wrap.insertAdjacentElement('afterend',editGender.wrap);const hint=document.createElement('small');hint.id='rimV34BirthHint';hint.className='filehint';hint.textContent='تاريخ الميلاد يُحفظ مرة واحدة لتصحيح العمر. يمكنك تغيير المدينة والجنس لاحقاً.';editGender.wrap.insertAdjacentElement('afterend',hint)}
const style=document.createElement('style');style.textContent='.rim-v34-field{display:grid;gap:5px;margin:9px 0}.rim-v34-field input,.rim-v34-field select{width:100%;min-height:43px;border:1px solid var(--line,#dce7df);border-radius:12px;padding:9px 12px;background:var(--panel,#fff);color:inherit;font:inherit}.rim-v34-demographics{display:flex;gap:7px;flex-wrap:wrap;margin-top:6px;font-size:11px;color:var(--muted,#708078)}.rim-v34-demographics span{padding:4px 8px;border:1px solid var(--line,#dce7df);border-radius:99px;background:var(--surface,#f5f8f6)}#rimV34CompleteProfile{margin:10px 0;padding:12px;border:1px solid var(--line,#dce7df);border-radius:14px;background:var(--surface,#f5f8f6);font-size:12px;line-height:1.7}html[data-theme=\"dark\"] .rim-v34-field input,html[data-theme=\"dark\"] .rim-v34-field select{background:#17271f;color:#e8f1ec;border-color:#344b3e}';document.head.append(style);
function ageOf(d){if(!d)return null;const x=new Date(d+'T00:00:00Z'),n=new Date();let a=n.getUTCFullYear()-x.getUTCFullYear();if(n.getUTCMonth()<x.getUTCMonth()||(n.getUTCMonth()===x.getUTCMonth()&&n.getUTCDate()<x.getUTCDate()))a--;return a}
function dateText(d){return d?new Date(d+'T00:00:00Z').toLocaleDateString('ar-MR',{year:'numeric',month:'long',day:'numeric'}):''}
function genderText(g){return ({male:'ذكر',female:'أنثى',other:'غير ذلك',prefer_not_to_say:'لم يحدد'})[g]||''}
async function current(){const {data}=await sb.auth.getUser();return data?.user||null}
async function ownDetails(){const u=await current();if(!u)return null;const {data,error}=await sb.from('profile_private_details').select('birth_date,gender,city').eq('user_id',u.id).maybeSingle();if(error)throw error;return data}
async function savePrivate(d){const u=await current();if(!u)throw new Error('سجّل الدخول أولاً.');const {data,error}=await sb.from('profile_private_details').upsert({user_id:u.id,birth_date:d.birth_date,gender:d.gender||'prefer_not_to_say',city:d.city},{onConflict:'user_id'}).select('user_id,birth_date,gender,city').single();if(error)throw error;return data}
let pendingSignupPrivate=null,signupSaveInFlight=false;
const signup=$('rimSignUp');
if(signup&&!signup.dataset.rimV34){
 signup.dataset.rimV34='1';
 signup.addEventListener('click',event=>{
  const birth_date=$('rimAuthBirthDate')?.value||'';
  const city=$('rimAuthCity')?.value?.trim()||'';
  const gender=$('rimAuthGender')?.value||'prefer_not_to_say';
  const age=ageOf(birth_date);
  if(!birth_date||age===null||age<13||age>120){
   event.preventDefault();event.stopImmediatePropagation();
   const status=$('rimAuthStatus');if(status)status.textContent='أدخل تاريخ ميلاد صحيحاً. يجب أن يكون العمر 13 عاماً على الأقل.';
   return;
  }
  if(!city){
   event.preventDefault();event.stopImmediatePropagation();
   const status=$('rimAuthStatus');if(status)status.textContent='اكتب مدينتك.';
   return;
  }
  pendingSignupPrivate={birth_date,gender,city};
 },true);
}
const edit=$('editProfile');if(edit&&!edit.dataset.rimV34){edit.dataset.rimV34='1';const old=edit.onclick;edit.onclick=async function(e){if(typeof old==='function')await old.call(this,e);try{const d=await ownDetails();if(d){editBirth.input.value=d.birth_date||'';editGender.input.value=d.gender||'prefer_not_to_say';if(d.city&&profileCity)profileCity.value=d.city;if(d.birth_date){editBirth.input.readOnly=true;$('rimV34BirthHint').textContent='تاريخ الميلاد محفوظ ولا يمكن تغييره من واجهة الحساب. أما الجنس والمدينة فيمكن تعديلهما.'}else{editBirth.input.readOnly=false;$('rimV34BirthHint').textContent='اختر تاريخ الميلاد الصحيح. بعد حفظه لن يمكن تغييره من واجهة الحساب.'}}}catch(err){console.error('Private profile details unavailable',err)}}}
const save=$('saveProfile');if(save&&!save.dataset.rimV34){save.dataset.rimV34='1';const old=save.onclick;save.onclick=async function(e){const d=await ownDetails().catch(()=>null),next=$('editBirthDate')?.value||'',city=$('editCity')?.value?.trim(),g=$('editGender')?.value||'prefer_not_to_say';if(!d?.birth_date&&!next){$('rimV34BirthHint').textContent='تاريخ الميلاد مطلوب لإكمال الملف.';return}if(d?.birth_date&&next!==d.birth_date){$('rimV34BirthHint').textContent='لا يمكن تغيير تاريخ الميلاد بعد حفظه.';return}if(!city){$('rimV34BirthHint').textContent='أدخل المدينة.';return}try{await savePrivate({birth_date:d?.birth_date||next,gender:g,city});const u=await current();const {data:prefs}=await sb.from('account_preferences').select('show_city').eq('user_id',u.id).maybeSingle();if(!prefs?.show_city)$('editCity').value='موريتانيا';if(typeof old==='function')await old.call(this,e);await sb.from('profiles').update({city:prefs?.show_city?city:'موريتانيا'}).eq('id',u.id)}catch(err){toast('تعذر حفظ بياناتك الخاصة: '+(err.message||'حاول مجدداً.'))}}}
async function ownCard(){
 const u=await current();if(!u)return;const d=await ownDetails().catch(()=>null);const host=$('profileBio');if(!host)return;let box=$('rimV34OwnInfo');if(!box){box=document.createElement('div');box.id='rimV34OwnInfo';box.className='rim-v34-demographics';host.insertAdjacentElement('afterend',box)}
 box.replaceChildren();if(d){[['المدينة',d.city],['العمر',ageOf(d.birth_date)],['الجنس',genderText(d.gender)],['تاريخ الميلاد',dateText(d.birth_date)]].forEach(([k,v])=>{if(v!==null&&v!==''){const span=document.createElement('span');span.textContent=k+': '+v;box.append(span)}})}
 let notice=$('rimV34CompleteProfile');if(!d?.birth_date){if(!notice){notice=document.createElement('div');notice.id='rimV34CompleteProfile';const card=document.querySelector('#profile .rim-profile-card');card?.prepend(notice)}if(notice){notice.textContent='أكمل بيانات حسابك: أضف تاريخ الميلاد والجنس والمدينة من تعديل الملف الشخصي.';const button=document.createElement('button');button.type='button';button.className='primary';button.textContent='إكمال بيانات الحساب';button.onclick=()=>$('editProfile')?.click();notice.append(button)}}else notice?.remove()
}
const authOpen=$('authOpen');authOpen?.addEventListener('click',()=>setTimeout(ownCard,250));
sb.auth.onAuthStateChange((_event,session)=>{
 if(session?.user&&pendingSignupPrivate&&!signupSaveInFlight){
  signupSaveInFlight=true;
  const details={...pendingSignupPrivate};
  setTimeout(async()=>{
   try{
    await savePrivate(details);
    pendingSignupPrivate=null;
    const status=$('rimAuthStatus');
    if(status)status.textContent='تم حفظ تاريخ الميلاد والجنس والمدينة في بياناتك الخاصة.';
   }catch(error){
    const status=$('rimAuthStatus');
    if(status)status.textContent='تم إنشاء الحساب، لكن تعذر حفظ البيانات الخاصة. أكملها من تعديل الملف الشخصي.';
    console.error('Signup private details save failed',error);
   }finally{signupSaveInFlight=false;setTimeout(ownCard,150)}
  },350);
 }else setTimeout(ownCard,250);
});
const publicOpen=window.rimOpenPublicProfile;if(typeof publicOpen==='function'&&!window.__rimV34PublicWrapped){window.__rimV34PublicWrapped=true;window.rimOpenPublicProfile=async function(id){await publicOpen(id);const u=await current();if(!id||id===u?.id)return;const host=document.querySelector('#rimPublicBio')?.parentElement;if(!host)return;let box=$('rimV34PublicInfo');if(!box){box=document.createElement('div');box.id='rimV34PublicInfo';box.className='rim-v34-demographics';host.append(box)}box.replaceChildren();const {data,error}=await sb.rpc('get_visible_profile_demographics',{target_id:id});if(error){console.error('Public demographics unavailable',error);return}const row=Array.isArray(data)?data[0]:data;if(!row)return;[['العمر',row.age],['الجنس',row.gender],['تاريخ الميلاد',row.birth_date?dateText(row.birth_date):null]].forEach(([k,v])=>{if(v!==null&&v!==''){const span=document.createElement('span');span.textContent=k+': '+v;box.append(span)}})}}
setTimeout(ownCard,500);
})();