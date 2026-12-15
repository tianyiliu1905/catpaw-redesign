(() => {
  const toast = window.CatPawToast;
  const list = document.querySelector('.notification-sample');
  const retry = {label:'重试', loadingLabel:'重试中', run:()=>new Promise(resolve=>{
    setTimeout(()=>resolve({message:'重试成功'}),2000);
  })};
  const diagnostics = {label:'打开诊断',outline:true,inspect:true,
    run:()=>toast.details('连接诊断',['连接超时，未能访问服务。','请检查网络连接后重试。'])};
  const bin = {label:'回收站',run:()=>toast.details('本次移入回收站',['门店巡检记录.md'])};
  const error = {icon:'error',message:'连接失败',actions:[diagnostics,retry],close:true};
  const linkOnly = {message:'文件已保存至',link:{label:'资料库',
    run:()=>toast.details('已上传的文件',['门店巡检记录.md'])}};
  const {sourceNotice} = window.CatPawConversationFork;
  const samples = [
    ['普通单行提示',{message:'复制成功'}],
    ['普通信息提示',{icon:'info',message:'暂无新通知'}],
    ['仅内联链接提示',linkOnly],
    ['单操作提示',{icon:'error',message:'发送失败',actions:[retry],close:true}],
    ['多操作提示',error],
    ['内联链接加操作按钮',{message:'已移入',link:bin,actions:[{label:'恢复',run:()=>({message:'已恢复'})}]}],
    ['批量结果提示',{icon:'warning',message:'成功归档 18 项，2 项失败',close:true,
      actions:[{label:'查看详情',inspect:true,run:()=>toast.details('归档失败 · 2 项',['门店巡检记录.md','销售日报.md'])}]}],
    ['普通多行错误提示',{icon:'error',message:'文件预览失败，当前文件格式暂不支持在线预览，请下载文件后使用本地应用打开。',close:true}],
    ['持续状态提示',{icon:'offline',message:'网络连接已断开',actions:[retry],persistent:true}],
    ['处理中提示',{icon:'loading',message:'正在同步文件…'}],
    ['宽度上限 · 480px',{...error,message:'文件上传失败，请检查网络连接后重试，或打开诊断。'}],
    ['悬停 · 灰底按钮',error,'filled'],
    ['悬停 · 描边按钮',error,'outline'],
    ['悬停 · 关闭按钮',error,'close'],
    ['按钮加载中',{...error,actions:[diagnostics,{...retry,busy:true}]}],
    ['悬停 · 内联链接',linkOnly,'link'],
    ['Fork · 原对话已归档',sourceNotice('archived',()=>({message:'已取消归档'}))],
    ['Fork · 原对话已移入回收站',sourceNotice('trashed',()=>({message:'已恢复'}),bin.run)],
    ['Fork · 原对话已永久删除',sourceNotice('deleted')]
  ];
  for (const [name,options,previewHover] of samples) {
    const row = document.createElement('div');
    row.className='toast-example';
    const header = document.createElement('div');
    const trigger = document.createElement('button');
    trigger.type='button';
    trigger.className='ds-button ghost xs';
    trigger.textContent='演示';
    trigger.setAttribute('aria-label','演示'+name);
    header.append(name,trigger);
    const slot = document.createElement('div');
    slot.className = 'toast-specimen';
    if (previewHover) slot.dataset.toastPreviewHover = previewHover;
    row.append(header,slot);
    list.append(row);
    let simulation;
    const view = toast.mount(slot,{
      pause(){},
      close(){slot.hidden=true;},
      update(next){view.render(next);}
    });
    function reset(){
      slot.hidden=false;
      view.render(options);
    }
    reset();
    trigger.onclick=()=>{
      reset();
      const shown=toast.show({...options,key:name});
      if(options.icon==='loading'||options.actions?.some(action=>action.busy)){
        clearTimeout(simulation);
        simulation = setTimeout(()=>{
          const message = options.icon==='loading' ? '文件同步完成' : '重试成功';
          shown.update({message,key:name});
        },2000);
      }
    };
  }
})();
