/* اطلعلي v109: قائمة الضغط المطوّل بنمط مسنجر على الجوال — صف الإيموجي فوق الرسالة، والخيارات ورقة في أسفل الشاشة. */
(function(){
'use strict';
var mobile=function(){return window.matchMedia&&window.matchMedia('(max-width:640px)').matches};
function place(menu){
 var reactions=menu.querySelector('.rim-message-menu-reactions');
 if(!reactions)return;
 var id=menu.dataset.messageId;
 var bubble=id?document.querySelector('#chatBody .bubble[data-message-id="'+(window.CSS&&CSS.escape?CSS.escape(id):id)+'"]'):null;
 var sheetTop=menu.getBoundingClientRect().top;
 if(bubble){
  var rect=bubble.getBoundingClientRect(),body=document.getElementById('chatBody');
  var overlap=rect.bottom-(sheetTop-14);
  if(overlap>0&&body){body.scrollTop+=overlap;rect=bubble.getBoundingClientRect()}
  var w=reactions.getBoundingClientRect().width||280;
  var left=Math.min(Math.max(8,rect.left+rect.width/2-w/2),innerWidth-w-8);
  var top=rect.top-58;if(top<72)top=Math.min(rect.bottom+8,sheetTop-64);
  reactions.style.setProperty('--rx',left+'px');reactions.style.setProperty('--ry',Math.max(72,top)+'px');
 }else{
  reactions.style.setProperty('--rx','50%');reactions.style.setProperty('--ry',Math.max(72,sheetTop-70)+'px');
 }
 reactions.classList.add('o-react-float');
}
function style(menu){
 try{if(navigator.vibrate)navigator.vibrate(12)}catch(e){}
 if(!mobile())return;
 menu.classList.add('o-menu-sheet');
 requestAnimationFrame(function(){place(menu)});
}
new MutationObserver(function(records){
 records.forEach(function(r){r.addedNodes.forEach(function(n){if(n.nodeType===1&&n.id==='rimMessageMenu')style(n)})});
}).observe(document.body,{childList:true});
})();
