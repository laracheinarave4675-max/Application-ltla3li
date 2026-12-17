/* اطلعلي v118: مشاهدات القصص. تُسجَّل مشاهدة العضو لقصة غيره مرة واحدة، ويرى صاحب القصة عدد المشاهدين وأسماءهم.
   يعمل بعد تطبيق ملف الترحيل 20261214120000 فقط (الجدول story_views). السياسات تمنع غير صاحب القصة من قراءة المشاهدات. */
(function(){
'use strict';
var sb=window.rimSupabase;
if(!sb)return;
var $=function(id){return document.getElementById(id)};
var T=function(ar,fr){return window.rimT?window.rimT(ar,fr):ar};
var ID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function el(tag,cls,text){var e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e}
function missing(e){return !!e&&(e.code==='PGRST205'||e.code==='42P01'||/does not exist|schema cache|Could not find/i.test(e.message||''))}
function when(iso){
 var s=Math.round((Date.now()-new Date(iso).getTime())/1000),n=function(x){return x.toLocaleString('ar-MR')};
 if(!isFinite(s)||s<60)return T('الآن','à l’instant');
 if(s<3600)return T('قبل '+n(Math.floor(s/60))+' د','il y a '+Math.floor(s/60)+' min');
 return T('قبل '+n(Math.floor(s/3600))+' س','il y a '+Math.floor(s/3600)+' h');
}
var supported=null,seen=new Set(),current=0;
async function hasViews(){
 if(supported!==null)return supported;
 var r=await sb.from('story_views').select('story_id').limit(1);
 if(!r.error){supported=true;return true}
 if(missing(r.error)){supported=false;return false}
 return false;
}
sb.auth.onAuthStateChange(function(){supported=null});
async function uid(){var s=await sb.auth.getSession();return s&&s.data&&s.data.session?s.data.session.user.id:null}
function ensureButton(){
 var b=$('rimStoryViewsBtn');
 if(!b){
  var del=$('storyDeleteV135');if(!del||!del.parentNode)return null;
  b=el('button','ghost o-story-views','');b.id='rimStoryViewsBtn';b.type='button';b.hidden=true;
  del.parentNode.insertBefore(b,del);
 }
 return b;
}
async function showOwner(id){
 var b=ensureButton();if(!b)return;
 b.hidden=true;
 var ticket=++current;
 var r=await sb.from('story_views').select('viewer_id,created_at').eq('story_id',id).order('created_at',{ascending:false}).limit(200);
 if(ticket!==current||r.error)return;
 var rows=r.data||[];
 b.hidden=false;b.textContent='👁 '+rows.length.toLocaleString('ar-MR')+' '+T('مشاهدة','vues');
 b.onclick=async function(){
  var modal=window.rimModal;if(!modal)return;
  var m=modal(T('من شاهد قصتك','Qui a vu votre story'),$('rimStoryViewerDialog'));
  if(!rows.length){m.body.append(el('div','empty',T('لا توجد مشاهدات بعد.','Aucune vue pour l’instant.')));return}
  var ids=Array.from(new Set(rows.map(function(x){return x.viewer_id}))).filter(function(x){return ID.test(x)});
  var p=await sb.from('profiles').select('id,display_name,city').in('id',ids).limit(200);
  var who=new Map((p.data||[]).map(function(x){return [x.id,x]}));
  rows.forEach(function(v){
   var pr=who.get(v.viewer_id)||{};
   var row=el('div','o-grow'),info=el('div','o-grow-info');
   info.append(el('b','',pr.display_name||T('عضو','Membre')),el('small','',[pr.city,when(v.created_at)].filter(Boolean).join(' · ')));
   row.append(info);m.body.append(row);
  });
 };
}
document.addEventListener('rim:story-render',async function(e){
 var d=e.detail||{};if(!ID.test(d.id))return;
 if(!(await hasViews())){var b=$('rimStoryViewsBtn');if(b)b.hidden=true;return}
 var u=await uid();if(!u)return;
 if(d.mine){showOwner(d.id);return}
 var b2=$('rimStoryViewsBtn');if(b2)b2.hidden=true;
 if(seen.has(d.id))return;
 seen.add(d.id);
 var r=await sb.from('story_views').insert({story_id:d.id,viewer_id:u});
 if(r.error&&r.error.code!=='23505')seen.delete(d.id);
});
})();
