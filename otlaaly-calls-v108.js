/* اطلعلي v108: سجل المكالمات — يقرأ call_sessions (للمتصل والمتصَل به فقط) ويتيح فتح المحادثة أو معاودة الاتصال. */
(function(){
'use strict';
var sb=window.rimSupabase;
var $=function(id){return document.getElementById(id)};
var host=$('callsList'),tabs=$('callsTabs');
if(!sb||!host||!tabs)return;
var NS='http://www.w3.org/2000/svg';
var ICON={
 phone:'M6 3l3 4-2 2c1 3 3 5 6 6l2-2 4 3-2 3C9 19 3 13 3 5l3-2z',
 video:'M3 6h13v12H3zM16 10l5-3v10l-5-3',
 out:'M7 17L17 7M9 7h8v8',
 inn:'M17 7L7 17M15 17H7V9'
};
var tab='all',uid=null,seq=0;
function el(tag,cls,text){var e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e}
function icon(name){var s=document.createElementNS(NS,'svg');s.setAttribute('viewBox','0 0 24 24');s.setAttribute('aria-hidden','true');var p=document.createElementNS(NS,'path');p.setAttribute('d',ICON[name]);s.append(p);return s}
function toast(t){var n=$('toast');if(!n)return;n.textContent=t;n.style.display='block';clearTimeout(n._clTimer);n._clTimer=setTimeout(function(){n.style.display='none'},2800)}
function when(iso){
 var s=Math.round((Date.now()-new Date(iso).getTime())/1000);
 if(!isFinite(s)||s<60)return 'الآن';
 if(s<3600)return 'قبل '+Math.floor(s/60).toLocaleString('ar-MR')+' د';
 if(s<86400)return 'قبل '+Math.floor(s/3600).toLocaleString('ar-MR')+' س';
 return 'قبل '+Math.floor(s/86400).toLocaleString('ar-MR')+' يوم';
}
function dur(s){var m=Math.floor(s/60),r=s%60;return m.toLocaleString('ar-MR')+':'+(r<10?'٠':'')+r.toLocaleString('ar-MR')}
function describe(row){
 var mine=row.caller_id===uid,kind=row.call_type==='video'?'مكالمة فيديو':'مكالمة صوتية',st=row.status;
 if(st==='missed')return {text:kind+' · '+(mine?'لم يُجَب':'فائتة'),bad:!mine,out:mine};
 if(st==='rejected')return {text:kind+' · '+(mine?'رُفضت':'رفضتها'),bad:false,out:mine};
 if(st==='failed')return {text:kind+' · لم تكتمل',bad:true,out:mine};
 if(st==='ended')return {text:kind+' · '+(mine?'صادرة':'واردة')+(row.duration_seconds?' · '+dur(row.duration_seconds):''),bad:false,out:mine};
 return {text:kind+' · غير مكتملة',bad:false,out:mine};
}
async function session(){
 if(uid)return uid;
 var s=await sb.auth.getSession();
 uid=s&&s.data&&s.data.session?s.data.session.user.id:null;return uid;
}
function openChat(row,name,thenCall){
 var t=document.querySelector('#bottomNav [data-tab="messages"]');if(t)t.click();
 if(!window.rimOpenConversation){toast('تعذر فتح المحادثة الآن');return}
 setTimeout(function(){window.rimOpenConversation(row.conversation_id,name)},150);
 if(thenCall)setTimeout(function(){var b=$(row.call_type==='video'?'rimCallVideoV50':'rimCallAudioV50');if(b)b.click();else toast('افتح المحادثة واضغط زر الاتصال')},1100);
}
async function load(){
 var my=++seq;
 if(window.rimSkeleton)window.rimSkeleton(host,4);
 if(!await session()){host.replaceChildren(el('div','empty','سجّل الدخول لعرض سجل مكالماتك.'));return}
 var r=await sb.from('call_sessions').select('id,conversation_id,caller_id,callee_id,call_type,status,created_at,duration_seconds').order('created_at',{ascending:false}).limit(60);
 if(my!==seq)return;
 host.removeAttribute('aria-busy');
 if(r.error){host.replaceChildren(el('div','empty','تعذر تحميل سجل المكالمات الآن.'));return}
 var rows=(r.data||[]).filter(function(x){return x.status!=='ringing'||Date.now()-new Date(x.created_at).getTime()>60000});
 if(tab==='missed')rows=rows.filter(function(x){return x.status==='missed'&&x.callee_id===uid});
 if(!rows.length){host.replaceChildren(el('div','empty',tab==='missed'?'لا مكالمات فائتة.':'لا توجد مكالمات بعد.'));return}
 var ids=Array.from(new Set(rows.map(function(x){return x.caller_id===uid?x.callee_id:x.caller_id})));
 var pr=await sb.from('profiles').select('id,display_name').in('id',ids);
 if(my!==seq)return;
 var names={};(pr.data||[]).forEach(function(p){names[p.id]=p.display_name});
 host.replaceChildren();
 rows.forEach(function(row){
  var peer=row.caller_id===uid?row.callee_id:row.caller_id,name=names[peer]||'عضو اطلعلي',d=describe(row);
  var item=el('div','o-callrow'+(d.bad?' bad':''));item.tabIndex=0;item.setAttribute('role','button');item.setAttribute('aria-label','فتح محادثة '+name);
  item.append(el('div','avatar',name.slice(0,1)));
  var body=el('div','o-callrow-body');body.append(el('b','',name));
  var sub=el('small','o-callrow-sub');sub.append(icon(d.out?'out':'inn'),document.createTextNode(' '+d.text));body.append(sub);item.append(body);
  item.append(el('span','o-callrow-time',when(row.created_at)));
  var go=el('button','o-callrow-btn');go.type='button';go.setAttribute('aria-label','اتصال بـ '+name);go.append(icon(row.call_type==='video'?'video':'phone'));
  go.addEventListener('click',async function(e){
   e.stopPropagation();
   var ok=window.rimConfirm?await window.rimConfirm('الاتصال بـ '+name+'؟','اتصال'):false;
   if(ok)openChat(row,name,true);
  });
  item.append(go);
  var open=function(){openChat(row,name,false)};
  item.addEventListener('click',open);item.addEventListener('keydown',function(e){if(e.key==='Enter')open()});
  host.append(item);
 });
}
tabs.addEventListener('click',function(e){
 var b=e.target.closest('button[data-calls]');if(!b)return;
 tab=b.dataset.calls;
 Array.prototype.forEach.call(tabs.querySelectorAll('button'),function(x){x.classList.toggle('active',x===b);x.setAttribute('aria-selected',x===b?'true':'false')});
 load();
});
document.addEventListener('click',function(e){if(e.target.closest('[data-tab="calls"]'))setTimeout(load,0)});
/* تلميحات أثناء الرنين: الطرف الآخر يجب أن يفتح التطبيق، وخادم TURN شرط للمكالمات بين الشبكات */
var ringStart=0,ringKey='';
setInterval(function(){
 var d=$('rimCallDialogV50');
 if(!d||!d.open||d.dataset.callRole!=='outgoing'){ringStart=0;ringKey='';return}
 var state=($('rimCallStateV50')||{}).textContent||'';
 if(!/يرن|يتصل|بانتظار|ننتظر/.test(state)){ringStart=0;return}
 if(!ringStart){ringStart=Date.now();return}
 if(Date.now()-ringStart<12000)return;
 var key=d.dataset.callSession||String(ringStart);if(key===ringKey)return;ringKey=key;
 var hint=$('rimCallHintV88');if(!hint)return;
 var msg='إن لم يرد الطرف الآخر: تأكد أنه فتح التطبيق على هاتفه، فالرنين لا يصل والتطبيق مغلق (لا إشعارات دفع بعد).';
 if(window.rimCallTurnState==='stun-only')msg+=' ملاحظة: خادم TURN غير مفعّل، وقد لا تنجح المكالمة بين شبكتين مختلفتين.';
 hint.textContent=msg;
},2000);
sb.auth.onAuthStateChange(function(_e,s){uid=s&&s.user?s.user.id:null});
})();
