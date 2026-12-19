/* اطلعلي v110: ردود على التعليقات (مستوى واحد) وإعجاب بالتعليقات.
   يعمل بعد تطبيق ملف الترحيل 20261213120000 فقط: العمود comments.parent_id والجدول comment_likes.
   قبل ذلك يعيد render القيمة false فيبقى عرض التعليقات القديم كما هو. النص يُكتب بـ textContent دائماً. */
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
 if((a.error&&!missing(a.error))||(b.error&&!missing(b.error)))return {replies:false,likes:false,reactions:false};
 var rx=b.error?{error:true}:await sb.from('comment_likes').select('reaction').limit(1);
 cap={replies:!a.error,likes:!b.error,reactions:!b.error&&!rx.error};
 return cap;
}
sb.auth.onAuthStateChange(function(){cap=null});
/* حالة الرد الحالي: تعليق واحد يُرد عليه في منشور واحد */
var reply=null,banner=null;
function clearReply(){
 reply=null;
 if(banner){banner.remove();banner=null}
}
function setReply(postId,topId,name,composer){
 reply={postId:postId,id:topId};
 if(banner)banner.remove();
 banner=el('div','o-reply-banner');
 var label=el('span','',T('الرد على ','Réponse à '));label.append(el('b','',name));
 var x=el('button','o-reply-cancel','✕');x.type='button';x.setAttribute('aria-label',T('إلغاء الرد','Annuler la réponse'));
 x.addEventListener('click',clearReply);
 banner.append(label,x);
 var anchor=composer&&composer.closest?(composer.closest('form')||composer):composer;
 if(anchor&&anchor.parentNode){anchor.parentNode.insertBefore(banner,anchor);composer.focus()}
}
window.rimCommentExtra=function(postId){return reply&&reply.postId===postId?{parent_id:reply.id}:{}};
window.rimCommentSent=clearReply;
var KINDS=[{k:'like',e:'👍',ar:'أعجبني',fr:'J’aime'},{k:'love',e:'❤️',ar:'أحببته',fr:'J’adore'},{k:'haha',e:'😂',ar:'أضحكني',fr:'Haha'},{k:'wow',e:'😮',ar:'أدهشني',fr:'Wow'},{k:'sad',e:'😢',ar:'أحزنني',fr:'Triste'},{k:'angry',e:'😡',ar:'أغضبني',fr:'Grrr'}];
var KBY={};KINDS.forEach(function(x){KBY[x.k]=x});
async function loadLikes(c,rows,me){
 var likes={count:{},mine:new Set(),kinds:{},mineKind:{}};
 if(!c.likes||!rows.length)return likes;
 var l=await sb.from('comment_likes').select(c.reactions?'comment_id,user_id,reaction':'comment_id,user_id').in('comment_id',rows.map(function(x){return x.id})).limit(5000);
 if(l.error)return likes;
 (l.data||[]).forEach(function(x){
  var k=KBY[x.reaction]?x.reaction:'like';
  likes.count[x.comment_id]=(likes.count[x.comment_id]||0)+1;
  var m=likes.kinds[x.comment_id]=likes.kinds[x.comment_id]||{};m[k]=(m[k]||0)+1;
  if(x.user_id===me){likes.mine.add(x.comment_id);likes.mineKind[x.comment_id]=k}
 });
 return likes;
}
var rbar=null;
function closeRBar(){if(rbar){rbar.remove();rbar=null}}
document.addEventListener('click',function(e){if(rbar&&!rbar.contains(e.target)&&!(e.target.closest&&e.target.closest('.o-comment-like')))closeRBar()},true);
function openRBar(btn,pick){
 closeRBar();
 rbar=el('div','o-react-bar o-comment-react-bar');rbar.setAttribute('role','menu');
 KINDS.forEach(function(x){
  var b=el('button','o-react-opt',x.e);b.type='button';b.setAttribute('role','menuitem');b.setAttribute('aria-label',T(x.ar,x.fr));b.title=T(x.ar,x.fr);
  b.addEventListener('click',function(e){e.stopPropagation();closeRBar();pick(x.k)});rbar.append(b);
 });
 var host=btn.closest('dialog')||document.body;host.append(rbar);
 var r=btn.getBoundingClientRect(),w=rbar.offsetWidth||260;
 var left=Math.min(Math.max(8,r.left+r.width/2-w/2),window.innerWidth-w-8);
 rbar.style.position='fixed';rbar.style.zIndex='2147483000';rbar.style.left=left+'px';rbar.style.top=Math.max(8,r.top-rbar.offsetHeight-8)+'px';
}
function actionBar(c,ctx,who){
 var bar=el('div','o-comment-actions');
 if(ctx.cap.likes){
  var like=el('button','o-comment-like');like.type='button';
  var paint=function(){
   var n=ctx.likes.count[c.id]||0,on=ctx.likes.mine.has(c.id),mk=ctx.likes.mineKind&&ctx.likes.mineKind[c.id],kd=mk&&KBY[mk];
   if(ctx.cap.reactions){
    var tops=Object.entries(ctx.likes.kinds&&ctx.likes.kinds[c.id]||{}).sort(function(a,b){return b[1]-a[1]}).slice(0,3).map(function(t){return KBY[t[0]].e}).join('');
    like.textContent=(on&&kd?kd.e+' '+T(kd.ar,kd.fr):'♡ '+T('أعجبني','J’aime'))+(n?'  '+tops+' '+n.toLocaleString('ar-MR'):'');
   }else like.textContent=(on?'♥ ':'♡ ')+(n?n.toLocaleString('ar-MR'):T('أعجبني','J’aime'));
   like.classList.toggle('on',on);like.setAttribute('aria-pressed',on?'true':'false');
  };
  paint();
  var setReaction=async function(kind){
   if(!ctx.uid){toast(T('سجّل الدخول للتفاعل مع التعليق','Connectez-vous pour réagir'));return}
   if(like.disabled)return;like.disabled=true;
   var on=ctx.likes.mine.has(c.id),prev=ctx.likes.mineKind&&ctx.likes.mineKind[c.id],r;
   var remove=on&&(!kind||kind===prev);
   if(remove)r=await sb.from('comment_likes').delete().eq('comment_id',c.id).eq('user_id',ctx.uid);
   else if(on&&ctx.cap.reactions)r=await sb.from('comment_likes').update({reaction:kind}).eq('comment_id',c.id).eq('user_id',ctx.uid);
   else if(ctx.cap.reactions)r=await sb.from('comment_likes').insert({comment_id:c.id,user_id:ctx.uid,reaction:kind||'like'});
   else r=await sb.from('comment_likes').insert({comment_id:c.id,user_id:ctx.uid});
   like.disabled=false;
   if(r.error){toast(T('تعذر تسجيل التفاعل: ','Impossible de réagir : ')+r.error.message);return}
   ctx.likes.kinds=ctx.likes.kinds||{};ctx.likes.mineKind=ctx.likes.mineKind||{};
   var km=ctx.likes.kinds[c.id]=ctx.likes.kinds[c.id]||{};
   if(on&&prev&&km[prev]){km[prev]--;if(!km[prev])delete km[prev]}
   if(remove){ctx.likes.mine.delete(c.id);delete ctx.likes.mineKind[c.id];ctx.likes.count[c.id]=Math.max(0,(ctx.likes.count[c.id]||1)-1)}
   else{var k2=kind||'like';km[k2]=(km[k2]||0)+1;ctx.likes.mineKind[c.id]=k2;if(!on){ctx.likes.mine.add(c.id);ctx.likes.count[c.id]=(ctx.likes.count[c.id]||0)+1}}
   paint();
  };
  var timer=null,held=false;
  if(ctx.cap.reactions){
   like.addEventListener('pointerdown',function(){held=false;clearTimeout(timer);timer=setTimeout(function(){held=true;openRBar(like,setReaction)},450)});
   ['pointerup','pointerleave','pointercancel'].forEach(function(n){like.addEventListener(n,function(){clearTimeout(timer)})});
   like.addEventListener('contextmenu',function(e){e.preventDefault()});
  }
  like.addEventListener('click',function(e){if(held){held=false;e.preventDefault();return}closeRBar();setReaction(null)});
  bar.append(like);
 }
 var composer=ctx.getComposer?ctx.getComposer():ctx.composer;
 if(ctx.cap.replies&&(composer||ctx.getComposer)){
  var rb=el('button','o-comment-reply-btn',T('رد','Répondre'));rb.type='button';
  rb.addEventListener('click',function(){var target=ctx.getComposer?ctx.getComposer():ctx.composer;if(!target){toast(T('سجّل الدخول للرد على التعليق','Connectez-vous pour répondre'));return}setReply(ctx.postId,c.parent_id||ctx.topId||c.id,who,target)});
  bar.append(rb);
 }
 return bar.childNodes.length?bar:null;
}
function comment(c,ctx){
 var row=el('article',ctx.child?'o-comment o-reply':'o-comment');
 row.dataset.commentId=c.id;
 var who=(c.author&&c.author.display_name)||T('عضو اطلعلي','Membre Rim');
 var av=el('span','o-comment-avatar');if(window.rimAvatarV140)window.rimAvatarV140(av,c.author&&c.author.avatar_path,who);else av.textContent=who.slice(0,1);
 var nameEl=el('b','',who);
 if(c.author_id){av.dataset.rimProfileId=c.author_id;nameEl.dataset.rimProfileId=c.author_id;av.setAttribute('role','button');av.tabIndex=0;nameEl.setAttribute('role','button');nameEl.tabIndex=0}
 var head=el('div','o-comment-head');var meta=el('div','o-comment-meta');meta.append(nameEl,el('small','',when(c.created_at)));head.append(av,meta);
 row.append(head,el('p','posttext',c.body||''));
 var bar=actionBar(c,ctx,who);
 if(bar)row.append(bar);
 return row;
}
/* يرسم التعليقات داخل host. يعيد true إذا تولّى العرض، وfalse إذا لم تتوفر الميزات بعد في القاعدة. */
async function render(host,postId,opts){
 opts=opts||{};
 var c=await capabilities();
 if(!c.replies&&!c.likes)return false;
 clearReply();
 var s=await sb.auth.getSession(),me=s&&s.data&&s.data.session?s.data.session.user.id:null;
 var sel='id,author_id,body,created_at,author:profiles!comments_author_id_fkey(id,display_name,avatar_path)'+(c.replies?',parent_id':'');
 var r=await sb.from('comments').select(sel).eq('post_id',postId).order('created_at',{ascending:true}).limit(300);
 host.replaceChildren();
 if(r.error){host.append(el('div','empty',T('تعذر تحميل التعليقات: ','Impossible de charger les commentaires : ')+r.error.message));return true}
 var rows=r.data||[];
 if(opts.onCount)opts.onCount(rows.length);
 if(!rows.length){host.append(el('div','empty',T('لا توجد تعليقات بعد. ابدأ الحوار باحترام.','Aucun commentaire. Lancez la discussion avec respect.')));return true}
 var likes=await loadLikes(c,rows,me);
 var ids=new Set(rows.map(function(x){return x.id}));
 var kids={},tops=[];
 rows.forEach(function(x){
  if(c.replies&&x.parent_id&&ids.has(x.parent_id))(kids[x.parent_id]=kids[x.parent_id]||[]).push(x);
  else tops.push(x);
 });
 var base={cap:c,likes:likes,uid:me,postId:postId,composer:opts.composer||null};
 tops.forEach(function(t){
  var node=comment(t,Object.assign({},base,{child:false}));
  var list=kids[t.id]||[];
  if(list.length){
   var wrap=el('div','o-replies');
   list.forEach(function(k){wrap.append(comment(k,Object.assign({},base,{child:true,topId:t.id})))});
   node.append(wrap);
  }
  host.append(node);
 });
 return true;
}
/* للوحة التعليقات داخل المنشور (brand-ui): يحمّل الإعجابات ويرتّب الردود تحت التعليق الأصلي. */
async function context(postId,rows,c,me,panel){
 var likes=await loadLikes(c,rows,me);
 var ids=new Set(rows.map(function(x){return x.id})),kids={},tops=[];
 rows.forEach(function(x){
  if(c.replies&&x.parent_id&&ids.has(x.parent_id))(kids[x.parent_id]=kids[x.parent_id]||[]).push(x);
  else tops.push(x);
 });
 clearReply();
 return {cap:c,likes:likes,uid:me,postId:postId,tops:tops,kids:kids,
  getComposer:function(){return panel?panel.querySelector('.rim-comment-input'):null}};
}
function decorate(content,c,ctx){
 var who=(c.author&&c.author.display_name)||T('عضو اطلعلي','Membre Rim');
 var bar=actionBar(c,ctx,who);
 if(!bar)return;
 var existing=content.querySelector(':scope > .rim-comment-actions');
 if(existing){existing.classList.add('o-comment-actions');existing.prepend.apply(existing,Array.from(bar.childNodes))}
 else content.append(bar);
}
window.rimCommentsV110={render:render,capabilities:capabilities,clearReply:clearReply,context:context,decorate:decorate};
})();