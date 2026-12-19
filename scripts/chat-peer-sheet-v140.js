/* اطلعلي v140 — شريحة خيارات تظهر عند لمس صورة أو اسم العضو/المجموعة في المراسلة (كما في فيسبوك):
   عرض الملف الشخصي، مكالمات، بحث، وللمجموعات: المعلومات والأعضاء وإضافة أعضاء وتغيير الغلاف وكتابة الوصف. */
(function(){
 'use strict';
 function client(){return window.rimSupabase||null}
 var $=function(id){return document.getElementById(id)};
 function el(tag,cls,text){var e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e}
 function toast(t){var n=$('toast');if(!n)return;n.textContent=t;n.style.display='block';clearTimeout(n._peerTimer);n._peerTimer=setTimeout(function(){n.style.display='none'},3000)}
 var dlg=null,busy=false;
 function ensure(){
  if(dlg)return dlg;
  dlg=document.createElement('dialog');dlg.id='rimPeerSheetV140';dlg.className='rim-peer-sheet-v140';dlg.dataset.rimImmersive='true';
  dlg.setAttribute('aria-label','خيارات المحادثة');
  dlg.addEventListener('click',function(e){if(e.target===dlg)dlg.close()});
  document.body.append(dlg);
  return dlg;
 }
 function close(){if(dlg&&dlg.open)dlg.close()}
 function option(icon,label,hint,fn){
  var b=el('button','rim-peer-opt');b.type='button';
  b.append(el('span','rim-peer-opt-icon',icon));
  var c=el('span','rim-peer-opt-copy');c.append(el('b','',label));if(hint)c.append(el('small','',hint));b.append(c);
  b.addEventListener('click',function(){fn()});
  return b;
 }
 function openProfile(){
  var id=window.rimActiveConversationPeerId||($('rimChatProfile')&&$('rimChatProfile').dataset.rimProfileId)||'';
  if(!id){toast('تعذر تحديد العضو لعرض ملفه الشخصي.');return}
  if(typeof window.rimOpenPublicProfile==='function')window.rimOpenPublicProfile(id);
  else toast('الملف الشخصي غير متاح الآن.');
 }
 function press(id){var b=$(id);if(b&&!b.disabled)b.click()}
 function avatarClone(){
  var src=$('chatAvatar'),a=el('div','rim-peer-avatar');
  if(src){a.innerHTML='';Array.prototype.forEach.call(src.childNodes,function(n){a.append(n.cloneNode(true))})}
  return a;
 }
 async function signed(path){
  var sb=client();if(!path||!sb)return '';
  try{var r=await sb.storage.from('rim-group-media').createSignedUrl(path,3600);return r&&r.data&&r.data.signedUrl||''}catch(e){return ''}
 }
 async function open(){
  if(busy)return;busy=true;
  try{
   var chat=window.rimActiveChatV140?window.rimActiveChatV140():null;
   if(!chat||!chat.id)return;
   var d=ensure();d.replaceChildren();
   var title=($('chatName')&&$('chatName').textContent)||chat.title||'محادثة';
   var sub=($('chatMeta')&&$('chatMeta').textContent)||(chat.isGroup?'مجموعة':'');
   var head=el('div','rim-peer-head');
   var cover=el('div','rim-peer-cover');head.append(cover);
   var who=el('div','rim-peer-who');who.append(avatarClone());
   var copy=el('div','rim-peer-copy');copy.append(el('b','',title));
   var smallEl=el('small','',chat.isGroup?'مجموعة':'محادثة خاصة');copy.append(smallEl);who.append(copy);head.append(who);
   var desc=el('p','rim-peer-desc');desc.hidden=true;head.append(desc);
   var list=el('div','rim-peer-list');
   var closeBtn=el('button','rim-peer-close','×');closeBtn.type='button';closeBtn.setAttribute('aria-label','إغلاق');closeBtn.addEventListener('click',close);
   d.append(closeBtn,head,list);
   if(!d.open)d.showModal();
   if(!chat.isGroup){
    list.append(
     option('👤','عرض الملف الشخصي','الصفحة الكاملة للعضو',function(){close();openProfile()}),
     option('📞','مكالمة صوتية','',function(){close();press('rimCallAudioV50')}),
     option('🎥','مكالمة فيديو','',function(){close();press('rimCallVideoV50')}),
     option('🔍','بحث في المحادثة','',function(){close();press('rimChatSearchV100')||press('rimSearchChatV89')}),
     option('⚙️','خيارات المحادثة','تثبيت، كتم، أرشفة، لون الرسائل',function(){close();press('rimChatMoreV50')})
    );
    return;
   }
   var isOwner=false,group=null;
   var sb=client();
   if(chat.groupId&&sb){
    try{
     var r=await sb.from('groups').select('id,name,description,cover_path,created_by').eq('id',chat.groupId).maybeSingle();
     group=r&&r.data||null;
    }catch(e){group=null}
    isOwner=!!(group&&chat.userId&&group.created_by===chat.userId);
    if(group){
     if(group.description){desc.textContent=group.description;desc.hidden=false}
     signed(group.cover_path).then(function(u){if(u){cover.style.backgroundImage='url("'+u+'")';cover.classList.add('has-cover')}});
    }
   }
   list.append(
    option('ℹ️','معلومات وأعضاء المجموعة','عرض الأعضاء ودور كل عضو',function(){close();if(typeof window.rimOpenChatGroupDetailsV139==='function')window.rimOpenChatGroupDetailsV139()}),
    option('➕','إضافة أعضاء','',function(){close();if(typeof window.rimOpenChatGroupDetailsV139==='function')window.rimOpenChatGroupDetailsV139();setTimeout(function(){var b=document.querySelector('.rim-group-info-primary-v139');if(b)b.click()},500)})
   );
   if(isOwner){
    list.append(
     option('🖼️','تغيير الغلاف','صورة JPG أو PNG أو WebP',function(){var input=$('groupCoverInput');if(!input)return;input.dataset.groupId=chat.groupId;close();input.click()}),
     option('✏️',group.description?'تعديل الوصف':'كتابة وصف للمجموعة','حتى 500 حرف',function(){editDescription(d,list,desc,group)})
    );
   }
   list.append(
    option('📞','مكالمة صوتية جماعية','',function(){close();press('rimCallAudioV50')}),
    option('⚙️','خيارات المحادثة','تثبيت، كتم، أرشفة، لون الرسائل',function(){close();press('rimChatMoreV50')})
   );
  }finally{busy=false}
 }
 function editDescription(d,list,desc,group){
  list.replaceChildren();
  var form=el('div','rim-peer-edit');
  var label=el('label','','وصف المجموعة');
  var area=el('textarea');area.maxLength=500;area.rows=5;area.value=group.description||'';area.placeholder='اكتب وصفاً يعرّف الأعضاء بالمجموعة...';
  var count=el('small','',area.value.length+' / 500');area.addEventListener('input',function(){count.textContent=area.value.length+' / 500'});
  var actions=el('div','rim-peer-edit-actions');
  var save=el('button','primary','حفظ');save.type='button';
  var cancel=el('button','ghost','إلغاء');cancel.type='button';
  cancel.addEventListener('click',function(){open()});
  save.addEventListener('click',async function(){
   save.disabled=true;
   var text=area.value.trim();
   var sb=client();var r=await sb.from('groups').update({description:text}).eq('id',group.id).eq('created_by',(window.rimActiveChatV140()||{}).userId);
   save.disabled=false;
   if(r.error){toast('تعذر حفظ الوصف: '+r.error.message);return}
   toast('تم حفظ وصف المجموعة');
   if(typeof window.rimRefreshGroups==='function')try{window.rimRefreshGroups()}catch(e){}
   open();
  });
  actions.append(save,cancel);form.append(label,area,count,actions);list.append(form);setTimeout(function(){area.focus()},50);
 }
 /* اعتراض لمس الصورة والاسم وزر الملف الشخصي قبل المعالجات القديمة */
 document.addEventListener('click',function(event){
  var t=event.target;if(!t||!t.closest)return;
  var hit=t.closest('#chatView .rim-chat-peer, #chatView #rimChatProfile');
  if(!hit)return;
  event.preventDefault();event.stopImmediatePropagation();
  open();
 },true);
})();
