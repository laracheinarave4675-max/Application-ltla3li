(()=>{'use strict';
const sb=window.rimSupabase;if(!sb?.auth||window.__otlaalyFriendsV32)return;window.__otlaalyFriendsV32=true;
const $=id=>document.getElementById(id),make=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!==undefined)e.textContent=x;return e};
const say=m=>{const e=$('toast');if(!e)return;e.textContent=m;e.style.display='block';clearTimeout(e._rim32Timer);e._rim32Timer=setTimeout(()=>e.style.display='none',3200)};
let me=null,rows=[],people=new Map(),blocked=new Set(),tab='incoming',page,previousScreen='home',loading=false,timer=null,channel=null;
const relation=id=>{const a=rows.filter(r=>(r.sender_id===me?.id&&r.recipient_id===id)||(r.sender_id===id&&r.recipient_id===me?.id));const accepted=a.find(r=>r.status==='accepted');if(accepted)return{kind:'friends',row:accepted};const pending=a.find(r=>r.status==='pending');return pending?{kind:pending.sender_id===me.id?'sent':'incoming',row:pending}:{kind:'none'}};
function mount(){
 if(page)return page;const main=document.querySelector('main.main')||document.querySelector('.main');if(!main)return null;
 page=make('section','screen rim32-friends-screen');page.id='rimFriendsScreen';
 const intro=make('div','rim32-intro'),top=make('div','rim32-page-top'),back=make('button','ghost rim32-back','‹ رجوع');back.type='button';back.onclick=closePage;
 const heading=make('div','rim32-heading'),title=make('h2','','الأصدقاء');title.id='rim32Title';heading.append(make('span','rim32-eyebrow','مجتمع اطلعلي'),title,make('p','','طلبات الصداقة والبحث عن أعضاء المجتمع'));top.append(back,heading);intro.append(top);
 const stats=make('div','rim32-stats');[['incoming','طلبات واردة'],['sent','طلبات مرسلة'],['friends','أصدقائي']].forEach(([k,l])=>{const s=make('div','rim32-stat'),n=make('b','','0');n.id='rim32Stat_'+k;s.append(n,make('small','',l));stats.append(s)});intro.append(stats);
 const searchWrap=make('label','rim32-search');searchWrap.append(make('span','rim32-search-icon','⌕'));const search=make('input');search.id='rim32Search';search.type='search';search.placeholder='ابحث بالاسم ��و المدينة...';search.setAttribute('aria-label','ابحث عن شخص أو مدينة');search.addEventListener('input',render);searchWrap.append(search);
 const tabs=make('div','rim32-tabs');tabs.setAttribute('role','tablist');[['incoming','الواردة'],['discover','ابحث عن أشخاص'],['sent','المرسلة'],['friends','أصدقائي']].forEach(([k,l])=>{const b=make('button','rim32-tab',l);b.type='button';b.dataset.friendTab=k;b.setAttribute('role','tab');b.setAttribute('aria-selected','false');b.onclick=()=>selectTab(k);tabs.append(b)});
 const hint=make('p','rim32-hint','اقبل الطلب أو ارفضه أو احذفه. لا تُقبل الطلبات تلقائيًا.'),list=make('div','rim32-list');list.id='rim32List';list.setAttribute('aria-live','polite');const status=make('p','rim32-status');status.id='rim32Status';status.setAttribute('role','status');
 page.append(intro,searchWrap,tabs,hint,list,status);main.append(page);return page;
}
function count(k){if(k==='incoming')return rows.filter(r=>r.recipient_id===me?.id&&r.status==='pending').length;if(k==='sent')return rows.filter(r=>r.sender_id===me?.id&&r.status==='pending').length;if(k==='friends'){const set=new Set();rows.filter(r=>r.status==='accepted').forEach(r=>set.add(r.sender_id===me?.id?r.recipient_id:r.sender_id));return set.size}return 0}
function badge(){const b=$('profileBtn');if(!b)return;let x=$('rim32FriendBadge');if(!x){x=make('span','rim32-friend-badge');x.id='rim32FriendBadge';x.setAttribute('aria-hidden','true');b.append(x)}const n=me?count('incoming'):0;x.hidden=!n;x.textContent=n>99?'99+':String(n);b.setAttribute('aria-label',n?'طلبات الصداقة، '+n+' طلب جديد':'الأصدقاء والبحث عن الأشخاص');b.title=n?n+' طلب صداقة جديد':'الأصدقاء والبحث عن الأشخاص'}
function counts(){['incoming','sent','friends'].forEach(k=>{const e=$('rim32Stat_'+k);if(e)e.textContent=me?count(k):0});document.querySelectorAll('[data-friend-tab]').forEach(b=>{const k=b.dataset.friendTab;b.classList.toggle('active',k===tab);b.setAttribute('aria-selected',String(k===tab));if(k==='incoming')b.textContent=count(k)?'الواردة ('+count(k)+')':'الواردة'});badge()}
function showPage(){mount();if(!page)return;const active=document.querySelector('.screen.active:not(#rimFriendsScreen)');if(active)previousScreen=active.id;if(!previousScreen||previousScreen==='rimFriendsScreen')previousScreen='home';document.querySelectorAll('.screen').forEach(s=>s.classList.toggle('active',s===page));window.scrollTo({top:0,behavior:'smooth'})}
function closePage(){document.querySelectorAll('.screen').forEach(s=>s.classList.toggle('active',s.id===previousScreen));if(!document.querySelector('.screen.active'))$('home')?.classList.add('active');window.scrollTo({top:0,behavior:'smooth'})}
async function who(){const {data,error}=await sb.auth.getUser();me=error?null:data?.user||null;return me}
async function load(){
 if(loading)return;loading=true;const host=$('rim32List'),status=$('rim32Status');if(host)host.replaceChildren(make('div','rim32-empty','جارٍ تحميل ال��صدقاء...'));if(status)status.textContent='';
 if(!await who()){rows=[];people.clear();blocked.clear();loading=false;counts();if(host){host.replaceChildren();const box=make('div','rim32-empty'),login=make('button','primary','تسجيل الدخول');box.append(make('b','','سجّل الدخول لعرض طلبات الصداقة'),make('p','','تحتاج إلى حساب حتى تتمكن من إرسال الطلبات وقبولها.'));login.type='button';login.onclick=()=>$('authOpen')?.click();box.append(login);host.append(box)}return}
 try{
  const id=me.id,[rq,pr,bl]=await Promise.all([
   sb.from('friend_requests').select('id,sender_id,recipient_id,status,created_at').or('sender_id.eq.'+id+',recipient_id.eq.'+id).order('created_at',{ascending:false}).limit(500),
   sb.rpc('search_member_directory',{search_text:null,result_limit:150}),
   sb.from('user_blocks').select('blocker_id,blocked_id').or('blocker_id.eq.'+id+',blocked_id.eq.'+id)
  ]);
  if(rq.error)throw rq.error;if(pr.error)throw pr.error;if(bl.error)throw bl.error;rows=rq.data||[];people=new Map((pr.data||[]).map(p=>[p.id,p]));blocked=new Set((bl.data||[]).map(x=>x.blocker_id===id?x.blocked_id:x.blocker_id));
  const missing=[...new Set(rows.flatMap(r=>[r.sender_id,r.recipient_id]).filter(x=>x!==id&&!people.has(x)))];
  if(missing.length){const extra=await sb.from('profiles').select('id,display_name,city,avatar_path').in('id',missing);(extra.data||[]).forEach(p=>people.set(p.id,p))}
  loading=false;counts();render();
 }catch(err){loading=false;counts();if(status)status.textContent='تعذر تحميل البيانات. تحقق من الاتصال ثم أعد المحاولة.';if(host){host.replaceChildren();const retry=make('button','ghost','إعادة المحاولة');retry.onclick=load;host.append(make('div','rim32-empty','لم نتمكن من تحميل الأصدقاء.'),retry)}console.error('Friends page load failed',err)}
}
function avatar(id){const p=people.get(id)||{},box=make('div','rim32-avatar',(p.display_name||'ع').trim().slice(0,1)||'ع');if(p.avatar_path){const im=make('img');im.alt='';im.loading='lazy';im.src=/^https?:\/\//i.test(p.avatar_path)?p.avatar_path:sb.storage.from('rim-avatars').getPublicUrl(p.avatar_path).data.publicUrl;im.onerror=()=>{im.remove();box.textContent=(p.display_name||'ع').slice(0,1)};box.replaceChildren(im)}return box}
function action(label,kind,run){const b=make('button',kind==='primary'?'primary':kind==='danger'?'danger':'ghost',label);b.type='button';b.onclick=run;return b}
function card(id,note,actions){const p=people.get(id)||{},row=make('article','rim32-person'),main=make('div','rim32-person-details'),name=make('button','rim32-person-name',p.display_name||'عضو اطلعلي');name.type='button';name.onclick=()=>window.rimOpenPublicProfile?.(id);main.append(name,make('small','',(p.city||'موريتانيا')+' · '+note));row.append(avatar(id),main);const acts=make('div','rim32-person-actions');actions.forEach(a=>acts.append(action(a.label,a.kind,a.run)));row.append(acts);return row}
function empty(msg,cta){const host=$('rim32List');host.replaceChildren();const box=make('div','rim32-empty',msg);if(cta){const b=action(cta.label,'ghost',cta.run);box.append(b)}host.append(box)}
function render(){
 const host=$('rim32List'),search=$('rim32Search');if(!host)return;counts();host.replaceChildren();if(!me){empty('سجّل الدخول حتى تظهر طلبات الصداقة والأعضاء.');return}
 const q=(search?.value||'').trim().toLocaleLowerCase('ar'),matches=id=>{const p=people.get(id)||{};return !q||(p.display_name||'').toLocaleLowerCase('ar').includes(q)||(p.city||'').toLocaleLowerCase('ar').includes(q)};
 let items=[];
 if(tab==='incoming')items=rows.filter(r=>r.recipient_id===me.id&&r.status==='pending'&&matches(r.sender_id)).map(r=>({id:r.sender_id,row:r}));
 else if(tab==='sent')items=rows.filter(r=>r.sender_id===me.id&&r.status==='pending'&&matches(r.recipient_id)).map(r=>({id:r.recipient_id,row:r}));
 else if(tab==='friends'){const seen=new Set();items=rows.filter(r=>r.status==='accepted').map(r=>({id:r.sender_id===me.id?r.recipient_id:r.sender_id,row:r})).filter(x=>{if(seen.has(x.id))return false;seen.add(x.id);return matches(x.id)})}
 else items=[...people.values()].filter(p=>p.id!==me.id&&!blocked.has(p.id)&&relation(p.id).kind==='none'&&matches(p.id)).map(p=>({id:p.id,row:null}));
 if(!items.length){const m={incoming:q?'لا توجد طلبات واردة تطابق البحث.':'لا توجد طلبات صداقة واردة الآن.',sent:q?'لا توجد طلبات مرسلة تطابق البحث.':'لا توجد طلبات معلّقة أرسلتها.',friends:q?'لا يوجد أصدقاء يطابقون البحث.':'قائمة الأصدقاء فارغة حتى الآن.',discover:q?'لا توجد نتائج مطابقة.':'لم نعثر على أعضاء جدد للعرض.'};empty(m[tab],tab==='incoming'||tab==='friends'?{label:'البحث عن أشخاص',run:()=>selectTab('discover')}:null);return}
 items.forEach(({id,row})=>{
  if(tab==='incoming')host.append(card(id,'أرسل إليك طلب صداقة',[
   {label:'قبول',kind:'primary',run:()=>changeRequest(row,'accepted')},
   {label:'رفض',kind:'ghost',run:()=>changeRequest(row,'declined')},
   {label:'حذف',kind:'danger',run:()=>deleteRequest(row)}
  ]));
  else if(tab==='sent')host.append(card(id,'طلبك بانتظار الرد',[{label:'إلغاء الطلب',kind:'ghost',run:()=>changeRequest(row,'cancelled')}]));
  else if(tab==='friends')host.append(card(id,'صديقك في اطلعلي',[{label:'عرض الملف',kind:'primary',run:()=>window.rimOpenPublicProfile?.(id)}]));
  else{const rel=relation(id);host.append(card(id,'عضو في اطلعلي',[{label:rel.kind==='incoming'?'عرض الطلب':rel.kind==='sent'?'طلب مرسل':'��ضافة صديق',kind:rel.kind==='none'?'primary':'ghost',run:()=>rel.kind==='incoming'?selectTab('incoming'):rel.kind==='sent'?selectTab('sent'):sendRequest(id)}]))}
 });
}
function selectTab(value){tab=value;document.querySelectorAll('[data-friend-tab]').forEach(b=>{b.classList.toggle('active',b.dataset.friendTab===value);b.setAttribute('aria-selected',String(b.dataset.friendTab===value))});const s=$('rim32Search');if(s)s.placeholder=value==='discover'?'ابحث عن أعضاء بالاسم أو المدينة...':'ابحث بالاسم أو المدينة...';render()}
async function changeRequest(row,status){if(!me||!row)return;const actor=status==='cancelled'?'sender_id':'recipient_id';const {data,error}=await sb.from('friend_requests').update({status}).eq('id',row.id).eq(actor,me.id).eq('status','pending').select('id').maybeSingle();if(error||!data){say('تعذر تحديث الطلب؛ ربما تغيرت حالته بالفعل.');await load();return}say(status==='accepted'?'تم قبول طلب الصداقة.':status==='cancelled'?'تم إلغاء الطلب المرسل.':'تم رفض الطلب وإزالته من الواردة.');await load()}
async function deleteRequest(row){if(!me||!row)return;if(!window.confirm('حذف طلب الصداقة نهائيًا؟ لن يظهر في قائمة الطلبات بعد ذلك.'))return;const {data,error}=await sb.from('friend_requests').delete().eq('id',row.id).eq('recipient_id',me.id).eq('status','pending').select('id').maybeSingle();if(error||!data){say('تعذر حذف الطلب. ربما تغيرت حالته بالفعل.');await load();return}await sb.from('notifications').delete().eq('recipient_id',me.id).eq('entity_id',row.id).eq('kind','friend_request');say('تم حذف طلب الصداقة.');await load()}
async function sendRequest(id){if(!me)return say('سجّل الدخول أولاً.');if(!id||id===me.id)return say('لا يمكنك إرسال طلب إلى حسابك.');const rel=relation(id);if(rel.kind==='friends')return say('أنتما صديقان بالفعل.');if(rel.kind==='incoming')return selectTab('incoming');if(rel.kind==='sent')return selectTab('sent');if(blocked.has(id))return say('لا يمكن إرسال طلب إلى حساب محظور.');const {data,error}=await sb.from('friend_requests').insert({sender_id:me.id,recipient_id:id,status:'pending'}).select('id').maybeSingle();if(error||!data){say('تعذر إرسال الطلب. قد يكون العضو عطّل استقبال الطلبات.');await load();return}say('تم إرسال طلب الصداقة.');await load();selectTab('sent')}
async function openFriends(start='incoming'){mount();const active=document.querySelector('.screen.active:not(#rimFriendsScreen)');if(active)previousScreen=active.id||'home';document.querySelectorAll('.screen').forEach(s=>s.classList.toggle('active',s===page));window.scrollTo({top:0,behavior:'smooth'});if(!await who()){await load();return}await load();selectTab(start)}
function closeFriends(){document.querySelectorAll('.screen').forEach(s=>s.classList.toggle('active',s.id===previousScreen));if(!document.querySelector('.screen.active'))$('home')?.classList.add('active');window.scrollTo({top:0,behavior:'smooth'})}
function bind(){const b=$('profileBtn');if(b&&!b.dataset.rim32Bound){b.dataset.rim32Bound='1';b.addEventListener('click',e=>{e.preventDefault();e.stopImmediatePropagation();openFriends('incoming')},true)}}
window.rimOpenFriendCenter=openFriends;window.rimRefreshFriendCenter=load;
window.addEventListener('rim:open-friend-center',()=>openFriends('incoming'));
sb.auth.onAuthStateChange((_event,s)=>{me=s?.user||null;if(page?.classList.contains('active'))load();else badge()});
bind();mount();sb.auth.getSession().then(({data})=>{me=data?.session?.user||null;if(me)load();else badge()});
function realtime(){if(channel)sb.removeChannel(channel);channel=sb.channel('otlaaly-friends-v32').on('postgres_changes',{event:'*',schema:'public',table:'friend_requests'},()=>{clearTimeout(timer);timer=setTimeout(()=>{if(page?.classList.contains('active'))load();else who().then(()=>{if(me)load()})},180)}).subscribe()}
realtime();document.addEventListener('visibilitychange',()=>{if(!document.hidden&&page?.classList.contains('active'))load()});window.addEventListener('online',()=>{if(page?.classList.contains('active'))load()});
const oldModal=HTMLDialogElement.prototype.showModal,oldShow=HTMLDialogElement.prototype.show;
function measure(){let t=0,b=0;const top=document.querySelector('.top'),nav=$('bottomNav');if(top){const r=top.getBoundingClientRect(),p=getComputedStyle(top).position;if((p==='sticky'||p==='fixed')&&r.bottom>0&&r.top<12)t=Math.max(0,r.bottom)}if(nav){const r=nav.getBoundingClientRect();if(getComputedStyle(nav).position==='fixed'&&r.height>0&&r.top<innerHeight)b=Math.max(0,innerHeight-r.top)}document.documentElement.style.setProperty('--rim-page-top',t+'px');document.documentElement.style.setProperty('--rim-page-bottom',b+'px')}
HTMLDialogElement.prototype.showModal=function(){if(this.dataset.rimQuestion==='true'||this.dataset.rimImmersive==='true'||this.classList.contains('rim-question-dialog'))return oldModal.call(this);this.classList.add('rim-page-dialog');this.setAttribute('aria-modal','false');measure();window.scrollTo({top:0,behavior:'instant'});return oldShow.call(this)};
window.addEventListener('resize',measure);window.addEventListener('orientationchange',measure);
})();