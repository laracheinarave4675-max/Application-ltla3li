(function(){
'use strict';
const $=id=>document.getElementById(id),sb=window.rimSupabase;
window.__v33Started=(window.__v33Started||0)+1;
let currentUser=null;
try{sb?.auth?.onAuthStateChange?.((_event,session)=>{currentUser=session?.user||null;setTimeout(enrichProductCards,0)})}catch(e){}
const readPref=(k,d)=>{try{return localStorage.getItem(k)??d}catch(e){return d}},writePref=(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}},removePref=k=>{try{localStorage.removeItem(k)}catch(e){}};
const getCommentButton=card=>Array.from(card.querySelectorAll('.actions button')).find(b=>b.textContent.includes('تعليق'));
const make=(tag,cls,txt)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(txt!==undefined)e.textContent=txt;return e};
const stamp=v=>{const d=new Date(v);if(Number.isNaN(d.getTime()))return '';const s=Math.max(0,Math.round((Date.now()-d.getTime())/1000)),n=x=>x.toLocaleString('ar-MR');if(s<60)return 'الآن';if(s<3600)return 'قبل '+n(Math.floor(s/60))+' د';if(s<86400)return 'قبل '+n(Math.floor(s/3600))+' س';if(s<604800){const k=Math.floor(s/86400);return k===1?'أمس':'قبل '+n(k)+' أيام'}return d.toLocaleDateString('ar-MR',{day:'numeric',month:'short',...(d.getFullYear()===new Date().getFullYear()?{}:{year:'numeric'})})},fullStamp=v=>{const d=new Date(v);return Number.isNaN(d.getTime())?'':d.toLocaleString('ar-MR',{dateStyle:'full',timeStyle:'short'})};
async function getUser(){if(!sb?.auth)return null;const {data,error}=await sb.auth.getUser();currentUser=error?null:(data?.user||null);return currentUser}
function updateCommentCount(card,count){const node=card?.querySelector('.poststats span:nth-child(2)');if(node)node.textContent=count.toLocaleString('ar-MR')+' تعليق'}
async function fetchComments(id,list,status,card){
 list.replaceChildren();status.textContent='جارٍ تحميل التعليقات...';
 const activeUser=currentUser||await getUser();
 const postOwner=card?.querySelector('.rim-post-author [data-rim-profile-id]')?.dataset.rimProfileId||card?.querySelector('.posttop [data-rim-profile-id]')?.dataset.rimProfileId||card?.dataset.postOwner;
 const V=window.rimCommentsV110,caps=V?await V.capabilities():{replies:false,likes:false};
 const {data,error}=await sb.from('comments').select('id,author_id,body,created_at,edited_at,author:profiles!comments_author_id_fkey(id,display_name,avatar_path)'+(caps.replies?',parent_id':'')).eq('post_id',id).order('created_at',{ascending:true}).limit(100);
 if(error){status.textContent='تعذر تحميل التعليقات حالياً. حاول مرة أخرى.';return}
 status.textContent='';updateCommentCount(card,(data||[]).length);
 if(!data?.length){list.append(make('div','rim-comment-empty','لا توجد تعليقات بعد. ابدأ الحوار بلطف.'));return}
 const ctx=V&&(caps.replies||caps.likes)?await V.context(id,data,caps,activeUser?.id||null,list.closest('.rim-inline-comments')):null;
 const build=c=>{
  const row=make('div','rim-comment-row');row.dataset.commentId=c.id;
  const avatar=make('span','rim-comment-avatar',(c.author?.display_name||'ع').trim().slice(0,1)||'ع');if(window.rimAvatarV140)window.rimAvatarV140(avatar,c.author?.avatar_path,c.author?.display_name);if(c.author_id){avatar.dataset.rimProfileId=c.author_id;avatar.setAttribute('role','button');avatar.tabIndex=0}
  const content=make('div','rim-comment-card'),meta=make('div','rim-comment-meta');
  const when=make('small','rim-comment-time',stamp(c.created_at));when.title=fullStamp(c.created_at);const nameB=make('b','',c.author?.display_name||'عضو اطلعلي');if(c.author_id){nameB.dataset.rimProfileId=c.author_id;nameB.setAttribute('role','button');nameB.tabIndex=0}meta.append(nameB,when);
  if(c.edited_at)meta.append(make('small','rim-edited-badge','تم التعديل'));
  const body=make('span','rim-comment-body',c.body);content.append(meta,body);
  const own=activeUser?.id===c.author_id,canDelete=own||activeUser?.id===postOwner;
  if(own||canDelete){const actions=make('div','rim-comment-actions');
   if(own){const edit=make('button','ghost rim-comment-edit','تعديل');edit.type='button';edit.addEventListener('click',()=>editComment(c,row,id,list,status,card,activeUser.id));actions.append(edit)}
   if(canDelete){const del=make('button','ghost rim-comment-delete','حذف');del.type='button';del.addEventListener('click',()=>deleteComment(c,row,id,list,status,card));actions.append(del)}
   content.append(actions);
  }
  if(ctx)V.decorate(content,c,ctx);
  row.append(avatar,content);return row;
 };
 if(ctx){ctx.tops.forEach(c=>{const r=build(c),kids=ctx.kids[c.id]||[];if(kids.length){const wrap=make('div','rim-comment-replies');kids.forEach(k=>wrap.append(build(k)));r.querySelector('.rim-comment-card').append(wrap)}list.append(r)})}
 else data.forEach(c=>list.append(build(c)));
}
function editComment(comment,row,postId,list,status,card,userId){
 const content=row.querySelector('.rim-comment-card');if(content.querySelector('.rim-comment-edit-form'))return;
 const body=row.querySelector('.rim-comment-body');body.hidden=true;
 const form=make('form','rim-comment-edit-form'),input=make('textarea','rim-comment-edit-input');input.maxLength=2000;input.rows=2;input.value=comment.body;input.setAttribute('aria-label','تعديل التعليق');
 const save=make('button','primary','حفظ'),cancel=make('button','ghost','إلغاء');save.type='submit';cancel.type='button';form.append(input,save,cancel);content.append(form);input.focus();
 cancel.addEventListener('click',()=>{form.remove();body.hidden=false});
 form.addEventListener('submit',async ev=>{ev.preventDefault();const value=input.value.trim();if(!value){status.textContent='لا يمكن حفظ تعليق فارغ.';return}save.disabled=true;status.textContent='جارٍ حفظ التعديل...';
  const {data,error}=await sb.from('comments').update({body:value,edited_at:new Date().toISOString()}).eq('id',comment.id).eq('author_id',userId).select('id').maybeSingle();save.disabled=false;
  if(error||!data){status.textContent='تعذر تعديل التعليق. تحقق من ملكية التعليق والاتصال.';return}
  await fetchComments(postId,list,status,card);
 });
}
async function deleteComment(comment,row,postId,list,status,card){
 const ok=await askConfirm('حذف التعليق','سيُحذف هذا التعليق نهائياً من المنشور.','حذف التعليق');if(!ok)return;
 const button=row.querySelector('.rim-comment-delete');if(button)button.disabled=true;
 const {data,error}=await sb.from('comments').delete().eq('id',comment.id).eq('post_id',postId).select('id').maybeSingle();
 if(error||!data){if(button)button.disabled=false;status.textContent='تعذر حذف التعليق. قد لا تملك صلاحية حذفه.';return}
 await fetchComments(postId,list,status,card);
}

