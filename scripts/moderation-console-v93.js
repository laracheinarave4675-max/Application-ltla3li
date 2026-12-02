(function(){
  'use strict';
  const sb=window.rimSupabase;
  if(!sb)return;

  const statusLabels={
    open:'مفتوح',
    reviewing:'قيد المراجعة',
    resolved:'تم الحل',
    dismissed:'أُغلق دون إجراء'
  };
  const targetLabels={
    post:'منشور',
    comment:'تعليق',
    profile:'حساب',
    product:'منتج',
    place:'مكان',
    message:'رسالة',
    group:'مجموعة'
  };
  let dialog=null,list=null,notice=null,filter=null,button=null,loading=false;

  const make=(tag,className,text)=>{
    const el=document.createElement(tag);
    if(className)el.className=className;
    if(text!==undefined)el.textContent=String(text);
    return el;
  };
  const say=(message)=>{
    if(notice)notice.textContent=message;
  };

  function ensureDialog(){
    if(dialog)return;
    const style=make('style');
    style.textContent=
      '.rim-moderation-dialog-v93{width:min(780px,calc(100vw - 24px));max-width:780px;max-height:calc(100vh - 32px);padding:0;border:1px solid #dce8e0;border-radius:18px;background:#fff;color:#182d24;box-shadow:0 24px 80px #10251b38}' +
      '.rim-moderation-dialog-v93::backdrop{background:#071b12a8}' +
      '.rim-moderation-shell-v93{display:flex;flex-direction:column;max-height:calc(100vh - 32px);overflow:hidden}' +
      '.rim-moderation-header-v93,.rim-moderation-card-top-v93{display:flex;align-items:center;justify-content:space-between;gap:12px}' +
      '.rim-moderation-header-v93{padding:16px 18px;border-bottom:1px solid #e5eee8}' +
      '.rim-moderation-title-v93{font-weight:800;font-size:18px}' +
      '.rim-moderation-toolbar-v93,.rim-moderation-controls-v93{display:flex;align-items:center;gap:8px;flex-wrap:wrap}' +
      '.rim-moderation-toolbar-v93{padding:12px 18px;border-bottom:1px solid #e5eee8}' +
      '.rim-moderation-dialog-v93 button,.rim-moderation-dialog-v93 select{font:inherit}' +
      '.rim-moderation-dialog-v93 button,.rim-moderation-dialog-v93 select{border:1px solid #cbded2;border-radius:10px;background:#f6faf7;color:#154c37;padding:8px 12px}' +
      '.rim-moderation-dialog-v93 button{cursor:pointer}.rim-moderation-dialog-v93 button:disabled{opacity:.55;cursor:wait}' +
      '.rim-moderation-notice-v93{padding:8px 18px;color:#52675b;font-size:13px;min-height:24px}' +
      '.rim-moderation-list-v93{padding:8px 18px 20px;overflow:auto;display:grid;gap:12px}' +
      '.rim-moderation-card-v93{border:1px solid #dce8e0;border-radius:14px;padding:13px;display:grid;gap:10px}' +
      '.rim-moderation-card-v93 p{margin:0;white-space:pre-wrap;overflow-wrap:anywhere}' +
      '.rim-moderation-meta-v93{color:#60736a;font-size:12px;display:grid;gap:4px}' +
      '.rim-moderation-status-v93{font-size:12px;border-radius:20px;padding:4px 9px;background:#edf5ef;color:#315b42}' +
      '.rim-moderation-close-v93{border-color:#e4c7c7!important;color:#8b2f2f!important}' +
      '@media(prefers-color-scheme:dark){.rim-moderation-dialog-v93{background:#14221b;color:#e7f1ea;border-color:#2b4538}.rim-moderation-header-v93,.rim-moderation-toolbar-v93{border-color:#2b4538}.rim-moderation-dialog-v93 button,.rim-moderation-dialog-v93 select{background:#1c3025;color:#e7f1ea;border-color:#42624f}.rim-moderation-card-v93{border-color:#2b4538}.rim-moderation-meta-v93,.rim-moderation-notice-v93{color:#aac1b2}.rim-moderation-status-v93{background:#253d2e;color:#c7ecd3}}';
    document.head.append(style);

    dialog=make('dialog','rim-moderation-dialog-v93');
    dialog.setAttribute('aria-labelledby','rimModerationTitleV93');
    const shell=make('div','rim-moderation-shell-v93');
    const header=make('div','rim-moderation-header-v93');
    const title=make('div','rim-moderation-title-v93','مراجعة البلاغات');
    title.id='rimModerationTitleV93';
    const headerActions=make('div','rim-moderation-controls-v93');
    const refresh=make('button','','تحديث');
    refresh.type='button';
    refresh.addEventListener('click',()=>void loadReports());
    const close=make('button','rim-moderation-close-v93','إغلاق');
    close.type='button';
    close.addEventListener('click',()=>dialog.close());
    headerActions.append(refresh,close);
    header.append(title,headerActions);

    const toolbar=make('div','rim-moderation-toolbar-v93');
    toolbar.append(make('label','','عرض الحالة:'));
    filter=make('select');
    [['all','كل البلاغات'],['open','مفتوح'],['reviewing','قيد المراجعة'],['resolved','تم الحل'],['dismissed','أُغلق دون إجراء']].forEach(([value,label])=>{
      const option=make('option','',label);
      option.value=value;
      filter.append(option);
    });
    filter.addEventListener('change',()=>void loadReports());
    toolbar.append(filter);

    notice=make('div','rim-moderation-notice-v93');
    notice.setAttribute('role','status');
    list=make('div','rim-moderation-list-v93');
    shell.append(header,toolbar,notice,list);
    dialog.append(shell);
    document.body.append(dialog);
  }

  async function loadReports(){
    if(loading||!list)return;
    loading=true;
    say('جارٍ تحميل البلاغات...');
    list.replaceChildren();
    const status=filter?filter.value:'all';
    let query=sb.from('reports')
      .select('id,reporter_id,target_type,target_id,reason,status,created_at,reviewed_at')
      .order('created_at',{ascending:false})
      .limit(100);
    if(status!=='all')query=query.eq('status',status);
    const result=await query;
    loading=false;
    if(result.error){
      say('تعذر تحميل البلاغات. تحقق من صلاحيات دور المراجع.');
      return;
    }
    const rows=result.data||[];
    if(!rows.length){
      say('لا توجد بلاغات في هذا العرض.');
      return;
    }
    say('عدد البلاغات المعروضة: '+rows.length+' (الحد الأقصى 100)');
    rows.forEach(report=>{
      const card=make('article','rim-moderation-card-v93');
      const top=make('div','rim-moderation-card-top-v93');
      top.append(make('strong','','بلاغ عن '+(targetLabels[report.target_type]||report.target_type)));
      top.append(make('span','rim-moderation-status-v93',statusLabels[report.status]||report.status));
      const reason=make('p','',report.reason||'لا يوجد سبب مرفق');
      const meta=make('div','rim-moderation-meta-v93');
      meta.append(
        make('span','','معرّف البلاغ: '+report.id),
        make('span','','معرّف العنصر: '+report.target_id),
        make('span','','تاريخ البلاغ: '+new Date(report.created_at).toLocaleString('ar'))
      );
      if(report.reviewed_at)meta.append(make('span','','آخر مراجعة: '+new Date(report.reviewed_at).toLocaleString('ar')));
      const controls=make('div','rim-moderation-controls-v93');
      const select=make('select');
      Object.entries(statusLabels).forEach(([value,label])=>{
        const option=make('option','',label);
        option.value=value;
        option.selected=value===report.status;
        select.append(option);
      });
      const save=make('button','','حفظ الحالة');
      save.type='button';
      save.disabled=true;
      select.addEventListener('change',()=>{save.disabled=select.value===report.status;});
      save.addEventListener('click',async()=>{
        const nextStatus=select.value;
        save.disabled=true;
        const update=await sb.from('reports').update({status:nextStatus}).eq('id',report.id);
        if(update.error){
          say('تعذر تحديث البلاغ. لم يتم تعديل بيانات الحساب أو المحتوى.');
          save.disabled=select.value===report.status;
          return;
        }
        say('تم تحديث حالة البلاغ. يسجل الخادم هوية المراجع ووقت المراجعة.');
        void loadReports();
      });
      controls.append(select,save);
      card.append(top,reason,meta,controls);
      list.append(card);
    });
  }

  function hideConsole(){
    if(button)button.remove();
    button=null;
    if(dialog&&dialog.open)dialog.close();
  }

  async function syncAccess(){
    try{
      const result=await sb.auth.getUser();
      const role=result.data&&result.data.user&&result.data.user.app_metadata
        ?result.data.user.app_metadata.role:null;
      if(!result.error&&(role==='moderator'||role==='admin')){
        ensureButton();
      }else{
        hideConsole();
      }
    }catch{
      hideConsole();
    }
  }

  function ensureButton(){
    const sideNav=document.getElementById('sideNav');
    if(!sideNav)return;
    if(button&&button.isConnected)return;
    button=make('button','navitem','🛡 إدارة البلاغات');
    button.type='button';
    button.addEventListener('click',()=>{
      ensureDialog();
      if(!dialog.open)dialog.showModal();
      void loadReports();
    });
    sideNav.append(button);
  }

  sb.auth.onAuthStateChange((event,session)=>{
    if(event==='SIGNED_OUT'||!session||!session.user){
      hideConsole();
    }else{
      window.setTimeout(()=>void syncAccess(),0);
    }
  });
  void syncAccess();
  const sideNav=document.getElementById('sideNav');
  if(sideNav){
    const observer=new MutationObserver(()=>void syncAccess());
    observer.observe(sideNav,{childList:true});
  }
})();