(function(){
'use strict';
function syncNav(){
  document.querySelectorAll('#bottomNav [data-tab]').forEach(function(btn){
    if(btn.classList.contains('active')) btn.setAttribute('aria-current','page');
    else btn.removeAttribute('aria-current');
  });
}
var nav=document.getElementById('bottomNav');
if(nav && window.MutationObserver){
  new MutationObserver(syncNav).observe(nav,{subtree:true,attributes:true,attributeFilter:['class']});
}
syncNav();
})();