function mountCommentPanel(card,id){
 let panel=card.querySelector('.rim-inline-comments');
 if(panel){panel.hidden=!panel.hidden;const a=getCommentButton(card);a?.setAttribute('aria-expanded',String(!panel.hidden));if(!panel.hidden)panel.querySelector('input')?.focus({preventScroll:true});return}
 panel=make('section','rim-inline-comments');panel.dataset.postId=id;panel.setAttribute('aria-label','تعليقات المنشور');
 const head=make('div','rim-inline-comments-head');head.append(make('b','','التعليقات'));
 const close=make('button','ghost','إخفاء');close.type='button';close.addEventListener('click',()=>{panel.hidden=true;getCommentButton(card)?.setAttribute('aria-expanded','false')});head.append(close);
 const list=make('div','rim-inline-comments-list'),status=make('div','rim-comment-status','');list.setAttribute('aria-live','polite');panel.append(head,list,status);
 const stats=card.querySelector('.poststats');if(stats)card.insertBefore(panel,stats);else card.append(panel);
 getCommentButton(card)?.setAttribute('aria-expanded','true');fetchComments(id,list,status,card);
 getUser().then(user=>{
  if(!panel.isConnected||panel.hidden)return;
  if(!user){const auth=make('div','rim-comment-auth');auth.append(make('span','','سجّل الدخول لكتابة تعليق.'));const go=make('button','primary','تسجيل الدخول');go.type='button';go.addEventListener('click',()=>$('authOpen')?.click());auth.append(go);panel.append(auth);return}
  const form=make('form','rim-comment-compose'),input=make('input','rim-comment-input'),send=make('button','primary rim-comment-send','إرسال');
  input.type='text';input.maxLength=2000;input.placeholder='اكتب تعليقك هنا...';input.setAttribute('aria-label','اكتب تعليقك');send.type='submit';form.append(input,send);
  form.addEventListener('submit',async ev=>{ev.preventDefault();const body=input.value.trim();if(!body)return;if(body.length>2000){status.textContent='الحد الأقصى 2000 حرف.';return}send.disabled=true;status.textContent='جارٍ نشر تعليقك...';
   const {error}=await sb.from('comments').insert({post_id:id,author_id:user.id,body,...(window.rimCommentExtra?window.rimCommentExtra(id):{})});send.disabled=false;
   if(error){status.textContent='تعذر نشر التعليق. تحقق من الاتصال وحاول مجدداً.';return}
   input.value='';window.rimCommentSent?.();await fetchComments(id,list,status,card);
  });
  input.addEventListener('keydown',ev=>{if(ev.key==='Enter'){ev.preventDefault();form.requestSubmit()}});panel.append(form);
 });
}
document.addEventListener('click',async ev=>{
 const menu=ev.target.closest('.rim-post-menu');if(!menu)return;
 const card=menu.closest('#feed .post');if(!card)return;
 ev.preventDefault();ev.stopPropagation();ev.stopImmediatePropagation();
 const activeUser=currentUser||await getUser(),owner=postOwnerId(card);
 if(activeUser&&activeUser.id===owner){openPostManage(card);return}
 if(typeof menu.onclick==='function')menu.onclick.call(menu,ev);
},true);
function setupProductManagement(){
 const grid=$('productGrid');if(grid){new MutationObserver(()=>enrichProductCards()).observe(grid,{childList:true,subtree:true});enrichProductCards()}
 getUser().then(()=>enrichProductCards());
}
setupProductManagement();
function setupMessageManagement(){
 const host=$('chatBody');if(host)new MutationObserver(()=>enrichMessageControls()).observe(host,{childList:true,subtree:true});
 getUser().then(()=>enrichMessageControls());
}
setupMessageManagement();

