/* اطلعلي v120: جمهور متقدم للمنشورات + الأصدقاء المقيّدون + تقييد المنشورات القديمة.
   الخياران «الأصدقاء ما عدا…» و«أصدقاء محددون» يظهران بعد تطبيق ملف الترحيل 20261215120000 فقط.
   قرار من يرى المنشور تتخذه القاعدة (private.can_read_post) ولا تعتمد الواجهة على أي شرط محلي.
   عند النشر يُحفظ المنشور أولاً «لي فقط» ثم تُكتب القائمة ثم يُحوَّل الجمهور، فلا تُوجد لحظة يرى فيها مستثنى المنشور. */
(function(){
'use strict';
var sb=window.rimSupabase;
if(!sb)return;
var $=function(id){return document.getElementById(id)};
var T=function(ar,fr){return window.rimT?window.rimT(ar,fr):ar};
var ID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
var ADV=['friends_except','specific_friends'];
function el(tag,cls,text){var e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e}
function btn(cls,text,fn){var b=el('button',cls,text);b.type='button';if(fn)b.addEventListener('click',fn);return b}
function toast(t){var n=$('toast');if(!n)return;n.textContent=t;n.style.display='block';clearTimeout(n._auTimer);n._auTimer=setTimeout(function(){n.style.display='none'},3200)}
function missing(e){return !!e&&(e.code==='PGRST205'||e.code==='42P01'||/does not exist|schema cache|Could not find/i.test(e.message||''))}
var flags={audience:null,restrict:null},retryAt=0,uid=null,friendCache=null;
async function probe(table,col){
 if(Date.now()<retryAt)return null;
 var r=await sb.from(table).select(col).limit(1);
 if(!r.error)return true;
 if(missing(r.error))return false;
 retryAt=Date.now()+30000;
 return null;
}
async function audienceSupported(){if(flags.audience===null){var v=await probe('post_audience_members','post_id');if(v!==null)flags.audience=v;return !!v}return flags.audience}
async function restrictSupported(){if(flags.restrict===null){var v=await probe('friend_restrictions','owner_id');if(v!==null)flags.restrict=v;return !!v}return flags.restrict}
async function me(){if(uid)return uid;var s=await sb.auth.getSession();uid=s&&s.data&&s.data.session?s.data.session.user.id:null;return uid}
sb.auth.onAuthStateChange(function(_e,s){var nu=s&&s.user?s.user.id:null;if(nu!==uid){uid=nu;flags.audience=null;flags.restrict=null;friendCache=null}});
/* ---------- قائمة الأصدقاء ---------- */
async function friends(){
 if(friendCache&&Date.now()-friendCache.t<60000)return friendCache.list;
 var u=await me();if(!u)return [];
 var r=await sb.from('friend_requests').select('sender_id,recipient_id,status').or('sender_id.eq.'+u+',recipient_id.eq.'+u).limit(1000);
 if(r.error)return [];
 var ids=Array.from(new Set((r.data||[]).filter(function(x){return x.status==='accepted'}).map(function(x){return x.sender_id===u?x.recipient_id:x.sender_id}))).filter(function(x){return ID.test(x)});
 var list=[];
 if(ids.length){var p=await sb.from('profiles').select('id,display_name,city').in('id',ids).limit(1000);list=(p.data||[]).map(function(x){return {id:x.id,name:x.display_name||T('عضو','Membre'),city:x.city||''}}).sort(function(a,b){return a.name.localeCompare(b.name,'ar')})}
 friendCache={t:Date.now(),list:list};
 return list;
}
/* ---------- نافذة اختيار الأصدقاء: تعيد مجموعة المعرّفات المختارة أو null عند الإلغاء ---------- */
function pick(o){
 return new Promise(async function(resolve){
  var modal=window.rimModal;if(!modal){resolve(null);return}
  var m=modal(o.title,document.querySelector('dialog[open]')||document.body);var done=false;
  function finish(v){if(done)return;done=true;m.close();resolve(v)}
  var observer=new MutationObserver(function(){if(!document.body.contains(m.body)&&!done){done=true;observer.disconnect();resolve(null)}});
  observer.observe(document.body,{childList:true,subtree:true});
  if(o.hint)m.body.append(el('p','o-muted',o.hint));
  var search=el('input','search o-gsearch');search.type='search';search.placeholder=T('ابحث في أصدقائك…','Rechercher parmi vos amis…');
  var list=el('div','o-gresults o-gpick');
  var count=el('small','o-muted','');
  var ok=btn('primary',o.confirm||T('تم','Terminé'),function(){observer.disconnect();finish(new Set(selected))});
  m.body.append(search,list,count,ok);
  var selected=new Set(Array.from(o.selected||[]));
  var all=await friends();
  function paintCount(){count.textContent=selected.size.toLocaleString('ar-MR')+' '+T('مختار','sélectionné(s)')}
  function paint(){
   var q=search.value.trim().toLowerCase();list.replaceChildren();
   var rows=all.filter(function(f){return !q||f.name.toLowerCase().indexOf(q)>-1});
   if(!all.length){list.append(el('div','empty',T('لا يوجد أصدقاء بعد.','Aucun ami pour l’instant.')));return}
   if(!rows.length){list.append(el('div','empty',T('لا نتائج.','Aucun résultat.')));return}
   rows.forEach(function(f){
    var row=el('label','o-grow o-gpick-row');
    var cb=el('input');cb.type='checkbox';cb.checked=selected.has(f.id);
    cb.addEventListener('change',function(){if(cb.checked)selected.add(f.id);else selected.delete(f.id);paintCount()});
    var info=el('div','o-grow-info');info.append(el('b','',f.name));if(f.city)info.append(el('small','',f.city));
    row.append(info,cb);list.append(row);
   });
  }
  search.addEventListener('input',paint);paint();paintCount();
 });
}
/* ---------- نافذة النشر ---------- */
var selection={mode:null,ids:new Set()};
var LABEL={friends_except:T('الأصدقاء ما عدا…','Amis sauf…'),specific_friends:T('أصدقاء محددون…','Amis précis…')};
async function setupComposer(){
 var sel=$('postVisibility');if(!sel||sel.dataset.v120)return;
 if(!(await audienceSupported()))return;
 sel.dataset.v120='1';
 ADV.forEach(function(v){var o=new Option(LABEL[v],v);sel.append(o)});
 var prev=sel.value;
 sel.addEventListener('change',async function(){
  var v=sel.value;
  if(ADV.indexOf(v)>-1){
   var chosen=await pick({
    title:v==='friends_except'?T('إخفاء المنشور عن…','Masquer la publication pour…'):T('من يرى هذا المنشور؟','Qui peut voir cette publication ?'),
    hint:v==='friends_except'?T('سيراه كل أصدقائك عدا من تختارهم هنا.','Tous vos amis la verront sauf ceux que vous choisissez.'):T('سيراه الأصدقاء الذين تختارهم فقط.','Seuls les amis choisis la verront.'),
    selected:selection.mode===v?selection.ids:new Set(),confirm:T('تأكيد الاختيار','Valider')});
   if(!chosen||!chosen.size){sel.value=prev;return}
   selection={mode:v,ids:chosen};prev=v;
   sel.querySelector('option[value="'+v+'"]').textContent=LABEL[v].replace('…','')+' ('+chosen.size.toLocaleString('ar-MR')+')';
  }else{selection={mode:null,ids:new Set()};prev=v}
 });
}
function composerNeedsAudience(){var s=$('postVisibility');return !!s&&ADV.indexOf(s.value)>-1}
/* يُستدعى من كود النشر بعد إدراج المنشور بقيمة only_me؛ أي فشل يرمي خطأ فيحذف كود النشر المنشور كاملاً */
async function finishPublish(postId){
 var sel=$('postVisibility');
 if(!sel||ADV.indexOf(sel.value)<0)return;
 if(selection.mode!==sel.value||!selection.ids.size)throw new Error(T('اختر الأصدقاء أولاً','Choisissez d’abord les amis'));
 var rows=Array.from(selection.ids).filter(function(x){return ID.test(x)}).map(function(x){return {post_id:postId,user_id:x}});
 var ins=await sb.from('post_audience_members').insert(rows);
 if(ins.error)throw ins.error;
 var up=await sb.from('posts').update({visibility:selection.mode}).eq('id',postId);
 if(up.error)throw up.error;
 selection={mode:null,ids:new Set()};
 sel.value='friends';
 ADV.forEach(function(v){var o=sel.querySelector('option[value="'+v+'"]');if(o)o.textContent=LABEL[v]});
}
/* ---------- تغيير جمهور منشور موجود من قائمة المنشور ---------- */
async function change(o,mode){
 /* اقرأ القائمة الحالية دائماً، لا عند إعادة اختيار النوع نفسه فقط؛ نحتاجها للتراجع الآمن. */
 var oldVisibility=o.visibility||'friends';
 var prev=await sb.from('post_audience_members').select('user_id').eq('post_id',o.id).limit(1000);
 if(prev.error){toast(T('تعذر قراءة جمهور المنشور: ','Impossible de lire l’audience : ')+prev.error.message);return false}
 var oldRows=(prev.data||[]).filter(function(x){return ID.test(x.user_id)}).map(function(x){return {post_id:o.id,user_id:x.user_id}});
 var cur=new Set(oldRows.map(function(x){return x.user_id}));
 var chosen=await pick({title:mode==='friends_except'?T('إخفاء المنشور عن…','Masquer la publication pour…'):T('من يرى هذا المنشور؟','Qui peut voir cette publication ?'),
  hint:mode==='friends_except'?T('سيراه كل أصدقائك عدا من تختارهم هنا.','Tous vos amis la verront sauf ceux que vous choisissez.'):T('سيراه الأصدقاء الذين تختارهم فقط.','Seuls les amis choisis verront cette publication.'),
  selected:cur,confirm:T('حفظ','Enregistrer')});
 if(!chosen||!chosen.size)return false;
 var rows=Array.from(chosen).filter(function(x){return ID.test(x)}).map(function(x){return {post_id:o.id,user_id:x}});
 if(!rows.length)return false;
 var hide=await sb.from('posts').update({visibility:'only_me'}).eq('id',o.id); /* لا نافذة يرى فيها مستثنى المنشور */
 if(hide.error){toast(T('تعذر تغيير الجمهور: ','Modification impossible : ')+hide.error.message);return false}
 var del=await sb.from('post_audience_members').delete().eq('post_id',o.id);
 if(del.error){
  await sb.from('posts').update({visibility:oldVisibility}).eq('id',o.id);
  toast(T('تعذر تحديث القائمة: ','Impossible de mettre à jour la liste : ')+del.error.message);return false;
 }
 var ins=await sb.from('post_audience_members').insert(rows);
 if(ins.error){
  /* لا نعيد إظهار المنشور قبل استرجاع قائمة جمهوره السابقة كاملة. */
  var restored=oldRows.length?await sb.from('post_audience_members').insert(oldRows):{error:null};
  if(!restored.error){await sb.from('posts').update({visibility:oldVisibility}).eq('id',o.id)}
  else{toast(T('تعذر الحفظ والاسترجاع؛ بقي المنشور مخفياً «لي فقط» لحمايته. ','Échec de sauvegarde et de restauration ; la publication reste privée. ')+restored.error.message);return false}
  toast(T('تعذر حفظ القائمة، أُعيد الجمهور السابق. ','Liste non enregistrée ; audience précédente restaurée. ')+ins.error.message);return false;
 }
 var fin=await sb.from('posts').update({visibility:mode}).eq('id',o.id);
 if(fin.error){toast(T('بقي المنشور «لي فقط» لأن التحويل فشل: ','La publication reste privée : ')+fin.error.message);return false}
 return true;
}
function menuItems(){return flags.audience?[['friends_except',LABEL.friends_except,'users',true],['specific_friends',LABEL.specific_friends,'users',true]]:[]}
/* ---------- بطاقة في الإعدادات: المقيّدون وتقييد المنشورات القديمة ---------- */
async function restrictionIds(){
 var u=await me();var r=await sb.from('friend_restrictions').select('restricted_id').eq('owner_id',u).limit(1000);
 return r.error?null:new Set((r.data||[]).map(function(x){return x.restricted_id}));
}
function card(host){
 var c=el('section','panel rim-setting-card');c.id='rimAudienceCardV120';
 var title=el('div','rim-setting-title'),t=el('div');
 title.append(el('span','rim-setting-icon','👥'));t.append(el('b','',T('الجمهور والأصدقاء المقيّدون','Audience et amis restreints')),el('small','',T('تحكم بمن يرى منشوراتك الحالية والقديمة','Contrôlez qui voit vos publications')));
 title.append(t);c.append(title);
 var restrictBtn=btn('ghost',T('إدارة قائمة الأصدقاء المقيّدين','Gérer la liste restreinte'),async function(){
  var cur=await restrictionIds();if(!cur){toast(T('تعذر تحميل القائمة','Chargement impossible'));return}
  var chosen=await pick({title:T('الأصدقاء المقيّدون','Amis restreints'),hint:T('يبقون أصدقاء لكنهم لا يرون إلا منشوراتك العامة، ولن يعرفوا بذلك.','Ils restent amis mais ne voient que vos publications publiques, sans le savoir.'),selected:cur,confirm:T('حفظ','Enregistrer')});
  if(!chosen)return;
  var u=await me();
  var remove=Array.from(cur).filter(function(x){return !chosen.has(x)});
  var add=Array.from(chosen).filter(function(x){return !cur.has(x)&&ID.test(x)});
  if(remove.length){var d=await sb.from('friend_restrictions').delete().eq('owner_id',u).in('restricted_id',remove);if(d.error){toast(T('تعذر الحفظ: ','Échec : ')+d.error.message);return}}
  if(add.length){var i=await sb.from('friend_restrictions').insert(add.map(function(x){return {owner_id:u,restricted_id:x}}));if(i.error){toast(T('تعذر الحفظ: ','Échec : ')+i.error.message);return}}
  toast(T('حُفظت القائمة','Liste enregistrée'));
 });
 restrictBtn.hidden=!flags.restrict;
 var limit=btn('ghost',T('تقييد منشوراتي القديمة للأصدقاء فقط','Limiter mes anciennes publications aux amis'),async function(){
  if(!(window.rimConfirm?await window.rimConfirm('كل منشوراتك العامة السابقة ستصبح للأصدقاء فقط. المتابعة؟','تقييد المنشورات'):false))return;
  var u=await me();
  var r=await sb.from('posts').update({visibility:'friends'}).eq('author_id',u).eq('visibility','public').is('page_id',null).is('group_id',null).select('id');
  if(r.error){toast(T('تعذر التقييد: ','Échec : ')+r.error.message);return}
  toast(T('قُيِّد ','Limitées : ')+(r.data||[]).length.toLocaleString('ar-MR')+T(' منشور للأصدقاء فقط',' publication(s) aux amis'));
  document.dispatchEvent(new Event('rim:feed-refresh'));
 });
 c.append(restrictBtn,limit,el('small','filehint',T('المنشورات التي نُشرت سابقاً بروابط الصور العامة قد تبقى قابلة للفتح لمن يحتفظ بالرابط.','Les liens d’images déjà partagés peuvent rester ouverts à ceux qui les ont conservés.')));
 host.append(c);
}
async function mountSettings(){
 var grid=document.querySelector('#settings .rim-settings-grid');
 if(!grid||$('rimAudienceCardV120'))return;
 if(!(await me()))return;
 await restrictSupported();
 if($('rimAudienceCardV120'))return;
 card(grid);
}
/* ---------- تشغيل ---------- */
function start(){
 setupComposer();mountSettings();
 var timer=0;
 var obs=new MutationObserver(function(){clearTimeout(timer);timer=setTimeout(function(){setupComposer();mountSettings()},300)});
 obs.observe(document.body,{childList:true,subtree:true});
}
window.rimAudienceV120={finishPublish:finishPublish,change:change,menuItems:menuItems,ready:function(){return !!flags.audience},needsAudience:composerNeedsAudience};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();
