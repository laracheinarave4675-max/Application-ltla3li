
/* Otlaaly safe chat profile preview v66 */
(()=>{
 const button=document.getElementById('rimChatProfile');if(!button)return;
 const dialog=document.createElement('dialog');dialog.id='rimPeerProfileDialogV66';dialog.setAttribute('aria-labelledby','rimPeerProfileTitleV66');
 dialog.style.cssText='border:0;border-radius:18px;padding:0;width:min(92vw,420px);max-height:80vh;background:var(--card,#fff);color:var(--text,#172033);box-shadow:0 20px 70px #0005';
 const shell=document.createElement('section');shell.style.cssText='padding:20px;display:grid;gap:12px';
 const header=document.createElement('div');header.style.cssText='display:flex;align-items:center;justify-content:space-between;gap:12px';
 const title=document.createElement('h2');title.id='rimPeerProfileTitleV66';title.textContent='الملف الشخصي';title.style.margin='0';
 const close=document.createElement('button');close.type='button';close.textContent='إغلاق';close.setAttribute('aria-label','إغلاق الملف الشخصي');close.addEventListener('click',()=>dialog.close());header.append(title,close);
 const name=document.createElement('h3');name.style.margin='4px 0 0';
 const username=document.createElement('p');username.style.cssText='margin:0;opacity:.75;direction:ltr;text-align:right';
 const bio=document.createElement('p');bio.style.cssText='margin:0;white-space:pre-wrap;overflow-wrap:anywhere';
 const status=document.createElement('p');status.style.cssText='margin:0;opacity:.75';
 shell.append(header,name,username,bio,status);dialog.append(shell);document.body.append(dialog);
 dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close()});
 window.addEventListener('click',async(event)=>{
  const clicked=event.target.closest('#rimChatProfile');if(!clicked)return;event.preventDefault();event.stopImmediatePropagation();
  const peerId=clicked.dataset.rimProfileId;const client=window.rimSupabase;if(!peerId||!client)return;
  name.textContent='';username.textContent='';bio.textContent='';status.textContent='جارٍ تحميل الملف الشخصي…';
  if(!dialog.open)dialog.showModal();
  const {data,error}=await client.from('profiles').select('id,display_name,username,bio,avatar_path').eq('id',peerId).maybeSingle();
  if(error||!data){status.textContent='هذا الملف الشخصي غير متاح أو لا تملك صلاحية عرضه.';return;}
  name.textContent=data.display_name||'عضو اطلعلي';username.textContent=data.username?'@'+data.username:'';bio.textContent=data.bio||'لا توجد نبذة شخصية.';status.textContent='';
 },true);
})();
