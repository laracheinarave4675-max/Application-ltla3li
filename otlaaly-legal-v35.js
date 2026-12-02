(function(){
'use strict';
var $=function(id){return document.getElementById(id)};
function say(msg){var s=$('deleteAccountStatus');if(s)s.textContent=msg||''}
function sb(){return window.rimSupabase}
document.addEventListener('DOMContentLoaded',function(){
  var open=$('deleteAccountOpen'),dlg=$('deleteAccountDialog'),go=$('deleteAccountConfirm');
  if(!open||!dlg||!go)return;
  open.addEventListener('click',function(){
    say('');$('deleteAccountPassword').value='';$('deleteAccountWord').value='';
    if(dlg.showModal)dlg.showModal();else dlg.setAttribute('open','')
  });
  go.addEventListener('click',async function(){
    var client=sb();
    var password=$('deleteAccountPassword').value;
    var word=$('deleteAccountWord').value.trim();
    if(!client){say('تعذر الاتصال بالخادم. أعد تحميل الصفحة.');return}
    if(!password){say('أدخل كلمة المرور لتأكيد الحذف.');return}
    if(word!=='حذف'){say('اكتب كلمة «حذف» للتأكيد.');return}
    var sess=await client.auth.getSession();
    if(!sess||!sess.data||!sess.data.session){say('سجّل الدخول أولاً.');return}
    go.disabled=true;say('جارٍ حذف الحساب...');
    try{
      var res=await client.functions.invoke('rim-delete-account',{body:{password:password,confirm:'DELETE'}});
      var data=res.data,error=res.error;
      if(error||(data&&data.error)){
        var msg=(data&&data.error)||'تعذر حذف الحساب. حاول مجدداً.';
        if(error&&!(data&&data.error)){try{var j=await error.context.json();if(j&&j.error)msg=j.error}catch(e){}}
        say(msg);return
      }
      say('تم حذف حسابك نهائياً.');
      try{await client.auth.signOut()}catch(e){}
      try{localStorage.clear()}catch(e){}
      setTimeout(function(){location.replace('/')},900)
    }catch(e){say('تعذر الاتصال. تحقق من الإنترنت وحاول مجدداً.')}
    finally{go.disabled=false}
  })
});
})();
