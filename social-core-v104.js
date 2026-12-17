(()=>{'use strict';
const sb=window.rimSupabase;if(!sb||window.__rimSocialCoreV104)return;window.__rimSocialCoreV104=true;
const $=id=>document.getElementById(id);
let user=null,profile=null,managedPages=[],activePage=null,activePageRole=null,pageOrigin='directory',pageTab='posts',activePublisherId=null;
const toast=msg=>{const n=$('toast');if(n){n.textContent=msg;n.style.display='block';clearTimeout(n._rimPagesTimer);n._rimPagesTimer=setTimeout(()=>n.style.display='none',3200)}};
const el=(tag,cls,content)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(content!==undefined)n.textContent=content;return n};
const button=(label,cls,fn)=>{const b=el('button',cls,label);b.type='button';b.addEventListener('click',fn);return b};
const dateText=v=>{try{return new Date(v).toLocaleDateString('ar-MR',{year:'numeric',month:'long',day:'numeric'})}catch{return ''}};
const roleLabel=role=>({owner:'المالك · تحكم كامل',admin:'مدير · تحكم كامل',editor:'محرر محتوى',moderator:'مشرف مجتمع'})[role]||'عضو فريق';
const isAdmin=role=>role==='owner'||role==='admin';
const canPublish=role=>['owner','admin','editor'].includes(role);
const imageUrl=path=>path?sb.storage.from('rim-avatars').getPublicUrl(path).data.publicUrl:'';
const cleanExternalUrl=value=>{const v=String(value||'').trim();if(!v)return '';try{const u=new URL(v);return u.protocol==='https:'?u.href:''}catch{return ''}};
function showScreen(id){document.querySelectorAll('.screen').forEach(x=>x.classList.toggle('active',x.id===id));document.querySelectorAll('[data-tab]').forEach(x=>x.classList.toggle('active',x.dataset.tab===id));window.scrollTo({top:0,behavior:'smooth'})}
function pageImage(node,path,fallback){node.replaceChildren();node.classList.toggle('has-image',!!path);if(path){const img=el('img','',undefined);img.src=imageUrl(path);img.alt='';img.loading='lazy';img.onerror=()=>{node.replaceChildren(el('span','',fallback||'ص'))};node.append(img)}else node.append(el('span','',fallback||'ص'))}
function setActivePublisher(pageId,save=true){
 const page=pageId?managedPages.find(x=>x.id===pageId):null;
 activePublisherId=page&&canPublish(page.role)?page.id:null;
 if(save&&user){try{localStorage.setItem('rim_active_publisher_'+user.id,activePublisherId||'profile')}catch{}}
 const val=activePublisherId||'profile';
 ['rimProfilePublisherSelect','postPublisher'].forEach(id=>{const s=$(id);if(s&&[...s.options].some(o=>o.value===val))s.value=val});
 const hint=$('rimActivePublisherHint'),postHint=$('postPublisherHint'),wrap=$('rimPostAudienceWrap');
 const activeLabel=page?.name||profile?.display_name||'حسابي الشخصي';
 if(hint)hint.textContent=page?'أنت الآن تتصفح وتدير اطلعلي باسم «'+activeLabel+'»':'تنشر وتتفاعل بصفتك الشخصية';
 if(postHint)postHint.textContent=page?'سيظهر المنشور باسم الصفحة «'+activeLabel+'»، وستكون رؤيته عامة.':'سيظهر المنشور باسم حسابك الشخصي ويمكنك تحديد جمهوره.';
 if(wrap)wrap.hidden=!!page;
 const group=$('postGroup'),groupLabel=$('postGroupLabel');
 if(page){if($('postVisibility'))$('postVisibility').value='public';if(group)group.hidden=true;if(groupLabel)groupLabel.hidden=true}
 window.rimActivePublisher={type:page?'page':'profile',pageId:page?.id||null,role:page?.role||null,label:activeLabel};
 document.dispatchEvent(new CustomEvent('rim:publisher-changed',{detail:window.rimActivePublisher}));
}
window.rimGetActivePublisher=()=>({pageId:activePublisherId||null,role:managedPages.find(x=>x.id===activePublisherId)?.role||null});
window.rimSetActivePublisher=pageId=>{setActivePublisher(pageId||null);};
function renderPublisherSelects(){
 const options=[{value:'profile',label:'👤 '+(profile?.display_name||'حسابي الشخصي')}];
 managedPages.filter(x=>canPublish(x.role)).forEach(p=>options.push({value:p.id,label:'📣 '+p.name}));
 ['rimProfilePublisherSelect','postPublisher'].forEach(id=>{const select=$(id);if(!select)return;select.replaceChildren(...options.map(x=>new Option(x.label,x.value)))});
 const preferred=activePublisherId||(()=>{try{return localStorage.getItem('rim_active_publisher_'+user.id)}catch{return null}})();
 setActivePublisher(preferred&&managedPages.some(x=>x.id===preferred&&canPublish(x.role))?preferred:null,false);
}
async function loadProfile(){
 if(!user)return;
 const {data,error}=await sb.from('profiles').select('id,display_name,city,bio,avatar_path,username').eq('id',user.id).maybeSingle();
 if(error){toast('تعذر تحميل معلومات حسابك.');return}
 profile=data||{id:user.id,display_name:'عضو اطلعلي'};
}
async function loadManagedPages(){
 const host=$('rimProfileManagedPages');if(!user)return;
 if(host)host.replaceChildren(el('div','empty','جارٍ تحميل صفحاتك...'));
 const members=await sb.from('page_members').select('page_id,role').eq('user_id',user.id).order('created_at',{ascending:true}).limit(100);
 if(members.error){if(host)host.replaceChildren(el('div','empty','تعذر تحميل صفحاتك: '+members.error.message));return}
 const rows=members.data||[];
 if(!rows.length){managedPages=[];renderPublisherSelects();if(host){host.replaceChildren();const empty=el('div','rim-managed-empty');empty.append(el('b','','ليس لديك صفحات بعد'),el('p','','أنشئ صفحة عامة من هنا، وستبقى مرتبطة بحسابك الشخصي ويمكنك التبديل إليها متى شئت.'),button('＋ أنشئ أول صفحة','primary',()=>{$('rimProfileCreatePanel').hidden=false;$('rimPageName').focus()}));host.append(empty)}return}
 const ids=rows.map(x=>x.page_id);
 const pages=await sb.from('pages').select('id,name,handle,category,bio,city,avatar_path,cover_path,created_at,website_url,contact_email,action_type,action_label,action_url,follower_count,featured_post_id').in('id',ids).order('created_at',{ascending:false});
 if(pages.error){if(host)host.replaceChildren(el('div','empty','تعذر تحميل معلومات الصفحات.'));return}
 const roleMap=new Map(rows.map(x=>[x.page_id,x.role]));
 managedPages=(pages.data||[]).map(p=>({...p,role:roleMap.get(p.id)||'member'}));
 renderPublisherSelects();renderManagedPages();await loadProfileStats();
}
function managedPageCard(p){
 const card=el('article','rim-managed-page-card');
 const avatar=el('div','rim-managed-page-avatar');pageImage(avatar,p.avatar_path,p.name.slice(0,1));
 const info=el('div','rim-managed-page-info');info.append(el('b','',p.name),el('small','','@'+p.handle+' · '+roleLabel(p.role)));
 const actions=el('div','rim-managed-page-actions');
 actions.append(button('عرض الصفحة','ghost',()=>openPage(p.id,'profile')));
 if(isAdmin(p.role))actions.append(button(activePublisherId===p.id?'✓ الهوية النشطة':'التبديل إلى الصفحة','primary',()=>{setActivePublisher(p.id);openPage(p.id,'profile')}));
 else if(canPublish(p.role))actions.append(button('النشر باسم الصفحة','primary',()=>{setActivePublisher(p.id);toast('أصبحت الصفحة هي هوية النشر النشطة. افتح إنشاء منشور للنشر باسمها.')}));
 card.append(avatar,info,actions);return card;
}
function renderManagedPages(){
 const host=$('rimProfileManagedPages');if(!host)return;host.replaceChildren();
 if(!managedPages.length){host.append(el('div','rim-managed-empty','لا توجد صفحات ضمن صلاحيات حسابك حتى الآن.'));return}
 managedPages.forEach(p=>host.append(managedPageCard(p)));
}
async function loadProfileStats(){
 if(!user)return;
 const [posts,following]=await Promise.all([
  sb.from('posts').select('id',{count:'exact',head:true}).eq('author_id',user.id).is('page_id',null).is('group_id',null),
  sb.from('page_followers').select('page_id',{count:'exact',head:true}).eq('user_id',user.id)
 ]);
 const pageCount=managedPages.length;
 for(const [id,value] of [['rimProfilePostCount',posts.count],['rimProfilePageCount',pageCount],['rimProfilePageFollowing',following.count]]){
  if($(id))$(id).textContent=Number.isFinite(value)?value.toLocaleString('ar-MR'):'—';
 }
}
function setPageListTab(){
 document.querySelectorAll('#rimPageTabs button').forEach(b=>b.classList.toggle('active',b.dataset.pageList===activeList));
}
let activeList='discover';
function pageCard(p){
 const card=el('article','rim-page-card'),cover=el('div','rim-page-card-cover');
 if(p.cover_path){cover.style.backgroundImage='linear-gradient(0deg,#10261b66,#10261b00),url("'+imageUrl(p.cover_path)+'")';cover.classList.add('has-cover')}
 const avatar=el('div','rim-page-avatar');pageImage(avatar,p.avatar_path,p.name.slice(0,1));cover.append(avatar);
 const body=el('div','rim-page-card-body');
 body.append(el('h3','',p.name),el('div','rim-page-handle','@'+p.handle),el('p','',p.bio||p.category+' · صفحة عامة'),el('small','rim-page-card-meta',[p.category,p.city,(p.follower_count||0)+' متابع'].filter(Boolean).join(' · ')),button('عرض الصفحة','ghost',()=>openPage(p.id,'directory')));
 card.append(cover,body);return card;
}
async function loadPages(){
 const host=$('rimPageGrid');if(!host||!user)return;host.replaceChildren(el('div','empty','جارٍ تحميل الصفحات...'));
 let pageIds=null;
 if(activeList==='following'){
  const relation=await sb.from('page_followers').select('page_id').eq('user_id',user.id).limit(500);
  if(relation.error){host.replaceChildren(el('div','empty','تعذر تحميل الصفحات التي تتابعها: '+relation.error.message));return}
  pageIds=[...new Set((relation.data||[]).map(x=>x.page_id))];
  if(!pageIds.length){host.replaceChildren(el('div','empty','لم تتابع أي صفحة بعد. اكتشف الصفحات العامة وابدأ المتابعة.'));return}
 }
 let query=sb.from('pages').select('id,name,handle,category,bio,city,avatar_path,cover_path,created_at,follower_count').eq('status','published').order('follower_count',{ascending:false}).order('created_at',{ascending:false}).limit(100);
 if(pageIds)query=query.in('id',pageIds);
 const {data,error}=await query;if(error){host.replaceChildren(el('div','empty','تعذر تحميل الصفحات: '+error.message));return}
 const term=($('rimPageSearch')?.value||'').trim().toLowerCase();
 const rows=(data||[]).filter(p=>[p.name,p.handle,p.category,p.bio,p.city].filter(Boolean).join(' ').toLowerCase().includes(term));
 host.replaceChildren();if(!rows.length){host.append(el('div','empty',activeList==='following'?'لا توجد صفحات تتابعها مطابقة للبحث.':'لا توجد صفحات مطابقة لبحثك.'));return}
 rows.forEach(p=>host.append(pageCard(p)));
}
function addPageActionLinks(host,p){
 if(p.website_url){const a=el('a','rim-page-action-link','زيارة الموقع');a.href=p.website_url;a.target='_blank';a.rel='noopener noreferrer';host.append(a)}
 if(p.contact_email){const a=el('a','rim-page-action-link','البريد الإلكتروني');a.href='mailto:'+p.contact_email;host.append(a)}
 if(p.action_type==='website'&&cleanExternalUrl(p.action_url)){const a=el('a','primary rim-page-cta',p.action_label||'اعرف المزيد');a.href=cleanExternalUrl(p.action_url);a.target='_blank';a.rel='noopener noreferrer';host.append(a)}
 else if(p.action_type==='email'&&String(p.action_url||'').startsWith('mailto:')){const a=el('a','primary rim-page-cta',p.action_label||'راسل الصفحة');a.href=p.action_url;host.append(a)}
}
function buildPageSettings(p){
 const panel=el('section','panel rim-page-tool-panel');panel.append(el('h3','','معلومات الصفحة وإعداداتها'),el('p','filehint','هذه المعلومات عامة. لا تضف رقم هاتف شخصيًا أو عنوانًا منزليًا.'));
 const form=el('form','rim-page-form-grid');
 const fields=[
  ['name','اسم الصفحة',p.name,80,'text'],
  ['handle','اسم المستخدم',p.handle,30,'text'],
  ['category','التصنيف',p.category,48,'text'],
  ['city','المدينة',p.city||'',60,'text'],
  ['bio','نبذة الصفحة',p.bio||'',500,'textarea'],
  ['website_url','الموقع الإلكتروني',p.website_url||'',240,'url'],
  ['contact_email','بريد التواصل العام',p.contact_email||'',180,'email'],
  ['action_label','نص زر الإجراء',p.action_label||'',40,'text'],
  ['action_url','رابط زر الإجراء',p.action_url||'',300,'text']
 ];
 const inputs={};
 fields.forEach(([key,label,value,max,type])=>{
  const lab=el('label','',label);lab.htmlFor='rimEditPage_'+key;
  const input=type==='textarea'?el('textarea',''):el('input','');
  input.id='rimEditPage_'+key;input.name=key;input.maxLength=max;input.value=value||'';
  if(type==='textarea')input.rows=3;else input.type=type;
  inputs[key]=input;form.append(lab,input);
 });
 const actionLab=el('label','','زر الصفحة الرئيسي');const action=el('select','');action.id='rimEditPage_action_type';[['none','بدون زر'],['website','زيارة موقع'],['email','إرسال بريد']].forEach(([v,l])=>action.add(new Option(l,v)));action.value=p.action_type||'none';
 const save=button('حفظ التغييرات','primary',async()=>{
  const name=inputs.name.value.trim(),handle=inputs.handle.value.trim().toLowerCase().replace(/^@/,''),website=inputs.website_url.value.trim(),email=inputs.contact_email.value.trim(),actionType=action.value;
  if(name.length<2)return toast('اسم الصفحة قصير جدًا.');
  if(!/^[a-z0-9][a-z0-9._-]{2,29}$/.test(handle))return toast('اسم المستخدم يجب أن يتكون من 3 إلى 30 حرفًا أو رقمًا أو . _ -');
  if(website&&!cleanExternalUrl(website))return toast('الموقع الإلكتروني يجب أن يبدأ بـ https://');
  if(email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return toast('اكتب بريدًا إلكترونيًا صحيحًا.');
  const actionUrl=inputs.action_url.value.trim();
  if(actionType==='website'&&!cleanExternalUrl(actionUrl))return toast('أدخل رابطًا يبدأ بـ https:// للزر الرئيسي.');
  if(actionType==='email'&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(actionUrl.replace(/^mailto:/i,'')))return toast('أدخل بريدًا صحيحًا لزر الصفحة.');
  const payload={name,handle,category:inputs.category.value.trim()||'عام',city:inputs.city.value.trim()||null,bio:inputs.bio.value.trim(),website_url:website||null,contact_email:email||null,action_type:actionType,action_label:inputs.action_label.value.trim()||null,action_url:actionType==='none'?null:actionType==='email'?(actionUrl.startsWith('mailto:')?actionUrl:'mailto:'+actionUrl):actionUrl,updated_at:new Date().toISOString()};
  save.disabled=true;const result=await sb.from('pages').update(payload).eq('id',p.id);save.disabled=false;
  if(result.error){toast(result.error.code==='23505'?'اسم المستخدم مستخدم من قبل.':'تعذر حفظ الصفحة: '+result.error.message);return}
  toast('تم تحديث بيانات الصفحة.');await openPage(p.id,pageOrigin);
 });
 form.append(actionLab,action,save);panel.append(form);return panel;
}
async function uploadPageImage(p,kind,file){
 if(!isAdmin(activePageRole))return toast('تغيير صورة الصفحة متاح للمالك والمدير فقط.');
 if(!file)return;
 if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>8*1024*1024)return toast('اختر صورة JPG أو PNG أو WebP لا تتجاوز 8 ميغابايت.');
 const oldPath=kind==='avatar'?p.avatar_path:p.cover_path,buttonId=kind==='avatar'?'rimPageChangeAvatar':'rimPageChangeCover',control=$(buttonId);if(control)control.disabled=true;
 let path=null;
 try{
  const prepared=await window.rimPrepareImage(file,{maxDimension:kind==='avatar'?720:1800,maxBytes:kind==='avatar'?550*1024:1200*1024});
  const ext=prepared.type==='image/png'?'png':prepared.type==='image/webp'?'webp':'jpg';
  path='pages/'+p.id+'/'+kind+'/'+crypto.randomUUID()+'.'+ext;
  const result=await sb.storage.from('rim-avatars').upload(path,prepared,{upsert:false,contentType:prepared.type,cacheControl:'3600'});
  if(result.error)throw result.error;
  const saved=await sb.from('pages').update(kind==='avatar'?{avatar_path:path}:{cover_path:path}).eq('id',p.id);
  if(saved.error){await sb.storage.from('rim-avatars').remove([path]);throw saved.error}
  if(oldPath&&oldPath.startsWith('pages/'+p.id+'/'))await sb.storage.from('rim-avatars').remove([oldPath]);
  toast(kind==='avatar'?'تم تحديث شعار الصفحة.':'تم تحديث غلاف الصفحة.');
  await openPage(p.id,pageOrigin);
 }catch(error){toast('تعذر تحديث الصورة: '+(error.message||'حاول مرة أخرى'))}
 finally{if(control)control.disabled=false}
}
async function buildPageTeam(p,role){
 const panel=el('section','panel rim-page-tool-panel');panel.append(el('h3','','فريق إدارة الصفحة'),el('p','filehint','لا تشارك كلمة مرور حسابك. أضف الأشخاص باسم المستخدم وحدد الدور الذي يحتاجونه فقط.'));
 const isOwner=role==='owner',canInvite=isAdmin(role);
 const roster=el('div','rim-page-team-list');roster.id='rimPageTeamRoster';panel.append(roster);
 const members=await sb.from('page_members').select('user_id,role,created_at').eq('page_id',p.id).order('created_at',{ascending:true});
 if(members.error){roster.append(el('div','empty','تعذر تحميل فريق الصفحة.'));return panel}
 const ids=(members.data||[]).map(m=>m.user_id);
 const profiles=ids.length?await sb.from('profiles').select('id,display_name,username,avatar_path').in('id',ids):{data:[],error:null};
 const profileMap=new Map((profiles.data||[]).map(x=>[x.id,x]));
 for(const member of (members.data||[])){
  const person=profileMap.get(member.user_id)||{display_name:'عضو اطلعلي',username:''};
  const row=el('div','rim-page-team-row'),identity=el('div','rim-page-team-person');const avatar=el('div','rim-page-team-avatar');pageImage(avatar,person.avatar_path,person.display_name?.slice(0,1)||'ع');
  identity.append(avatar,el('span','',person.display_name||'عضو اطلعلي'),el('small','','@'+(person.username||'عضو')));
  row.append(identity,el('span','rim-page-role-chip',roleLabel(member.role)));
  if(isOwner&&member.role!=='owner'){
   const editRole=el('select','rim-page-role-select');
   [['admin','مدير · تحكم كامل'],['editor','محرر محتوى'],['moderator','مشرف مجتمع']].forEach(([v,l])=>editRole.add(new Option(l,v)));
   editRole.value=member.role;
   const saveRole=button('حفظ الدور','ghost',async()=>{saveRole.disabled=true;const result=await sb.from('page_members').update({role:editRole.value}).eq('page_id',p.id).eq('user_id',member.user_id);saveRole.disabled=false;if(result.error){toast('تعذر تغيير دور العضو: '+result.error.message);return}toast('تم تحديث دور عضو الفريق.');const refreshed=await buildPageTeam(p,role);panel.replaceWith(refreshed)});
   row.append(editRole,saveRole);
  }
  const mayRemove=(isOwner&&member.role!=='owner')||(role==='admin'&&['editor','moderator'].includes(member.role));
  if(mayRemove){
   const remove=button('إزالة','ghost',async()=>{if(!confirm('إزالة هذا العضو من فريق الصفحة؟'))return;const result=await sb.from('page_members').delete().eq('page_id',p.id).eq('user_id',member.user_id);if(result.error){toast('تعذر إزالة العضو: '+result.error.message);return}toast('تم تحديث فريق الصفحة.');const refreshed=await buildPageTeam(p,role);panel.replaceWith(refreshed)});
   row.append(remove);
  }
  roster.append(row);
 }
 if(!canInvite){panel.append(el('small','filehint','يمكن للمحررين والمشرفين رؤية صلاحياتهم، وإدارة المحتوى أو المجتمع بحسب دورهم.'));return panel}
 const invite=el('div','rim-page-invite');invite.append(el('b','','إضافة عضو للفريق'));
 const search=el('input','');search.type='search';search.maxLength=32;search.placeholder='ابحث باسم المستخدم';
 const roleSelect=el('select','');[['editor','محرر محتوى'],['moderator','مشرف مجتمع'],...(isOwner?[['admin','مدير · تحكم كامل']]:[])].forEach(([v,l])=>roleSelect.add(new Option(l,v)));
 const results=el('div','rim-page-user-results');
 const searchButton=button('بحث','ghost',async()=>{const term=search.value.trim().replace(/^@/,'');if(term.length<2){results.replaceChildren(el('small','filehint','اكتب حرفين على الأقل.'));return}searchButton.disabled=true;const found=await sb.from('profiles').select('id,display_name,username').ilike('username',term+'%').neq('id',user.id).limit(8);searchButton.disabled=false;results.replaceChildren();if(found.error){results.append(el('small','filehint','تعذر البحث عن الحسابات.'));return}if(!(found.data||[]).length){results.append(el('small','filehint','لم نعثر على اسم مستخدم مطابق.'));return}found.data.forEach(person=>{const existing=(members.data||[]).some(x=>x.user_id===person.id);const item=el('div','rim-page-user-result');item.append(el('span','',person.display_name+' · @'+person.username));const add=button(existing?'عضو بالفعل':'إضافة','primary',async()=>{if(existing)return;add.disabled=true;const res=await sb.from('page_members').insert({page_id:p.id,user_id:person.id,role:roleSelect.value});add.disabled=false;if(res.error){toast('تعذر إضافة العضو: '+res.error.message);return}toast('تمت إضافة العضو إلى فريق الصفحة.');const refreshed=await buildPageTeam(p,role);panel.replaceWith(refreshed)});item.append(add);results.append(item)})});
 invite.append(search,roleSelect,searchButton,results);panel.append(invite);return panel;
}
async function buildPageInsights(p){
 const panel=el('section','panel rim-page-tool-panel');panel.append(el('h3','','إحصاءات الصفحة'),el('p','filehint','ملخص مبسط لأداء الصفحة ومنشوراتها.'));
 const posts=await sb.from('posts').select('id',{count:'exact'}).eq('page_id',p.id).eq('status','published').limit(300);
 const ids=(posts.data||[]).map(x=>x.id);
 const [likes,comments]=ids.length?await Promise.all([
  sb.from('post_likes').select('post_id',{count:'exact',head:true}).in('post_id',ids),
  sb.from('comments').select('id',{count:'exact',head:true}).in('post_id',ids)
 ]):[{count:0,error:null},{count:0,error:null}];
 const grid=el('div','rim-page-insight-grid');
 [[p.follower_count||0,'متابعون'],[posts.count||0,'منشورات'],[likes.count||0,'إعجابات'],[comments.count||0,'تعليقات']].forEach(([v,l])=>{const box=el('div','rim-page-insight');box.append(el('b','',Number(v).toLocaleString('ar-MR')),el('small','',l));grid.append(box)});
 panel.append(grid);return panel;
}
async function pagePostCard(p,page,role){
 const card=el('article','rim-page-post');if(p.id===page.featured_post_id){const pin=el('div','rim-page-pinned-label','📌 منشور مثبت');card.append(pin)}
 card.append(el('div','rim-page-post-meta',page.name+' · '+dateText(p.created_at)));
 if(p.body)card.append(el('p','',p.body));
 for(const media of (p.post_media||[])){
  if(media.media_type==='image'){const img=el('img','rim-page-post-image');img.alt='صورة منشور';img.loading='lazy';window.rimSetPostMedia?.(img,media.media_path);card.append(img)}
  else if(media.media_type==='video'){const video=el('video','rim-page-post-video');video.controls=true;video.playsInline=true;video.preload='metadata';const signed=await sb.storage.from('rim-posts').createSignedUrl(media.media_path,3600);if(signed.data?.signedUrl)video.src=signed.data.signedUrl;card.append(video)}
 }
 const likes=p.post_likes||[],comments=p.comments||[],reposts=p.post_reposts||[],actorPageId=window.rimGetActivePublisher?.().pageId||null,liked=likes.some(x=>x.user_id===user.id&&(x.actor_page_id||null)===(actorPageId||null)),reposted=reposts.some(x=>x.user_id===user.id&&(x.actor_page_id||null)===(actorPageId||null));
 const counts=el('div','rim-page-post-stats');counts.append(el('span','',likes.length.toLocaleString('ar-MR')+' إعجاب'),el('span','',comments.length.toLocaleString('ar-MR')+' تعليق'),el('span','',reposts.length.toLocaleString('ar-MR')+' إعادة نشر'));card.append(counts);
 const actions=el('div','rim-page-post-actions');
 const likeBtn=button(liked?'♥ أعجبك':'♡ إعجاب','ghost',async()=>{likeBtn.disabled=true;let q=sb.from('post_likes').delete().eq('post_id',p.id).eq('user_id',user.id);if(actorPageId)q=q.eq('actor_page_id',actorPageId);else q=q.is('actor_page_id',null);const result=liked?await q:await sb.from('post_likes').insert({post_id:p.id,user_id:user.id,actor_page_id:actorPageId});likeBtn.disabled=false;if(result.error){toast('تعذر تسجيل الإعجاب.');return}loadPagePosts(page.id)});actions.append(likeBtn);
 actions.append(button('◯ تعليق','ghost',()=>{if(window.rimOpenPostComments)window.rimOpenPostComments(p.id);else toast('افتح المنشور من الموجز لعرض التعليقات.')}));
 actions.append(button(reposted?'↻ أعدت النشر':'↻ إعادة نشر','ghost',async()=>{let q=sb.from('post_reposts').delete().eq('post_id',p.id).eq('user_id',user.id);if(actorPageId)q=q.eq('actor_page_id',actorPageId);else q=q.is('actor_page_id',null);const result=reposted?await q:await sb.from('post_reposts').insert({post_id:p.id,user_id:user.id,actor_page_id:actorPageId});if(result.error){toast('تعذر تحديث إعادة النشر.');return}loadPagePosts(page.id)}));
 actions.append(button('↗ مشاركة','ghost',async()=>{const data={text:'من صفحة '+page.name+': '+(p.body||'')};try{if(navigator.share)await navigator.share(data);else{await navigator.clipboard.writeText(data.text);toast('تم نسخ نص المنشور')}}catch{}}));
 if(role){actions.append(button(p.id===page.featured_post_id?'إلغاء التثبيت':'📌 تثبيت','ghost',async()=>{const result=await sb.from('pages').update({featured_post_id:p.id===page.featured_post_id?null:p.id}).eq('id',page.id);if(result.error){toast('التثبيت متاح لمالك الصفحة أو مديرها.');return}toast(p.id===page.featured_post_id?'تم إلغاء التثبيت.':'تم تثبيت المنشور أعلى الصفحة.');openPage(page.id,pageOrigin)}))}
 if(canPublish(role)){actions.append(button('إخفاء المنشور','ghost',async()=>{if(!confirm('إخفاء هذا المنشور من الصفحة؟'))return;const result=await sb.from('posts').update({status:'hidden'}).eq('id',p.id);if(result.error){toast('تعذر إخفاء المنشور.');return}toast('تم إخفاء المنشور.');loadPagePosts(page.id)}))}
 card.append(actions);return card;
}
async function loadPagePosts(id,filter='all'){
 const host=$('rimPagePosts');if(!host)return;host.replaceChildren(el('div','empty','جارٍ تحميل منشورات الصفحة...'));
 let query=sb.from('posts').select('id,body,created_at,post_media(media_path,media_type,position),post_likes(user_id,actor_page_id),comments(id,actor_page_id),post_reposts(user_id,actor_page_id)').eq('page_id',id).eq('status','published').order('created_at',{ascending:false}).limit(60);
 const {data,error}=await query;if(error){host.replaceChildren(el('div','empty','تعذر تحميل منشورات الصفحة: '+error.message));return}
 let rows=data||[];if(filter==='photos')rows=rows.filter(p=>(p.post_media||[]).some(m=>m.media_type==='image'||m.media_type==='video'));
 rows.sort((a,b)=>(b.id===activePage?.featured_post_id)-(a.id===activePage?.featured_post_id));
 host.replaceChildren();if(!rows.length){host.append(el('div','empty',filter==='photos'?'لا توجد صور أو فيديوهات منشورة بعد.':'لم تنشر الصفحة شيئاً بعد.'));return}
 for(const post of rows)host.append(await pagePostCard(post,activePage,activePageRole));
}
function pageAboutView(p){
 const panel=el('section','panel rim-page-about');panel.append(el('h3','','حول الصفحة'),el('p','',p.bio||'لم تضف الصفحة نبذة تعريفية بعد.'));
 const items=[['التصنيف',p.category],['المدينة',p.city],['اسم المستخدم','@'+p.handle],['تاريخ الإنشاء',dateText(p.created_at)],['الموقع الإلكتروني',p.website_url],['البريد العام',p.contact_email]].filter(x=>x[1]);
 items.forEach(([k,v])=>{const row=el('div','rim-page-about-row');row.append(el('small','',k),el('b','',v));panel.append(row)});
 const transparency=el('small','filehint','صفحة عامة على اطلعلي · لا تعرض هذه الصفحة الحساب الشخصي لمن يديرها.');panel.append(transparency);return panel;
}
async function openPage(id,origin='directory'){
 if(!user)return toast('سجّل الدخول لعرض الصفحات.');
 pageOrigin=origin;const host=$('rimPageDetail'),directory=$('rimPageDirectory');
 const result=await sb.from('pages').select('id,name,handle,category,bio,city,avatar_path,cover_path,status,created_at,website_url,contact_email,action_type,action_label,action_url,follower_count,featured_post_id').eq('id',id).single();
 if(result.error||!result.data){toast('تعذر العثور على الصفحة.');return}
 const page=result.data;activePage=page;
 const membership=await sb.from('page_members').select('role').eq('page_id',id).eq('user_id',user.id).maybeSingle();
 activePageRole=membership.data?.role||null;
 directory.hidden=true;host.hidden=false;host.replaceChildren();
 const top=el('div','rim-page-detail-head');
 const back=button(origin==='profile'?'← العودة إلى ملفي الشخصي':'← العودة إلى استكشاف الصفحات','ghost',()=>{host.hidden=true;directory.hidden=false;activePage=null;activePageRole=null;if(origin==='profile'){showScreen('profile');loadManagedPages()}else{showScreen('pages');loadPages()}});
 const cover=el('div','rim-page-detail-cover');if(page.cover_path)cover.style.backgroundImage='linear-gradient(0deg,#10261b66,#10261b00),url("'+imageUrl(page.cover_path)+'")';
 const identity=el('div','rim-page-detail-identity'),avatar=el('div','rim-page-avatar rim-page-detail-avatar');pageImage(avatar,page.avatar_path,page.name.slice(0,1));
 const info=el('div','rim-page-detail-info');info.append(el('h2','',page.name),el('div','rim-page-handle','@'+page.handle),el('small','rim-page-card-meta',[page.category,page.city].filter(Boolean).join(' · ')));
 identity.append(avatar,info);
 const bio=el('p','rim-page-detail-bio',page.bio||'صفحة عامة على اطلعلي');
 const follow=await sb.from('page_followers').select('page_id').eq('page_id',id).eq('user_id',user.id).maybeSingle();let following=!!follow.data;
 const followBtn=button(following?'✓ تتابع الصفحة':'＋ متابعة الصفحة','primary',async()=>{followBtn.disabled=true;const r=following?await sb.from('page_followers').delete().eq('page_id',id).eq('user_id',user.id):await sb.from('page_followers').insert({page_id:id,user_id:user.id});followBtn.disabled=false;if(r.error){toast('تعذر تحديث المتابعة: '+r.error.message);return}following=!following;followBtn.textContent=following?'✓ تتابع الصفحة':'＋ متابعة الصفحة';const refreshed=await sb.from('pages').select('follower_count').eq('id',id).single();if(refreshed.data){page.follower_count=refreshed.data.follower_count;followerCount.textContent=(page.follower_count||0).toLocaleString('ar-MR')+' متابع'}loadProfileStats()});
 const followerCount=el('span','rim-page-followers-count',(page.follower_count||0).toLocaleString('ar-MR')+' متابع');
 const actions=el('div','rim-page-detail-actions');actions.append(followBtn,followerCount);
 if(canPublish(activePageRole))actions.append(button(activePublisherId===id?'✓ هوية النشر النشطة':'النشر باسم الصفحة','primary',()=>{setActivePublisher(id);toast('ستُنشر مشاركاتك الجديدة باسم الصفحة.')})); 
 if(isAdmin(activePageRole))actions.append(el('span','rim-page-admin-tag','أنت من إدارة الصفحة'));
 const publicActions=el('div','rim-page-public-actions');addPageActionLinks(publicActions,page);actions.append(publicActions);
 top.append(back,cover,identity,bio,actions);
 if(isAdmin(activePageRole)){
  const imageActions=el('div','rim-page-image-actions');
  const avatarInput=el('input','');avatarInput.type='file';avatarInput.accept='image/jpeg,image/png,image/webp';avatarInput.hidden=true;avatarInput.id='rimPageAvatarFile';avatarInput.addEventListener('change',()=>uploadPageImage(page,'avatar',avatarInput.files?.[0]));
  const coverInput=el('input','');coverInput.type='file';coverInput.accept='image/jpeg,image/png,image/webp';coverInput.hidden=true;coverInput.id='rimPageCoverFile';coverInput.addEventListener('change',()=>uploadPageImage(page,'cover',coverInput.files?.[0]));
  imageActions.append(button('تغيير الشعار','ghost',()=>avatarInput.click()),button('تغيير الغلاف','ghost',()=>coverInput.click()),avatarInput,coverInput);top.append(imageActions);
 }
 const timeline=el('div','rim-page-timeline');
 if(canPublish(activePageRole)){
  const composer=el('div','panel rim-page-composer');
  composer.append(el('b','','النشر باسم '+page.name),el('p','filehint','يمكنك إضافة نص وصور وفيديو من محرر المنشورات نفسه.'));
  composer.append(button('＋ إنشاء منشور للصفحة','primary',()=>{
   setActivePublisher(page.id);
   const open=$('openPost');
   if(open)open.click();else toast('افتح زر إنشاء منشور من شريط التطبيق.');
  }));
  timeline.append(composer);
 }
 const tabs=el('div','rim-page-content-tabs');
 [['posts','المنشورات'],['photos','الصور والفيديو'],['about','حول الصفحة']].forEach(([v,l])=>{tabs.append(button(l,pageTab===v?'active':'',()=>{pageTab=v;renderPageTab(page) }))});
 const toolHost=el('div','rim-page-tool-host');toolHost.id='rimPageToolHost';
 if(isAdmin(activePageRole)){
  const tools=el('div','rim-page-management-actions');tools.append(el('b','','إدارة الصفحة'));
  tools.append(button('إعدادات الصفحة','ghost',async()=>{toolHost.replaceChildren(buildPageSettings(page));scrollTool()}),
   button('فريق الإدارة','ghost',async()=>{toolHost.replaceChildren(await buildPageTeam(page,activePageRole));scrollTool()}),
   button('الإحصاءات','ghost',async()=>{toolHost.replaceChildren(await buildPageInsights(page));scrollTool()}));
  timeline.append(tools);
 }else if(activePageRole==='editor'||activePageRole==='moderator'){
  timeline.append(el('div','rim-page-role-hint',roleLabel(activePageRole)));
 }
 const tabHost=el('div','rim-page-content-host');tabHost.id='rimPageContentHost';
 timeline.append(tabs,toolHost,tabHost);
 host.append(top,timeline);showScreen('pages');renderPageTab(page);
 if(origin==='profile'&&canPublish(activePageRole))setActivePublisher(id);
}
function scrollTool(){requestAnimationFrame(()=> $('rimPageToolHost')?.scrollIntoView({behavior:'smooth',block:'nearest'}))}
async function renderPageTab(p){
 const host=$('rimPageContentHost');if(!host)return;host.replaceChildren();
 if(pageTab==='about'){host.append(pageAboutView(p));return}
 const posts=el('div','rim-page-posts');posts.id='rimPagePosts';host.append(posts);
 await loadPagePosts(p.id,pageTab==='photos'?'photos':'all');
}
async function createPage(e){
 e.preventDefault();if(!user)return toast('سجّل الدخول أولاً لإنشاء صفحة.');
 const name=$('rimPageName').value.trim(),handle=$('rimPageHandle').value.trim().toLowerCase().replace(/^@/,''),category=$('rimPageCategory').value,city=$('rimPageCity').value.trim(),bio=$('rimPageBio').value.trim(),website=$('rimPageWebsite').value.trim(),email=$('rimPageEmail').value.trim();
 if(name.length<2)return toast('اكتب اسمًا واضحًا للصفحة.');
 if(!/^[a-z0-9][a-z0-9._-]{2,29}$/.test(handle))return toast('اسم المستخدم يجب أن يكون من 3 إلى 30 حرفًا أو رقمًا أو . _ -');
 if(website&&!cleanExternalUrl(website))return toast('الموقع الإلكتروني يجب أن يبدأ بـ https://');
 if(email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return toast('اكتب بريدًا إلكترونيًا صحيحًا.');
 const submit=$('rimPageCreateSubmit'),status=$('rimPageCreateStatus');submit.disabled=true;status.textContent='جارٍ إنشاء الصفحة...';
 const actionType=website?'website':email?'email':'none',actionUrl=website||(email?'mailto:'+email:null),actionLabel=website?'زيارة الموقع':email?'راسلنا':null;
 const result=await sb.from('pages').insert({name,handle,category,city:city||null,bio,website_url:website||null,contact_email:email||null,action_type:actionType,action_label:actionLabel,action_url:actionUrl,created_by:user.id,status:'published'}).select('id').single();
 submit.disabled=false;status.textContent='';
 if(result.error){toast(result.error.code==='23505'?'اسم المستخدم مستخدم من قبل. اختر اسمًا آخر.':'تعذر إنشاء الصفحة: '+result.error.message);return}
 $('rimPageCreateForm').reset();$('rimProfileCreatePanel').hidden=true;await loadManagedPages();toast('تم إنشاء الصفحة وربطها بحسابك الشخصي.');openPage(result.data.id,'profile');
}
async function loadComposerGroups(){
 const select=$('postGroup');if(!select||!user)return;select.replaceChildren(new Option('اختر مجموعة',''));
 const {data,error}=await sb.from('group_members').select('group_id,groups!group_members_group_id_fkey(name)').eq('user_id',user.id).limit(100);
 if(error){toast('تعذر تحميل مجموعاتك: '+error.message);return}
 (data||[]).forEach(r=>{if(r.groups?.name)select.add(new Option(r.groups.name,r.group_id))});
 const audience=$('postVisibility'),sync=()=>{const show=audience?.value==='group'&&!activePublisherId;select.hidden=!show;if($('postGroupLabel'))$('postGroupLabel').hidden=!show};
 if(audience&&!audience.dataset.rimGroupAudienceBound){audience.addEventListener('change',sync);audience.dataset.rimGroupAudienceBound='1'}
 if(!document.documentElement.dataset.rimGroupPublisherBound){document.addEventListener('rim:publisher-changed',sync);document.documentElement.dataset.rimGroupPublisherBound='1'}
 sync();
}
function showProfile(){showScreen('profile');loadManagedPages()}
$('rimProfileCreatePageToggle')?.addEventListener('click',()=>{if(!user){document.getElementById('authOpen')?.click();return}$('rimProfileCreatePanel').hidden=!$('rimProfileCreatePanel').hidden;if(!$('rimProfileCreatePanel').hidden)$('rimPageName').focus()});
$('rimPageCreateCancel')?.addEventListener('click',()=>$('rimProfileCreatePanel').hidden=true);
$('rimPageCreateForm')?.addEventListener('submit',createPage);
$('rimPageHandle')?.addEventListener('input',e=>e.target.value=e.target.value.toLowerCase().replace(/[^a-z0-9._-]/g,''));
$('rimPageSearch')?.addEventListener('input',loadPages);
$('rimPageTabs')?.querySelectorAll('button').forEach(b=>b.addEventListener('click',()=>{activeList=b.dataset.pageList;setPageListTab();$('rimPageDetail').hidden=true;$('rimPageDirectory').hidden=false;loadPages()}));
$('rimGoToMyPages')?.addEventListener('click',showProfile);
$('rimProfilePublisherSelect')?.addEventListener('change',e=>setActivePublisher(e.target.value==='profile'?null:e.target.value));
$('postPublisher')?.addEventListener('change',e=>setActivePublisher(e.target.value==='profile'?null:e.target.value));
document.addEventListener('click',e=>{
 const tab=e.target.closest('[data-tab]')?.dataset.tab;
 if(tab==='pages'){showScreen('pages');loadPages()}
 if(tab==='profile')showProfile();
 const pageId=e.target.closest('[data-rim-page-id]')?.dataset.rimPageId;
 if(pageId){e.preventDefault();openPage(pageId,'directory')}
});
sb.auth.onAuthStateChange((_event,session)=>setTimeout(async()=>{const previous=user?.id;user=session?.user||null;if(user){await loadProfile();await loadManagedPages();await loadComposerGroups()}else{profile=null;managedPages=[];activePublisherId=null;window.rimActivePublisher={type:'profile',pageId:null};$('rimPageGrid')?.replaceChildren(el('div','empty','سجّل الدخول لاكتشاف الصفحات ومتابعتها.'));$('rimProfileManagedPages')?.replaceChildren(el('div','empty','سجّل الدخول لعرض صفحاتك وإدارتها.'));if($('rimPageDetail'))$('rimPageDetail').hidden=true;if($('rimPageDirectory'))$('rimPageDirectory').hidden=false;if($('postPublisher'))$('postPublisher').replaceChildren(new Option('حسابي الشخصي','profile'))}},0));
sb.auth.getSession().then(async({data})=>{user=data?.session?.user||null;if(user){await loadProfile();await loadManagedPages();await loadComposerGroups()}else{$('rimPageGrid')?.replaceChildren(el('div','empty','سجّل الدخول لاكتشاف الصفحات ومتابعتها.'));$('rimProfileManagedPages')?.replaceChildren(el('div','empty','سجّل الدخول لعرض صفحاتك وإدارتها.'))}});
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&user){if($('pages')?.classList.contains('active'))loadPages();if($('profile')?.classList.contains('active'))loadManagedPages()}});
window.rimSocialPagesRefresh=loadPages;window.rimSocialManagedPagesRefresh=loadManagedPages;
window.addEventListener('rim:refresh-feed',()=>{if(activePage&&$('rimPageDetail')&&!$('rimPageDetail').hidden)void loadPagePosts(activePage.id)});
window.addEventListener('rim:publisher-changed',()=>{if(activePage&&$('rimPageDetail')&&!$('rimPageDetail').hidden)void loadPagePosts(activePage.id)});
})();