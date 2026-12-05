/* اطلعلي v94: يحوّل صف التفاعل في كل منشور إلى أيقونات مع الأعداد دون تغيير منطق الإعجاب والتعليق والمشاركة والحفظ. */
(function(){
'use strict';
var ICONS={
 like:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.5 2.7c0 5.6-7.5 10.2-7.5 10.2z"/></svg>',
 comment:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5 9 9 0 0 1-4-.9L3 21l1.9-4.5a9 9 0 0 1-.9-4A8.5 8.5 0 0 1 12.5 4H13a8.5 8.5 0 0 1 8 7.5z"/></svg>',
 share:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V3M7.5 7.5 12 3l4.5 4.5M5 12v7a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-7"/></svg>',
 save:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h12a1 1 0 0 1 1 1v17l-7-4.5L5 21V4a1 1 0 0 1 1-1z"/></svg>'
};
var LABELS=['الإعجاب','التعليق','المشاركة','الحفظ'];
var KEYS=['like','comment','share','save'];
function count(stats,i){
 var s=stats&&stats.children[i];
 if(!s)return '';
 var m=s.textContent.match(/[0-9\u0660-\u0669\u06F0-\u06F9]+/);
 return m&&m[0]!=='0'&&m[0]!=='\u0660'?m[0]:'';
}
function enhance(post){
 if(post.hasAttribute('data-o'))return;
 var actions=post.querySelector('.actions');
 var btns=actions?Array.prototype.filter.call(actions.children,function(c){return !c.classList.contains('o-repost')}):[];
 if(!actions||btns.length!==4)return;
 var stats=post.querySelector('.poststats');
 btns.forEach(function(b,i){
  var n=i<2?count(stats,i):'';
  b.setAttribute('aria-label',LABELS[i]+(n?' ('+n+')':''));
  b.innerHTML=ICONS[KEYS[i]]+(n?'<span>'+n+'</span>':'');
 });
 post.setAttribute('data-o','1');
}
window.rimSkeleton=function(host,n){
 host.replaceChildren();host.setAttribute('aria-busy','true');
 var box=document.createElement('div');box.className='o-skel';
 for(var i=0;i<(n||3);i++){
  var row=document.createElement('div');row.className='o-skel-row';
  var av=document.createElement('div');av.className='o-skel-av';
  var ls=document.createElement('div');ls.className='o-skel-lines';
  var a=document.createElement('div');a.className='o-skel-line';a.style.width='55%';
  var b=document.createElement('div');b.className='o-skel-line';b.style.width='90%';
  ls.append(a,b);row.append(av,ls);box.append(row);
 }
 var sr=document.createElement('span');sr.className='o-sr';sr.textContent='جارٍ التحميل';box.append(sr);
 host.append(box);
};
function run(feed){Array.prototype.forEach.call(feed.querySelectorAll('article.post'),enhance)}
function start(){
 var feed=document.getElementById('feed');
 if(!feed)return;
 run(feed);
 new MutationObserver(function(){run(feed)}).observe(feed,{childList:true});
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();
