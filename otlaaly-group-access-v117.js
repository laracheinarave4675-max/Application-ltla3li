/* اطلعلي v117: دعوات الجروبات وطلبات الانضمام.
   لا يحتاج ترحيلاً جديداً: الجداول group_invites وgroup_join_requests ودوال rim_respond_group_invite_v102
   وrim_decide_group_join_request_v102 موجودة في القاعدة منذ v102. الصلاحيات كلها تقررها سياسات RLS والدوال،
   والواجهة تعرض فقط ما تسمح به القاعدة. كل النصوص تُكتب بـ textContent. */
(function(){
'use strict';
var sb=window.rimSupabase;
if(!sb)return;
var $=function(id){return document.getElementById(id)};
var ID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
var T=function(ar,fr){return window.rimT?window.rimT(ar,fr):ar};
function el(tag,cls,text){var e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e}
function btn(cls,text,fn){var b=el('button',cls,text);b.type='button';if(fn)b.addEventListener('click',fn);return b}
function toast(t){var n=$('toast');if(!n)return;n.textContent=t;n.style.display='block';clearTimeout(n._gaTimer);n._gaTimer=setTimeout(function(){n.style.display='none'},3200)}
function num(n){return Number(n||0).toLocaleString('ar-MR')}
function when(iso){
 var s=Math.round((Date.now()-new Date(iso).getTime())/1000);
 if(!isFinite(s)||s<60)return T('الآن','à l’instant');
 if(s<3600)return T('قبل '+num(Math.floor(s/60))+' د','il y a '+Math.floor(s/60)+' min');
 if(s<86400)return T('قبل '+num(Math.floor(s/3600))+' س','il y a '+Math.floor(s/3600)+' h');
 return T('قبل '+num(Math.floor(s/86400))+' يوم','il y a '+Math.floor(s/86400)+' j');
}
async function uid(){var s=await sb.auth.getSession();return s&&s.data&&s.data.session?s.data.session.user.id:null}
function ids(list){return Array.from(new Set(list.filter(function(x){return ID.test(x)})))}
async function names(table,idList,cols){
 var out=new Map();idList=ids(idList);
 if(!idList.length)return out;
 var r=await sb.from(table).select(cols).in('id',idList).limit(200);
 (r.data||[]).forEach(function(x){out.set(x.id,x)});
 return out;
}
/* ---------- نافذة بسيطة ---------- */
function modal(title,parent){
 var overlay=el('div','o-modal');overlay.setAttribute('role','dialog');overlay.setAttribute('aria-modal','true');overlay.setAttribute('aria-label',title);
 var box=el('div','o-modal-box');
 var head=el('div','o-modal-head');head.append(el('b','',title));
 var body=el('div','o-modal-body');
 function close(){document.removeEventListener('keydown',onKey);overlay.remove()}
 function onKey(e){if(e.key==='Escape')close()}
 var x=btn('o-modal-close','✕',close);x.setAttribute('aria-label',T('إغلاق','Fermer'));
 head.append(x);box.append(head,body);overlay.append(box);
 overlay.addEventListener('click',function(e){if(e.target===overlay)close()});
 document.addEventListener('keydown',onKey);
 (parent||document.body).append(overlay);
 return {body:body,close:close};
}
/* ---------- حالة المستخدم في الجروبات ---------- */
var state={roles:new Map(),pending:new Map()};
async function loadRoles(me){
 var r=await sb.from('group_members').select('group_id,role').eq('user_id',me).limit(500);
 state.roles=new Map((r.data||[]).map(function(x){return [x.group_id,x.role]}));
 var adminIds=Array.from(state.roles.entries()).filter(function(e){return e[1]==='owner'||e[1]==='moderator'}).map(function(e){return e[0]});
 state.pending=new Map();
 if(adminIds.length){
  var p=await sb.from('group_join_requests').select('group_id').eq('status','pending').in('group_id',ids(adminIds)).limit(500);
  (p.data||[]).forEach(function(x){state.pending.set(x.group_id,(state.pending.get(x.group_id)||0)+1)});
 }
}
/* ---------- لوحة الدعوات والطلبات أعلى شاشة المجموعات ---------- */
function panelHost(){
 var screen=$('groups');if(!screen)return null;
 var p=$('rimGroupAccess');
 if(!p){
  p=el('div','o-gaccess');p.id='rimGroupAccess';
  var search=$('groupSearch');
  if(search&&search.parentNode===screen)screen.insertBefore(p,search);else screen.append(p);
 }
 return p;
}
function section(title,count){
 var s=el('section','o-gsec');
 var h=el('div','o-gsec-head');h.append(el('b','',title));if(count!==undefined)h.append(el('span','o-gbadge',num(count)));
 s.append(h);return s;
}
var refreshing=false,again=false;
async function refreshPanel(){
 if(refreshing){again=true;return}
 refreshing=true;
 try{
  var me=await uid();
  var host=panelHost();if(!host)return;
  if(!me){host.replaceChildren();return}
  await loadRoles(me);
  var inv=await sb.from('group_invites').select('id,group_id,inviter_id,created_at').eq('invited_user_id',me).eq('status','pending').order('created_at',{ascending:false}).limit(20);
  var req=await sb.from('group_join_requests').select('id,group_id,created_at').eq('user_id',me).eq('status','pending').order('created_at',{ascending:false}).limit(20);
  var dir=await sb.from('groups').select('id,name,description,city,category').eq('visibility','private').eq('group_kind','community').order('created_at',{ascending:false}).limit(40);
  var invites=inv.data||[],mine=req.data||[];
  var pendingIds=new Set(mine.map(function(x){return x.group_id}));
  var directory=(dir.data||[]).filter(function(g){return !state.roles.has(g.id)&&!pendingIds.has(g.id)});
  var gNames=await names('groups',invites.map(function(x){return x.group_id}).concat(mine.map(function(x){return x.group_id})),'id,name');
  var pNames=await names('profiles',invites.map(function(x){return x.inviter_id}),'id,display_name');
  var wasOpen=!!(host.querySelector('.o-gdir')||{}).open;
  host.replaceChildren();
  if(invites.length){
   var s1=section(T('دعوات إليك','Invitations reçues'),invites.length);
   invites.forEach(function(i){
    var row=el('div','o-grow');
    var info=el('div','o-grow-info');
    info.append(el('b','',(gNames.get(i.group_id)||{}).name||T('مجموعة','Groupe')));
    info.append(el('small','',T('دعاك ','Invité par ')+((pNames.get(i.inviter_id)||{}).display_name||T('عضو','un membre'))+' · '+when(i.created_at)));
    var acts=el('div','o-grow-actions');
    acts.append(btn('primary',T('قبول','Accepter'),function(){respondInvite(i,true,acts)}),btn('ghost',T('رفض','Refuser'),function(){respondInvite(i,false,acts)}));
    row.append(info,acts);s1.append(row);
   });
   host.append(s1);
  }
  if(mine.length){
   var s2=section(T('طلباتك قيد المراجعة','Vos demandes en attente'),mine.length);
   mine.forEach(function(r){
    var row=el('div','o-grow');
    var info=el('div','o-grow-info');
    info.append(el('b','',(gNames.get(r.group_id)||{}).name||T('مجموعة','Groupe')),el('small','',T('أُرسل ','Envoyée ')+when(r.created_at)));
    row.append(info,btn('ghost',T('إلغاء الطلب','Annuler'),function(){cancelRequest(r,row)}));
    s2.append(row);
   });
   host.append(s2);
  }
  if(directory.length){
   var det=el('details','o-gsec o-gdir');
   var sum=el('summary','',T('مجموعات خاصة يمكنك طلب الانضمام إليها','Groupes privés : demander à rejoindre')+' ('+num(directory.length)+')');
   det.append(sum);
   var list=el('div','o-gdir-list');
   directory.forEach(function(g){
    var row=el('div','o-grow');row.dataset.search=(g.name+' '+(g.description||'')+' '+(g.city||'')).toLowerCase();
    var info=el('div','o-grow-info');info.append(el('b','',g.name));
    var meta=[g.city,g.description].filter(Boolean).join(' · ');
    if(meta)info.append(el('small','',meta));
    row.append(info,btn('ghost',T('طلب انضمام','Demander à rejoindre'),function(){openRequestForm(g,row)}));
    list.append(row);
   });
   det.open=wasOpen;det.append(list);host.append(det);
   applySearch();
  }
  decorateCards();
 }catch(e){
  console.warn('[group-access]',e&&e.message)
 }finally{
  refreshing=false;
  if(again){again=false;setTimeout(refreshPanel,0)}
 }
}
function applySearch(){
 var q=(($('groupSearch')||{}).value||'').trim().toLowerCase();
 document.querySelectorAll('#rimGroupAccess .o-gdir-list .o-grow').forEach(function(r){r.hidden=!!q&&(r.dataset.search||'').indexOf(q)<0});
}
async function respondInvite(inv,accept,acts){
 Array.from(acts.querySelectorAll('button')).forEach(function(b){b.disabled=true});
 var r=await sb.rpc('rim_respond_group_invite_v102',{p_invite_id:inv.id,p_accept:accept});
 if(r.error){Array.from(acts.querySelectorAll('button')).forEach(function(b){b.disabled=false});toast(T('تعذر الرد على الدعوة: ','Impossible de répondre : ')+r.error.message);return}
 toast(accept?T('انضممت إلى المجموعة','Vous avez rejoint le groupe'):T('رفضت الدعوة','Invitation refusée'));
 if(window.rimRefreshGroups)await window.rimRefreshGroups();
 refreshPanel();
}
async function cancelRequest(req,row){
 var r=await sb.from('group_join_requests').delete().eq('id',req.id).eq('status','pending');
 if(r.error){toast(T('تعذر إلغاء الطلب: ','Impossible d’annuler : ')+r.error.message);return}
 toast(T('أُلغي الطلب','Demande annulée'));row.remove();refreshPanel();
}
/* نموذج طلب الانضمام مع رسالة اختيارية (حتى 300 حرف) */
function openRequestForm(g,row){
 var m=modal(T('طلب الانضمام إلى ','Rejoindre ')+g.name);
 m.body.append(el('p','o-muted',T('سيصل طلبك إلى مشرفي المجموعة. يمكنك إضافة رسالة قصيرة تعرّفهم بك.','Votre demande sera envoyée aux responsables. Vous pouvez ajouter un court message.')));
 var ta=el('textarea','o-gtext');ta.maxLength=300;ta.rows=4;ta.placeholder=T('رسالة اختيارية…','Message facultatif…');
 var count=el('small','o-muted','0/300');ta.addEventListener('input',function(){count.textContent=num(ta.value.length)+'/300'});
 var send=btn('primary',T('إرسال الطلب','Envoyer la demande'),async function(){
  send.disabled=true;
  var me=await uid();if(!me){toast(T('سجّل الدخول أولاً','Connectez-vous d’abord'));send.disabled=false;return}
  var r=await sb.from('group_join_requests').insert({group_id:g.id,user_id:me,message:ta.value.trim(),status:'pending'});
  if(r.error){send.disabled=false;toast(r.error.code==='23505'?T('لديك طلب قيد المراجعة بالفعل','Une demande est déjà en attente'):T('تعذر إرسال الطلب: ','Envoi impossible : ')+r.error.message);return}
  m.close();toast(T('أُرسل طلبك إلى مشرفي المجموعة','Demande envoyée aux responsables'));refreshPanel();
 });
 m.body.append(ta,count,send);ta.focus();
}
/* ---------- أزرار على بطاقات المجموعات ---------- */
function decorateCards(){
 document.querySelectorAll('#groupList .rim-group-card[data-group-id]').forEach(function(card){
  var gid=card.dataset.groupId;if(!ID.test(gid))return;
  var role=state.roles.get(gid);
  var bar=card.querySelector('.rim-group-actions');if(!bar||!role)return;
  var old=bar.querySelector('.o-gaccess-actions');if(old)old.remove();
  var box=el('span','o-gaccess-actions');
  var name=(card.querySelector('.rim-group-content b')||{}).textContent||'';
  box.append(btn('ghost',T('دعوة عضو','Inviter'),function(){openInvite({id:gid,name:name})}));
  if(role==='owner'||role==='moderator'){
   var n=state.pending.get(gid)||0;
   var b=btn('ghost',T('طلبات الانضمام','Demandes'),function(){openRequests({id:gid,name:name})});
   if(n)b.append(el('span','o-gbadge',num(n)));
   box.append(b);
  }
  bar.append(box);
 });
}
/* ---------- دعوة عضو ---------- */
function openInvite(g){
 var m=modal(T('دعوة إلى ','Inviter à ')+g.name);
 var input=el('input','search o-gsearch');input.type='search';input.placeholder=T('ابحث عن عضو بالاسم…','Rechercher un membre…');input.autocomplete='off';
 var list=el('div','o-gresults');
 m.body.append(input,list);input.focus();
 var timer=0,token=0;
 input.addEventListener('input',function(){
  clearTimeout(timer);
  timer=setTimeout(async function(){
   var q=input.value.trim();var mine=++token;
   if(q.length<2){list.replaceChildren();return}
   var me=await uid();if(!me)return;
   var esc=q.replace(/[\\%_]/g,'\\$&');
   var r=await sb.from('profiles').select('id,display_name,city').ilike('display_name','%'+esc+'%').neq('id',me).limit(10);
   var mem=await sb.from('group_members').select('user_id').eq('group_id',g.id).limit(1000);
   if(mine!==token)return;
   var inGroup=new Set((mem.data||[]).map(function(x){return x.user_id}));
   var rows=(r.data||[]).filter(function(p){return !inGroup.has(p.id)});
   list.replaceChildren();
   if(r.error){list.append(el('div','empty',T('تعذر البحث: ','Recherche impossible : ')+r.error.message));return}
   if(!rows.length){list.append(el('div','empty',T('لا يوجد أعضاء مطابقون أو غير منضمين.','Aucun membre correspondant hors du groupe.')));return}
   rows.forEach(function(p){
    var row=el('div','o-grow');var info=el('div','o-grow-info');info.append(el('b','',p.display_name||T('عضو','Membre')));if(p.city)info.append(el('small','',p.city));
    var b=btn('primary',T('دعوة','Inviter'),async function(){
     b.disabled=true;
     var x=await sb.from('group_invites').insert({group_id:g.id,inviter_id:me,invited_user_id:p.id,status:'pending'});
     if(x.error){
      if(x.error.code==='23505'){b.textContent=T('دعوة معلّقة','Déjà invité');return}
      b.disabled=false;toast(T('تعذرت الدعوة: ','Invitation impossible : ')+x.error.message);return;
     }
     b.textContent=T('تمت الدعوة','Invité');toast(T('أُرسلت الدعوة وسيصل العضو إشعاراً','Invitation envoyée'));
    });
    row.append(info,b);list.append(row);
   });
  },300);
 });
}
/* ---------- مراجعة طلبات الانضمام ---------- */
async function openRequests(g){
 var m=modal(T('طلبات الانضمام إلى ','Demandes pour ')+g.name);
 var list=el('div','o-gresults');m.body.append(list);
 list.append(el('div','empty',T('جارٍ التحميل…','Chargement…')));
 var r=await sb.from('group_join_requests').select('id,user_id,message,created_at').eq('group_id',g.id).eq('status','pending').order('created_at',{ascending:true}).limit(50);
 list.replaceChildren();
 if(r.error){list.append(el('div','empty',T('تعذر التحميل: ','Chargement impossible : ')+r.error.message));return}
 var rows=r.data||[];
 if(!rows.length){list.append(el('div','empty',T('لا توجد طلبات معلّقة.','Aucune demande en attente.')));return}
 var who=await names('profiles',rows.map(function(x){return x.user_id}),'id,display_name,city');
 rows.forEach(function(q){
  var p=who.get(q.user_id)||{};
  var row=el('div','o-grow o-greq');
  var info=el('div','o-grow-info');
  info.append(el('b','',p.display_name||T('عضو','Membre')),el('small','',[p.city,when(q.created_at)].filter(Boolean).join(' · ')));
  if(q.message)info.append(el('p','o-greq-msg',q.message));
  var acts=el('div','o-grow-actions');
  function decide(ok){
   Array.from(acts.querySelectorAll('button')).forEach(function(b){b.disabled=true});
   sb.rpc('rim_decide_group_join_request_v102',{p_request_id:q.id,p_approve:ok}).then(function(x){
    if(x.error){Array.from(acts.querySelectorAll('button')).forEach(function(b){b.disabled=false});toast(T('تعذر تنفيذ القرار: ','Décision impossible : ')+x.error.message);return}
    toast(ok?T('قُبل العضو في المجموعة','Membre accepté'):T('رُفض الطلب','Demande refusée'));
    row.remove();
    state.pending.set(g.id,Math.max(0,(state.pending.get(g.id)||1)-1));
    if(!list.querySelector('.o-greq'))list.append(el('div','empty',T('لا توجد طلبات معلّقة.','Aucune demande en attente.')));
    if(window.rimRefreshGroups)window.rimRefreshGroups();
   });
  }
  acts.append(btn('primary',T('قبول','Accepter'),function(){decide(true)}),btn('ghost',T('رفض','Refuser'),function(){decide(false)}));
  row.append(info,acts);list.append(row);
 });
}
/* ---------- ربط الشاشة ---------- */
var timer=0;
function schedule(){clearTimeout(timer);timer=setTimeout(refreshPanel,250)}
function watch(){
 var list=$('groupList');
 if(!list){document.addEventListener('DOMContentLoaded',watch,{once:true});return}
 new MutationObserver(schedule).observe(list,{childList:true});
 var search=$('groupSearch');if(search)search.addEventListener('input',applySearch);
 schedule();
}
window.addEventListener('rim:open-group-access',function(){
 var p=$('rimGroupAccess');if(p&&p.scrollIntoView)p.scrollIntoView({block:'start',behavior:'smooth'});
 refreshPanel();
});
sb.auth.onAuthStateChange(function(){schedule()});
window.rimModal=modal;
window.rimGroupAccessV117={refresh:refreshPanel};
watch();
})();
