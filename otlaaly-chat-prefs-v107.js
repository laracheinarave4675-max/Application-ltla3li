/* اطلعلي v107: تفضيلات المحادثة — تثبيت، أرشفة، مفضلة، كتم بمدة، ولون للفقاعات. تُحفظ في conversation_preferences (قراءة وكتابة صاحبها فقط). */
(function(){
'use strict';
var sb=window.rimSupabase;
var $=function(id){return document.getElementById(id)};
if(!sb)return;
var NS='http://www.w3.org/2000/svg';
var ICON={
 pin:'M9 3h6l-1 6 3 3v2H7v-2l3-3-1-6zM12 14v7',
 mute:'M4 9v6h4l5 4V5L8 9H4zM17 9l4 6M21 9l-4 6',
 star:'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9L12 3z'
};
var THEMES=[['','الأخضر','#087653'],['gold','الذهبي','#a8731a'],['ocean','الأزرق','#1769aa'],['violet','البنفسجي','#6a4bb5'],['rose','الوردي','#b83a6b']];
var MUTES=[['','إيقاف الكتم'],['3600','ساعة واحدة'],['28800','8 ساعات'],['604800','أسبوع'],['forever','حتى أعيد تشغيلها']];
var uid=null,prefs=new Map(),timer=null,archivedView=false,chip=null;
function el(tag,cls,text){var e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e}
function icon(name){var s=document.createElementNS(NS,'svg');s.setAttribute('viewBox','0 0 24 24');s.setAttribute('aria-hidden','true');var p=document.createElementNS(NS,'path');p.setAttribute('d',ICON[name]);s.append(p);return s}
function toast(t){var n=$('toast');if(!n)return;n.textContent=t;n.style.display='block';clearTimeout(n._cpTimer);n._cpTimer=setTimeout(function(){n.style.display='none'},2800)}
async function session(){
 if(uid)return uid;
 var s=await sb.auth.getSession();
 uid=s&&s.data&&s.data.session?s.data.session.user.id:null;return uid;
}
function muted(p){return !!(p&&p.muted_until&&new Date(p.muted_until)>new Date())}
function activeConversationIsGroup(){
 var id=window.rimActiveConversationId;if(!id)return false;
 var host=$('chatList');if(!host)return false;
 var row=host.querySelector('.rim-chat-row[data-conversation-id="'+id+'"]');
 return !!(row&&row.dataset.group==='1');
}
async function loadPrefs(){
 if(!await session())return;
 var r=await sb.from('conversation_preferences').select('conversation_id,pinned_at,archived_at,is_favorite,muted_until,theme_key,mute_group_mentions').eq('user_id',uid);
 if(r.error)return;
 prefs=new Map((r.data||[]).map(function(x){return [x.conversation_id,x]}));
}
async function save(id,patch){
 if(!id||!await session())return false;
 var row=Object.assign({conversation_id:id,user_id:uid,updated_at:new Date().toISOString()},patch);
 var r=await sb.from('conversation_preferences').upsert(row,{onConflict:'conversation_id,user_id'});
 if(r.error){toast('تعذر حفظ الإعداد: '+r.error.message);return false}
 prefs.set(id,Object.assign({},prefs.get(id)||{conversation_id:id},patch));
 applyAll();return true;
}
/* ---------- قائمة المحادثات ---------- */
function badges(row,p){
 var b=row.querySelector('.rim-chat-row-info b');if(!b)return;
 Array.prototype.forEach.call(b.querySelectorAll('.o-pref-ico'),function(n){n.remove()});
 [[p&&p.pinned_at,'pin','مثبّتة'],[p&&p.is_favorite,'star','مفضلة'],[muted(p),'mute','مكتومة']].forEach(function(x){
  if(!x[0])return;var s=el('span','o-pref-ico o-'+x[1]);s.title=x[2];s.append(icon(x[1]));b.append(s);
 });
}
function applyList(){
 var host=$('chatList');if(!host)return;
 var rows=Array.prototype.slice.call(host.querySelectorAll('.rim-chat-row[data-conversation-id]'));
 var pinned=rows.filter(function(r){var p=prefs.get(r.dataset.conversationId);return p&&p.pinned_at}).sort(function(a,b){return new Date(prefs.get(b.dataset.conversationId).pinned_at)-new Date(prefs.get(a.dataset.conversationId).pinned_at)});
 pinned.slice().reverse().forEach(function(r){host.insertBefore(r,host.firstChild)});
 rows.forEach(function(r){
  var p=prefs.get(r.dataset.conversationId);
  r.dataset.muted=muted(p)?'1':'0';r.dataset.pinned=p&&p.pinned_at?'1':'0';
  badges(r,p);
  r.dataset.archived=p&&p.archived_at?'1':'0';
 });
 host.dataset.view=archivedView?'archived':'';
 window.rimApplyChatFilters?.();
}
function buildChip(){
 var f=document.querySelector('#messages .rim-chat-filters');
 if(!f||chip)return;
 chip=el('button','','المؤرشفة');chip.type='button';chip.dataset.archived='1';chip.setAttribute('aria-pressed','false');
 chip.addEventListener('click',function(){
  archivedView=!archivedView;
  Array.prototype.forEach.call(f.querySelectorAll('button'),function(b){if(b!==chip)b.classList.toggle('active',false)});
  chip.classList.toggle('active',archivedView);chip.setAttribute('aria-pressed',archivedView?'true':'false');
  setTimeout(applyList,0);
 });
 f.addEventListener('click',function(e){
  if(e.target.closest('button')===chip)return;
  archivedView=false;chip.classList.remove('active');chip.setAttribute('aria-pressed','false');setTimeout(applyList,0);
 },true);
 f.append(chip);
}
/* ---------- لون الفقاعات ---------- */
function applyTheme(){
 var body=$('chatBody');if(!body)return;
 var p=prefs.get(window.rimActiveConversationId);
 var k=p&&p.theme_key;
 if(k&&THEMES.some(function(t){return t[0]===k}))body.dataset.theme=k;else body.removeAttribute('data-theme');
}
/* ---------- قسم التفضيلات داخل خيارات المحادثة ---------- */
var card=null;
function toggleBtn(ic,label,onClick){
 var b=el('button','o-pref-btn');b.type='button';b.append(icon(ic),el('span','',label));b.addEventListener('click',onClick);return b;
}
function refreshCard(){
 if(!card)return;
 var id=window.rimActiveConversationId,p=prefs.get(id)||{};
 var set=function(btn,on,onText,offText){btn.setAttribute('aria-pressed',on?'true':'false');btn.querySelector('span').textContent=on?onText:offText};
 set(card.pin,!!p.pinned_at,'إلغاء تثبيت المحادثة','تثبيت المحادثة');
 set(card.fav,!!p.is_favorite,'إزالة من المفضلة','إضافة إلى المفضلة');
 set(card.arch,!!p.archived_at,'إلغاء الأرشفة','أرشفة المحادثة');
 set(card.mention,!!p.mute_group_mentions,'إلغاء كتم إشارات @all','كتم إشارات @all');
 card.mention.hidden=!activeConversationIsGroup();
 var m=muted(p)?(new Date(p.muted_until).getFullYear()>=2090?'forever':'custom'):'';
 card.mute.value=m==='custom'?'':m;
 Array.prototype.forEach.call(card.swatches.children,function(b){var on=(b.dataset.key||'')===(p.theme_key||'');b.classList.toggle('active',on);b.setAttribute('aria-pressed',on?'true':'false')});
}
function augment(d){
 if(!d||d.dataset.rimPrefsV107==='1')return;
 var box=d.querySelector('.rim-privacy-actions');if(!box)return;
 d.dataset.rimPrefsV107='1';
 card=el('div','o-prefs');
 card.append(el('b','o-prefs-title','تفضيلات هذه المحادثة'));
 var cur=function(){return window.rimActiveConversationId};
 card.pin=toggleBtn('pin','تثبيت المحادثة',function(){var p=prefs.get(cur())||{};save(cur(),{pinned_at:p.pinned_at?null:new Date().toISOString()}).then(refreshCard)});
 card.fav=toggleBtn('star','إضافة إلى المفضلة',function(){var p=prefs.get(cur())||{};save(cur(),{is_favorite:!p.is_favorite}).then(refreshCard)});
 card.arch=toggleBtn('pin','أرشفة المحادثة',function(){var p=prefs.get(cur())||{};save(cur(),{archived_at:p.archived_at?null:new Date().toISOString()}).then(function(ok){refreshCard();if(ok&&!p.archived_at)toast('أُرشفت المحادثة. تجدها في «المؤرشفة»')})});
 card.mention=toggleBtn('mute','كتم إشارات @all',function(){var p=prefs.get(cur())||{};save(cur(),{mute_group_mentions:!p.mute_group_mentions}).then(refreshCard)});
 var ml=el('label','o-pref-label','كتم الإشعارات');
 card.mute=el('select');card.mute.setAttribute('aria-label','كتم الإشعارات');
 MUTES.forEach(function(m){card.mute.append(new Option(m[1],m[0]))});
 card.mute.addEventListener('change',function(){
  var v=card.mute.value,until=null;
  if(v==='forever')until='2099-12-31T00:00:00Z';else if(v)until=new Date(Date.now()+Number(v)*1000).toISOString();
  save(cur(),{muted_until:until}).then(refreshCard);
 });
 ml.append(card.mute);
 var tl=el('div','o-pref-label','لون الرسائل');card.swatches=el('div','o-swatches');
 THEMES.forEach(function(t){
  var b=el('button','o-swatch');b.type='button';b.dataset.key=t[0];b.style.setProperty('--sw',t[2]);b.setAttribute('aria-label','لون '+t[1]);b.title=t[1];
  b.addEventListener('click',function(){save(cur(),{theme_key:t[0]||null}).then(function(){refreshCard();applyTheme()})});
  card.swatches.append(b);
 });
 card.append(card.pin,card.fav,card.arch,card.mention,ml,tl,card.swatches);
 box.parentNode.insertBefore(card,box);
 new MutationObserver(function(){if(d.open)refreshCard()}).observe(d,{attributes:true,attributeFilter:['open']});
 refreshCard();
}
/* ---------- ربط ---------- */
function schedule(){clearTimeout(timer);timer=setTimeout(async function(){await loadPrefs();buildChip();applyAll()},250)}
function applyAll(){applyList();applyTheme();refreshCard()}
var list=$('chatList'),body=$('chatBody');
if(list)new MutationObserver(schedule).observe(list,{childList:true});
if(body)new MutationObserver(function(){applyTheme()}).observe(body,{childList:true});
new MutationObserver(function(recs){recs.forEach(function(r){r.addedNodes.forEach(function(n){if(n.nodeType===1&&n.id==='rimChatActionsV50')augment(n)})})}).observe(document.body,{childList:true});
augment($('rimChatActionsV50'));
sb.auth.onAuthStateChange(function(_e,s){uid=s&&s.user?s.user.id:null;prefs=new Map();if(uid)schedule()});
schedule();
})();
