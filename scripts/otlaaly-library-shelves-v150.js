/* Personal library shelves v150 — accessible tabs, live counts and reliable actions. */
(function(){
'use strict';
const $=id=>document.getElementById(id);
const shelfIds=['rimLibraryRecent','rimLibrarySaved','rimLibraryBookmarks','rimLibraryOffline'];
let observer=null;
function countOffline(){
 const root=$('rimLibraryOffline');
 return root?root.querySelectorAll('.rim-library-state-row').length:0;
}
function updateCounts(){
 const data=window.rimLibraryStateV126?.getState?.()||{};
 const counts={
  rimLibraryRecent:Array.isArray(data.history)?data.history.length:0,
  rimLibrarySaved:Array.isArray(data.saved)?data.saved.filter(x=>x&&x.saved!==false).length:0,
  rimLibraryBookmarks:Array.isArray(data.bookmarks)?data.bookmarks.filter(x=>x&&!x.is_deleted).length:0,
  rimLibraryOffline:countOffline()
 };
 for(const id of shelfIds){
  const count=counts[id]||0,element=$(id+'Count');
  if(element)element.textContent=new Intl.NumberFormat(document.documentElement.lang||'ar').format(count);
 }
 const total=$('rimLibraryTotalCount');
 if(total)total.textContent=new Intl.NumberFormat(document.documentElement.lang||'ar').format(Object.values(counts).reduce((sum,n)=>sum+n,0));
}
function refreshSoon(){queueMicrotask(updateCounts)}
function activeShelf(){
 const panel=$('rimLibraryMenuPanel');
 return panel&&shelfIds.includes(panel.dataset.activeShelf)?panel.dataset.activeShelf:'rimLibraryRecent';
}
function bind(){
 const panel=$('rimLibraryMenuPanel'),button=$('rimLibraryMenuButton');
 if(!panel||!button)return;
 updateCounts();
 if(observer)observer.disconnect();
 observer=new MutationObserver(refreshSoon);
 shelfIds.forEach(id=>{const root=$(id);if(root)observer.observe(root,{childList:true,subtree:true})});
 panel.querySelectorAll('[data-library-shelf]').forEach(tab=>{
  tab.addEventListener('click',refreshSoon);
 });
 button.addEventListener('click',()=>{queueMicrotask(()=>{
  if(!panel.hidden){
   const active=activeShelf();
   panel.querySelector('[data-library-shelf="'+active+'"]')?.focus({preventScroll:true});
   updateCounts();
  }
 })});
 panel.addEventListener('click',event=>{
  if(event.target.closest('.rim-library-state-row button,.rim-library-book-actions button'))refreshSoon();
 });
 window.addEventListener('rimLibrarySavedChanged',refreshSoon);
 window.addEventListener('rimLibraryBookOpened',refreshSoon);
 window.addEventListener('rimLibraryPdfPageChanged',refreshSoon);
 window.addEventListener('rimLibraryShelfStateChanged',refreshSoon);
 window.addEventListener('languagechange',updateCounts);
 window.rimLibraryShelvesV150={updateCounts,activeShelf};
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',bind,{once:true});else bind();
})();