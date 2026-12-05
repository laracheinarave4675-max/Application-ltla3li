/* اطلعلي v97: شاشة الاستكشاف — بحث في المنشورات العامة وفي الأشخاص القابلين للظهور. القراءة فقط وبسياسات RLS الحالية. */
(function(){
'use strict';
var sb=window.rimSupabase;
var input=document.getElementById('exploreInput'),host=document.getElementById('exploreResults'),tabs=document.getElementById('exploreTabs');
if(!input||!host||!tabs)return;
var mode='posts',seq=0,timer=null,loadedOnce=false;
function esc(q){return q.replace(/[\\%_]/g,function(m){return '\\'+m})}
function note(text,actionLabel,action){
 host.replaceChildren();
 var d=document.createElement('div');d.className='empty';d.textContent=text;
 if(actionLabel){var b=document.createElement('button');b.type='button';b.className='primary';b.textContent=actionLabel;b.addEventListener('click',action);d.append(document.createElement('br'),b)}
 host.append(d);
}
function when(iso){
 var s=Math.round((Date.now()-new Date(iso).getTime())/1000);
 if(!isFinite(s)||s<60)return 'قبل قليل';
 if(s<3600)return 'قبل '+Math.floor(s/60).toLocaleString('ar-MR')+' د';
 if(s<86400)return 'قبل '+Math.floor(s/3600).toLocaleString('ar-MR')+' س';
 return 'قبل '+Math.floor(s/86400).toLocaleString('ar-MR')+' يوم';
}
function person(id,name,sub){
 var row=document.createElement('div');row.className='rim-explore-person';
 var av=document.createElement('div');av.className='avatar';av.textContent=(name||'ر').slice(0,1);
 av.dataset.rimProfileId=id;av.tabIndex=0;av.setAttribute('role','button');av.setAttribute('aria-label','فتح ملف '+(name||'عضو'));
 var meta=document.createElement('div');meta.className='rim-explore-meta';meta.dataset.rimProfileId=id;meta.tabIndex=0;
 var b=document.createElement('b');b.textContent=name||'عضو اطلعلي';
 var s=document.createElement('small');s.textContent=sub||'';
 meta.append(b,s);row.append(av,meta);return row;
}
function renderPosts(rows){
 host.replaceChildren();
 if(!rows.length){note('لا توجد منشورات مطابقة.');return}
 rows.forEach(function(p){
  var card=document.createElement('article');card.className='rim-explore-post';
  var who=(p.profiles&&p.profiles.display_name)||'عضو اطلعلي';
  var city=(p.profiles&&p.profiles.city)||p.city||'موريتانيا';
  card.append(person(p.author_id,who,city+' · '+when(p.created_at)));
  var body=document.createElement('p');body.className='posttext';
  body.textContent=(p.body||'').length>280?p.body.slice(0,280)+'…':(p.body||'');
  body.tabIndex=0;body.setAttribute('role','link');body.setAttribute('aria-label','فتح المنشور');
  var openIt=function(){location.hash='#post='+p.id};
  body.addEventListener('click',openIt);body.addEventListener('keydown',function(e){if(e.key==='Enter')openIt()});
  card.append(body);host.append(card);
 });
}
function renderPeople(rows){
 host.replaceChildren();
 if(!rows.length){note('لا يوجد أشخاص مطابقون.');return}
 rows.forEach(function(r){host.append(person(r.id,r.display_name,r.username?'@'+r.username:''))});
}
async function run(){
 var my=++seq,q=input.value.trim();
 if(!sb){note('الاستكشاف يحتاج اتصالاً بالخادم. أعد تحميل الصفحة.');return}
 var s=await sb.auth.getSession();
 if(!s||!s.data||!s.data.session){note('سجّل الدخول لاستكشاف المنشورات والأشخاص.','تسجيل الدخول',function(){var a=document.getElementById('authOpen');if(a)a.click()});return}
 if(my!==seq)return;
 if(mode==='people'&&q.length<2){note('اكتب حرفين على الأقل للبحث عن شخص.');return}
 if(q&&q.length<2){note('اكتب حرفين على الأقل للبحث.');return}
 if(window.rimSkeleton)window.rimSkeleton(host,3);else note('جارٍ البحث…');
 try{
  if(mode==='posts'){
   var query=sb.from('posts').select('id,author_id,body,city,created_at,profiles!posts_author_id_fkey(display_name,city)').eq('status','published').eq('visibility','public').order('created_at',{ascending:false}).limit(20);
   if(q)query=query.ilike('body','%'+esc(q)+'%');
   var r=await query;if(my!==seq)return;if(r.error)throw r.error;renderPosts(r.data||[]);
  }else{
   var p=await sb.rpc('search_discoverable_profiles',{p_query:q});if(my!==seq)return;if(p.error)throw p.error;renderPeople((p.data||[]).slice(0,20));
  }
 }catch(e){if(my===seq)note('تعذر تنفيذ البحث الآن. حاول مرة أخرى.')}
}
tabs.addEventListener('click',function(e){
 var b=e.target.closest('button[data-explore]');if(!b)return;
 mode=b.dataset.explore;
 Array.prototype.forEach.call(tabs.querySelectorAll('button'),function(x){x.classList.toggle('active',x===b);x.setAttribute('aria-selected',x===b?'true':'false')});
 input.placeholder=mode==='people'?'ابحث عن شخص بالاسم أو اسم المستخدم...':'ابحث في المنشورات...';
 run();
});
input.addEventListener('input',function(){clearTimeout(timer);timer=setTimeout(run,350)});
input.addEventListener('keydown',function(e){if(e.key==='Enter'){clearTimeout(timer);run()}});
document.addEventListener('click',function(e){
 if(e.target.closest('[data-tab="explore"]')&&!loadedOnce){loadedOnce=true;setTimeout(run,0)}
});
window.rimExploreSearch=function(q,m){
 mode=m||'posts';
 Array.prototype.forEach.call(tabs.querySelectorAll('button'),function(x){var on=x.dataset.explore===mode;x.classList.toggle('active',on);x.setAttribute('aria-selected',on?'true':'false')});
 input.placeholder=mode==='people'?'ابحث عن شخص بالاسم أو اسم المستخدم...':'ابحث في المنشورات...';
 input.value=q;loadedOnce=true;
 var t=document.querySelector('[data-tab="explore"]');if(t)t.click();
 run();
};
})();
