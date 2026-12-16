/* اطلعلي v99: محتوى المجموعة — إعلانات واستطلاعات وفعاليات. يعتمد على جداول group_* ودوال rim_group_*_v102 وسياسات RLS الحالية (القراءة لأعضاء المجموعة فقط). */
(function(){
'use strict';
var sb=window.rimSupabase;
var $=function(id){return document.getElementById(id)};
var list=$('groupList'),hub=$('ghHub'),section=$('groups');
if(!sb||!list||!hub||!section)return;
var uid=null,roles=new Map(),cur=null,tab='posts',seq=0,timer=null;
var RESP={going:'سأحضر',maybe:'ربما',not_going:'لن أحضر'};
function el(tag,cls,text){var e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e}
function toast(t){var n=$('toast');if(!n)return;n.textContent=t;n.style.display='block';clearTimeout(n._ghTimer);n._ghTimer=setTimeout(function(){n.style.display='none'},3000)}
function uuid(){return(window.crypto&&crypto.randomUUID)?crypto.randomUUID():undefined}
function btn(cls,text,fn){var b=el('button',cls,text);b.type='button';if(fn)b.addEventListener('click',fn);return b}
function note(host,text){host.replaceChildren(el('div','empty',text))}
function isAdmin(){return !!(cur&&(cur.role==='owner'||cur.role==='admin'))}
function when(iso){
 var s=Math.round((Date.now()-new Date(iso).getTime())/1000);
 if(!isFinite(s)||s<60)return 'قبل قليل';
 if(s<3600)return 'قبل '+Math.floor(s/60).toLocaleString('ar-MR')+' د';
 if(s<86400)return 'قبل '+Math.floor(s/3600).toLocaleString('ar-MR')+' س';
 return 'قبل '+Math.floor(s/86400).toLocaleString('ar-MR')+' يوم';
}
function stamp(iso){try{return new Date(iso).toLocaleString('ar-MR',{weekday:'long',day:'numeric',month:'long',hour:'2-digit',minute:'2-digit'})}catch(e){return iso}}
async function session(){
 if(uid)return uid;
 var s=await sb.auth.getSession();
 uid=s&&s.data&&s.data.session?s.data.session.user.id:null;
 return uid;
}
async function loadRoles(){
 var r=await sb.from('group_members').select('group_id,role').eq('user_id',uid);
 if(r.error)return;
 roles=new Map((r.data||[]).map(function(m){return [m.group_id,m.role]}));
}
async function decorate(){
 if(!await session())return;
 await loadRoles();
 Array.prototype.forEach.call(list.querySelectorAll('.rim-group-card[data-group-id]'),function(card){
  var id=card.dataset.groupId,box=card.querySelector('.rim-group-actions');
  if(!box||card.querySelector('.gh-open-btn')||!roles.has(id))return;
  var name=(card.querySelector('.rim-group-content b')||{}).textContent||'المجموعة';
  var b=btn('ghost gh-open-btn','📋 إعلانات واستطلاعات وفعاليات',function(){openHub({id:id,name:name,role:roles.get(id)})});
  box.append(b);
 });
}
function openHub(g,initialTab){cur=g;tab=['posts','announcements','polls','events'].indexOf(initialTab)>-1?initialTab:'posts';section.classList.add('gh-open');hub.hidden=false;shell();window.scrollTo({top:0})}
window.rimOpenGroupHubV99=async function(groupId,initialTab){
 if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(groupId||'')))return false;
 var me=await session();if(!me)return false;
 var out=await Promise.all([
  sb.from('groups').select('id,name').eq('id',groupId).maybeSingle(),
  sb.from('group_members').select('role').eq('group_id',groupId).eq('user_id',me).maybeSingle()
 ]);
 if(out[0].error||!out[0].data||out[1].error||!out[1].data)return false;
 openHub({id:out[0].data.id,name:out[0].data.name,role:out[1].data.role},initialTab);
 return true;
};
function closeHub(){cur=null;section.classList.remove('gh-open');hub.hidden=true;hub.replaceChildren()}
function shell(){
 hub.replaceChildren();
 hub.append(btn('ghost','→ كل المجموعات',closeHub),el('h3','gh-title',cur.name));
 var tabs=el('div','rim-explore-tabs');tabs.setAttribute('role','tablist');
 [['posts','المنشورات'],['announcements','الإعلانات'],['polls','الاستطلاعات'],['events','الفعاليات']].forEach(function(t){
  var b=btn(t[0]===tab?'active':'',t[1],function(){tab=t[0];Array.prototype.forEach.call(tabs.children,function(x){x.classList.toggle('active',x===b);x.setAttribute('aria-selected',x===b?'true':'false')});loadTab()});
  b.setAttribute('role','tab');b.setAttribute('aria-selected',t[0]===tab?'true':'false');tabs.append(b);
 });
 hub.append(tabs,el('div','rim-explore-results gh-body'));
 loadTab();
}
async function loadTab(){
 var my=++seq,body=hub.querySelector('.gh-body');if(!body||!cur)return;
 if(window.rimSkeleton)window.rimSkeleton(body,3);else note(body,'جارٍ التحميل…');
 try{
  if(tab==='posts')await tabPosts(body,my);
  else if(tab==='announcements')await tabAnnouncements(body,my);
  else if(tab==='polls')await tabPolls(body,my);
  else await tabEvents(body,my);
 }catch(e){if(my===seq)note(body,'تعذر التحميل الآن. حاول مرة أخرى.')}
}
function form(){var f=el('div','gh-form');return f}
function field(label,node){var l=el('label','rim-pg-field',label);l.append(node);return l}
async function tabPosts(body,my){
 var r=await sb.from('posts').select('id,author_id,body,created_at,profiles!posts_author_id_fkey(display_name)').eq('group_id',cur.id).eq('status','published').order('created_at',{ascending:false}).limit(30);
 if(my!==seq)return;if(r.error)throw r.error;
 body.replaceChildren();
 var f=form(),ta=el('textarea');ta.maxLength=5000;ta.rows=3;ta.placeholder='اكتب شيئاً لأعضاء المجموعة...';ta.setAttribute('aria-label','منشور جديد في المجموعة');
 f.append(ta,btn('primary','نشر في المجموعة',async function(){
  var text=ta.value.trim();if(!text){toast('اكتب نص المنشور أولاً');return}
  var x=await sb.from('posts').insert({id:uuid(),author_id:uid,group_id:cur.id,visibility:'group',body:text,city:'موريتانيا'});
  if(x.error){toast('تعذر النشر: '+x.error.message);return}
  toast('نُشر في المجموعة');loadTab();
 }));
 body.append(f);
 if(!(r.data||[]).length){body.append(el('div','empty','لا توجد منشورات في هذه المجموعة بعد. ابدأ النقاش.'));return}
 r.data.forEach(function(p){
  var c=el('article','gh-card'),name=(p.profiles&&p.profiles.display_name)||'عضو اطلعلي';
  var head=el('div','rim-explore-person'),av=el('div','avatar',name.slice(0,1)),meta=el('div','rim-explore-meta');
  av.dataset.rimProfileId=p.author_id;av.tabIndex=0;av.setAttribute('role','button');meta.dataset.rimProfileId=p.author_id;
  meta.append(el('b','',name),el('small','',when(p.created_at)));head.append(av,meta);c.append(head);
  var tx=el('p','posttext',p.body||'');tx.tabIndex=0;tx.setAttribute('role','link');tx.setAttribute('aria-label','فتح المنشور');
  var go=function(){location.hash='#post='+p.id};tx.addEventListener('click',go);tx.addEventListener('keydown',function(e){if(e.key==='Enter')go()});c.append(tx);
  if(p.author_id===uid){
   var ctl=el('div','rim-pg-actions');
   ctl.append(btn('ghost','حذف',async function(){
    if(!(window.rimConfirm?await window.rimConfirm('حذف هذا المنشور؟','حذف'):window.confirm('حذف هذا المنشور؟')))return;
    var x=await sb.from('posts').delete().eq('id',p.id);
    if(x.error){toast('تعذر الحذف: '+x.error.message);return}
    loadTab();
   }));
   c.append(ctl);
  }
  body.append(c);
 });
}
async function tabAnnouncements(body,my){
 var r=await sb.from('group_announcements').select('id,content,is_pinned,created_at').eq('group_id',cur.id).order('is_pinned',{ascending:false}).order('created_at',{ascending:false}).limit(30);
 if(my!==seq)return;if(r.error)throw r.error;
 body.replaceChildren();
 if(isAdmin()){
  var f=form(),ta=el('textarea');ta.maxLength=1600;ta.rows=3;ta.placeholder='اكتب إعلاناً لأعضاء المجموعة...';ta.setAttribute('aria-label','إعلان جديد');
  f.append(ta,btn('primary','نشر الإعلان',async function(){
   var content=ta.value.trim();if(!content){toast('اكتب نص الإعلان أولاً');return}
   var x=await sb.from('group_announcements').insert({group_id:cur.id,author_id:uid,content:content,is_pinned:false});
   if(x.error){toast('تعذر النشر: '+x.error.message);return}
   toast('نُشر الإعلان');loadTab();
  }));
  body.append(f);
 }
 if(!(r.data||[]).length){body.append(el('div','empty','لا توجد إعلانات بعد.'));return}
 r.data.forEach(function(a){
  var c=el('article','gh-card');
  var top=el('small','gh-meta',(a.is_pinned?'📌 مثبّت · ':'')+when(a.created_at));
  c.append(top,el('p','posttext',a.content));
  if(isAdmin()){
   var ctl=el('div','rim-pg-actions');
   ctl.append(btn('ghost',a.is_pinned?'إلغاء التثبيت':'تثبيت',async function(){var x=await sb.from('group_announcements').update({is_pinned:!a.is_pinned}).eq('id',a.id);if(x.error){toast('تعذر التحديث: '+x.error.message);return}loadTab()}),
    btn('ghost','حذف',async function(){if(!(window.rimConfirm?await window.rimConfirm('حذف هذا الإعلان؟','حذف'):window.confirm('حذف هذا الإعلان؟')))return;var x=await sb.from('group_announcements').delete().eq('id',a.id);if(x.error){toast('تعذر الحذف: '+x.error.message);return}loadTab()}));
   c.append(ctl);
  }
  body.append(c);
 });
}
function pollClosed(p){return p.is_closed||(p.closes_at&&new Date(p.closes_at)<new Date())}
async function tabPolls(body,my){
 var out=await Promise.all([
  sb.from('group_polls').select('id,question,is_closed,closes_at,created_by,created_at').eq('group_id',cur.id).order('created_at',{ascending:false}).limit(20),
  sb.rpc('rim_group_poll_results_v102',{target_group_id:cur.id}),
  sb.from('group_poll_votes').select('poll_id,option_id').eq('user_id',uid)
 ]);
 if(my!==seq)return;
 if(out[0].error)throw out[0].error;if(out[1].error)throw out[1].error;if(out[2].error)throw out[2].error;
 var polls=out[0].data||[],ids=polls.map(function(p){return p.id}),opts=[];
 if(ids.length){var o=await sb.from('group_poll_options').select('id,poll_id,label,sort_order').in('poll_id',ids).order('sort_order',{ascending:true});if(my!==seq)return;if(o.error)throw o.error;opts=o.data||[]}
 var counts={};(out[1].data||[]).forEach(function(r){counts[r.option_id]=Number(r.vote_count)||0});
 var mine={};(out[2].data||[]).forEach(function(v){mine[v.poll_id]=v.option_id});
 body.replaceChildren();
 body.append(pollForm());
 if(!polls.length){body.append(el('div','empty','لا توجد استطلاعات بعد.'));return}
 polls.forEach(function(p){
  var c=el('article','gh-card'),closed=pollClosed(p);
  c.append(el('b','gh-q',p.question));
  var mo=opts.filter(function(x){return x.poll_id===p.id}),total=mo.reduce(function(s,x){return s+(counts[x.id]||0)},0);
  mo.forEach(function(op){
   var n=counts[op.id]||0,pct=total?Math.round(n*100/total):0;
   var b=el('button','gh-opt'+(mine[p.id]===op.id?' mine':''));b.type='button';b.style.setProperty('--w',pct+'%');
   b.append(el('span','',op.label),el('span','gh-count',n.toLocaleString('ar-MR')+' · '+pct.toLocaleString('ar-MR')+'٪'));
   b.disabled=closed;b.setAttribute('aria-pressed',mine[p.id]===op.id?'true':'false');
   b.addEventListener('click',async function(){
    if(mine[p.id]===op.id)return;
    b.disabled=true;
    var x=mine[p.id]?await sb.from('group_poll_votes').update({option_id:op.id}).eq('poll_id',p.id).eq('user_id',uid):await sb.from('group_poll_votes').insert({poll_id:p.id,option_id:op.id,user_id:uid});
    if(x.error){toast('تعذر تسجيل صوتك: '+x.error.message);b.disabled=false;return}
    loadTab();
   });
   c.append(b);
  });
  var foot=el('small','gh-meta',total.toLocaleString('ar-MR')+' صوت · '+(closed?'مغلق':'مفتوح'));c.append(foot);
  if(!closed&&(p.created_by===uid||isAdmin()))c.append(btn('ghost','إغلاق الاستطلاع',async function(){var x=await sb.from('group_polls').update({is_closed:true}).eq('id',p.id);if(x.error){toast('تعذر الإغلاق: '+x.error.message);return}loadTab()}));
  body.append(c);
 });
}
function pollForm(){
 var wrap=el('div','gh-form'),panel=el('div','rim-pg-panel');panel.hidden=true;
 var q=el('input');q.maxLength=180;q.setAttribute('aria-label','سؤال الاستطلاع');
 var os=[];for(var i=0;i<4;i++){var o=el('input');o.maxLength=100;o.placeholder='الخيار '+(i+1).toLocaleString('ar-MR')+(i>1?' (اختياري)':'');os.push(o)}
 var st=el('p','rim-pg-status');st.setAttribute('role','status');
 var send=btn('primary','نشر الاستطلاع',async function(){
  var question=q.value.trim(),labels=os.map(function(x){return x.value.trim()}).filter(Boolean);
  if(question.length<3||question.length>180){st.textContent='السؤال بين 3 و180 حرفاً.';return}
  if(labels.length<2){st.textContent='أضف خيارين على الأقل.';return}
  send.disabled=true;st.textContent='جارٍ النشر…';
  var id=uuid();
  var p=await sb.from('group_polls').insert({id:id,group_id:cur.id,created_by:uid,question:question});
  if(p.error){send.disabled=false;st.textContent='تعذر إنشاء الاستطلاع: '+p.error.message;return}
  var o=await sb.from('group_poll_options').insert(labels.map(function(label,i){return {poll_id:id,label:label,sort_order:i}}));
  if(o.error){await sb.from('group_polls').update({is_closed:true}).eq('id',id);send.disabled=false;st.textContent='تعذر حفظ الخيارات: '+o.error.message;return}
  toast('نُشر الاستطلاع');loadTab();
 });
 panel.append(field('السؤال',q));os.forEach(function(x){panel.append(field('',x))});panel.append(st,send);
 wrap.append(btn('primary','＋ استطلاع جديد',function(){panel.hidden=!panel.hidden}),panel);return wrap;
}
async function tabEvents(body,my){
 var since=new Date(Date.now()-86400000).toISOString();
 var out=await Promise.all([
  sb.from('group_events').select('id,title,description,location,starts_at,created_by').eq('group_id',cur.id).eq('status','scheduled').gte('starts_at',since).order('starts_at',{ascending:true}).limit(30),
  sb.rpc('rim_group_event_response_counts_v102',{target_group_id:cur.id}),
  sb.from('group_event_responses').select('event_id,response').eq('user_id',uid)
 ]);
 if(my!==seq)return;
 if(out[0].error)throw out[0].error;if(out[1].error)throw out[1].error;if(out[2].error)throw out[2].error;
 var counts={};(out[1].data||[]).forEach(function(r){(counts[r.event_id]=counts[r.event_id]||{})[r.response]=Number(r.response_count)||0});
 var mine={};(out[2].data||[]).forEach(function(r){mine[r.event_id]=r.response});
 body.replaceChildren();body.append(eventForm());
 if(!(out[0].data||[]).length){body.append(el('div','empty','لا توجد فعاليات قادمة.'));return}
 out[0].data.forEach(function(ev){
  var c=el('article','gh-card');
  c.append(el('b','gh-q',ev.title),el('small','gh-meta','🗓 '+stamp(ev.starts_at)+(ev.location?' · 📍 '+ev.location:'')));
  if(ev.description)c.append(el('p','posttext',ev.description));
  var row=el('div','gh-resp'),cc=counts[ev.id]||{};
  Object.keys(RESP).forEach(function(k){
   var b=el('button',mine[ev.id]===k?'mine':'',RESP[k]+(cc[k]?' ('+cc[k].toLocaleString('ar-MR')+')':''));b.type='button';b.setAttribute('aria-pressed',mine[ev.id]===k?'true':'false');
   b.addEventListener('click',async function(){
    if(mine[ev.id]===k)return;b.disabled=true;
    var x=mine[ev.id]?await sb.from('group_event_responses').update({response:k}).eq('event_id',ev.id).eq('user_id',uid):await sb.from('group_event_responses').insert({event_id:ev.id,user_id:uid,response:k});
    if(x.error){toast('تعذر تسجيل ردك: '+x.error.message);b.disabled=false;return}
    loadTab();
   });
   row.append(b);
  });
  c.append(row);
  if(ev.created_by===uid||isAdmin())c.append(btn('ghost','إلغاء الفعالية',async function(){if(!(window.rimConfirm?await window.rimConfirm('إلغاء هذه الفعالية؟','إلغاء الفعالية'):window.confirm('إلغاء هذه الفعالية؟')))return;var x=await sb.from('group_events').update({status:'cancelled'}).eq('id',ev.id);if(x.error){toast('تعذر الإلغاء: '+x.error.message);return}loadTab()}));
  body.append(c);
 });
}
function eventForm(){
 var wrap=el('div','gh-form'),panel=el('div','rim-pg-panel');panel.hidden=true;
 var t=el('input');t.maxLength=120;var d=el('input');d.type='datetime-local';var l=el('input');l.maxLength=180;var ds=el('textarea');ds.maxLength=800;ds.rows=3;
 var st=el('p','rim-pg-status');st.setAttribute('role','status');
 var send=btn('primary','نشر الفعالية',async function(){
  var title=t.value.trim(),when_=d.value?new Date(d.value):null;
  if(title.length<2||title.length>120){st.textContent='العنوان بين حرفين و120 حرفاً.';return}
  if(!when_||isNaN(when_.getTime())){st.textContent='اختر تاريخ الفعالية ووقتها.';return}
  if(when_.getTime()<Date.now()){st.textContent='اختر وقتاً في المستقبل.';return}
  send.disabled=true;st.textContent='جارٍ النشر…';
  var x=await sb.from('group_events').insert({id:uuid(),group_id:cur.id,created_by:uid,title:title,description:ds.value.trim(),location:l.value.trim(),starts_at:when_.toISOString(),status:'scheduled'});
  send.disabled=false;
  if(x.error){st.textContent='تعذر إنشاء الفعالية: '+x.error.message;return}
  toast('نُشرت الفعالية');loadTab();
 });
 panel.append(field('العنوان',t),field('التاريخ والوقت',d),field('المكان (اختياري)',l),field('وصف (اختياري)',ds),st,send);
 wrap.append(btn('primary','＋ فعالية جديدة',function(){panel.hidden=!panel.hidden}),panel);return wrap;
}
new MutationObserver(function(){clearTimeout(timer);timer=setTimeout(decorate,150)}).observe(list,{childList:true});
decorate();
sb.auth.onAuthStateChange(function(_e,s){uid=s&&s.user?s.user.id:null;roles=new Map();closeHub()});
})();
