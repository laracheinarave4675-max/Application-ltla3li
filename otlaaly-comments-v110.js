/* اطلعلي v110: ردود التعليقات بمستوى واحد وإعجاب بالتعليقات.
   لا يُفعّل الواجهة المحسّنة إلا عند وجود parent_id وcomment_likes في قاعدة البيانات. */
(function(){
'use strict';
var sb=window.rimSupabase;
if(!sb)return;
var $=function(id){return document.getElementById(id)};
var T=function(ar,fr){return window.rimT?window.rimT(ar,fr):ar};
function el(tag,cls,text){var e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e}
function toast(t){var n=$('toast');if(!n)return;n.textContent=t;n.style.display='block';clearTimeout(n._cmtTimer);n._cmtTimer=setTimeout(function(){n.style.display='none'},3000)}
function missing(e){return !!e&&(e.code==='PGRST205'||e.code==='PGRST204'||e.code==='42P01'||e.code==='42703'||/does not exist|schema cache|Could not find/i.test(e.message||''))}
function when(iso){
 var s=Math.round((Date.now()-new Date(iso).getTime())/1000);
 if(!isFinite(s)||s<60)return T('قبل قليل','à l’instant');
 if(s<3600)return T('قبل '+Math.floor(s/60).toLocaleString('ar-MR')+' د','il y a '+Math.floor(s/60)+' min');
 if(s<86400)return T('قبل '+Math.floor(s/3600).toLocaleString('ar-MR')+' س','il y a '+Math.floor(s/3600)+' h');
 return T('قبل '+Math.floor(s/86400).toLocaleString('ar-MR')+' يوم','il y a '+Math.floor(s/86400)+' j');
}
var cap=null;
async function capabilities(){
 if(cap)return cap;
 var a=await sb.from('comments').select('parent_id').limit(1);
 var b=await sb.from('comment_likes').select('comment_id').limit(1);
 if((a.error&&!missing(a.error))||(b.error&&!missing(b.error)))return {replies:false,likes:false};
 cap={replies:!a.error,likes:!b.error};
 return cap;
}
sb.auth.onAuthStateChange(function(){cap=null});
var reply=null,banner=null;
function clearReply(){reply=null;if(banner){banner.remove();banner=null}}
function setReply(postId,topId,name,composer){
 reply={postId:postId,id:topId};
 if(banner)banner.remove();
 banner=el('div','o-reply-banner');
 var label=el('span','',T('الرد على ','Réponse à '));label.append(el('b','',name));
 var x=el('button','o-reply-cancel','✕');x.type='button';x.setAttribute('aria-label',T('إلغاء الرد','Annuler la réponse'));
 x.addEventListener('click',clearReply);banner.append(label,x);
 if(composer&&composer.parentNode){composer.parentNode.insertBefore(banner,composer);composer.focus()}
}
window.rimCommentExtra=function(postId){return reply&&reply.postId===postId?{parent_id:reply.id}:{}};
window.rimCommentSent=clearReply;
function comment(c,ctx){
 var row=el('article',ctx.child?'o-comment o-reply':'o-comment');row.dataset.commentId=c.id;
 var who=(c.author&&c.author.display_name)||T('عضو اطلعلي','Membre Rim');
 var head=el('div','o-comment-head');head.append(el('b','',who),el('small','',when(c.created_at)));
 row.append(head,el('p','posttext',c.body||''));
 var bar=el('div','o-comment-actions');
 if(ctx.cap.likes){
  var like=el('button','o-comment-like');like.type='button';
  var paint=function(){var n=ctx.likes.count[c.id]||0,on=ctx.likes.mine.has(c.id);like.textContent=(on?'♥ ':'♡ ')+(n?n.toLocaleString('ar-MR'):T('أعجبني','J’aime'));like.classList.toggle('on',on);like.setAttribute('aria-pressed',on?'true':'false')};
  paint();
  like.addEventListener('click',async function(){
   if(!ctx.uid){toast(T('سجّل الدخول للإعجاب بالتعليق','Connectez-vous pour aimer ce commentaire'));return}
   if(like.disabled)return;like.disabled=true;
   var on=ctx.likes.mine.has(c.id);
   var r=on?await sb.from('comment_likes').delete().eq('comment_id',c.id).eq('user_id',ctx.uid):await sb.from('comment_likes').insert({comment_id:c.id,user_id:ctx.uid});
   like.disabled=false;
   if(r.error){toast(T('تعذر تسجيل الإعجاب: ','Impossible d’aimer : ')+r.error.message);return}
   if(on){ctx.likes.mine.delete(c.id);ctx.likes.count[c.id]=Math.max(0,(ctx.likes.count[c.id]||1)-1)}
   else{ctx.likes.mine.add(c.id);ctx.likes.count[c.id]=(ctx.likes.count[c.id]||0)+1}
   paint();
  });
  bar.append(like);
 }
 if(ctx.cap.replies&&ctx.composer){
  var rb=el('button','o-comment-reply-btn',T('رد','Répondre'));rb.type='button';
  rb.addEventListener('click',function(){setReply(ctx.postId,ctx.topId||c.id,who,ctx.composer)});
  bar.append(rb);
 }
 if(bar.childNodes.length)row.append(bar);
 return row;
}
async function render(host,postId,opts){
 opts=opts||{};
 var c=await capabilities();
 if(!c.replies&&!c.likes)return false;
 clearReply();
 var s=await sb.auth.getSession(),me=s&&s.data&&s.data.session?s.data.session.user.id:null;
 var sel='id,author_id,body,created_at,author:profiles!comments_author_id_fkey(display_name)'+(c.replies?',parent_id':'');
 var r=await sb.from('comments').select(sel).eq('post_id',postId).order('created_at',{ascending:true}).limit(300);
 host.replaceChildren();
 if(r.error){host.append(el('div','empty',T('تعذر تحميل التعليقات: ','Impossible de charger les commentaires : ')+r.error.message));return true}
 var rows=r.data||[];
 if(opts.onCount)opts.onCount(rows.length);
 if(!rows.length){host.append(el('div','empty',T('لا توجد تعليقات بعد. ابدأ الحوار باحترام.','Aucun commentaire. Lancez la discussion avec respect.')));return true}
 var likes={count:{},mine:new Set()};
 if(c.likes){
  var l=await sb.from('comment_likes').select('comment_id,user_id').in('comment_id',rows.map(function(x){return x.id})).limit(5000);
  if(!l.error)(l.data||[]).forEach(function(x){likes.count[x.comment_id]=(likes.count[x.comment_id]||0)+1;if(x.user_id===me)likes.mine.add(x.comment_id)});
 }
 var ids=new Set(rows.map(function(x){return x.id})),kids={},tops=[];
 rows.forEach(function(x){if(c.replies&&x.parent_id&&ids.has(x.parent_id))(kids[x.parent_id]=kids[x.parent_id]||[]).push(x);else tops.push(x)});
 var base={cap:c,likes:likes,uid:me,postId:postId,composer:opts.composer||null};
 tops.forEach(function(t){
  var node=comment(t,Object.assign({},base,{child:false})),list=kids[t.id]||[];
  if(list.length){var wrap=el('div','o-replies');list.forEach(function(k){wrap.append(comment(k,Object.assign({},base,{child:true,topId:t.id})))});node.append(wrap)}
  host.append(node);
 });
 return true;
}
window.rimCommentsV110={render:render,capabilities:capabilities,clearReply:clearReply};
})();