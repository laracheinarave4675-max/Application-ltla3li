'use strict';
const CACHE_NAME='otlaaly-shell-v156';
const CORE_ASSETS=['/','/index.html','/otlaaly-v67-mobile-header.css','/otlaaly-v70-chat-polish.css','/messenger-v85.css','/messenger-v85.js','/messenger-v86.css','/messenger-v86.js','/messenger-emoji-v88.css','/otlaaly-identity-v94.css','/otlaaly-identity-v94.js','/otlaaly-repost-v96.js','/otlaaly-explore-v97.js','/otlaaly-pages-v98.js','/otlaaly-groups-hub-v99.js','/otlaaly-groups-experience-v155.css','/otlaaly-post-feed-v156.css','/otlaaly-message-tools-v100.js','/otlaaly-saver-v101.js','/otlaaly-social-v103.js','/otlaaly-chat-prefs-v107.js','/otlaaly-post-menu-v108.js','/otlaaly-calls-v108.js','/otlaaly-message-menu-v109.js','/otlaaly-follow-v110.js','/otlaaly-comments-v110.js','/otlaaly-group-access-v117.js','/otlaaly-reactions-v118.js','/otlaaly-quotes-v118.js','/otlaaly-story-views-v118.js','/otlaaly-repost-feed-v119.js','/otlaaly-audience-v120.js','/otlaaly-push-v121.js','/otlaaly-library-v122.js','/otlaaly-library-v122.css','/otlaaly-library-state-v126.js','/scripts/otlaaly-pdf-reader-v143.js','/scripts/otlaaly-book-reader-v146.js','/otlaaly-book-reader-v146.css','/scripts/otlaaly-library-discovery-v148.js','/otlaaly-library-discovery-v148.css','/scripts/otlaaly-library-shelves-v150.js','/otlaaly-library-shelves-v150.css','/scripts/otlaaly-library-discovery-v151.js','/otlaaly-library-discovery-v151.css','/otlaaly-library-v152.js','/scripts/otlaaly-library-discovery-v152.js','/scripts/otlaaly-library-discovery-v153.js','/otlaaly-pdf-reader-v143.css','/otlaaly-v110.css','/messenger-emoji-v88.js','/messenger-emoji-data-v89.js','/otlaaly-v70-voice-player.js','/manifest.webmanifest','/otlaaly-icon.svg','/otlaaly-maskable-icon.svg','/otlaaly-recovery-v84.js','/icon-192.png','/icon-512.png','/brand-ui-v29.css','/brand-ui-v29.js','/brand-ui-v30.css','/brand-ui-v32.css','/brand-ui-v32.js','/brand-ui-v33.js','/profile-private-v34.js','/otlaaly-legal-v35.js','/leaflet.js','/leaflet.css','/offline-map-v63.js','/offline-map-v52.css','/users-v55.css','/users-v55.js','/chat-v62.css','/chat-v59.js','/chat-v61.js','/scripts/legacy-local-shell-v90.js','/scripts/supabase-bootstrap-v90.js','/scripts/product-experience-v133.js','/otlaaly-product-experience-v133.css','/scripts/messenger-social-v134.js','/otlaaly-messenger-social-v134.css','/scripts/experience-interactions-v135.js','/scripts/otlaaly-v140.js','/scripts/chat-peer-sheet-v140.js','/scripts/likers-sheet-v140.js','/otlaaly-experience-v135.css','/otlaaly-v140.css','/scripts/live-data-v90.js','/otlaaly-groups-experience-v154.css','/scripts/call-tone-v131.js','/scripts/group-calls-v131.js','/scripts/community-features-v90.js','/scripts/ui-enhancements-v90.js','/scripts/account-settings-v90.js','/scripts/interaction-runtime-v90.js','/scripts/product-dictionary-runtime-v90.js','/scripts/chat-profile-preview-v90.js','/scripts/navigation-layer-fix-v90.js','/scripts/moderation-console-v93.js'];
self.addEventListener('install',event=>event.waitUntil((async()=>{const c=await caches.open(CACHE_NAME);await Promise.allSettled(CORE_ASSETS.map(async p=>{try{const r=await fetch(p,{cache:'reload'});if(r.ok)await c.put(p,r)}catch(_){}}));await self.skipWaiting()})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{const keys=await caches.keys();await Promise.all(keys.filter(k=>(k.startsWith('rim-shell-')||k.startsWith('otlaaly-shell-'))&&k!==CACHE_NAME).map(k=>caches.delete(k)));await self.clients.claim()})()));
self.addEventListener('push',event=>{
 let d={};try{d=event.data?event.data.json():{}}catch(_){d={body:event.data?event.data.text():''}}
 const isCall=d.kind==='call'||d.kind==='group_call';
 event.waitUntil((async()=>{
  const clients=isCall?await self.clients.matchAll({type:'window',includeUncontrolled:true}):[];
  const visibleClient=isCall?clients.find(client=>client.visibilityState==='visible'):null;
  const options={
   body:d.body||'',icon:'/icon-192.png',badge:'/icon-192.png',
   tag:d.tag||undefined,renotify:!!d.tag,requireInteraction:isCall,
   dir:'rtl',lang:'ar',
   data:{url:d.url||'/',kind:d.kind||'general',entity_id:d.entity_id||null}
  };
  if(isCall&&visibleClient){
   options.silent=true;
   // The foreground page supplies the only audible ring; the notification is silent.
   visibleClient.postMessage({type:d.kind==='call'?'rim-incoming-call':'rim-incoming-group-call',kind:d.kind,entity_id:d.entity_id||null,url:d.url||'/'});
  }else{
   // In background, use the OS notification sound/vibration as the only alert source.
   options.silent=false;
   options.vibrate=isCall?[500,180,500,700]:[120,80,120];
  }
  await self.registration.showNotification(d.title||'اطلعلي',options);
 })());
});
self.addEventListener('notificationclick',event=>{event.notification.close();const url=(event.notification.data&&event.notification.data.url)||'/';event.waitUntil((async()=>{const all=await self.clients.matchAll({type:'window',includeUncontrolled:true});for(const c of all){if('focus'in c){c.postMessage({type:'rim-open',url});await c.focus();return}}await self.clients.openWindow(url)})())});
self.addEventListener('fetch',event=>{const q=event.request,u=new URL(q.url);if(q.method!=='GET'||u.origin!==self.location.origin)return;if(q.mode==='navigate'){event.respondWith((async()=>{try{const r=await fetch(q);if(r.ok){const c=await caches.open(CACHE_NAME);await c.put('/',r.clone())}return r}catch(_){const c=await caches.open(CACHE_NAME);return(await c.match('/'))||(await c.match('/index.html'))||new Response('لا يوجد اتصال بالإنترنت. أعد فتح اطلعلي عند عودة الاتصال.',{status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}})}})());return}if(CORE_ASSETS.includes(u.pathname)||u.pathname.startsWith('/vendor/pdfjs/'))event.respondWith((async()=>{const c=await caches.open(CACHE_NAME),v=await c.match(q)||await c.match(u.pathname);if(v)return v;const r=await fetch(q);if(r.ok)await c.put(q,r.clone());return r})())});