document.addEventListener('click',ev=>{const b=ev.target.closest('button');if(!b)return;const card=b.closest('#feed .post');if(!card||!b.closest('.actions')||!b.textContent.includes('تعليق'))return;ev.preventDefault();ev.stopPropagation();ev.stopImmediatePropagation();const id=card.dataset.postId;if(id)mountCommentPanel(card,id)},true);
function makeCrudDialog(id,title){
 let dialog=$(id);if(!dialog){dialog=make('dialog','rim-dialog rim-crud-dialog');dialog.id=id;document.body.append(dialog)}
 dialog.replaceChildren();const head=make('div','modalhead'),name=make('b','',title),close=make('button','close','×');close.type='button';close.setAttribute('aria-label','إغلاق');close.addEventListener('click',()=>dialog.close());head.append(name,close);
 const body=make('div','modalbody'),foot=make('div','modalfoot');dialog.append(head,body,foot);return {dialog,body,foot};
}
function showCrudDialog(id,title,body,buttons){
 const d=makeCrudDialog(id,title);if(body)d.body.append(body);
 buttons.forEach(item=>{const b=make('button',item.className||'ghost',item.label);b.type='button';b.addEventListener('click',item.onClick);d.foot.append(b)});
 d.dialog.showModal();return d.dialog;
}
function askConfirm(title,description,confirmLabel='تأكيد الحذف'){
 return new Promise(resolve=>{let settled=false;const finish=value=>{if(settled)return;settled=true;const d=$('rimConfirmDialog');if(d?.open)d.close();resolve(value)};
  const text=make('p','',description);showCrudDialog('rimConfirmDialog',title,text,[{label:'إلغاء',className:'ghost',onClick:()=>finish(false)},{label:confirmLabel,className:'danger',onClick:()=>finish(true)}]);
  $('rimConfirmDialog').addEventListener('cancel',()=>finish(false),{once:true});
 });
}
function postOwnerId(card){return card?.querySelector('.rim-post-author [data-rim-profile-id]')?.dataset.rimProfileId||card?.querySelector('.posttop [data-rim-profile-id]')?.dataset.rimProfileId||card?.dataset.postOwner||''}
function setEditedBadge(card){if(!card||card.querySelector('.rim-edited-badge'))return;const meta=card.querySelector('.postmeta');(meta||card).append(make('small','rim-edited-badge','تم التعديل'))}
function openPostManage(card){
 const id=card.dataset.postId;if(!id)return;
 const box=make('div','rim-manage-actions');
 const edit=make('button','ghost rim-manage-option','✎ تعديل نص المنشور');edit.type='button';
 const remove=make('button','danger rim-manage-option','حذف المنشور نهائياً');remove.type='button';box.append(edit,remove);
 const d=showCrudDialog('rimPostManageDialog','إدارة المنشور',box,[{label:'إغلاق',onClick:()=> $('rimPostManageDialog').close()}]);
 edit.addEventListener('click',()=>{d.close();editPost(card,id)});
 remove.addEventListener('click',async()=>{d.close();await deletePost(card,id)});
}
async function editPost(card,id){
 const activeUser=currentUser||await getUser();if(!activeUser)return $('authOpen')?.click();
 const {data,error}=await sb.from('posts').select('id,body,image_path,primary_media_path,primary_media_type,post_media(media_path)').eq('id',id).eq('author_id',activeUser.id).maybeSingle();
 if(error||!data){notify('تعذر تحميل المنشور أو لا تملك صلاحية تعديله.');return}
 const box=make('div','rim-post-edit-form'),label=make('label','','نص المنشور');label.htmlFor='rimPostEditText';const input=make('textarea');input.id='rimPostEditText';input.rows=6;input.maxLength=5000;input.value=data.body||'';box.append(label,input);
 const status=make('small','rim-form-status','يمكنك تعديل النص مع الاحتفاظ بالصور والفيديوهات المرفقة.');box.append(status);
 const d=showCrudDialog('rimPostEditDialog','تعديل المنشور',box,[{label:'إلغاء',className:'ghost',onClick:()=> $('rimPostEditDialog').close()},{label:'حفظ التعديلات',className:'primary',onClick:async()=>{
  const body=input.value.trim(),hasMedia=!!(data.image_path||data.primary_media_path||(data.post_media||[]).length);
  if(!body&&!hasMedia){status.textContent='لا يمكن جعل المنشور فارغاً دون وسائط.';return}
  const save=$('rimPostEditDialog').querySelector('.primary');save.disabled=true;status.textContent='جارٍ حفظ التعديلات...';
  const result=await sb.from('posts').update({body,edited_at:new Date().toISOString()}).eq('id',id).eq('author_id',activeUser.id).select('id,body,edited_at').maybeSingle();save.disabled=false;
  if(result.error||!result.data){status.textContent='تعذر حفظ المنشور. تحقق من الاتصال والصلاحيات.';return}
  const text=card.querySelector('.posttext');if(text)text.textContent=body;
  setEditedBadge(card);d.close();notify('تم تعديل المنشور');
 }}]);
}
async function deletePost(card,id){
 const ok=await askConfirm('حذف المنشور','سيُحذف المنشور وتعليقاته وإعجاباته ومرفقاته من قاعدة البيانات. لا يمكن التراجع عن هذه العملية.','حذف نهائي');if(!ok)return;
 const activeUser=currentUser||await getUser();if(!activeUser)return $('authOpen')?.click();
 const {data,error}=await sb.from('posts').select('id,author_id,image_path,primary_media_path,post_media(media_path)').eq('id',id).eq('author_id',activeUser.id).maybeSingle();
 if(error||!data){notify('تعذر العثور على المنشور أو لا تملك صلاحية حذفه.');return}
 const paths=[data.image_path,data.primary_media_path,...(data.post_media||[]).map(x=>x.media_path)].filter((x,i,a)=>x&& !/^https?:\/\//i.test(x)&&a.indexOf(x)===i);
 const removed=await sb.from('posts').delete().eq('id',id).eq('author_id',activeUser.id).select('id').maybeSingle();
 if(removed.error||!removed.data){notify('تعذر حذف المنشور.');return}
 if(paths.length){const cleanup=await sb.storage.from('rim-posts').remove(paths);if(cleanup.error)notify('حُذف المنشور، لكن تعذر تنظيف بعض ملفاته القديمة.');}
 card.remove();const count=document.querySelectorAll('#feed .post').length;const counter=$('postCount');if(counter)counter.textContent=count.toLocaleString('ar-MR')+' منشورات';
 notify('تم حذف المنشور ومحتواه المرتبط.');
}
function manageProduct(card,id){
 const box=make('div','rim-manage-actions'),edit=make('button','ghost rim-manage-option','✎ تعديل الإعلان'),remove=make('button','danger rim-manage-option','حذف الإعلان');edit.type=remove.type='button';box.append(edit,remove);
 const d=showCrudDialog('rimProductManageDialog','إدارة إعلان السوق',box,[{label:'إغلاق',onClick:()=> $('rimProductManageDialog').close()}]);
 edit.addEventListener('click',()=>{d.close();editProduct(card,id)});remove.addEventListener('click',()=>{d.close();deleteProduct(card,id)});
}
function enrichProductCards(){
 if(!currentUser)return;
 document.querySelectorAll('#productGrid .tile[data-product-id]').forEach(card=>{
  if(card.dataset.productOwner!==currentUser.id||card.querySelector('.rim-product-manage'))return;
  const button=make('button','ghost rim-product-manage','إدارة إعلاني');button.type='button';
  button.addEventListener('click',()=>manageProduct(card,card.dataset.productId));card.append(button);
 });
}
async function editProduct(card,id){
 const activeUser=currentUser||await getUser();if(!activeUser)return $('authOpen')?.click();
 const {data,error}=await sb.from('products').select('id,seller_id,title,description,category,price_mru,city,image_path').eq('id',id).eq('seller_id',activeUser.id).maybeSingle();
 if(error||!data){notify('تعذر تحميل الإعلان أو لا تملك صلاحية تعديله.');return}
 const box=make('div','rim-product-edit-form');
 const addField=(labelText,key,type='text')=>{const label=make('label','',labelText),input=make(type==='textarea'?'textarea':'input');input.id='rimProductEdit_'+key;input.name=key;if(type==='textarea')input.rows=3;else if(type==='number'){input.type='number';input.min='0';input.step='1'}else input.type='text';box.append(label,input);return input};
 const title=addField('اسم المنتج','title');title.maxLength=100;title.value=data.title;
 const desc=addField('الوصف','description','textarea');desc.maxLength=1500;desc.value=data.description||'';
 const catLabel=make('label','','الفئة'),category=make('select');category.id='rimProductEdit_category';['غذاء','ملابس','إلكترونيات','منزل'].forEach(v=>category.append(new Option(v,v)));category.value=data.category;box.append(catLabel,category);
 const price=addField('السعر بالأوقية الجديدة','price','number');price.value=data.price_mru??'';
 const cityLabel=make('label','','المدينة'),city=make('select');city.id='rimProductEdit_city';['نواكشوط','نواذيبو','روصو','كيفه','ألاك','النعمة','مدينة أخرى'].forEach(v=>city.append(new Option(v,v)));city.value=data.city;box.append(cityLabel,city);
 const status=make('small','rim-form-status','يمكنك تحديث وصف المنتج وسعره ومدينته وفئته.');box.append(status);
 const d=showCrudDialog('rimProductEditDialog','تعديل إعلان السوق',box,[{label:'إلغاء',onClick:()=> $('rimProductEditDialog').close()},{label:'حفظ',className:'primary',onClick:async()=>{
  const name=title.value.trim(),raw=price.value.trim(),amount=raw===''?null:Number(raw);
  if(name.length<2||name.length>100){status.textContent='اسم المنتج يجب أن يكون بين حرفين و100 حرف.';return}
  if(amount!==null&&(!Number.isFinite(amount)||amount<0)){status.textContent='أدخل سعراً صالحاً أو اتركه فارغاً.';return}
  const button=$('rimProductEditDialog').querySelector('.primary');button.disabled=true;status.textContent='جارٍ حفظ الإعلان...';
  const result=await sb.from('products').update({title:name,description:desc.value.trim(),category:category.value,price_mru:amount,city:city.value,edited_at:new Date().toISOString()}).eq('id',id).eq('seller_id',activeUser.id).select('id').maybeSingle();button.disabled=false;
  if(result.error||!result.data){status.textContent='تعذر حفظ التعديلات. تحقق من الاتصال والصلاحيات.';return}
  const h=card.querySelector('h3'),p=card.querySelector('p'),money=card.querySelector('.price');if(h)h.textContent=name;if(p)p.textContent=category.value+' · '+city.value+(desc.value.trim()?' — '+desc.value.trim().slice(0,135):'');if(money)money.textContent=amount==null?'السعر غير محدد':amount.toLocaleString('ar')+' أوقية جديدة';
  setEditedBadge(card);d.close();notify('تم تحديث إعلانك');
 }}]);
}
async function deleteProduct(card,id){
 const ok=await askConfirm('إزالة إعلان السوق','سيختفي هذا الإعلان من السوق ولن يعود ظاهراً للمشترين.','إزالة الإعلان');if(!ok)return;
 const activeUser=currentUser||await getUser();if(!activeUser)return $('authOpen')?.click();
 const {data,error}=await sb.from('products').select('id,seller_id,image_path').eq('id',id).eq('seller_id',activeUser.id).maybeSingle();
 if(error||!data){notify('تعذر تحميل الإعلان أو لا تملك صلاحية حذفه.');return}
 const result=await sb.from('products').update({status:'removed',edited_at:new Date().toISOString()}).eq('id',id).eq('seller_id',activeUser.id).select('id').maybeSingle();
 if(result.error||!result.data){notify('تعذر إزالة الإعلان.');return}
 if(data.image_path){const clean=await sb.storage.from('rim-products').remove([data.image_path]);if(clean.error)notify('أُزيل الإعلان من السوق لكن تعذر تنظيف صورته القديمة.');else await sb.from('products').update({image_path:null}).eq('id',id).eq('seller_id',activeUser.id)}
 card.remove();notify('تمت إزالة إعلانك من السوق');
}
function notify(message){const host=$('toast');if(!host)return;host.textContent=message;host.style.display='block';clearTimeout(host._brandTimer);host._brandTimer=setTimeout(()=>host.style.display='none',3200)}
function enrichMessageControls(){
 if(!currentUser)return;const host=$('chatBody');if(!host)return;
 host.querySelectorAll('.bubble.mine[data-message-id]').forEach(bubble=>{
  if(bubble.dataset.messageOwner!==currentUser.id||bubble.querySelector('.rim-message-actions'))return;
  const actions=make('div','rim-message-actions'),edit=make('button','ghost','تعديل'),del=make('button','ghost','حذف');edit.type=del.type='button';
  edit.addEventListener('click',()=>editMessage(bubble,bubble.dataset.messageId));del.addEventListener('click',()=>deleteMessage(bubble,bubble.dataset.messageId));actions.append(edit,del);bubble.append(actions);
 });
}
async function editMessage(bubble,id){
 const activeUser=currentUser||await getUser();if(!activeUser)return;
 const {data,error}=await sb.from('messages').select('id,body,sender_id').eq('id',id).eq('sender_id',activeUser.id).maybeSingle();
 if(error||!data){notify('تعذر تحميل الرسالة أو لا تملك صلاحية تعديلها.');return}
 const box=make('div','rim-post-edit-form'),label=make('label','','نص الرسالة'),input=make('textarea');input.rows=4;input.maxLength=5000;input.value=data.body;box.append(label,input);
 const status=make('small','rim-form-status','سيبقى المرفق كما هو.');box.append(status);
 showCrudDialog('rimMessageEditDialog','تعديل الرسالة',box,[{label:'إلغاء',onClick:()=> $('rimMessageEditDialog').close()},{label:'حفظ',className:'primary',onClick:async()=>{
  const value=input.value.trim();if(!value){status.textContent='لا يمكن ترك نص الرسالة فارغاً.';return}
  const save=$('rimMessageEditDialog').querySelector('.primary');save.disabled=true;status.textContent='جارٍ حفظ الرسالة...';
  const result=await sb.from('messages').update({body:value,edited_at:new Date().toISOString()}).eq('id',id).eq('sender_id',activeUser.id).select('id').maybeSingle();save.disabled=false;
  if(result.error||!result.data){status.textContent='تعذر تحديث الرسالة. تحقق من الاتصال والصلاحيات.';return}
  const body=bubble.querySelector('.rim-message-copy');if(body)body.textContent=value;
  let badge=bubble.querySelector('.rim-edited-badge');if(!badge){badge=make('small','rim-edited-badge','تم التعديل');bubble.querySelector('.rim-message-stamp')?.after(badge)}
  $('rimMessageEditDialog').close();notify('تم تعديل الرسالة');
 }}]);
}
async function deleteMessage(bubble,id){
 const ok=await askConfirm('حذف الرسالة','ستُحذف الرسالة من المحادثة نهائياً.','حذف الرسالة');if(!ok)return;
 const activeUser=currentUser||await getUser();if(!activeUser)return;
 const {data,error}=await sb.from('messages').select('id,sender_id,attachment_path').eq('id',id).eq('sender_id',activeUser.id).maybeSingle();
 if(error||!data){notify('تعذر تحميل الرسالة أو لا تملك صلاحية حذفها.');return}
 const removed=await sb.from('messages').delete().eq('id',id).eq('sender_id',activeUser.id).select('id').maybeSingle();
 if(removed.error||!removed.data){notify('تعذر حذف الرسالة.');return}
 if(data.attachment_path){const clean=await sb.storage.from('rim-chat').remove([data.attachment_path]);if(clean.error)notify('حُذفت الرسالة لكن تعذر تنظيف مرفقها.');}
 bubble.remove();notify('تم حذف الرسالة');
}

function applyUiPrefs(){
 const root=document.documentElement,scale=readPref('rim_text_size','16');root.style.fontSize=scale+'px';
 const reduce=readPref('rim_reduce_motion','false')==='true';root.classList.toggle('rim-reduce-motion',reduce);
 const select=$('rimTextSize'),check=$('rimReduceMotion');if(select)select.value=scale;if(check)check.checked=reduce;
}
function addUiSettings(){
 const grid=document.querySelector('#settings .rim-settings-grid');if(!grid||$('rimUiSettings'))return;
 const card=make('div','panel rim-setting-card');card.id='rimUiSettings';
 const title=make('div','rim-setting-title'),ico=make('span','rim-setting-icon','☷'),txt=make('div');txt.append(make('b','','سهولة الاستخدام'),make('small','','اضبط القراءة والحركة كما يناسبك'));title.append(ico,txt);card.append(title);
 const label=make('label','','حجم النص');label.htmlFor='rimTextSize';const select=make('select');select.id='rimTextSize';select.append(new Option('صغير','15'),new Option('متوسط','16'),new Option('كبير','18'));card.append(label,select);
 const row=make('label','rim-access-row');row.htmlFor='rimReduceMotion';row.append(make('span','','تقليل الحركات والانتقالات'));const check=make('input','rim-switch');check.type='checkbox';check.id='rimReduceMotion';row.append(check);card.append(row);
 const reset=make('button','ghost','استعادة الإعدادات الافتراضية');reset.type='button';card.append(reset);const note=make('small','filehint','تُحفظ هذه التفضيلات على هذا الجهاز.');card.append(note);grid.append(card);
 select.addEventListener('change',()=>{writePref('rim_text_size',select.value);applyUiPrefs()});check.addEventListener('change',()=>{writePref('rim_reduce_motion',String(check.checked));applyUiPrefs()});
 reset.addEventListener('click',()=>{removePref('rim_text_size');removePref('rim_reduce_motion');applyUiPrefs();if(typeof window.rimApplyTheme==='function')window.rimApplyTheme('system');else $('themePreference')&&( $('themePreference').value='system',$('themePreference').dispatchEvent(new Event('change')) );});
 applyUiPrefs();
}
function addPasswordControls(){
 ['currentAccountPassword','newAccountPassword','confirmAccountPassword'].forEach(id=>{
  const input=$(id);if(!input||input.parentElement.classList.contains('rim-password-wrap'))return;
  const wrap=make('span','rim-password-wrap');input.parentNode.insertBefore(wrap,input);wrap.append(input);
  const toggle=make('button','rim-password-toggle','إظهار');toggle.type='button';toggle.setAttribute('aria-label','إظهار كلمة المرور');toggle.setAttribute('aria-pressed','false');
  toggle.addEventListener('click',()=>{const show=input.type==='password';input.type=show?'text':'password';toggle.textContent=show?'إخفاء':'إظهار';toggle.setAttribute('aria-label',show?'إخفاء كلمة المرور':'إظهار كلمة المرور');toggle.setAttribute('aria-pressed',String(show))});wrap.append(toggle);
 });
}
async function changePassword(event){
 event.preventDefault();event.stopPropagation();event.stopImmediatePropagation();
 const current=$('currentAccountPassword')?.value||'',next=$('newAccountPassword')?.value||'',confirm=$('confirmAccountPassword')?.value||'',status=$('passwordChangeStatus'),button=$('saveNewAccountPassword');
 const say=message=>{if(status)status.textContent=message};
 if(!current)return say('أدخل كلمة المرور الحالية.');
 if(next.length<8)return say('اجعل كلمة المرور الجديدة 8 أحرف على الأقل.');
 if(next!==confirm)return say('تأكيد كلمة المرور لا يطابق كلمة المرور الجديدة.');
 if(next===current)return say('اختر كلمة مرور مختلفة عن الحالية.');
 if(!sb?.auth)return say('خدمة الحساب غير متاحة حالياً.');
 button.disabled=true;say('جارٍ التحقق من الحساب وتحديث كلمة المرور...');
 try{
  const {data,error}=await sb.auth.getUser();if(error||!data?.user){say('انتهت جلسة الدخول. سجّل الدخول من جديد.');return}
  const account=data.user,credentials=account.phone?{phone:account.phone,password:current}:account.email?{email:account.email,password:current}:null;
  if(!credentials){say('لا يتوفر رقم أو بريد مرتبط بالحساب لإعادة التحقق.');return}
  const check=await sb.auth.signInWithPassword(credentials);
  if(check.error){say('كلمة المرور الحالية غير صحيحة.');return}
  const update=await sb.auth.updateUser({password:next});
  if(update.error){say('تعذر تحديث كلمة المرور. تحقق من الاتصال وحاول مجدداً.');return}
  ['currentAccountPassword','newAccountPassword','confirmAccountPassword'].forEach(id=>{const e=$(id);if(e)e.value=''});
  say('تم تحديث كلمة المرور بنجاح.');setTimeout(()=>$('changePasswordDialog')?.close(),900);
 }catch(e){say('حدث خطأ غير متوقع. حاول مرة أخرى لاحقاً.')}
 finally{button.disabled=false}
}
function syncThemeColor(){const meta=$('theme-color')||document.querySelector('meta[name="theme-color"]');if(meta)meta.content=document.documentElement.dataset.theme==='dark'?'#0b1411':'#075b45'}
syncThemeColor();new MutationObserver(syncThemeColor).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
$('saveNewAccountPassword')?.addEventListener('click',changePassword,true);
addPasswordControls();addUiSettings();
window.addEventListener('DOMContentLoaded',()=>{addPasswordControls();addUiSettings()});
window.__v33ReachedEnd=true;})();

