/* اطلعلي v121: الإشعارات الفورية على الجهاز (Web Push).
   تظهر بطاقة التفعيل في الإعدادات بعد تطبيق ملف الترحيل 20261216130756 (جدول push_subscriptions) ونشر الدالة rim-push.
   المفتاح العام VAPID مكشوف بطبيعته؛ المفتاح الخاص يبقى سراً في Supabase ولا يوجد في هذا الملف. */
(function(){
'use strict';
var sb=window.rimSupabase;
if(!sb)return;
var $=function(id){return document.getElementById(id)};
var T=function(ar,fr){return window.rimT?window.rimT(ar,fr):ar};
var VAPID_PUBLIC='BBxpU1ZVEGmZXnyuOJl9PKDKGXduEUPxag932vsen0X9zCOz85EGOElFmLGcMf0Tfqnbr8jfBp9mCCbZwocaoL4';
function el(tag,cls,text){var e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e}
function btn(cls,text,fn){var b=el('button',cls,text);b.type='button';if(fn)b.addEventListener('click',fn);return b}
function toast(t){var n=$('toast');if(!n)return;n.textContent=t;n.style.display='block';clearTimeout(n._pushTimer);n._pushTimer=setTimeout(function(){n.style.display='none'},3200)}
function missing(e){return !!e&&(e.code==='PGRST205'||e.code==='42P01'||/does not exist|schema cache|Could not find/i.test(e.message||''))}
function b64uToBytes(s){var pad='='.repeat((4-s.length%4)%4),b=(s+pad).replace(/-/g,'+').replace(/_/g,'/'),raw=atob(b),out=new Uint8Array(raw.length);for(var i=0;i<raw.length;i++)out[i]=raw.charCodeAt(i);return out}
function supported(){return 'serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window}
function ios(){return /iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)}
function standalone(){return (window.matchMedia&&window.matchMedia('(display-mode: standalone)').matches)||navigator.standalone===true}
async function me(){var s=await sb.auth.getSession();return s&&s.data&&s.data.session?s.data.session.user.id:null}
var backend=null,retryAt=0;
async function backendReady(){
 if(backend!==null)return backend;
 if(Date.now()<retryAt)return false;
 var r=await sb.from('push_subscriptions').select('id').limit(1);
 if(!r.error){backend=true;return true}
 if(missing(r.error)){backend=false;return false}
 retryAt=Date.now()+30000;return false;
}
async function registration(){return navigator.serviceWorker.ready}
async function currentSub(){var r=await registration();return r.pushManager.getSubscription()}
async function register(sub){
 var j=sub.toJSON();
 return sb.rpc('rim_register_push_v121',{p_endpoint:j.endpoint,p_p256dh:j.keys&&j.keys.p256dh,p_auth:j.keys&&j.keys.auth,p_user_agent:(navigator.userAgent||'').slice(0,300)});
}
async function enable(){
 var perm=await Notification.requestPermission();
 if(perm!=='granted')return {error:T('لم يُمنح الإذن بالإشعارات','Autorisation refusée')};
 var reg=await registration();
 var sub=await reg.pushManager.getSubscription();
 if(!sub)sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:b64uToBytes(VAPID_PUBLIC)});
 var r=await register(sub);
 return r.error?{error:r.error.message}:{ok:true};
}
async function disable(){
 var sub=await currentSub();
 if(sub){var ep=sub.endpoint;await sub.unsubscribe();await sb.from('push_subscriptions').delete().eq('endpoint',ep)}
}
async function sendTest(){
 var r=await sb.functions.invoke('rim-push',{body:{test:true}});
 if(r.error)return {error:r.error.message};
 return {ok:true,sent:(r.data&&r.data.sent)||0};
}
/* ---------- بطاقة الإعدادات ---------- */
async function paint(card){
 var body=card.querySelector('.o-push-body');body.replaceChildren();
 if(!supported()){body.append(el('small','filehint',T('هذا المتصفح لا يدعم الإشعارات الفورية.','Ce navigateur ne prend pas en charge les notifications push.')));return}
 if(ios()&&!standalone()){body.append(el('small','filehint',T('على الآيفون: أضف اطلعلي إلى الشاشة الرئيسية من زر المشاركة ثم افتحه من هناك لتفعيل الإشعارات.','Sur iPhone : ajoutez Rim à l’écran d’accueil via Partager, puis ouvrez-le depuis là.')));return}
 if(Notification.permission==='denied'){body.append(el('small','filehint',T('الإشعارات محظورة لهذا الموقع. فعّلها من إعدادات المتصفح ثم عد إلى هنا.','Notifications bloquées : activez-les dans les réglages du navigateur.')));return}
 var sub=null;try{sub=await currentSub()}catch(e){}
 var on=!!sub&&Notification.permission==='granted';
 body.append(el('small','filehint',on?T('الإشعارات مفعّلة على هذا الجهاز.','Notifications activées sur cet appareil.'):T('فعّلها لتصلك الرسائل والتنبيهات حتى والتطبيق مغلق.','Activez-les pour recevoir messages et alertes même application fermée.')));
 if(!on){
  var b=btn('primary',T('تفعيل الإشعارات','Activer les notifications'),async function(){b.disabled=true;var r=await enable();b.disabled=false;if(r.error)toast(r.error);else toast(T('فُعِّلت الإشعارات على هذا الجهاز','Notifications activées'));paint(card)});
  body.append(b);
 }else{
  body.append(btn('ghost',T('إرسال إشعار تجريبي','Envoyer un test'),async function(){var r=await sendTest();toast(r.error?T('تعذر الاختبار: ','Test impossible : ')+r.error:(r.sent?T('أُرسل الإشعار التجريبي','Test envoyé'):T('لا يوجد اشتراك صالح لهذا الحساب، أعد التفعيل','Aucun abonnement valide, réactivez')))}));
  body.append(btn('ghost',T('إيقاف الإشعارات على هذا الجهاز','Désactiver sur cet appareil'),async function(){await disable();toast(T('أُوقفت الإشعارات على هذا الجهاز','Notifications désactivées'));paint(card)}));
 }
}
async function mount(){
 var grid=document.querySelector('#settings .rim-settings-grid');
 if(!grid||$('rimPushCardV121'))return;
 if(!(await me())||!(await backendReady()))return;
 if($('rimPushCardV121'))return;
 var card=el('section','panel rim-setting-card');card.id='rimPushCardV121';
 var title=el('div','rim-setting-title'),t=el('div');
 title.append(el('span','rim-setting-icon','🔔'));
 t.append(el('b','',T('إشعارات الجهاز','Notifications de l’appareil')),el('small','',T('رسائل وتنبيهات تصلك فوراً','Messages et alertes en temps réel')));
 title.append(t);card.append(title,el('div','o-push-body'));
 grid.append(card);paint(card);
}
/* ---------- فتح الوجهة عند النقر على إشعار ---------- */
async function route(url){
 try{
  var u=new URL(url,location.origin),k=u.searchParams.get('rimNotif'),entity=u.searchParams.get('e');if(!k)return;
  if(k==='call'){
   var messagesTab=document.querySelector('[data-tab="messages"]');if(messagesTab)messagesTab.click();
   setTimeout(function(){if(entity&&typeof window.rimOpenCallFromNotificationV131==='function')window.rimOpenCallFromNotificationV131(entity)},650);
   return;
  }
  if(k==='group_call'){
   var messagesTab=document.querySelector('[data-tab="messages"]');if(messagesTab)messagesTab.click();
   setTimeout(async function(){
    if(!entity)return;
    try{
     var found=await sb.from('conversations').select('id,group_id,is_group').eq('id',entity).maybeSingle();
     if(!found.error&&found.data&&found.data.is_group&&found.data.group_id&&typeof window.rimOpenConversation==='function')await window.rimOpenConversation(entity,'مجموعة',{groupId:found.data.group_id});
    }catch(error){console.warn('[push] group call destination failed',error?.message||error)}
   },450);
   return;
  }
  var tab=null;
  if(k==='message')tab='messages';else if(/^group_/.test(k))tab='groups';
  if(tab){var b=document.querySelector('[data-tab="'+tab+'"]');if(b)b.click();return}
  var bell=$('notifications');if(bell)bell.click();
 }catch(e){}
}
if('serviceWorker' in navigator)navigator.serviceWorker.addEventListener('message',function(e){if(e.data&&e.data.type==='rim-open')route(e.data.url);else if(e.data&&e.data.type==='rim-incoming-call'&&e.data.kind==='call'&&e.data.entity_id){if(typeof window.rimOpenCallFromNotificationV131==='function')window.rimOpenCallFromNotificationV131(e.data.entity_id);else setTimeout(function(){window.rimOpenCallFromNotificationV131?.(e.data.entity_id)},800)}else if(e.data&&e.data.type==='rim-incoming-group-call'&&e.data.kind==='group_call'&&e.data.entity_id){route(e.data.url)}});
(function(){var p=new URLSearchParams(location.search);if(p.get('rimNotif')){var u=location.pathname+'?'+p.toString();setTimeout(function(){route(u);history.replaceState(null,'',location.pathname)},1800)}})();
/* ---------- مزامنة الاشتراك عند كل فتح ---------- */
async function sync(){
 if(!supported()||Notification.permission!=='granted')return;
 if(!(await me())||!(await backendReady()))return;
 var sub=await currentSub();if(sub)await register(sub);
}
function start(){
 mount();sync();
 var timer=0;
 new MutationObserver(function(){clearTimeout(timer);timer=setTimeout(mount,300)}).observe(document.body,{childList:true,subtree:true});
}
sb.auth.onAuthStateChange(function(){backend=null;setTimeout(function(){sync();mount()},500)});
window.rimPushV121={enable:enable,disable:disable,test:sendTest};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();
