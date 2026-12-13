/* اطلعلي v103: هاشتاقات وإشارات (@) وأكثر تداولاً وصفحة منشور بروابط تُشارَك.
   لا يحتاج جداول جديدة: الهاشتاقات تُستخرج من نص المنشور، والإشارات تفتح الملف العام، والرابط يحمل #post=<id>. */
(function(){
'use strict';
var sb=window.rimSupabase;
var $=function(id){return document.getElementById(id)};
function el(tag,cls,text){var e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e}
function toast(t){var n=$('toast');if(!n)return;n.textContent=t;n.style.display='block';clearTimeout(n._socTimer);n._socTimer=setTimeout(function(){n.style.display='none'},3000)}
var ID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
window.rimPostUrl=function(id){return location.origin+location.pathname+'#post='+id};
/* ---------- هاشتاقات وإشارات داخل نص المنشور ---------- */
var RE=/(^|[\s(\[«"'،؛:.!؟?])([#@])([\p{L}\p{N}_]{2,32})/gu;
function linkify(node){
 if(node.dataset.rimLinked)return;
 var text=node.textContent;
 if(!/[#@]/.test(text))return;
 node.dataset.rimLinked='1';
 var frag=document.createDocumentFragment(),last=0,m;RE.lastIndex=0;
 while((m=RE.exec(text))){
  var start=m.index+m[1].length;
  if(start>last)frag.append(text.slice(last,start));
  var b=el('button',m[2]==='#'?'o-tag':'o-mention',m[2]+m[3]);b.type='button';b.dataset.kind=m[2];b.dataset.value=m[3];
  frag.append(b);last=start+1+m[3].length;
 }
 if(!last)return;
 if(last<text.length)frag.append(text.slice(last));
 node.replaceChildren(frag);
}
function scan(host){Array.prototype.forEach.call(host.querySelectorAll('.posttext:not([data-rim-linked])'),linkify)}
['feed','exploreResults','pgDetail','ghHub','postviewBody'].forEach(function(id){
 var host=$(id);if(!host)return;
 var queued=false;
 var run=function(){queued=false;scan(host)};
 new MutationObserver(function(){if(!queued){queued=true;requestAnimationFrame(run)}}).observe(host,{childList:true,subtree:true});
 scan(host);
});
async function openMention(u){
 if(!sb)return;
 var r=await sb.rpc('search_discoverable_profiles',{p_query:u});
 var row=(r.data||[]).find(function(x){return (x.username||'').toLowerCase()===u.toLowerCase()});
 if(!row){toast('لم يُعثر على @'+u);return}
 var t=el('span');t.dataset.rimProfileId=row.id;t.hidden=true;document.body.append(t);t.click();t.remove();
}
document.addEventListener('click',function(e){
 var b=e.target.closest&&e.target.closest('button.o-tag,button.o-mention');
 if(!b)return;
 e.preventDefault();e.stopPropagation();
 if(b.dataset.kind==='#'){if(window.rimExploreSearch)window.rimExploreSearch('#'+b.dataset.value,'posts')}
 else openMention(b.dataset.value);
},true);
/* ---------- الأكثر تداولاً في الاستكشاف ---------- */
var trending=null,trendAt=0;
async function loadTrending(){
 var tabs=$('exploreTabs'),results=$('exploreResults');
 if(!sb||!tabs||!results)return;
 if(!trending){trending=el('div','o-trending');trending.hidden=true;tabs.parentNode.insertBefore(trending,results)}
 if(Date.now()-trendAt<300000&&trending.childNodes.length)return;
 var s=await sb.auth.getSession();if(!s||!s.data||!s.data.session)return;
 var since=new Date(Date.now()-7*864e5).toISOString();
 var r=await sb.from('posts').select('body').eq('status','published').eq('visibility','public').gte('created_at',since).order('created_at',{ascending:false}).limit(200);
 if(r.error)return;
 var counts=new Map(),re=/#([\p{L}\p{N}_]{2,32})/gu;
 (r.data||[]).forEach(function(p){var seen=new Set(),m;re.lastIndex=0;while((m=re.exec(p.body||''))){var k=m[1].toLowerCase();if(seen.has(k))continue;seen.add(k);var c=counts.get(k)||{tag:m[1],n:0};c.n++;counts.set(k,c)}});
 var top=Array.from(counts.values()).sort(function(a,b){return b.n-a.n}).slice(0,8);
 trendAt=Date.now();trending.replaceChildren();
 if(!top.length){trending.hidden=true;return}
 trending.append(el('b','o-trending-title','الأكثر تداولاً هذا الأسبوع'));
 var row=el('div','o-trending-row');
 top.forEach(function(t){var c=el('button','o-tag-chip','#'+t.tag);c.type='button';var n=el('small','',t.n.toLocaleString('ar-MR'));c.append(n);c.addEventListener('click',function(){window.rimExploreSearch&&window.rimExploreSearch('#'+t.tag,'posts')});row.append(c)});
 trending.append(row);
 syncTrending();
}
function syncTrending(){
 if(!trending)return;
 var people=document.querySelector('#exploreTabs button[data-explore="people"].active');
 trending.hidden=!!people||!trending.childNodes.length;
}
document.addEventListener('click',function(e){
 if(e.target.closest('[data-tab="explore"]'))setTimeout(loadTrending,50);
 if(e.target.closest('#exploreTabs'))setTimeout(syncTrending,0);
});
/* ---------- صفحة المنشور بروابط تُشارَك ---------- */
var pending=null;
function person(id,name,sub){
 var row=el('div','rim-explore-person');
 var av=el('div','avatar',(name||'ر').slice(0,1));
 var meta=el('div','rim-explore-meta');meta.append(el('b','',name||'عضو اطلعلي'),el('small','',sub||''));
 if(id){av.dataset.rimProfileId=id;av.tabIndex=0;av.setAttribute('role','button');meta.dataset.rimProfileId=id;meta.tabIndex=0}
 row.append(av,meta);return row;
}
function when(iso){
 var s=Math.round((Date.now()-new Date(iso).getTime())/1000);
 if(!isFinite(s)||s<60)return 'قبل قليل';
 if(s<3600)return 'قبل '+Math.floor(s/60).toLocaleString('ar-MR')+' د';
 if(s<86400)return 'قبل '+Math.floor(s/3600).toLocaleString('ar-MR')+' س';
 return 'قبل '+Math.floor(s/86400).toLocaleString('ar-MR')+' يوم';
}
function closePost(){
 history.replaceState(null,'',location.pathname+location.search);
 var h=document.querySelector('#bottomNav [data-tab="home"]');if(h)h.click();
}
async function sharePost(p){
 var url=window.rimPostUrl(p.id),text='من اطلعلي: '+(p.body||'');
 if(navigator.share){try{await navigator.share({text:text,url:url})}catch(e){}}
 else if(navigator.clipboard){try{await navigator.clipboard.writeText(text+' '+url);toast('نُسخ رابط المنشور')}catch(e){toast('تعذّر النسخ في هذا المتصفح')}}
 else toast(url);
}
async function loadComments(box,id,count,composer){
 if(window.rimCommentsV110&&await window.rimCommentsV110.render(box,id,{composer:composer,onCount:function(n){count.textContent='التعليقات ('+n.toLocaleString('ar-MR')+')'}}))return;
 var r=await sb.from('comments').select('id,body,created_at,author:profiles!comments_author_id_fkey(display_name)').eq('post_id',id).order('created_at',{ascending:true}).limit(100);
 box.replaceChildren();
 if(r.error){box.append(el('div','empty','تعذر تحميل التعليقات الآن.'));return}
 count.textContent='التعليقات ('+(r.data||[]).length.toLocaleString('ar-MR')+')';
 if(!(r.data||[]).length){box.append(el('div','empty','لا توجد تعليقات بعد. كن أول من يعلّق.'));return}
 r.data.forEach(function(c){
  var row=el('article','o-comment');
  row.append(el('b','',(c.author&&c.author.display_name)||'عضو اطلعلي'),el('p','posttext',c.body||''),el('small','',when(c.created_at)));
  box.append(row);
 });
}
async function openPost(id){
 if(!sb||!ID.test(id))return;
 var s=await sb.auth.getSession(),uid=s&&s.data&&s.data.session?s.data.session.user.id:null;
 if(!uid){pending=id;toast('سجّل الدخول لعرض المنشور');var a=$('authOpen');if(a)a.click();return}
 var tab=$('postviewTab'),box=$('postviewBody');if(!tab||!box)return;
 tab.click();
 if(window.rimSkeleton)window.rimSkeleton(box,2);
 var r=await sb.from('posts').select('id,author_id,body,city,created_at,image_path,page_id,pages!posts_page_id_fkey(name,handle),profiles!posts_author_id_fkey(display_name,city),post_media(media_path,media_type,position)').eq('id',id).eq('status','published').maybeSingle();
 box.replaceChildren();box.removeAttribute('aria-busy');
 var back=el('button','ghost','→ رجوع');back.type='button';back.addEventListener('click',closePost);box.append(back);
 if(r.error||!r.data){box.append(el('div','empty','هذا المنشور غير متاح أو حُذف.'));return}
 var p=r.data,card=el('article','rim-explore-post o-postview');
 if(p.pages)card.append(person(null,p.pages.name,'صفحة @'+p.pages.handle+' · '+when(p.created_at)));
 else card.append(person(p.author_id,(p.profiles&&p.profiles.display_name)||'عضو اطلعلي',((p.profiles&&p.profiles.city)||p.city||'موريتانيا')+' · '+when(p.created_at)));
 card.append(el('p','posttext',p.body||''));
 var media=(p.post_media||[]).filter(function(m){return m.media_type==='image'&&m.media_path}).sort(function(a,b){return (a.position||0)-(b.position||0)});
 if(!media.length&&p.image_path)media=[{media_path:p.image_path}];
 media.forEach(function(m){
  if(typeof window.rimSetPostMedia!=='function')return;
  var img=el('img','postpic');img.loading='lazy';img.alt='صورة منشور';window.rimSetPostMedia(img,m.media_path);
  img.addEventListener('click',function(){if(window.rimOpenImage)window.rimOpenImage(img.currentSrc||img.src,'صورة منشور')});
  img.onerror=function(){img.remove()};card.append(img);
 });
 var bar=el('div','rim-pg-actions');
 var sh=el('button','ghost','↗ مشاركة الرابط');sh.type='button';sh.addEventListener('click',function(){sharePost(p)});bar.append(sh);card.append(bar);
 box.append(card);
 var head=el('h3','o-comments-title','التعليقات'),list=el('div','o-comments');
 box.append(head,list);
 var ta=el('textarea');ta.maxLength=2000;ta.rows=3;ta.placeholder='اكتب تعليقاً...';ta.setAttribute('aria-label','تعليق جديد');
 var send=el('button','primary','إضافة التعليق');send.type='button';
 send.addEventListener('click',async function(){
  var body=ta.value.trim();if(!body){toast('اكتب تعليقاً أولاً');return}
  send.disabled=true;
  var x=await sb.from('comments').insert(Object.assign({post_id:p.id,author_id:uid,body:body},window.rimCommentExtra?window.rimCommentExtra(p.id):{}));
  send.disabled=false;
  if(x.error){toast('تعذر نشر التعليق: '+x.error.message);return}
  ta.value='';window.rimCommentSent?.();toast('تم نشر تعليقك');loadComments(list,p.id,head,ta);
 });
 var comp=el('div','rim-pg-compose');comp.append(ta,send);box.append(comp);
 loadComments(list,p.id,head,ta);
}
function route(){var m=location.hash.match(/^#post=([^&]+)$/);if(m)openPost(m[1])}
window.addEventListener('hashchange',route);
if(sb){
 sb.auth.onAuthStateChange(function(_e,s){if(s&&s.user&&pending){var id=pending;pending=null;openPost(id)}});
 setTimeout(route,500);
}
})();
