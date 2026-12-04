/* اطلعلي v96: إعادة النشر على المنشورات. يستخدم جدول post_reposts وسياسات RLS الحالية (القراءة للمنشورات المرئية فقط، والإدراج والحذف لصاحب الحساب). */
(function(){
'use strict';
var sb=window.rimSupabase;
if(!sb)return;
var ICON='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M17 3l4 4-4 4"/><path d="M3 11V9a2 2 0 0 1 2-2h16"/><path d="M7 21l-4-4 4-4"/><path d="M21 13v2a2 2 0 0 1-2 2H3"/></svg>';
var uid=null,state=new Map(),running=false,pending=false;
function toast(t){var n=document.getElementById('toast');if(!n)return;n.textContent=t;n.style.display='block';clearTimeout(n._rpTimer);n._rpTimer=setTimeout(function(){n.style.display='none'},2800)}
function paint(btn,st){
 btn.classList.toggle('reposted',!!st.mine);
 btn.setAttribute('aria-pressed',st.mine?'true':'false');
 btn.setAttribute('aria-label',(st.mine?'إلغاء إعادة النشر':'إعادة النشر')+(st.count?' ('+st.count+')':''));
 btn.innerHTML=ICON+(st.count?'<span>'+st.count.toLocaleString('ar-MR')+'</span>':'');
}
function paintAll(id,st){Array.prototype.forEach.call(document.querySelectorAll('.o-repost[data-rp-id="'+id+'"]'),function(b){paint(b,st);b.disabled=false})}
function addButtons(posts){
 posts.forEach(function(post){
  if(post.querySelector('.o-repost'))return;
  var actions=post.querySelector('.actions');
  if(!actions)return;
  var id=post.dataset.postId;
  var b=document.createElement('button');
  b.type='button';b.className='o-repost';b.setAttribute('data-rp-id',id);
  paint(b,state.get(id)||{count:0,mine:false});
  b.addEventListener('click',function(){toggle(id,b)});
  var kids=actions.querySelectorAll(':scope>button:not(.o-repost)');
  actions.insertBefore(b,kids[2]||null);
 });
}
async function refresh(feed){
 if(running){pending=true;return}
 running=true;
 try{
  var posts=Array.prototype.slice.call(feed.querySelectorAll('article.post[data-post-id]'));
  if(!posts.length)return;
  if(!uid){var s=await sb.auth.getSession();uid=s&&s.data&&s.data.session?s.data.session.user.id:null}
  if(!uid)return;
  var ids=posts.map(function(p){return p.dataset.postId});
  var r=await sb.from('post_reposts').select('post_id,user_id').in('post_id',ids);
  if(r.error)return;
  var fresh=new Map();
  ids.forEach(function(id){fresh.set(id,{count:0,mine:false})});
  (r.data||[]).forEach(function(row){var st=fresh.get(row.post_id);if(!st)return;st.count++;if(row.user_id===uid)st.mine=true});
  fresh.forEach(function(st,id){state.set(id,st)});
  addButtons(Array.prototype.slice.call(feed.querySelectorAll('article.post[data-post-id]')));
 }catch(e){}
 finally{running=false;if(pending){pending=false;refresh(feed)}}
}
async function toggle(id,btn){
 if(!uid)return;
 var before=state.get(id)||{count:0,mine:false};
 var after={count:Math.max(0,before.count+(before.mine?-1:1)),mine:!before.mine};
 btn.disabled=true;
 state.set(id,after);paintAll(id,after);btn.disabled=true;
 var r=before.mine
  ?await sb.from('post_reposts').delete().eq('post_id',id).eq('user_id',uid)
  :await sb.from('post_reposts').insert({post_id:id,user_id:uid});
 if(r&&r.error){state.set(id,before);paintAll(id,before);toast('تعذر تحديث إعادة النشر: '+r.error.message);return}
 btn.disabled=false;
 toast(after.mine?'أعدت نشر المنشور':'أُلغيت إعادة النشر');
}
function start(){
 var feed=document.getElementById('feed');
 if(!feed)return;
 sb.auth.onAuthStateChange(function(_e,s){uid=s&&s.user?s.user.id:null;state.clear()});
 refresh(feed);
 new MutationObserver(function(){refresh(feed)}).observe(feed,{childList:true});
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();
