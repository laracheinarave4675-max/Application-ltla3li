/* اطلعلي v110: متابعة الأعضاء. تظهر أدوات المتابعة في الملف العام بعد تفعيل مخطط البيانات.
   يستخدم تبويب الاشتراكات متابعات الأعضاء والصفحات، وتُطبَّق قواعد الخصوصية من RLS. */
(function(){
'use strict';
var sb=window.rimSupabase;
if(!sb)return;
var $=function(id){return document.getElementById(id)};
var ID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
var T=function(ar,fr){return window.rimT?window.rimT(ar,fr):ar};
function el(tag,cls,text){var e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e}
function toast(t){var n=$('toast');if(!n)return;n.textContent=t;n.style.display='block';clearTimeout(n._folTimer);n._folTimer=setTimeout(function(){n.style.display='none'},3000)}
function missing(e){return !!e&&(e.code==='PGRST205'||e.code==='PGRST202'||e.code==='42P01'||e.code==='42883'||/does not exist|schema cache|Could not find/i.test(e.message||''))}
var supported=null;
async function hasFollows(){
 if(supported!==null)return supported;
 var r=await sb.from('user_follows').select('followee_id').limit(1);
 if(!r.error){supported=true;return true}
 if(missing(r.error)){supported=false;return false}
 return false;
}
async function uid(){var s=await sb.auth.getSession();return s&&s.data&&s.data.session?s.data.session.user.id:null}
window.rimFollowingIds=async function(){
 var me=await uid();if(!me)return null;
 var users=[],pages=[];
 if(await hasFollows()){
  var a=await sb.from('user_follows').select('followee_id').eq('follower_id',me).limit(500);
  if(a.error)return null;
  users=(a.data||[]).map(function(x){return x.followee_id}).filter(function(x){return ID.test(x)});
 }
 var b=await sb.from('page_followers').select('page_id').eq('user_id',me).limit(500);
 if(b.error&& !missing(b.error))return null;
 pages=(b.data||[]).map(function(x){return x.page_id}).filter(function(x){return ID.test(x)});
 return {users:users,pages:pages};
};
function ensureUi(){
 var actions=document.querySelector('#publicProfile .rim-public-actions');
 var stats=$('rimPublicStats');
 if(!actions||!stats)return null;
 var btn=$('rimPublicFollow');
 if(!btn){
  btn=el('button','ghost','');btn.id='rimPublicFollow';btn.type='button';
  var msg=$('rimPublicMessage');
  if(msg&&msg.nextSibling)actions.insertBefore(btn,msg.nextSibling);else actions.append(btn);
 }
 var line=$('rimPublicFollowStats');
 if(!line){line=el('div','o-follow-stats');line.id='rimPublicFollowStats';stats.parentNode.insertBefore(line,stats)}
 return {btn:btn,line:line};
}
function paintStats(ui,row){
 ui.line.replaceChildren();
 var f=el('span','',T('المتابِعون','Abonnés')+': '+Number(row.followers_count||0).toLocaleString('ar-MR'));
 var g=el('span','',T('يتابع','Abonnements')+': '+Number(row.following_count||0).toLocaleString('ar-MR'));
 ui.line.append(f,g);
 ui.btn.textContent=row.i_follow?T('إلغاء المتابعة','Ne plus suivre'):T('متابعة','Suivre');
 ui.btn.classList.toggle('o-following',!!row.i_follow);
 ui.btn.setAttribute('aria-pressed',row.i_follow?'true':'false');
}
var current=0;
async function paintProfile(id){
 var ui=ensureUi();if(!ui)return;
 var ticket=++current;
 ui.btn.hidden=true;ui.line.hidden=true;
 if(!ID.test(id)||!(await hasFollows()))return;
 var me=await uid();if(!me||me===id)return;
 var r=await sb.rpc('rim_follow_stats_v110',{target_id:id});
 if(ticket!==current)return;
 if(r.error||!r.data||!r.data.length)return;
 var row=r.data[0];
 ui.btn.hidden=false;ui.line.hidden=false;paintStats(ui,row);
 ui.btn.onclick=async function(){
  if(ui.btn.disabled)return;
  ui.btn.disabled=true;
  var now=ui.btn.getAttribute('aria-pressed')==='true';
  var x=now?await sb.from('user_follows').delete().eq('follower_id',me).eq('followee_id',id)
           :await sb.from('user_follows').insert({follower_id:me,followee_id:id});
  ui.btn.disabled=false;
  if(x.error){toast(T('تعذرت المتابعة: ','Impossible de suivre : ')+x.error.message);return}
  var again=await sb.rpc('rim_follow_stats_v110',{target_id:id});
  if(ticket!==current)return;
  if(!again.error&&again.data&&again.data.length)paintStats(ui,again.data[0]);
  toast(now?T('أُلغيت المتابعة','Vous ne suivez plus ce membre'):T('أنت تتابع هذا العضو الآن','Vous suivez ce membre'));
  document.dispatchEvent(new Event('rim:feed-refresh'));
 };
}
document.addEventListener('rim:public-profile',function(e){paintProfile(e.detail&&e.detail.id)});
sb.auth.onAuthStateChange(function(){supported=null});
})();