(function(){
'use strict';
const sb=window.rimSupabase;
if(!sb?.auth||window.__otlaalyV29Installed)return;
window.__otlaalyV29Installed=true;
let currentUser=null,currentProfile=null,preferences=null,editingPlaceId=null,prefsLoading=false,prefsLoadedFor=null;
const $=id=>document.getElementById(id);
const make=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e};
function notify(message){const el=$('toast');if(!el)return;el.textContent=message;el.style.display='block';clearTimeout(el._v29Timer);el._v29Timer=setTimeout(()=>el.style.display='none',3500)}
function storagePath(value,bucket='rim-avatars'){
 if(!value)return '';
 const raw=String(value).trim();
 if(/^https?:\/\//i.test(raw)){
  try{const u=new URL(raw),m=u.pathname.match(/\/storage\/v1\/object\/(?:public|sign|authenticated)\/([^/]+)\/(.+)$/);if(m&&m[1]===bucket)return decodeURIComponent(m[2]);}catch{}
  return raw;
 }
 return raw.replace(/^\/+/, '').replace(/^public\//,'');
}
function publicUrl(path,bucket='rim-avatars'){
 const p=storagePath(path,bucket);if(!p)return '';
 if(/^https?:\/\//i.test(p))return p;
 return sb.storage.from(bucket).getPublicUrl(p).data.publicUrl;
}
function setAvatar(node,path,label){
 if(!node)return;const p=storagePath(path),initial=(label||'ع').trim().slice(0,1);node.dataset.rimAvatarPath=p;node.dataset.rimAvatarFallback=initial;node.replaceChildren();node.classList.toggle('has-photo',!!p);
 if(!p){node.textContent=initial;return}
 const img=make('img','rim-avatar-photo');img.alt='';img.loading='lazy';img.decoding='async';img.src=publicUrl(p);node.append(img);
}
function paintAllOwnAvatars(){
 if(!currentProfile)return;const p=currentProfile.avatar_path,n=currentProfile.display_name||'عضو اطلعلي';
 ['profileAvatar','sideAvatar','composeAvatar'].forEach(id=>setAvatar($(id),p,n));
 const cover=$('.rim-profile-cover');if(cover){const cp=storagePath(currentProfile.cover_path);cover.dataset.rimCoverPath=cp||'';cover.style.backgroundImage=cp?`linear-gradient(100deg,rgba(3,48,35,.20),rgba(3,48,35,.02)),url("${publicUrl(cp).replace(/"/g,'%22')}")`:'';cover.style.backgroundSize=cp?'cover':'';cover.style.backgroundPosition=cp?'center':''}
}
// A single transient CDN/network failure must not remove a saved avatar.
document.addEventListener('error',event=>{
 const img=event.target;if(!(img instanceof HTMLImageElement)||!img.classList.contains('rim-avatar-photo'))return;
 const attempt=Number(img.dataset.rimRetry||0);if(attempt>=4){const host=img.parentElement;if(host?.dataset.rimAvatarPath){event.stopImmediatePropagation();img.remove();host.classList.remove('has-photo');host.textContent=host.dataset.rimAvatarFallback||'ع';}else img.classList.add('rim-avatar-failed');return}
 event.stopImmediatePropagation();img.dataset.rimRetry=String(attempt+1);
 const delay=[500,1100,2200,4000][attempt];setTimeout(()=>{if(!img.isConnected)return;try{const u=new URL(img.src);u.searchParams.set('rim_retry',String(Date.now()));img.src=u.toString()}catch{img.src=img.src}},delay);
},true);
document.addEventListener('load',event=>{const img=event.target;if(img instanceof HTMLImageElement&&img.classList.contains('rim-avatar-photo')){img.dataset.rimRetry='0';img.classList.remove('rim-avatar-failed')}},true);
async function refreshOwnMedia(){
 const {data,error}=await sb.auth.getUser();currentUser=error?null:data?.user||null;if(!currentUser)return;
 const res=await sb.from('profiles').select('id,display_name,avatar_path,cover_path,city,bio,username').eq('id',currentUser.id).maybeSingle();
 if(res.error||!res.data)return;currentProfile=res.data;
 for(const key of ['avatar_path','cover_path']){
  const value=currentProfile[key],normal=storagePath(value);
  if(value&&normal&&normal!==value&&!/^https?:\/\//i.test(normal)){
   const patch=key==='avatar_path'?{avatar_path:normal}:{cover_path:normal};
   const fixed=await sb.from('profiles').update(patch).eq('id',currentUser.id);
   if(!fixed.error)currentProfile[key]=normal;
  }
 }
 paintAllOwnAvatars();
}
async function uploadAvatar(event){
 const input=event.target;if(input.id!=='profileAvatarFile')return;
 event.preventDefault();event.stopPropagation();event.stopImmediatePropagation();
 const file=input.files?.[0];input.value='';const {data,error:userError}=await sb.auth.getUser();const u=data?.user;
 if(userError||!u){notify('سجّل الدخول لتغيير الصورة الشخصية.');return}if(!file)return;
 if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>15*1024*1024){notify('اختر صورة JPG أو PNG أو WebP لا تتجاوز 15 ميغابايت.');return}
 const button=$('changeProfileAvatar');if(button)button.disabled=true;let path=null;
 try{
  const optimized=window.rimPrepareImage?await window.rimPrepareImage(file,{maxDimension:640,maxBytes:450*1024}):file;
  const mime=optimized.type||file.type,ext=mime==='image/png'?'png':mime==='image/webp'?'webp':'jpg';
  path=u.id+'/'+crypto.randomUUID()+'.'+ext;
  const up=await sb.storage.from('rim-avatars').upload(path,optimized,{upsert:false,contentType:mime,cacheControl:'31536000'});
  if(up.error){path=null;notify('تعذر رفع الصورة: '+up.error.message);return}
  const saved=await sb.from('profiles').update({avatar_path:path}).eq('id',u.id).select('id,display_name,city,bio,avatar_path,cover_path,username').single();
  if(saved.error||!saved.data){await sb.storage.from('rim-avatars').remove([path]);path=null;notify('تعذر تثبيت الصورة في حسابك: '+(saved.error?.message||'لم يصل تأكيد الحفظ'));return}
  currentUser=u;currentProfile=saved.data;paintAllOwnAvatars();
  window.dispatchEvent(new CustomEvent('rim:profile-updated'));window.dispatchEvent(new CustomEvent('rim:avatar-updated',{detail:{userId:u.id,path}}));notify('تم حفظ صورتك الشخصية في حسابك.');
 }catch(error){if(path)await sb.storage.from('rim-avatars').remove([path]);notify('تعذر تحديث الصورة الآن. لم تُحذف الصورة السابقة.')}
 finally{if(button)button.disabled=false}
}
document.addEventListener('change',uploadAvatar,true);
window.addEventListener('rim:profile-updated',()=>refreshOwnMedia());
window.addEventListener('focus',()=>refreshOwnMedia());
window.addEventListener('online',()=>refreshOwnMedia());
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshOwnMedia()});
sb.auth.onAuthStateChange((_event,session)=>{currentUser=session?.user||null;if(currentUser)setTimeout(refreshOwnMedia,0);else{currentProfile=null}});
sb.auth.getSession().then(({data})=>{currentUser=data?.session?.user||null;if(currentUser)refreshOwnMedia()});
function openManagedDialog(id,title){
 let d=$(id);if(!d){d=make('dialog','rim-dialog rim-v29-dialog');d.id=id;document.body.append(d)}
 if(d.open)d.close();d.replaceChildren();const head=make('div','modalhead'),name=make('b','',title),close=make('button','close','×');close.type='button';close.addEventListener('click',()=>d.close());head.append(name,close);
 const body=make('div','modalbody'),foot=make('div','modalfoot');d.append(head,body,foot);d.showModal();return {dialog:d,body,foot};
}
function fieldLabel(text,forId){const label=make('label','',text);if(forId)label.htmlFor=forId;return label}
function prefSwitch(parent,id,labelText,checked){const row=make('label','rim-v29-switch-row');row.htmlFor=id;row.append(make('span','',labelText));const input=make('input','rim-switch');input.type='checkbox';input.id=id;input.checked=!!checked;row.append(input);parent.append(row);return input}
async function loadPreferences(){
 const {data,error}=await sb.auth.getUser();currentUser=error?null:data?.user||null;if(!currentUser)return;
 if(prefsLoadedFor===currentUser.id||prefsLoading){if(preferences)renderPreferenceControls();return;}
 prefsLoading=true;
 const found=await sb.from('account_preferences').select('*').eq('user_id',currentUser.id).maybeSingle();
 if(found.error){prefsLoading=false;notify('تعذر تحميل إعدادات الخصوصية والتنبيهات.');return}
 if(found.data)preferences=found.data;
 else{const created=await sb.from('account_preferences').insert({user_id:currentUser.id}).select('*').single();if(created.error){prefsLoading=false;notify('تعذر إنشاء إعدادات الحساب.');return}preferences=created.data}
 prefsLoading=false;prefsLoadedFor=currentUser.id;renderPreferenceControls();
}
window.__v33BeforeExport=true;window.rimLoadAccountPreferences=loadPreferences;window.__v33AfterExport=typeof window.rimLoadAccountPreferences;
function renderPreferenceControls(){
 const grid=document.querySelector('#settings .rim-settings-grid');
 if(!grid||!preferences)return;
 ['rimV29PrivacyCard','rimV29NotificationCard','rimV29BlockedCard'].forEach(id=>$(id)?.remove());
 const card=make('section','panel rim-setting-card');card.id='rimV29PrivacyCard';
 const title=make('div','rim-setting-title'),t=make('div');title.append(make('span','rim-setting-icon','🛡️'));t.append(make('b','','الخصوصية وطلبات الصداقة'),make('small','','تحكم بمن يستطيع رؤية ملفك وإرسال طلب صداقة'));title.append(t);card.append(title);
 const label=fieldLabel('من يستطيع رؤية ملفك الشخصي؟','rimV29Visibility'),select=make('select');select.id='rimV29Visibility';
 [['public','الجميع'],['friends','الأصدقاء فقط'],['private','أنا فقط']].forEach(([v,n])=>select.append(new Option(n,v)));
 select.value=preferences.profile_visibility||'public';card.append(label,select);
 const requests=prefSwitch(card,'rimV29FriendRequests','السماح بطلبات الصداقة',preferences.allow_friend_requests);
 const birthday=prefSwitch(card,'rimV33ShowBirthDate','إظهار تاريخ ميلادي للآخرين',preferences.show_birth_date);
 const showAge=prefSwitch(card,'rimV33ShowAge','إظهار عمري',preferences.show_age);
 const showGender=prefSwitch(card,'rimV33ShowGender','إظهار جنسي',preferences.show_gender);
 const showCity=prefSwitch(card,'rimV33ShowCity','إظهار مدينتي',preferences.show_city);

 const birthdayHint=make('small','filehint','تاريخ الميلاد محفوظ في بياناتك الخاصة. لن يظهر للآخرين إلا إذا فعّلت هذا الخيار، ويمكنك إيقافه في أي وقت.');
 const fieldsHint=make('small','filehint','يمكنك اختيار إظهار العمر والجنس والمدينة بشكل مستقل. في الحسابات دون 18 عاماً يبقى الملف للأصدقاء المقبولين فقط.');

 const save=make('button','primary','حفظ إعدادات الخصوصية');save.type='button';
 save.addEventListener('click',async()=>{const p={profile_visibility:select.value,allow_friend_requests:requests.checked,show_birth_date:birthday.checked,show_age:showAge.checked,show_gender:showGender.checked,show_city:showCity.checked,updated_at:new Date().toISOString()};save.disabled=true;const r=await sb.from('account_preferences').update(p).eq('user_id',currentUser.id).select('*').single();save.disabled=false;if(r.error){notify('تعذر حفظ الخصوصية: '+r.error.message);return}preferences=r.data;notify('تم حفظ إعدادات الخصوصية.')});
 card.append(save,birthdayHint,fieldsHint,make('small','filehint','عند اختيار «الأصدقاء فقط» لن يظهر الملف والمنشورات العامة إلا للأصدقاء المقبولين. الصور العامة التي سبق نشر روابطها قد تظل قابلة للفتح لمن يحتفظ بالرابط.'));grid.append(card);
 const notifications=make('section','panel rim-setting-card');notifications.id='rimV29NotificationCard';const nt=make('div','rim-setting-title'),ntx=make('div');nt.append(make('span','rim-setting-icon','🔔'));ntx.append(make('b','','تفضيلات الإشعارات'),make('small','','اختر الأنشطة التي تريد التنبيه عنها'));nt.append(ntx);notifications.append(nt);
 const flags=[['notify_likes','rimV29NotifyLikes','الإعجابات'],['notify_comments','rimV29NotifyComments','التعليقات'],['notify_friend_requests','rimV29NotifyFriends','طلبات الصداقة وقبولها'],['notify_messages','rimV29NotifyMessages','الرسائل الجديدة']];
 const boxes=flags.map(([key,id,n])=>({key,input:prefSwitch(notifications,id,n,preferences[key])}));
 const saveN=make('button','primary','حفظ تفضيلات الإشعارات');saveN.type='button';
 saveN.addEventListener('click',async()=>{const p={updated_at:new Date().toISOString()};boxes.forEach(x=>p[x.key]=x.input.checked);saveN.disabled=true;const r=await sb.from('account_preferences').update(p).eq('user_id',currentUser.id).select('*').single();saveN.disabled=false;if(r.error){notify('تعذر حفظ تفضيلات الإشعارات: '+r.error.message);return}preferences=r.data;notify('تم تحديث تفضيلات الإشعارات.')});notifications.append(saveN);grid.append(notifications);
 const blocked=make('section','panel rim-setting-card');blocked.id='rimV29BlockedCard';const bt=make('div','rim-setting-title'),btx=make('div');bt.append(make('span','rim-setting-icon','🚫'));btx.append(make('b','','الحسابات المحظورة'),make('small','','راجع قائمة الحظر وأزل الحظر عند الحاجة'));bt.append(btx);blocked.append(bt);
 const open=make('button','ghost','إدارة قائمة الحظر');open.type='button';open.addEventListener('click',showBlockedUsers);blocked.append(open);grid.append(blocked);
}
async function showBlockedUsers(){
 const d=openManagedDialog('rimV29BlockedDialog','الحسابات المحظورة');d.body.append(make('div','empty','جارٍ تحميل القائمة...'));
 const {data,error}=await sb.from('user_blocks').select('blocked_id,created_at').eq('blocker_id',currentUser.id).order('created_at',{ascending:false});
 d.body.replaceChildren();if(error){d.body.append(make('div','empty','تعذر تحميل قائمة الحظر.'));return}
 if(!(data||[]).length){d.body.append(make('div','empty','لا توجد حسابات محظورة.'));return}
 const ids=data.map(x=>x.blocked_id),people=await sb.from('profiles').select('id,display_name').in('id',ids),map=new Map((people.data||[]).map(x=>[x.id,x.display_name]));
 data.forEach(item=>{const row=make('div','rim-v29-blocked-row'),name=make('b','',map.get(item.blocked_id)||'حساب محظور'),button=make('button','ghost','إلغاء الحظر');button.type='button';button.addEventListener('click',async()=>{button.disabled=true;const r=await sb.from('user_blocks').delete().eq('blocker_id',currentUser.id).eq('blocked_id',item.blocked_id);if(r.error){button.disabled=false;notify('تعذر إلغاء الحظر.');return}notify('تم إلغاء الحظر.');await showBlockedUsers();window.dispatchEvent(new CustomEvent('rim:refresh-feed'))});row.append(name,button);d.body.append(row)});
}
async function decorateGroups(){
 const host=$('groupList');if(!host||!currentUser)return;
 host.querySelectorAll('.rim-group-card[data-group-id]').forEach(card=>{
  if(card.dataset.groupOwner!==currentUser.id||card.querySelector('.rim-v29-group-manage'))return;
  const controls=card.querySelector('.rim-group-actions');if(!controls)return;
  const button=make('button','ghost rim-v29-group-manage','إدارة المجموعة');button.type='button';button.addEventListener('click',()=>manageGroup(card.dataset.groupId));controls.append(button);
 });
}
async function manageGroup(id){
 const {data,error}=await sb.from('groups').select('id,name,description,city,category,visibility,cover_path').eq('id',id).eq('created_by',currentUser.id).maybeSingle();
 if(error||!data){notify('تعذر تحميل المجموعة أو لا تملك صلاحية إدارتها.');return}
 const d=openManagedDialog('rimV29GroupDialog','إدارة المجموعة'),fields={};
 const add=(key,label,value,type='text')=>{const wrap=make('div','rim-v29-field');wrap.append(fieldLabel(label));const el=type==='textarea'?make('textarea'):make('input');if(type==='textarea')el.rows=3;else el.type='text';el.value=value||'';wrap.append(el);d.body.append(wrap);fields[key]=el};
 add('name','اسم المجموعة',data.name);add('description','الوصف',data.description,'textarea');add('city','المدينة',data.city);
 const cat=make('select');['عام','دراسة','هوايات','أعمال','تقنية','رياضة','ثقافة','أخرى'].forEach(v=>cat.append(new Option(v,v)));cat.value=data.category||'عام';d.body.append(fieldLabel('الفئة'),cat);fields.category=cat;
 const vis=make('select');[['public','عامة'],['private','خاصة']].forEach(([v,n])=>vis.append(new Option(n,v)));vis.value=data.visibility||'public';d.body.append(fieldLabel('الخصوصية'),vis);fields.visibility=vis;
 const save=make('button','primary','حفظ التعديلات');save.type='button';save.addEventListener('click',async()=>{
  const name=fields.name.value.trim(),description=fields.description.value.trim();if(name.length<2||name.length>70){notify('اسم المجموعة يجب أن يكون بين حرفين و70 حرفاً.');return}if(description.length>500){notify('الوصف لا يتجاوز 500 حرف.');return}
  save.disabled=true;const r=await sb.from('groups').update({name,description,city:fields.city.value.trim()||null,category:fields.category.value,visibility:fields.visibility.value,edited_at:new Date().toISOString()}).eq('id',id).eq('created_by',currentUser.id).select('id').maybeSingle();save.disabled=false;
  if(r.error||!r.data){notify('تعذر حفظ التعديلات.');return}d.dialog.close();notify('تم تحديث المجموعة.');window.dispatchEvent(new CustomEvent('rim:groups-refresh'));
 });
 const members=make('button','ghost','إدارة الأعضاء');members.type='button';members.addEventListener('click',()=>manageGroupMembers(id));
 const remove=make('button','danger','حذف المجموعة');remove.type='button';remove.addEventListener('click',()=>deleteGroup(id,d.dialog));d.foot.append(save,members,remove);
}
async function manageGroupMembers(id){
 const d=openManagedDialog('rimV29GroupMembersDialog','أعضاء المجموعة');d.body.append(make('div','empty','جارٍ تحميل الأعضاء...'));
 const result=await sb.from('group_members').select('user_id,role,profiles(display_name,city)').eq('group_id',id).order('joined_at',{ascending:true});d.body.replaceChildren();
 if(result.error){d.body.append(make('div','empty','تعذر تحميل الأعضاء.'));return}
 if(!(result.data||[]).length){d.body.append(make('div','empty','لا يوجد أعضاء حالياً.'));return}
 result.data.forEach(member=>{const row=make('div','rim-v29-member-row'),info=make('div','rim-v29-member-info');info.append(make('b','',member.profiles?.display_name||'عضو اطلعلي'),make('small','',member.role==='owner'?'مالك المجموعة':member.role==='moderator'?'مشرف':'عضو'));row.append(info);
  if(member.user_id!==currentUser.id&&member.role!=='owner'){const remove=make('button','ghost','إزالة');remove.type='button';remove.addEventListener('click',async()=>{remove.disabled=true;const r=await sb.from('group_members').delete().eq('group_id',id).eq('user_id',member.user_id);if(r.error){remove.disabled=false;notify('تعذر إزالة العضو: '+r.error.message);return}row.remove();notify('تمت إزالة العضو من المجموعة.')});row.append(remove)}
  d.body.append(row);
 });
}
async function deleteGroup(id,dialog){
 const ok=window.confirm('سيؤدي حذف المجموعة إلى حذف عضوياتها ومحادثاتها الجماعية المرتبطة. لا يمكن التراجع. هل تتابع؟');if(!ok)return;
 const {data,error}=await sb.from('groups').select('id,cover_path,avatar_path').eq('id',id).eq('created_by',currentUser.id).maybeSingle();if(error||!data){notify('تعذر تحميل المجموعة.');return}
 const r=await sb.from('groups').delete().eq('id',id).eq('created_by',currentUser.id).select('id').maybeSingle();if(r.error||!r.data){notify('تعذر حذف المجموعة.');return}
 const paths=[data.cover_path,data.avatar_path].map(p=>storagePath(p,'rim-group-media')).filter(Boolean);if(paths.length)await sb.storage.from('rim-group-media').remove(paths)
 dialog?.close();notify('تم حذف المجموعة.');window.dispatchEvent(new CustomEvent('rim:groups-refresh'));
}
function setupGroupManagement(){
 const host=$('groupList');if(host)new MutationObserver(()=>decorateGroups()).observe(host,{childList:true,subtree:true});
 decorateGroups();
}
window.addEventListener('rim:groups-refresh',()=>{if(typeof window.rimRefreshGroups==='function')window.rimRefreshGroups();else{$('groupList')?.replaceChildren(make('div','empty','أعد فتح قسم المجموعات لتحديث القائمة.'))}});
async function decoratePlaces(){
 const host=$('placeGrid');if(!host||!currentUser)return;
 host.querySelectorAll('.tile[data-place-id]').forEach(card=>{
  if(card.dataset.placeOwner!==currentUser.id||card.dataset.placeStatus!=='pending'||card.querySelector('.rim-v29-place-actions'))return;
  const actions=make('div','rim-v29-place-actions'),edit=make('button','ghost','تعديل الاقتراح'),remove=make('button','danger','حذف الاقتراح');edit.type=remove.type='button';
  edit.addEventListener('click',()=>editPlace(card.dataset.placeId));remove.addEventListener('click',()=>deletePlace(card));actions.append(edit,remove);card.append(actions);
 });
}
function setupPlaceManagement(){
 const host=$('placeGrid');if(host)new MutationObserver(()=>decoratePlaces()).observe(host,{childList:true,subtree:true});
 decoratePlaces();
}
async function editPlace(id){
 const {data,error}=await sb.from('places').select('id,name,category,city,address_text,phone,description').eq('id',id).eq('submitted_by',currentUser.id).eq('verification_status','pending').maybeSingle();
 if(error||!data){notify('لا يمكن تعديل هذا المكان؛ قد يكون قد اعتُمد بالفعل.');return}
 editingPlaceId=id;$('placeName').value=data.name;$('placeCategory').value=data.category;$('placeCity').value=data.city;$('placeAddress').value=data.address_text||'';$('placePhone').value=data.phone||'';$('placeDescription').value=data.description||'';
 const title=$('placeDialog').querySelector('.modalhead b');if(title)title.textContent='تعديل اقتراح المكان';$('submitPlace').textContent='حفظ التعديلات';$('placeDialog').showModal();
}
async function deletePlace(card){
 if(!window.confirm('سيُحذف اقتراح المكان المعلّق نهائياً. هل تتابع؟'))return;
 const id=card.dataset.placeId;const r=await sb.from('places').delete().eq('id',id).eq('submitted_by',currentUser.id).eq('verification_status','pending').select('id').maybeSingle();
 if(r.error||!r.data){notify('تعذر حذف الاقتراح. ربما تمت مراجعته بالفعل.');return}card.remove();notify('تم حذف اقتراح المكان.');
}
function resetPlaceForm(){editingPlaceId=null;const title=$('placeDialog')?.querySelector('.modalhead b');if(title)title.textContent='اقتراح مكان';if($('submitPlace'))$('submitPlace').textContent='إرسال الاقتراح'}
function setupPlaceSave(){
 const button=$('submitPlace');if(!button)return;
 $('addPlace')?.addEventListener('click',resetPlaceForm,true);
 $('placeDialog')?.addEventListener('close',resetPlaceForm);
 button.onclick=async()=>{
  const {data,error:userError}=await sb.auth.getUser();currentUser=error?null:data?.user||null;if(!currentUser){notify('سجّل الدخول لإرسال اقتراح المكان.');return}
  const values={name:$('placeName').value.trim(),category:$('placeCategory').value,city:$('placeCity').value,address_text:$('placeAddress').value.trim()||null,phone:$('placePhone')?.value.trim()||null,description:$('placeDescription').value.trim()||null};
  if(values.name.length<2||values.name.length>100){notify('اسم المكان يجب أن يكون بين حرفين و100 حرف.');return}
  const updateId=editingPlaceId;button.disabled=true;const old=button.textContent;button.textContent=updateId?'جارٍ حفظ التعديلات...':'جارٍ إرسال الاقتراح...';
  let result;
  if(updateId)result=await sb.from('places').update({...values,edited_at:new Date().toISOString()}).eq('id',updateId).eq('submitted_by',currentUser.id).eq('verification_status','pending').select('id').maybeSingle();
  else result=await sb.from('places').insert({...values,submitted_by:currentUser.id,verification_status:'pending'}).select('id').maybeSingle();
  button.disabled=false;button.textContent=old;
  if(result.error||!result.data){notify('تعذر حفظ اقتراح المكان. قد تكون حالته تغيرت إلى معتمد.');return}
  $('placeDialog').close();resetPlaceForm();notify(updateId?'تم تحديث اقتراح المكان.':'وصل اقتراحك وسيظهر بعد المراجعة.');window.rimRefreshPlaces?.();
 };
}
function rebuildExpandedSettings(){
 ['rimV29PrivacyCard','rimV29NotificationCard','rimV29BlockedCard'].forEach(id=>$(id)?.remove());
 preferences=null;prefsLoadedFor=null;
 return loadPreferences();
}
function initializeV29(){
 setupGroupManagement();setupPlaceManagement();setupPlaceSave();
 // Let the earlier addon finish its initial request, then replace its cards.
 setTimeout(()=>rebuildExpandedSettings(),420);
 refreshOwnMedia();
}
$('openAccountSettings')?.addEventListener('click',()=>setTimeout(()=>loadPreferences(),650));
document.addEventListener('click',event=>{
 const tab=event.target.closest('[data-tab]')?.dataset.tab;
 if(tab==='settings')loadPreferences();
 if(tab==='groups')decorateGroups();
 if(tab==='places')decoratePlaces();
});
sb.auth.onAuthStateChange((_event,session)=>{
 const next=session?.user||null,changed=next?.id!==currentUser?.id;currentUser=next;
 if(changed){preferences=null;prefsLoadedFor=null;['rimV29PrivacyCard','rimV29NotificationCard','rimV29BlockedCard'].forEach(id=>$(id)?.remove())}
 if(currentUser)setTimeout(()=>{rebuildExpandedSettings();refreshOwnMedia();decorateGroups();decoratePlaces()},420);
 else{currentProfile=null;prefsLoading=false;}
});
sb.auth.getSession().then(({data})=>{if(data?.session?.user){currentUser=data.session.user;initializeV29()}});
window.addEventListener('rim:groups-refresh',()=>window.rimRefreshGroups?.());
window.addEventListener('rim:places-refresh',()=>window.rimRefreshPlaces?.());
})();

