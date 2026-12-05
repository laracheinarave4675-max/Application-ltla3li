/* اطلعلي v98: الصفحات — اكتشاف، صفحاتي، إنشاء صفحة، متابعة، والنشر باسم الصفحة للمالك والمشرف والمحرر. تعتمد على جداول pages وpage_members وpage_followers وسياسات RLS وقيودها الحالية. */
(function(){
'use strict';
var sb=window.rimSupabase;
var $=function(id){return document.getElementById(id)};
var root=$('pages');
if(!root||!$('pgResults'))return;
var uid=null,tab='all',seq=0,timer=null,openId=null;
var HANDLE=/^[a-z0-9][a-z0-9._-]{2,29}$/;
function toast(t){var n=$('toast');if(!n)return;n.textContent=t;n.style.display='block';clearTimeout(n._pgTimer);n._pgTimer=setTimeout(function(){n.style.display='none'},3000)}
function esc(q){return q.replace(/[\\%_]/g,function(m){return '\\'+m})}
function el(tag,cls,text){var e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e}
function view(name){
 $('pgList').hidden=name!=='list';$('pgCreate').hidden=name!=='create';$('pgDetail').hidden=name!=='detail';
 $('pgNew').hidden=name!=='list';
}
function note(host,text,label,action){
 host.replaceChildren();
 var d=el('div','empty',text);
 if(label){var b=el('button','primary',label);b.type='button';b.addEventListener('click',action);d.append(el('br'),b)}
 host.append(d);
}
async function session(){
 if(uid)return uid;
 if(!sb)return null;
 var s=await sb.auth.getSession();
 uid=s&&s.data&&s.data.session?s.data.session.user.id:null;
 return uid;
}
function needLogin(host){note(host,'سجّل الدخول لاستخدام الصفحات.','تسجيل الدخول',function(){var a=$('authOpen');if(a)a.click()})}
function pageRow(p){
 var row=el('div','rim-explore-person');row.tabIndex=0;row.setAttribute('role','button');
 var av=el('div','avatar',(p.name||'ص').slice(0,1));
 var meta=el('div','rim-explore-meta');
 meta.append(el('b','',p.name),el('small','','@'+p.handle+' · '+(p.category||'عام')+' · '+Number(p.follower_count||0).toLocaleString('ar-MR')+' متابع'));
 row.append(av,meta);
 var go=function(){openPage(p.id)};
 row.addEventListener('click',go);
 row.addEventListener('keydown',function(e){if(e.key==='Enter'||e.key===' '){e.preventDefault();go()}});
 return row;
}
async function loadList(){
 var my=++seq,host=$('pgResults'),q=$('pgSearch').value.trim();
 if(!sb){note(host,'الصفحات تحتاج اتصالاً بالخادم. أعد تحميل الصفحة.');return}
 if(!await session()){needLogin(host);return}
 if(window.rimSkeleton)window.rimSkeleton(host,3);else note(host,'جارٍ التحميل…');
 try{
  var cols='id,name,handle,category,city,follower_count',rows=[];
  if(tab==='mine'){
   var m=await sb.from('page_members').select('page_id,role').eq('user_id',uid);
   if(my!==seq)return;if(m.error)throw m.error;
   var ids=(m.data||[]).map(function(x){return x.page_id});
   if(ids.length){var r=await sb.from('pages').select(cols).in('id',ids).order('created_at',{ascending:false});if(my!==seq)return;if(r.error)throw r.error;rows=r.data||[]}
  }else{
   var query=sb.from('pages').select(cols).eq('status','published').order('follower_count',{ascending:false}).limit(30);
   if(q.charAt(0)==='@'&&q.length>1)query=query.ilike('handle',esc(q.slice(1).toLowerCase())+'%');
   else if(q)query=query.ilike('name','%'+esc(q)+'%');
   var r2=await query;if(my!==seq)return;if(r2.error)throw r2.error;rows=r2.data||[];
  }
  host.replaceChildren();
  if(!rows.length){note(host,tab==='mine'?'لا تدير أي صفحة بعد. أنشئ صفحتك الأولى.':'لا توجد صفحات مطابقة.');return}
  rows.forEach(function(p){host.append(pageRow(p))});
 }catch(e){if(my===seq)note(host,'تعذر تحميل الصفحات الآن. حاول مرة أخرى.')}
}
function safeUrl(p){
 if(p.action_type==='website'&&/^https:\/\//i.test(p.action_url||''))return p.action_url;
 if(p.action_type==='email'&&/^mailto:[^\s@]+@[^\s@]+\.[^\s@]+$/i.test(p.action_url||''))return p.action_url;
 return null;
}
async function openPage(id){
 openId=id;view('detail');
 var box=$('pgDetail');if(window.rimSkeleton)window.rimSkeleton(box,2);else note(box,'جارٍ التحميل…');
 try{
  var out=await Promise.all([
   sb.from('pages').select('id,name,handle,category,bio,city,action_type,action_label,action_url,follower_count').eq('id',id).maybeSingle(),
   sb.from('page_members').select('role').eq('page_id',id).eq('user_id',uid).maybeSingle(),
   sb.from('page_followers').select('user_id').eq('page_id',id).eq('user_id',uid).maybeSingle(),
   sb.from('posts').select('id,body,created_at').eq('page_id',id).eq('status','published').eq('visibility','public').order('created_at',{ascending:false}).limit(20)
  ]);
  if(openId!==id)return;
  if(out[0].error||!out[0].data){note(box,'تعذر العثور على هذه الصفحة.','العودة',backToList);return}
  render(box,out[0].data,out[1].data&&out[1].data.role,!!(out[2].data),out[3].data||[]);
 }catch(e){note(box,'تعذر فتح الصفحة الآن.','العودة',backToList)}
}
function when(iso){
 var s=Math.round((Date.now()-new Date(iso).getTime())/1000);
 if(!isFinite(s)||s<60)return 'قبل قليل';
 if(s<3600)return 'قبل '+Math.floor(s/60).toLocaleString('ar-MR')+' د';
 if(s<86400)return 'قبل '+Math.floor(s/3600).toLocaleString('ar-MR')+' س';
 return 'قبل '+Math.floor(s/86400).toLocaleString('ar-MR')+' يوم';
}
function render(box,p,role,following,posts){
 box.replaceChildren();
 var back=el('button','ghost','→ كل الصفحات');back.type='button';back.addEventListener('click',backToList);box.append(back);
 var head=el('div','rim-pg-head');
 head.append(el('div','avatar rim-pg-avatar',(p.name||'ص').slice(0,1)));
 var info=el('div','rim-pg-info');
 info.append(el('h3','',p.name),el('small','','@'+p.handle+' · '+(p.category||'عام')+(p.city?' · '+p.city:'')));
 head.append(info);box.append(head);
 if(p.bio)box.append(el('p','rim-pg-bio',p.bio));
 var stats=el('p','rim-pg-stats',Number(p.follower_count||0).toLocaleString('ar-MR')+' متابع');box.append(stats);
 var actions=el('div','rim-pg-actions');
 var follow=el('button',following?'ghost':'primary',following?'تتابع هذه الصفحة':'متابعة');follow.type='button';
 follow.setAttribute('aria-pressed',following?'true':'false');
 follow.addEventListener('click',async function(){
  follow.disabled=true;
  var r=following?await sb.from('page_followers').delete().eq('page_id',p.id).eq('user_id',uid):await sb.from('page_followers').insert({page_id:p.id,user_id:uid});
  if(r&&r.error){toast('تعذر تحديث المتابعة: '+r.error.message);follow.disabled=false;return}
  openPage(p.id);
 });
 actions.append(follow);
 var url=safeUrl(p);
 if(url){var a=el('a','ghost rim-pg-link',p.action_label||(p.action_type==='email'?'راسلنا':'زيارة الموقع'));a.href=url;a.rel='noopener noreferrer';if(p.action_type==='website')a.target='_blank';actions.append(a)}
 box.append(actions);
 if(role==='owner'||role==='admin'||role==='editor'){
  var comp=el('div','rim-pg-compose');
  var ta=el('textarea');ta.maxLength=2000;ta.rows=3;ta.placeholder='اكتب منشوراً باسم الصفحة...';ta.setAttribute('aria-label','منشور جديد باسم الصفحة');
  var pub=el('button','primary','نشر باسم الصفحة');pub.type='button';
  pub.addEventListener('click',async function(){
   var body=ta.value.trim();if(!body){toast('اكتب نص المنشور أولاً');return}
   pub.disabled=true;
   var r=await sb.from('posts').insert({id:(window.crypto&&crypto.randomUUID)?crypto.randomUUID():undefined,author_id:uid,page_id:p.id,body:body,visibility:'public',city:p.city||'موريتانيا'});
   pub.disabled=false;
   if(r.error){toast('تعذر النشر: '+r.error.message);return}
   toast('نُشر المنشور باسم الصفحة');openPage(p.id);
  });
  comp.append(ta,pub);box.append(comp);
 }
 var list=el('div','rim-pg-posts');
 if(!posts.length)list.append(el('div','empty','لا توجد منشورات في هذه الصفحة بعد.'));
 posts.forEach(function(x){var c=el('article','rim-explore-post');var tx=el('p','posttext',x.body||'');tx.tabIndex=0;tx.setAttribute('role','link');tx.setAttribute('aria-label','فتح المنشور');var go=function(){location.hash='#post='+x.id};tx.addEventListener('click',go);tx.addEventListener('keydown',function(e){if(e.key==='Enter')go()});c.append(el('small','rim-pg-time',when(x.created_at)),tx);list.append(c)});
 box.append(list);
}
function backToList(){openId=null;view('list');loadList()}
function openCreate(){
 ['pgName','pgHandle','pgCity','pgBio'].forEach(function(i){$(i).value=''});$('pgCategory').value='عام';$('pgStatus').textContent='';view('create');
}
async function submit(){
 var name=$('pgName').value.trim(),handle=$('pgHandle').value.trim().toLowerCase(),category=$('pgCategory').value.trim()||'عام',city=$('pgCity').value.trim(),bio=$('pgBio').value.trim(),st=$('pgStatus');
 if(name.length<2||name.length>80){st.textContent='اسم الصفحة بين حرفين و80 حرفاً.';return}
 if(!HANDLE.test(handle)){st.textContent='المعرّف: 3 إلى 30 حرفاً إنجليزياً صغيراً أو أرقاماً أو . _ - ويبدأ بحرف أو رقم.';return}
 if(category.length>48){st.textContent='التصنيف أقصر من 48 حرفاً.';return}
 if(bio.length>500){st.textContent='النبذة أقصر من 500 حرف.';return}
 if(!await session()){st.textContent='سجّل الدخول أولاً.';return}
 var b=$('pgSubmit');b.disabled=true;st.textContent='جارٍ الإنشاء…';
 var r=await sb.from('pages').insert({name:name,handle:handle,category:category,bio:bio,city:city||null,created_by:uid,status:'published'}).select('id').single();
 b.disabled=false;
 if(r.error){st.textContent=r.error.code==='23505'?'هذا المعرّف مستخدم من قبل، اختر غيره.':'تعذر إنشاء الصفحة: '+r.error.message;return}
 toast('تم إنشاء الصفحة');openPage(r.data.id);
}
$('pgNew').addEventListener('click',async function(){if(!await session()){toast('سجّل الدخول لإنشاء صفحة');return}openCreate()});
$('pgCancel').addEventListener('click',function(){view('list')});
$('pgSubmit').addEventListener('click',submit);
$('pgTabs').addEventListener('click',function(e){
 var b=e.target.closest('button[data-pg]');if(!b)return;
 tab=b.dataset.pg;
 Array.prototype.forEach.call($('pgTabs').querySelectorAll('button'),function(x){x.classList.toggle('active',x===b);x.setAttribute('aria-selected',x===b?'true':'false')});
 loadList();
});
$('pgSearch').addEventListener('input',function(){clearTimeout(timer);timer=setTimeout(loadList,350)});
document.addEventListener('click',function(e){
 if(e.target.closest('[data-tab="pages"]')){view('list');setTimeout(loadList,0)}
});
if(sb)sb.auth.onAuthStateChange(function(_e,s){uid=s&&s.user?s.user.id:null});
})();
