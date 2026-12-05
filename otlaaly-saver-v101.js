/* اطلعلي v101: وضع توفير البيانات + قنوات المدن.
   - الصور الثقيلة (منشورات، محادثات، منتجات) تُستبدل بلوحة صغيرة وتُحمَّل عند الضغط عليها فقط.
   - يتفعّل تلقائياً عند "توفير البيانات" في الجهاز أو شبكة 2G، ويمكن للمستخدم فرضه أو إيقافه.
   - قنوات المدن تُرشّح خلاصة المنشورات حسب مدينة المنشور. */
(function(){
'use strict';
var $=function(id){return document.getElementById(id)};
var KEY='rim_data_saver',CITY_KEY='rim_feed_city';
function store(k){try{return localStorage.getItem(k)}catch(e){return null}}
function put(k,v){try{localStorage.setItem(k,v)}catch(e){}}
function auto(){var c=navigator.connection||navigator.mozConnection;return !!(c&&(c.saveData||/(^|-)2g$/.test(c.effectiveType||'')))}
function saverOn(){var p=store(KEY);return p==='1'||(p===null&&auto())}
function apply(){document.documentElement.setAttribute('data-saver',saverOn()?'1':'0')}
apply();
/* ---------- اعتراض تحميل الصور الثقيلة ---------- */
var HEAVY=/(^|\s)(postpic|rim-gallery-image|rim-chat-image|rim-product-image)(\s|$)/;
var PLACE='data:image/svg+xml;utf8,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="600" height="320" viewBox="0 0 600 320"><rect width="600" height="320" fill="#e7f4ec"/><g fill="none" stroke="#087653" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M300 100v70M270 145l30 30 30-30"/><path d="M230 215h140"/></g><text x="300" y="268" font-size="24" text-anchor="middle" fill="#064b3b" font-family="sans-serif">اضغط لتحميل الصورة</text></svg>');
var desc=Object.getOwnPropertyDescriptor(HTMLImageElement.prototype,'src');
if(desc&&desc.set&&desc.get){
 Object.defineProperty(HTMLImageElement.prototype,'src',{configurable:true,enumerable:desc.enumerable,get:desc.get,set:function(v){
  var img=this;
  if(typeof v==='string'&&v&&v.indexOf('data:')!==0&&!img.__rimLoaded&&saverOn()&&HEAVY.test(img.className||'')){
   if(img.__rimDeferred===undefined){
    desc.set.call(img,PLACE);
    img.setAttribute('role','button');img.setAttribute('aria-label','تحميل الصورة');img.classList.add('o-deferred');
    var h=function(e){
     e.preventDefault();e.stopImmediatePropagation();img.removeEventListener('click',h,true);
     img.__rimLoaded=true;img.classList.remove('o-deferred');img.removeAttribute('role');img.removeAttribute('aria-label');
     desc.set.call(img,img.__rimDeferred);
    };
    img.addEventListener('click',h,true);
   }
   img.__rimDeferred=v;
   return;
  }
  desc.set.call(img,v);
 }});
}
/* ---------- مفتاح الوضع داخل "المزيد" ---------- */
function paintToggle(){
 var b=$('saverToggle');if(!b)return;
 var on=saverOn(),p=store(KEY);
 b.setAttribute('aria-pressed',on?'true':'false');
 var s=b.querySelector('small');
 if(s)s.textContent=on?(p===null?'مفعّل تلقائياً لأن شبكتك بطيئة. الصور تُحمَّل عند الضغط عليها.':'مفعّل. الصور تُحمَّل عند الضغط عليها.'):'متوقف. الصور تُحمَّل تلقائياً.';
}
function toast(t){var n=$('toast');if(!n)return;n.textContent=t;n.style.display='block';clearTimeout(n._svTimer);n._svTimer=setTimeout(function(){n.style.display='none'},2600)}
var tg=$('saverToggle');
if(tg)tg.addEventListener('click',function(){
 var next=!saverOn();put(KEY,next?'1':'0');apply();paintToggle();
 toast(next?'فُعّل وضع توفير البيانات':'أُوقف وضع توفير البيانات');
});
paintToggle();
/* ---------- قنوات المدن ---------- */
var CITIES=['نواكشوط','نواذيبو','روصو','كيفه','ألاك','النعمة'];
var filters=$('rimFeedFilters');
var saved=store(CITY_KEY);
window.rimFeedCity=CITIES.indexOf(saved)>-1?saved:'';
if(filters&&filters.parentNode){
 var row=document.createElement('div');row.className='o-cities';row.setAttribute('role','group');row.setAttribute('aria-label','المدينة');
 [''].concat(CITIES).forEach(function(c){
  var b=document.createElement('button');b.type='button';b.textContent=c||'كل المدن';b.dataset.city=c;
  b.setAttribute('aria-pressed',window.rimFeedCity===c?'true':'false');
  if(window.rimFeedCity===c)b.classList.add('active');
  b.addEventListener('click',function(){
   window.rimFeedCity=c;put(CITY_KEY,c);
   Array.prototype.forEach.call(row.children,function(x){var on=x===b;x.classList.toggle('active',on);x.setAttribute('aria-pressed',on?'true':'false')});
   var cur=filters.querySelector('button.active')||filters.querySelector('button');
   if(cur)cur.click();
  });
  row.append(b);
 });
 filters.parentNode.insertBefore(row,filters);
 if(window.rimFeedCity)setTimeout(function(){var cur=filters.querySelector('button.active');if(cur&&document.getElementById('feed')&&document.getElementById('feed').querySelector('article.post'))cur.click()},900);
}
})();