(()=>{const st=document.createElement("style");st.textContent=`/* اطلعلي v29 — stable profile media, preference controls and owner tools */
.rim-avatar-photo{width:100%;height:100%;display:block;object-fit:cover;border-radius:inherit;min-width:0;min-height:0;background:var(--surface-2,#e8eee9)}
.rim-avatar-failed{opacity:.55;object-position:center}.rim-avatar-photo:not([src]){visibility:hidden}
.rim-v29-dialog{width:min(560px,calc(100vw - 28px));max-height:min(84dvh,760px);overflow:auto;border:1px solid var(--border,#dce5df);border-radius:22px;background:var(--panel,#fff);color:var(--text,#18382d);padding:0;box-shadow:0 24px 80px #0003}
.rim-v29-dialog::backdrop{background:#071c15a8;backdrop-filter:blur(4px)}
.rim-v29-dialog .modalhead,.rim-v29-dialog .modalfoot{position:sticky;z-index:2;background:var(--panel,#fff)}.rim-v29-dialog .modalhead{top:0}.rim-v29-dialog .modalfoot{bottom:0;display:flex;gap:9px;flex-wrap:wrap}
.rim-setting-card{min-width:0}.rim-v29-switch-row{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:12px 0;border-bottom:1px solid var(--border,#e4ebe6);cursor:pointer}.rim-v29-switch-row:last-of-type{border-bottom:0}.rim-v29-switch-row span{font-size:14px;font-weight:600}.rim-v29-switch-row input{accent-color:var(--accent,#16734f);width:20px;height:20px;flex:0 0 auto}
#rimV29PrivacyCard select,#rimV29GroupDialog input,#rimV29GroupDialog textarea,#rimV29GroupDialog select{width:100%;margin:8px 0 12px;padding:12px;border:1px solid var(--border,#dce5df);border-radius:12px;background:var(--surface,#f8faf8);color:inherit;font:inherit}
#rimV29PrivacyCard>button,#rimV29NotificationCard>button{width:100%;margin-top:14px}.rim-v29-dialog .modalbody{display:grid;gap:10px}.rim-v29-field{display:grid;gap:6px}.rim-v29-field input,.rim-v29-field textarea,.rim-v29-field select{width:100%;padding:12px;border:1px solid var(--border,#dce5df);border-radius:12px;background:var(--surface,#f8faf8);color:inherit;font:inherit}
.rim-v29-blocked-row,.rim-v29-member-row{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 0;border-bottom:1px solid var(--border,#e4ebe6)}.rim-v29-member-info{display:grid;gap:3px}.rim-v29-member-info small{color:var(--muted,#718078)}.rim-v29-place-actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:12px}.rim-v29-place-actions button{flex:1}.rim-v29-group-manage{margin-inline-start:6px}
.rim-v29-dialog button:disabled{opacity:.55;cursor:wait}
@media(prefers-reduced-motion:no-preference){.rim-v29-dialog[open]{animation:otlaaly-dialog-in .16s ease-out}@keyframes otlaaly-dialog-in{from{opacity:0;transform:translateY(8px) scale(.99)}to{opacity:1;transform:none}}}
`;document.head.append(st)})();