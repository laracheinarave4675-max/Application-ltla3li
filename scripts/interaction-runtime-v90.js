
(function(){
'use strict';
const $=id=>document.getElementById(id),sb=window.rimSupabase;
const toast=msg=>{const el=$('toast');if(!el)return;el.textContent=msg;el.style.display='block';clearTimeout(el._rimPolishTimer);el._rimPolishTimer=setTimeout(()=>el.style.display='none',3200)};
window.rimImageUrl=(bucket,path)=>{
 if(!path)return '';
 const value=String(path);
 if(/^https?:\/\//i.test(value)||value.startsWith('data:')||value.startsWith('blob:'))return value;
 return sb?.storage?.from(bucket)?.getPublicUrl(value)?.data?.publicUrl||'';
};
window.rimPrepareImage=async(file,options={})=>{
 if(!file)throw new Error('لم يتم اختيار صورة');
 const maxDimension=Number(options.maxDimension)||1600,maxBytes=Number(options.maxBytes)||4*1024*1024;
 if(!['image/jpeg','image/png','image/webp'].includes(file.type))throw new Error('صيغة الصورة غير مدعومة');
 if(typeof createImageBitmap!=='function') {
  if(file.size>maxBytes)throw new Error('حجم الصورة كبير ولا يمكن ضغطه في هذا المتصفح');
  return file;
 }
 const bitmap=await createImageBitmap(file);
 try{
  const scale=Math.min(1,maxDimension/Math.max(bitmap.width,bitmap.height));
  const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));
  const ctx=canvas.getContext('2d',{alpha:false});if(!ctx)throw new Error('تعذر تجهيز الصورة');
  ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
  let blob=null;
  for(const quality of [.88,.8,.72,.64]){
   blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/webp',quality));
   if(blob?.type==='image/webp'&&blob.size<=maxBytes)break;
  }
  if(!blob||blob.type!=='image/webp'){
   for(const quality of [.88,.8,.72,.64]){
    blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',quality));
    if(blob?.type==='image/jpeg'&&blob.size<=maxBytes)break;
   }
  }
  if(!blob||!['image/webp','image/jpeg'].includes(blob.type))throw new Error('تعذر ضغط الصورة');
  if(blob.size>maxBytes)throw new Error('الصورة أكبر من الحد المسموح بعد الضغط');
  const ext=blob.type==='image/webp'?'webp':'jpg';
  return new File([blob],'rim-'+Date.now()+'.'+ext,{type:blob.type,lastModified:Date.now()});
 }finally{bitmap.close?.()}
};
window.rimOpenImage=(src,caption)=>{
 const dlg=$('rimImageDialog'),img=$('rimImageFull');if(!dlg||!src)return;
 img.src=src;img.alt=caption||'صورة';$('rimImageCaption').textContent=caption||'الصورة';
 if(!dlg.open)dlg.showModal();
};
$('rimImageClose')?.addEventListener('click',()=>$('rimImageDialog').close());
$('rimImageDialog')?.addEventListener('click',e=>{if(e.target===$('rimImageDialog'))$('rimImageDialog').close()});
$('removeProfileAvatar')?.addEventListener('click',async()=>{
 const {data,error:userError}=await sb.auth.getUser();
 const currentUser=data?.user;
 if(userError||!currentUser){toast('سجّل الدخول لإدارة صورتك الشخصية.');return}
 const button=$('removeProfileAvatar');button.disabled=true;
 try{
  const found=await sb.from('profiles').select('avatar_path,display_name').eq('id',currentUser.id).maybeSingle();
  if(found.error){toast('تعذر قراءة الملف الشخصي.');return}
  const oldPath=found.data?.avatar_path;
  if(!oldPath){toast('لا توجد صورة شخصية لإزالتها.');return}
  const updated=await sb.from('profiles').update({avatar_path:null}).eq('id',currentUser.id);
  if(updated.error){toast('تعذر إزالة الصورة من الملف الشخصي.');return}
  const fallback=(found.data?.display_name||'ر').slice(0,1);
  ['profileAvatar','sideAvatar','composeAvatar'].forEach(id=>{const node=$(id);if(node){node.replaceChildren();node.classList.remove('has-photo');node.textContent=fallback}});
  const deleted=await sb.storage.from('rim-avatars').remove([oldPath]);
  window.dispatchEvent(new CustomEvent('rim:refresh-feed'));
  toast(deleted.error?'أزيلت الصورة من حسابك، لكن تعذر تنظيف النسخة القديمة.':'تمت إزالة الصورة الشخصية.');
 }catch(e){toast('حدث خطأ أثناء إزالة الصورة. حاول مجدداً.')}
 finally{button.disabled=false}
});
function preview(inputId,hostId){
 const input=$(inputId),host=$(hostId);if(!input||!host)return;
 input.addEventListener('change',()=>{
  host.replaceChildren();const file=input.files?.[0];if(!file){host.hidden=true;return}
  if(!['image/jpeg','image/png','image/webp'].includes(file.type)){input.value='';host.hidden=true;toast('اختر صورة JPG أو PNG أو WebP');return}
  const url=URL.createObjectURL(file),img=document.createElement('img');img.src=url;img.alt='معاينة الصورة';img.onload=()=>URL.revokeObjectURL(url);
  const label=document.createElement('span');label.textContent=file.name;
  const remove=document.createElement('button');remove.type='button';remove.className='ghost';remove.textContent='إزالة';remove.onclick=()=>{input.value='';host.replaceChildren();host.hidden=true};
  host.append(img,label,remove);host.hidden=false;
 });
}
/* Multi-file post preview is handled by the Supabase integration. */preview('newProductImage','newProductPreview');

// The personal library has a cloud-backed private area and preserves older device-only files.
let libraryUser=null,libraryBusy=false;
function legacyPdfs(){
 try{const rows=JSON.parse(localStorage.getItem('rim_pdfs')||'[]');return Array.isArray(rows)?rows:[]}catch{return []}
}
function addSection(host,title){
 const h=document.createElement('h3');h.textContent=title;h.style.margin='12px 0 8px';host.append(h);
}
async function loadLibrary(){
 const host=$('pdfList');if(!host)return;host.replaceChildren();
 const local=legacyPdfs();
 if(local.length){
  addSection(host,'ملفات محفوظة على هذا الجهاز');
  local.forEach((item,index)=>{
   if(!item||typeof item.data!=='string'||!item.data.startsWith('data:application/pdf'))return;
   const row=document.createElement('div');row.className='rim-document-row';
   const label=document.createElement('span');label.textContent=item.name||('ملف PDF '+(index+1));
   const link=document.createElement('a');link.href=item.data;link.download=item.name||'document.pdf';link.textContent='تنزيل';link.className='ghost';
   row.append(label,link);host.append(row);
  });
 }
 if(!libraryUser){
  if(!local.length){const empty=document.createElement('div');empty.className='empty';empty.textContent='سجّل الدخول لحفظ ملفاتك الخاصة، أو احتفظ بملفات صغيرة على هذا الجهاز.';host.append(empty)}
  return;
 }
 const {data,error}=await sb.from('library_documents').select('id,title,file_path,file_size_bytes,created_at').order('created_at',{ascending:false}).limit(100);
 if(error){const err=document.createElement('div');err.className='empty';err.textContent='تعذر تحميل ملفات حسابك حالياً.';host.append(err);return}
 if(!data?.length&&!local.length){const empty=document.createElement('div');empty.className='empty';empty.textContent='لم تضف ملفات إلى مكتبتك بعد.';host.append(empty);return}
 if(data?.length){
  addSection(host,'ملفات محفوظة في حسابك');
  for(const doc of data){
   const row=document.createElement('div');row.className='rim-document-row';
   const info=document.createElement('div');info.className='rim-document-info';
   const title=document.createElement('b');title.textContent=doc.title;
   const meta=document.createElement('small');meta.textContent=(Math.max(1,Math.round((doc.file_size_bytes||0)/1024)))+' كيلوبايت · '+new Date(doc.created_at).toLocaleDateString('ar-MR');
   info.append(title,meta);
   const actions=document.createElement('div');actions.className='rim-document-actions';
   const link=document.createElement('a');link.className='ghost';link.textContent='فتح';link.target='_blank';link.rel='noopener';
   const signed=await sb.storage.from('rim-documents').createSignedUrl(doc.file_path,900);
   if(!signed.error&&signed.data?.signedUrl){link.href=signed.data.signedUrl}else{link.textContent='غير متاح';link.setAttribute('aria-disabled','true')}
   const del=document.createElement('button');del.className='ghost';del.type='button';del.textContent='حذف';
   del.onclick=async()=>{
    if(!(window.rimConfirm?await window.rimConfirm('هل تريد حذف هذا الملف من مكتبتك؟','حذف'):confirm('هل تريد حذف هذا الملف من مكتبتك؟')))return;del.disabled=true;
    const removed=await sb.storage.from('rim-documents').remove([doc.file_path]);
    if(removed.error){del.disabled=false;toast('تعذر حذف الملف من التخزين.');return}
    const dropped=await sb.from('library_documents').delete().eq('id',doc.id).eq('user_id',libraryUser.id);
    if(dropped.error){toast('حُذف الملف لكن تعذر تحديث سجل المكتبة. أعد تحميل الصفحة.');return}
    toast('تم حذف الملف');await loadLibrary();
   };
   actions.append(link,del);row.append(info,actions);host.append(row);
  }
 }
}
async function saveLocalPdf(file){
 if(file.size>900000){toast('لحفظ ملف أكبر من 900 كيلوبايت، سجّل الدخول مع اتصال بالإنترنت.');return}
 const data=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(new Error('file read'));reader.readAsDataURL(file)});
 const rows=legacyPdfs();rows.unshift({name:file.name,data});
 try{localStorage.setItem('rim_pdfs',JSON.stringify(rows));toast('حُفظ الملف على هذا الجهاز فقط.');await loadLibrary()}catch{toast('مساحة الجهاز غير كافية لحفظ الملف.')}
}
$('pdfFile')&&( $('pdfFile').onchange=async()=>{
 const input=$('pdfFile'),file=input.files?.[0];input.value='';if(!file)return;
 if(file.size>10*1024*1024){toast('الحد الأقصى لملف PDF هو 10 ميغابايت.');return}
 const head=new TextDecoder().decode(await file.slice(0,5).arrayBuffer());
 if(head!=='%PDF-'){toast('الملف المختار ليس ملف PDF صالحاً.');return}
 if(!libraryUser||!navigator.onLine){await saveLocalPdf(file);if(!libraryUser)toast('سُجل الملف محلياً؛ سجّل الدخول لمزامنته بين أجهزتك.');return}
 if(libraryBusy)return;libraryBusy=true;
 try{
  const path=libraryUser.id+'/'+crypto.randomUUID()+'.pdf';
  const up=await sb.storage.from('rim-documents').upload(path,file,{upsert:false,contentType:'application/pdf'});
  if(up.error){toast('تعذر رفع ملف PDF: '+up.error.message);return}
  const title=(file.name.replace(/\.pdf$/i,'').trim()||'ملف PDF').slice(0,160);
  const saved=await sb.from('library_documents').insert({user_id:libraryUser.id,title,file_path:path,file_size_bytes:file.size});
  if(saved.error){await sb.storage.from('rim-documents').remove([path]);toast('تعذر حفظ بيانات الملف. حاول مجدداً.');return}
  toast('تم حفظ الملف في مكتبتك الخاصة');await loadLibrary();
 }catch(e){toast('حدث خطأ أثناء رفع الملف. تحقق من الاتصال وحاول مجدداً.')}
 finally{libraryBusy=false}
});
async function updateLibrarySession(session){
 const nextUser=session?.user||null,changed=nextUser?.id!==libraryUser?.id;libraryUser=nextUser;
 if(!changed&&libraryUser)return;
 await loadLibrary();
}
if(sb){sb.auth.onAuthStateChange((_event,session)=>{if(_event==='INITIAL_SESSION')return;setTimeout(()=>{void updateLibrarySession(session).catch(error=>console.error('[auth] library session handler failed',error))},0)});sb.auth.getSession().then(({data})=>updateLibrarySession(data.session))}
document.addEventListener('click',e=>{const tab=e.target.closest('[data-tab]')?.dataset.tab;if(tab==='library')loadLibrary()});
window.addEventListener('rim:profile-updated',()=>window.dispatchEvent(new CustomEvent('rim:refresh-feed')));
})();
