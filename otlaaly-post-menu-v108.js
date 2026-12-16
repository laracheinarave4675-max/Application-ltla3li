/* اطلعلي v108: قائمة المنشور كورقة سفلية — تعديل، تغيير الجمهور، نسخ الرابط، إخفاء، حذف، إبلاغ.
   تعمل على جدول posts بسياساته الحالية (الكاتب فقط يعدّل ويحذف). */
(function(){
'use strict';
var sb=window.rimSupabase;
if(!sb)return;
var NS='http://www.w3.org/2000/svg';
var ICON={
 edit:'M4 20h4L19 9l-4-4L4 16v4zM14 6l4 4',
 globe:'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18',
 link:'M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1',
 eyeoff:'M3 3l18 18M10.6 6.2A9 9 0 0 1 21 12a14 14 0 0 1-3 4M6.5 6.5A14 14 0 0 0 3 12s3.5 7 9 7a9 9 0 0 0 3-.5',
 trash:'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13',
 flag:'M5 21V4h11l-2 4 2 4H5',
 users:'M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M17 10a2.4 2.4 0 1 0 0-4.8M17 14c2.5 0 4.5 2 4.5 4.5',
 lock:'M6 11h12v9H6zM8 11V8a4 4 0 0 1 8 0v3',
 check:'M5 12l5 5 9-10'
};
var AUDIENCE=[['public','الجميع','globe'],['friends','الأصدقاء فقط','users'],['only_me','أنا فقط','lock']];
function el(tag,cls,text){var e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e}
function icon(name){var s=document.createElementNS(NS,'svg');s.setAttribute('viewBox','0 0 24 24');s.setAttribute('aria-hidden','true');var p=document.createElementNS(NS,'path');p.setAttribute('d',ICON[name]);s.append(p);return s}
function toast(t){var n=document.getElementById('toast');if(!n)return;n.textContent=t;n.style.display='block';clearTimeout(n._pmTimer);n._pmTimer=setTimeout(function(){n.style.display='none'},3000)}
function sheet(title,rows){
 var d=el('dialog','o-sheet');d.setAttribute('aria-label',title);
 d.append(el('h3','o-sheet-title',title));
 var list=el('div','o-sheet-list');
 rows.forEach(function(r){
  var b=el('button','o-row'+(r.danger?' danger':'')+(r.checked?' checked':''));b.type='button';
  var ic=el('span','o-row-ico');ic.append(icon(r.icon));b.append(ic,el('span','o-row-label',r.label));
  if(r.checked){var c=el('span','o-row-check');c.append(icon('check'));b.append(c)}
  b.addEventListener('click',function(){close();r.run()});list.append(b);
 });
 d.append(list);
 var no=el('button','ghost o-sheet-cancel','إغلاق');no.type='button';d.append(no);
 function close(){try{d.close()}catch(e){}d.remove()}
 no.addEventListener('click',close);
 d.addEventListener('cancel',function(e){e.preventDefault();close()});
 d.addEventListener('click',function(e){var r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close()});
 document.body.append(d);d.showModal();return d;
}
async function copyLink(id){
 var url=window.rimPostUrl?window.rimPostUrl(id):location.href;
 if(navigator.clipboard){try{await navigator.clipboard.writeText(url);toast('نُسخ رابط المنشور');return}catch(e){}}
 toast(url);
}
async function update(o,patch,okMsg){
 var r=await sb.from('posts').update(patch).eq('id',o.id);
 if(r.error){toast('تعذر التحديث: '+r.error.message);return}
 toast(okMsg);if(o.onChange)o.onChange();
}
window.rimOpenPostMenu=function(o){
 var rows=[];
 if(o.mine){
  rows.push({icon:'edit',label:'تعديل المنشور',run:async function(){
   var v=window.rimPrompt?await window.rimPrompt('تعديل المنشور',o.body):null;
   if(v===null||v===undefined)return;
   v=v.trim();if(!v){toast('نص المنشور لا يمكن أن يكون فارغاً');return}
   if(v.length>5000){toast('النص أطول من 5000 حرف');return}
   if(v===o.body)return;
   update(o,{body:v},'تم تعديل المنشور');
  }});
  if(o.visibility!=='group')rows.push({icon:'globe',label:'تغيير الجمهور',run:function(){
   var list=AUDIENCE.concat(window.rimAudienceV120?window.rimAudienceV120.menuItems():[]);
    sheet('من يرى هذا المنشور؟',list.map(function(a){return {icon:a[2],label:a[1],checked:a[0]===o.visibility,run:function(){if(a[3]){window.rimAudienceV120.change(o,a[0]).then(function(ok){if(ok){toast('تم تغيير الجمهور');if(o.onChange)o.onChange()}});return}if(a[0]!==o.visibility)update(o,{visibility:a[0]},'تم تغيير الجمهور')}}}));
  }});
 }
 rows.push({icon:'link',label:'نسخ رابط المنشور',run:function(){copyLink(o.id)}});
 if(o.mine){
  rows.push({icon:'eyeoff',label:'إخفاء المنشور من المجتمع',run:async function(){
   if(!(window.rimConfirm?await window.rimConfirm('هل تريد إخفاء هذا المنشور من المجتمع؟','إخفاء'):false))return;
   update(o,{status:'hidden'},'أُخفي المنشور من المجتمع');
  }});
  rows.push({icon:'trash',label:'حذف المنشور نهائياً',danger:true,run:async function(){
   if(!(window.rimConfirm?await window.rimConfirm('حذف هذا المنشور نهائياً؟ لا يمكن التراجع.','حذف'):false))return;
   var r=await sb.from('posts').delete().eq('id',o.id);
   if(r.error){toast('تعذر الحذف: '+r.error.message);return}
   toast('حُذف المنشور');if(o.onChange)o.onChange();
  }});
 }else{
  rows.push({icon:'flag',label:'الإبلاغ عن المنشور',danger:true,run:function(){if(o.onReport)o.onReport()}});
 }
 sheet('خيارات المنشور',rows);
};
})();
