/* اطلعلي v140 — لمس عدد التفاعلات تحت المنشور يفتح قائمة المتفاعلين بصورهم (كما في فيسبوك)،
   ولمس أي شخص فيها يفتح ملفه الشخصي. */
(function(){
 'use strict';
 var KINDS=[{k:'like',e:'👍',ar:'أعجبني'},{k:'love',e:'❤️',ar:'أحببته'},{k:'haha',e:'😂',ar:'أضحكني'},{k:'wow',e:'😮',ar:'أدهشني'},{k:'sad',e:'😢',ar:'أحزنني'},{k:'angry',e:'😡',ar:'أغضبني'}];
 var BY={};KINDS.forEach(function(x){BY[x.k]=x});
 function client(){return window.rimSupabase||null}
 function el(tag,cls,text){var e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e}
 var dlg=null,seq=0;
 function ensure(){
  if(dlg)return dlg;
  dlg=document.createElement('dialog');dlg.id='rimLikersSheetV140';dlg.className='rim-likers-sheet-v140';dlg.dataset.rimImmersive='true';
  dlg.setAttribute('aria-label','المتفاعلون');
  dlg.addEventListener('click',function(e){if(e.target===dlg)dlg.close()});
  document.body.append(dlg);return dlg;
 }
 function personRow(r){
  var p=r.profiles||{},name=p.display_name||'عضو اطلعلي';
  var row=el('button','rim-liker-row');row.type='button';
  var av=el('span','rim-liker-avatar');if(window.rimAvatarV140)window.rimAvatarV140(av,p.avatar_path,name);else av.textContent=name.slice(0,1);
  var badge=el('i','rim-liker-badge',(BY[r.reaction]||BY.like).e);av.append(badge);
  var copy=el('span','rim-liker-name');copy.append(el('b','',name));
  row.append(av,copy);
  row.addEventListener('click',function(){
   dlg.close();
   if(typeof window.rimOpenPublicProfile==='function')window.rimOpenPublicProfile(r.user_id||p.id);
  });
  return row;
 }
 function paint(list,rows,filter){
  list.replaceChildren();
  var shown=rows.filter(function(r){return filter==='all'||(r.reaction||'like')===filter});
  if(!shown.length){list.append(el('p','rim-liker-empty','لا يوجد متفاعلون بعد.'));return}
  shown.forEach(function(r){list.append(personRow(r))});
 }
 async function open(postId){
  var sb=client();if(!sb||!postId)return;
  var d=ensure();d.replaceChildren();
  var mine=++seq;
  var head=el('div','rim-likers-head');head.append(el('b','','المتفاعلون'));
  var close=el('button','rim-likers-close','×');close.type='button';close.setAttribute('aria-label','إغلاق');close.addEventListener('click',function(){d.close()});head.append(close);
  var tabs=el('div','rim-likers-tabs');
  var list=el('div','rim-likers-list');list.append(el('p','rim-liker-empty','جارٍ التحميل...'));
  d.append(head,tabs,list);
  if(!d.open)d.showModal();
  var res=await sb.from('post_likes').select('user_id,reaction,created_at,profiles:profiles!post_likes_user_id_fkey(id,display_name,avatar_path)').eq('post_id',postId).order('created_at',{ascending:false}).limit(300);
  if(mine!==seq)return;
  if(res.error){list.replaceChildren(el('p','rim-liker-empty','تعذر تحميل المتفاعلين: '+res.error.message));return}
  var rows=res.data||[];
  var counts={};rows.forEach(function(r){var k=BY[r.reaction]?r.reaction:'like';counts[k]=(counts[k]||0)+1});
  var current='all';
  function tab(key,label,count){
   var b=el('button','rim-likers-tab'+(key===current?' on':''),label+' '+count.toLocaleString('ar-MR'));b.type='button';
   b.addEventListener('click',function(){current=key;[].forEach.call(tabs.children,function(c){c.classList.remove('on')});b.classList.add('on');paint(list,rows,key)});
   return b;
  }
  tabs.append(tab('all','الكل',rows.length));
  KINDS.forEach(function(x){if(counts[x.k])tabs.append(tab(x.k,x.e,counts[x.k]))});
  paint(list,rows,'all');
 }
 document.addEventListener('click',function(event){
  var t=event.target;if(!t||!t.closest)return;
  var stats=t.closest('.post .poststats');if(!stats)return;
  var first=stats.querySelector('span');
  if(!first||!(first===t||first.contains(t)))return;
  var card=t.closest('.post[data-post-id]');if(!card)return;
  if(/^\s*(0|٠)\s/.test(first.textContent||''))return; /* لا تفاعلات */
  event.preventDefault();event.stopImmediatePropagation();
  open(card.dataset.postId);
 },true);
 window.rimOpenLikersV140=open;
})();
