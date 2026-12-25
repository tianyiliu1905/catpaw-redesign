/* File library from Figma 4943:59135. All file changes are local. */
(function(root){
 'use strict';
 const base='assets/library-page/';
 const escape=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const createTypes={
  md:{label:'文档',name:'无标题文档',ext:'.md'},
  docx:{label:'Word文档',name:'无标题 Word 文档',ext:'.docx',asset:'assets/artifact-doc.svg'},
  xlsx:{label:'电子表格',name:'无标题电子表格',ext:'.xlsx',asset:'assets/artifact-excel.svg'},
  folder:{label:'文件夹',name:'新建文件夹',ext:''}
 };
 function fileIcon(file){
  if(file.source==='wecom'){
   const sheet=file.wecomKind==='sheet';
   return `<img class="library-file-icon" src="assets/artifact-${sheet?'excel':'doc'}.svg" alt="${sheet?'企微表格':'企微文档'}">`;
  }
  const folder=file.kind==='folder';
  const art=folder?'folder.svg':/\.pdf$/i.test(file.name)?'e4605.svg':/\.html?$/i.test(file.name)?'2a917.svg':'5eca5.svg';
  return `<img class="library-file-icon" src="${(!folder&&createTypes[file.name.split('.').pop().toLowerCase()]?.asset)||base+art}" alt="${folder?'文件夹':''}">`;
 }
 const wecomLinkGlyph='<svg class="library-wecom-link-svg" viewBox="0 0 24 24" aria-hidden="true"><g transform="rotate(-45 12 12)"><path d="M10.2 6H8.5a6 6 0 0 0 0 12h1.7M13.8 6h1.7a6 6 0 0 1 0 12h-1.7M8 12h8"/></g></svg>';
 function itemButton(file){
  const btn=`<button type="button" class="library-file${file.source==='wecom'?' is-wecom-file':''}" data-library-open="${escape(file.id)}">${fileIcon(file)}<span>${escape(file.name)}</span></button>`;
  if(file.source!=='wecom')return btn;
  return `<div class="library-wecom-file-cell">${btn}<button type="button" class="library-wecom-origin-link" data-wecom-origin="${escape(file.id)}" data-tooltip="打开企业微信原文档" data-tooltip-placement="top" aria-label="打开企业微信原文档：${escape(file.name)}">${wecomLinkGlyph}</button></div>`;
 }
 function scrollLabel(text){
  return `<span class="library-scroll-label"><span>${escape(text)}</span></span>`;
 }
 function conversationLocation(file){
  const title=String(file.conversationTitle||'').trim();
  if(!title)return '—';
  return `<button type="button" class="library-location-link" data-library-conversation="${escape(file.id)}" data-tooltip="跳转对话" data-tooltip-placement="top" aria-label="跳转对话：${escape(title)}">${scrollLabel(title)}</button>`;
 }
 const cloudHintTitle='上传到云端';
 const cloudOutlinePath='M4.25 11.0001C4.25 6.71992 7.71979 3.25012 12 3.25012C15.7587 3.25012 18.8916 5.92533 19.6 9.47588C21.9971 10.1691 23.75 12.3792 23.75 15.0001C23.75 18.1758 21.1756 20.7501 18 20.7501H5C2.37665 20.7501 0.25 18.6235 0.25 16.0001C0.249998 13.6299 1.98608 11.6651 4.25602 11.308C4.25202 11.2059 4.25 11.1032 4.25 11.0001ZM12 4.75012C8.54822 4.75012 5.75 7.54834 5.75 11.0001C5.75 11.3042 5.77166 11.6028 5.81341 11.8945C5.84454 12.112 5.77872 12.3322 5.63334 12.497C5.48795 12.6617 5.27762 12.7545 5.05792 12.7506C5.03857 12.7503 5.01926 12.7501 5 12.7501C3.20507 12.7501 1.75 14.2052 1.75 16.0001C1.75 17.795 3.20507 19.2501 5 19.2501H18C20.3472 19.2501 22.25 17.3473 22.25 15.0001C22.25 12.9272 20.7652 11.1995 18.8009 10.8253C18.4826 10.7647 18.2392 10.5066 18.1974 10.1853C17.7987 7.1188 15.1754 4.75012 12 4.75012Z';
 const cloudPendingIcon=`<svg class="library-cloud-status-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="${cloudOutlinePath}" fill-rule="evenodd" clip-rule="evenodd" fill="currentColor"/></svg>`;
 const cloudUploadedIcon=`<svg class="library-cloud-status-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="${cloudOutlinePath}" fill-rule="evenodd" clip-rule="evenodd" fill="currentColor"/><path d="M8.8 14.3 11 16.5l4.4-4.6" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
 const cloudUploadArrowPath='M12 17.7501C11.5858 17.7501 11.25 17.4143 11.25 17.0001V10.8108L9.53033 12.5305C9.23743 12.8233 8.76256 12.8233 8.46967 12.5305C8.17677 12.2376 8.17677 11.7627 8.46967 11.4698L11.4697 8.46979C11.6103 8.32914 11.8011 8.25012 12 8.25012C12.1989 8.25012 12.3897 8.32914 12.5303 8.46979L15.5303 11.4698C15.8232 11.7627 15.8232 12.2376 15.5303 12.5305C15.2374 12.8233 14.7626 12.8233 14.4697 12.5305L12.75 10.8108V17.0001C12.75 17.4143 12.4142 17.7501 12 17.7501Z';
 const cloudUploadIcon=`<svg class="library-cloud-banner-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="${cloudUploadArrowPath}" fill="currentColor"/><path d="${cloudOutlinePath}" fill-rule="evenodd" clip-rule="evenodd" fill="currentColor"/></svg>`;
 function cloudUploadButton(file){
  return `<button type="button" class="library-cloud-hint" data-library-cloud-upload="${escape(file.id)}" aria-label="${cloudHintTitle}：${escape(file.name)}" aria-describedby="libraryCloudTooltipBody"><img src="${base}cloud-upload.svg" width="16" height="16" alt=""></button>`;
 }
 function itemButtonWithCloudStatus(file,uploaded){
  return `<button type="button" class="library-file library-file-with-status" data-library-open="${escape(file.id)}">${fileIcon(file)}<span class="library-file-main"><span class="library-file-name">${escape(file.name)}</span><span class="library-cloud-status" data-cloud-status="${uploaded?'uploaded':'pending'}">${uploaded?cloudUploadedIcon:cloudPendingIcon}<span>${uploaded?'已上传':'未上传'}</span></span></span></button>`;
 }
 function sortHeader(key,label){
  return `<th scope="col" class="library-${key}"><button type="button" data-library-sort="${key}">${label}<img class="library-sort-icon" width="14" height="14" src="${base}sort-vertical.svg" alt=""></button></th>`;
 }
 function nextSort(current,key){
  if(current?.key!==key)return {key,ascending:false};
  return current.ascending?null:{key,ascending:true};
 }
 function updateSortHeaders(table,sort){
  table.querySelectorAll('[data-library-sort]').forEach(button=>{
   const active=button.dataset.librarySort===sort?.key;
   const direction=sort?.ascending?'ascending':'descending';
   if(active)button.parentElement.setAttribute('aria-sort',direction);
   else button.parentElement.removeAttribute('aria-sort');
   button.querySelector('img').src=base+'sort-'+(active?direction:'vertical')+'.svg';
  });
 }
 const sections={quick:'快速访问',outputs:'我的产物',personal:'我的资料',headquarters:'烤棠总部资料库',supply:'采购与供应链',training:'门店培训与服务',opening:'新店筹备资料库'};
 const viewOnlySpace=section=>section==='training'||section==='opening';
 const fileActions={
  wecomSyncNow:['立即更新','<g transform="translate(0 -.5)"><path d="M20.5 10a9 9 0 1 0 .5 4M20.5 5.5V10H16"/></g>'],
  wecomToggleAuto:['自动更新','<circle cx="12" cy="12" r="9"/><path d="M10 9v6M14 9v6"/>'],
  task:['添加到任务','<circle cx="12" cy="12" r="9.5"/><path d="M12 8v8m-4-4h8"/>'],
  rename:['重命名','<path d="m14.8 4.8 4.4 4.4M3.5 20.5l4.8-1.2L20 7.6a2.6 2.6 0 0 0-3.7-3.7L4.6 15.6Z"/>'],
  share:['分享给好友','<path d="m14 3.5 7 6.5-7 6.5v-4c-5.5 0-9 2.2-11 6.5.4-7.5 4.1-11.4 11-12Z"/>'],
  move:['移动到','<path d="M3 10V6.5A2.5 2.5 0 0 1 5.5 4h4L12 7h6.5A2.5 2.5 0 0 1 21 9.5v8a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 17.5V16m-1-3h10m-3-3 3 3-3 3"/>'],
  favorite:['收藏','<path d="m12 2.5 3.1 6.1 6.7 1-4.9 4.8 1.2 6.8-6.1-3.2-6.1 3.2 1.2-6.8-4.9-4.8 6.7-1Z"/>'],
  download:['下载','<path d="M12 3.5v10.8m-4.5-3.3 3.8 3.8a1 1 0 0 0 1.4 0l3.8-3.8M3 15.5v2.2a2.8 2.8 0 0 0 2.8 2.8h12.4a2.8 2.8 0 0 0 2.8-2.8v-2.2"/>'],
  remove:['删除','<path d="M3 6h18m-2 0v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2m-6 4v7m4-7v7"/>']
 };
 const wecomAutoEnableDrawing='<circle cx="12" cy="12" r="9"/><path d="M12 6.7v5.7l3.8 2.3"/>';
 function fileMenuGroups(file){
  const editable=!viewOnlySpace(file.section);
  const isWecom=file.source==='wecom';
  const canControlSync=editable&&isWecom&&file.wecomImporter==='self';
  const groups=[
   ['task'],
   editable?(isWecom?['share','move','favorite']:['rename','share','move','favorite']):['share','favorite'],
   [file.kind!=='folder'&&'download',editable&&'remove'].filter(Boolean)
  ];
  if(canControlSync)groups.unshift(['wecomSyncNow','wecomToggleAuto']);
  return groups;
 }
 function fileMenuMarkup(file){
  return fileMenuGroups(file).map((group,index)=>group.map((key,row)=>{
   let [label,drawing]=fileActions[key];
   if(key==='favorite'&&file.favorite)label='取消收藏';
   if(key==='wecomSyncNow'&&file.wecomSyncing)label='更新中…';
   if(key==='wecomToggleAuto'){
    label=file.wecomAutoSync?'关闭自动更新':'开启自动更新';
    if(!file.wecomAutoSync)drawing=wecomAutoEnableDrawing;
   }
   const syncDisabled=(key==='wecomSyncNow'||key==='wecomToggleAuto')&&Boolean(file.wecomSyncing);
   return `<button class="row-menu-item${key==='remove'?' danger':''}" type="button" role="menuitem" data-library-action="${key}"${index>0&&row===0?' data-divider':''}${syncDisabled?' disabled aria-disabled="true"':''}><svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${drawing}</svg><span>${label}</span></button>`;
  }).join('')).join('');
 }
 const teamSpaces=['headquarters','supply','training','opening'];
 const uploadDemoSamples=[
  ['周末午市接待指引','周末午市由迎宾岗统一登记候位信息，值班经理负责协调空桌和临时支援。','开餐前，迎宾员与值班经理核对可用桌位、预订人数和儿童座椅。客人到店后先确认同行人数，再给出预计等候时间。','高峰期每隔十分钟复核候位名单。桌位准备就绪后叫号，并由引导员带客入座。'],
  ['高峰候位登记模板','迎宾员在客人到店时填写登记表，交班前核对仍在候位的桌号。','| 候位号 | 到店时间 | 人数 | 桌型 | 状态 |\n| --- | --- | --- | --- | --- |\n| A01 | 11:45 | 3 | 小桌 | 已入座 |\n| B02 | 12:05 | 6 | 大桌 | 候位中 |','客人离开或改约时及时更新状态，避免重复叫号。']
 ].map(([title,...paragraphs])=>{
  const content=['# '+title,...paragraphs].join('\n\n');
  return {name:title+'.md',content,size:new Blob([content]).size};
 });
 const navIcons={quick:'clock.svg',outputs:'team-space.svg',space:'outputs-box.svg'};
 const navIcon=key=>`<img class="ic library-nav-icon" src="${base+navIcons[key]}" alt="">`;
 const navRow=(key,icon)=>`<button type="button" class="library-nav-row" data-library-section="${key}">${icon?navIcon(icon):''}<span>${sections[key]}</span></button>`;
 const searchButton=`<button type="button" class="icon-btn" data-library-search title="搜索资料库" aria-label="搜索资料库" aria-haspopup="dialog" aria-expanded="false" aria-controls="librarySearchPanel"><svg class="ic" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M16.489 17.5497C14.8753 18.922 12.7843 19.75 10.5 19.75C5.39137 19.75 1.25 15.6086 1.25 10.5C1.25 5.39137 5.39137 1.25 10.5 1.25C15.6086 1.25 19.75 5.39137 19.75 10.5C19.75 12.7843 18.922 14.8753 17.5497 16.489L22.5303 21.4697C22.8232 21.7626 22.8232 22.2374 22.5303 22.5303C22.2374 22.8232 21.7626 22.8232 21.4697 22.5303L16.489 17.5497ZM2.75 10.5C2.75 6.21979 6.21979 2.75 10.5 2.75C14.7802 2.75 18.25 6.21979 18.25 10.5C18.25 12.589 17.4235 14.485 16.0796 15.8788C16.0408 15.905 16.004 15.9353 15.9697 15.9697C15.9353 16.004 15.905 16.0408 15.8788 16.0796C14.485 17.4235 12.589 18.25 10.5 18.25C6.21979 18.25 2.75 14.7802 2.75 10.5Z" fill-rule="evenodd" clip-rule="evenodd" fill="currentColor" stroke="none"/></svg></button>`;
 const notificationButton=`<button type="button" class="icon-btn" data-library-notifications title="通知" aria-label="通知"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><rect width="24" height="24" fill="currentColor" mask="url(#library-notification-mask)"/></svg></button>`;
 const sourceLabels={all:'全部来源',upload:'个人添加',conversation:'个人聊天'};
 const spaceLabels={all:'全部资料',personal:sections.personal,...Object.fromEntries(teamSpaces.map(key=>[key,sections[key]]))};
 function ownerSpace(file){return teamSpaces.includes(file.section)?file.section:'personal';}
 function fileSource(file){
  if(file.source==='upload'||file.source==='conversation')return file.source;
  return String(file.conversationTitle||'').trim()?'conversation':null;
 }
 function filterPicker(key,description,labels){
  const menuId='library-'+key+'-menu';
  return `<div class="library-filter" data-library-filter="${key}" hidden>
   <button type="button" class="library-filter-trigger" aria-haspopup="menu" aria-expanded="false" aria-controls="${menuId}"><span class="library-visually-hidden">${description}：</span><span data-filter-label>${labels.all}</span><svg aria-hidden="true" viewBox="0 0 16 16"><path d="m4 6 4 4 4-4"/></svg></button>
   <div class="library-filter-menu compact-action-menu" id="${menuId}" role="menu" aria-label="${description}" hidden>
    ${Object.entries(labels).map(([value,label])=>`<button type="button" class="row-menu-item" role="menuitemradio" aria-checked="${value==='all'}" tabindex="-1" data-filter-key="${key}" data-filter-option="${value}">${label}<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 4 4 10-10"/></svg></button>`).join('')}
   </div></div>`;
 }
 function columnPicker(options=[['space','归属资料'],['source','来源'],['location','定位'],['visit','最近浏览时间'],['size','大小']],{team=false,hiddenSet=null,open=false}={}){
  const eye='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 8.25C9.92893 8.25 8.25 9.92893 8.25 12C8.25 14.0711 9.92893 15.75 12 15.75C14.0711 15.75 15.75 14.0711 15.75 12C15.75 9.92893 14.0711 8.25 12 8.25ZM9.75 12C9.75 10.7574 10.7574 9.75 12 9.75C13.2426 9.75 14.25 10.7574 14.25 12C14.25 13.2426 13.2426 14.25 12 14.25C10.7574 14.25 9.75 13.2426 9.75 12Z" fill-rule="evenodd" clip-rule="evenodd" fill="currentColor" stroke="none"/><path d="M12 3.25C7.48587 3.25 4.44529 5.9542 2.68057 8.24686L2.64874 8.2882C2.24964 8.80653 1.88206 9.28392 1.63269 9.8484C1.36564 10.4529 1.25 11.1117 1.25 12C1.25 12.8883 1.36564 13.5471 1.63269 14.1516C1.88206 14.7161 2.24964 15.1935 2.64875 15.7118L2.68057 15.7531C4.44529 18.0458 7.48587 20.75 12 20.75C16.5141 20.75 19.5547 18.0458 21.3194 15.7531L21.3512 15.7118C21.7504 15.1935 22.1179 14.7161 22.3673 14.1516C22.6344 13.5471 22.75 12.8883 22.75 12C22.75 11.1117 22.6344 10.4529 22.3673 9.8484C22.1179 9.28391 21.7504 8.80652 21.3512 8.28818L21.3194 8.24686C19.5547 5.9542 16.5141 3.25 12 3.25ZM3.86922 9.1618C5.49864 7.04492 8.15036 4.75 12 4.75C15.8496 4.75 18.5014 7.04492 20.1308 9.1618C20.5694 9.73159 20.8263 10.0721 20.9952 10.4545C21.1532 10.812 21.25 11.2489 21.25 12C21.25 12.7511 21.1532 13.188 20.9952 13.5455C20.8263 13.9279 20.5694 14.2684 20.1308 14.8382C18.5014 16.9551 15.8496 19.25 12 19.25C8.15036 19.25 5.49864 16.9551 3.86922 14.8382C3.43064 14.2684 3.17374 13.9279 3.00476 13.5455C2.84684 13.188 2.75 12.7511 2.75 12C2.75 11.2489 2.84684 10.812 3.00476 10.4545C3.17374 10.0721 3.43063 9.73159 3.86922 9.1618Z" fill-rule="evenodd" clip-rule="evenodd" fill="currentColor" stroke="none"/><path class="eye-slash" d="M3.46967 3.46967C3.76256 3.17678 4.23744 3.17678 4.53033 3.46967L20.5303 19.4697C20.8232 19.7626 20.8232 20.2374 20.5303 20.5303C20.2374 20.8232 19.7626 20.8232 19.4697 20.5303L3.46967 4.53033C3.17678 4.23744 3.17678 3.76256 3.46967 3.46967Z" fill="currentColor" stroke="none"/></svg>';
  const optAttr=team?'data-team-column-option':'data-column-option';
  const inputAttr=team?'data-team-column':'data-column';
  return `<details class="library-columns${team?' team-columns':''}"${open?' open':''}><summary aria-label="设置显示列" title="设置显示列"><svg viewBox="0 0 20 20" aria-hidden="true"><rect x="2" y="3" width="16" height="14" rx="2"/><path d="M7 3v14m5-14v14"/></svg></summary>
   <fieldset class="compact-action-menu"><legend class="library-visually-hidden">显示列</legend>${options.map(([key,label])=>`<label class="row-menu-item" ${optAttr}="${key}"><input type="checkbox" class="library-visually-hidden" ${inputAttr}="${key}"${hiddenSet?.has(key)?'':' checked'}><span>${label}</span>${eye}</label>`).join('')}</fieldset></details>`;
 }
 const teamColumnOptions=[['author','更新人'],['updated','修改时间'],['size','大小']];

 function sidebarButton(expanded){
  const label=expanded?'折叠侧边栏':'展开侧边栏';
  const mask=expanded?'sidebar-expanded-mask':'sidebar-collapsed-mask';
  return `<button type="button" class="icon-btn" data-library-sidebar="${expanded?'collapse':'expand'}" aria-controls="librarySidebar" aria-expanded="${expanded}" aria-label="${label}" title="${label}" ${expanded?'':'hidden'}><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><rect width="24" height="24" fill="currentColor" mask="url(#${mask})"/></svg></button>`;
 }
 const historyButton=(direction,label)=>`<button type="button" class="icon-btn" data-library-history="${direction}" title="${label}" aria-label="${label}" disabled><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><rect width="24" height="24" fill="currentColor" mask="url(#sidebar-${direction}-mask)"/></svg></button>`;
 const navigation=`<nav id="librarySidebar" class="library-nav" aria-label="资料库导航"><div class="library-nav-head sidebar-panel-header sidebar-panel-actions">${sidebarButton(true)}${notificationButton}${historyButton('back','后退')}${historyButton('forward','前进')}</div><h2 class="sidebar-panel-title">资料库</h2>${navRow('quick','quick')}${navRow('outputs','outputs')}${navRow('personal','space')}<h3 class="library-team-heading">团队资料</h3><div id="libraryTeamSpaces">${teamSpaces.map(key=>navRow(key,'space')).join('')}</div></nav>`;
 const sampleVisits=['2026-11-26T09:40','2026-11-25T17:20','2026-11-24T16:30','2026-11-23T11:05','2026-11-22T14:15'];
 const visitFormat=new Intl.DateTimeFormat('sv-SE',{year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
 const now=Date.now(),midnight=new Date(now).setHours(0,0,0,0);
 const todaySamples=[11*60+37,10*60+22].map((minute,index)=>
  Math.max(midnight,Math.min(midnight+minute*60000,now-(index+1)*60000)));
 function visitCell(timestamp,sampleToday=false){
  const date=new Date(timestamp);
  if(!timestamp||!Number.isFinite(date.getTime()))return '—';
  const now=new Date(),minutes=Math.floor((now-date)/60000);
  const full=visitFormat.format(date);
  let label=full;
  if(!sampleToday&&minutes>=0&&minutes<60)label=minutes===0?'刚刚':`${minutes}分钟前`;
  else if(!sampleToday&&minutes>=60&&minutes<360)label=`${Math.floor(minutes/60)}小时前`;
  else if(date.toDateString()===now.toDateString())label='今天 '+full.slice(-5);
  else if(date.toDateString()===new Date(now.getFullYear(),now.getMonth(),now.getDate()-1).toDateString())label='昨天 '+full.slice(-5);
  else if(date.getFullYear()===now.getFullYear())label=full.slice(5);
  return `<time datetime="${date.toISOString()}" title="${full}">${label}</time>`;
 }
 const initial=['未命名文档.md','8月商家数据分析.pdf','interactive-dashboard.html','未命名文档.md','8月商家数据分析.pdf'].map((name,index)=>({id:'file-'+index,section:['personal','headquarters','outputs','training','supply'][index],name,size:1200,updated:0,visited:todaySamples[index]??Date.parse(sampleVisits[index]),sampleToday:index<todaySamples.length,favorite:false,shared:false,content:name.endsWith('.md')?'# 未命名文档\n':name.endsWith('.html')?'<!doctype html><html lang="zh-CN"><meta charset="utf-8"><title>Interactive dashboard</title><body style="font-family:system-ui;padding:40px"><h1>Interactive dashboard</h1><p>数据看板</p></body></html>':''}));
 const yesterday=new Date(midnight);
 yesterday.setDate(yesterday.getDate()-1);
 yesterday.setHours(16,30);
 const personalVisits=[now,now-8*60000,now-2*3600000,yesterday.getTime()];
 const personalSamples=[
  ['store-checklist','upload','门店巡检清单','- 核对冷柜温度记录。\n- 检查收银台和用餐区卫生。\n- 拍照记录待整改事项。'],
  ['meeting-notes','conversation','每周例会纪要','本周重点：复盘午市排队情况。\n\n待办：周五前汇总各门店高峰时段的等位记录。','整理门店例会纪要和待办'],
  ['campaign-brief','conversation','新品试吃活动方案','活动安排在周六午市。每桌可选一份试吃小碟，餐后记录顾客对口味和分量的反馈。','策划周六午市新品试吃活动'],
  ['feedback','upload','顾客反馈整理','午市顾客希望菜单标注出餐时间。下周先在工作日套餐上试行，再收集反馈。'],
 ].map(([id,source,title,body,conversationTitle],index)=>{
  const content=`# ${title}\n\n${body}\n`;
  return {id:'sample-'+id,source,conversationTitle,section:'personal',name:title+'.md',content,size:new Blob([content]).size,updated:0,visited:personalVisits[index],sampleVisit:true,favorite:false,shared:false};
 });
 const meetingFolder={id:'folder-meetings',kind:'folder',section:'personal',name:'会议资料',updated:0,visited:personalVisits[1],content:'',size:0};
 const localOutputs=[
  {
   id:'local-output-sanlitun-report',name:'三里屯商圈选址评估报告.md',stamp:'2026-11-25T14:20:00+08:00',
   content:'# 三里屯商圈选址评估报告\n\n## 核心结论\n三里屯太古里南区工作日午晚双高峰稳定，18–34 岁核心客群占比 69%，适合定位高复购、轻社交的精品餐饮门店。\n\n## 下一步建议\n- 优先复核意向铺位的排烟与上下水改造条件。\n- 对比周边 500 米同类门店的客单价与晚间翻台率。\n'
  },
  {
   id:'local-output-q3-review',name:'Q3门店经营复盘.pptx',stamp:'2026-11-24T11:05:00+08:00',size:28400,
   content:'Q3 门店经营复盘演示文稿（12 页）：营收概览、高峰出餐效率、客单价结构与 Q4 重点举措。'
  },
  {
   id:'local-output-fulfillment-detail',name:'本周门店履约异常明细.xlsx',stamp:'2026-11-23T17:45:00+08:00',size:16400,
   content:'本周门店履约异常明细表：按门店汇总超时订单、缺货取消与出餐节点耗时。'
  },
  {
   id:'local-output-weekend-promo',name:'周末双人套餐推广方案.pdf',stamp:'2026-11-22T10:30:00+08:00',size:42800,
   content:'周末双人套餐推广方案：菜品搭配、定价区间、到店核销规则与小红书投放排期。'
  }
 ].map(({id,name,stamp,content,size})=>({
  id,name,section:'outputs',storage:'local',content,size:size??new Blob([content]).size,
  updated:Date.parse(stamp),visited:Date.parse(stamp),favorite:false,shared:false
 }));
 const cloudOutputs=[
  {
   id:'cloud-output-lunch-review',name:'午市出餐复盘.md',stamp:'2026-11-20T15:30:00+08:00',
   content:'# 午市出餐复盘\n\n## 现场记录\n周五 12:00 至 13:00 抽查了 30 单。主食平均 9 分钟出餐，其中 6 单超过 12 分钟，均集中在第二批烤盘换盘时段。\n\n## 下次午市\n- 开餐前由备餐岗补齐第二批配菜。\n- 换盘时由传菜员核对待出餐号。\n- 值班经理记录同一时段的 30 单，对比超时单数。\n'
  },
  {
   id:'cloud-output-store-traffic',name:'门店客流对比.html',stamp:'2026-11-19T16:10:00+08:00',
   content:`<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><title>门店客流对比</title>
<style>body{margin:32px auto;padding:0 20px;max-width:640px;font:16px/1.6 system-ui,sans-serif;color:#222}h1{font-size:24px}table{border-collapse:collapse;width:100%}caption{text-align:left;color:#555}th,td{padding:8px;text-align:right;border-bottom:1px solid #ddd}th:first-child{text-align:left}</style></head>
<body><h1>门店客流对比</h1><table><caption>周四到店用餐人数（人）</caption><thead><tr><th scope="col">门店</th><th scope="col">午市</th><th scope="col">晚市</th><th scope="col">全天</th></tr></thead>
<tbody><tr><th scope="row">湖滨店</th><td>86</td><td>112</td><td>198</td></tr><tr><th scope="row">运河店</th><td>104</td><td>92</td><td>196</td></tr></tbody></table>
<p>两店全天客流相近。湖滨店晚市比午市多 26 人，运河店午市比晚市多 12 人，可据此调整迎宾岗的交班时间。</p></body></html>`
  },
  {
   id:'cloud-output-handover',name:'试营业交接记录.txt',stamp:'2026-11-18T21:15:00+08:00',
   content:'试营业交接记录\n\n晚班已完成\n盘点取餐牌 48 张；2 号取餐屏已更换电源线，试播叫号正常。\n\n早班待跟进\n09:30 开店前由值班经理复测取餐屏，并核对新增的 6 套儿童餐具是否到货。配送单放在收银台第二个抽屉。\n'
  }
 ].map(({id,name,stamp,content})=>({
  id,name,section:'outputs',storage:'cloud',content,size:new Blob([content]).size,
  updated:Date.parse(stamp),visited:Date.parse(stamp),favorite:false,shared:false
 }));
 const sampleOutputConversations=new Map([
  ['file-2','门店履约指标看板'],
  ['local-output-sanlitun-report','选址专家团分析三里屯商圈竞争与客群画像'],
  ['local-output-q3-review','把季度复盘要点汇总成幻灯片'],
  ['local-output-fulfillment-detail','整理本周门店履约异常明细'],
  ['local-output-weekend-promo','准备下周上线的双人套餐'],
  ['cloud-output-lunch-review','复盘周五午市出餐超时'],
  ['cloud-output-store-traffic','对比湖滨店与运河店客流'],
  ['cloud-output-handover','整理试营业晚班交接事项']
 ]);
 const teamDescriptions={
  headquarters:'总部制度、门店运营与培训资料，供团队统一维护与问答使用。',
  supply:'采购、收货与供应商协作资料，供团队查阅。',
  training:'门店服务标准与岗位培训资料，供团队学习与交接。',
  opening:'筹备计划、开业验收与交付资料，供项目组协作。'
 };
 const teamDocuments=[
  ['headquarters','operations','门店日常运营手册.md','林一','2026-11-26T10:15','开店前检查','每日 09:30 前完成设备、环境与原料检查，确认设备运行、保质期和存储温度，并完成营业区清洁。'],
  ['headquarters','handover','总部与门店协作规范.md','陈清','2026-11-25T17:20','问题反馈与资料维护','门店记录异常情况与处理进度，由值班经理提交总部。负责人员核对执行结果后，更新制度与培训资料。'],
  ['headquarters','checklist','开店检查清单.md','林一','2026-11-25T11:05','晨会与确认','值班经理组织晨会，明确当日目标和岗位安排；开店检查完成后由值班经理签字确认。'],
  ['headquarters','service','服务标准培训.pdf','林一','2026-11-24T15:40','巡检与闭店交接','闭店时核对营业记录、清洁设备，并向下一班交接未完成事项。'],
  ['supply','receiving','门店收货验收规范.md','陈清','2026-11-25T09:10','到货验收','按采购单核对品名、批次和数量。发现包装破损时单独登记并联系供应商。'],
  ['training','welcome','新员工服务指南.md','林一','2026-11-24T16:30','迎宾与点单','迎宾时确认用餐人数，引导入座；点单时复述菜品和忌口要求。'],
  ['opening','launch','新店筹备验收清单.md','陈清','2026-11-23T15:00','开业前验收','按区域核验设备、物料和岗位排班，登记负责人并跟进试营业反馈。']
 ].map(([section,key,name,author,stamp,heading,text])=>{
  const content='## '+heading+'\n\n'+text;
  return {id:'team-'+key,section,name,author,content,source:'upload',size:new Blob([content]).size,updated:Date.parse(stamp),visited:Date.parse(stamp)+20*60000};
 }).concat([
  ['food-safety','食品安全管理制度.md','陈清','2026-11-22T10:30','原料与保质期','开店前核对冷藏、冷冻原料的保质期，临期原料单独贴标，过期原料当场报损并登记。'],
  ['equipment','设备维护保养手册.md','林一','2026-11-21T16:20','开机检查','烤箱预热 15 分钟后确认温度达到设定值，冷柜温度保持在 0–4°C。异常时停用并报修。'],
  ['hygiene','门店卫生标准.md','陈清','2026-11-20T09:45','营业区清洁','开店前完成桌面、地面和取餐台清洁，餐具按区分开存放，洗手液和纸巾补齐。']
 ].map(([key,name,author,stamp,heading,text])=>{
  const content='## '+heading+'\n\n'+text;
  return {id:'team-'+key,section:'headquarters',name,author,content,source:'upload',size:new Blob([content]).size,updated:Date.parse(stamp),visited:0};
 })).concat([
  {
   id:'wecom-hq-sop',section:'headquarters',source:'wecom',wecomKind:'doc',
   name:'2026Q2 门店巡检 SOP',author:'我',wecomImporter:'self',wecomAutoSync:true,wecomHasRemoteUpdate:true,
   wecomUrl:'https://doc.weixin.qq.com/doc/w3_AQkA8wbaACcSOP2026Q2',
   content:'# 2026Q2 门店巡检 SOP\n\n## 巡检频次与评分机制\n区域督导每双周执行一次全项到店巡检，满分 100 分。低于 85 分的门店须在 48 小时内通过企微提交整改前后对比照片。\n\n## 重点核查项\n- **前厅接待与动线**：候位叫号屏播报正常、菜单灯箱无缺货漏贴、餐桌翻台清洁不超过 3 分钟。\n- **后厨食安与留样**：开封原料效期贴完整、生熟砧板按色标分区存放、每餐次留样不少于 125g 并记录专册。\n',
   size:25190,updated:Date.parse('2026-12-14T08:30:00'),visited:0
  },
  {
   id:'wecom-hq-quote',section:'headquarters',source:'wecom',wecomKind:'sheet',
   name:'2026 冬季新品原料报价表',author:'陈清',wecomImporter:'other',wecomAutoSync:true,
   wecomUrl:'https://doc.weixin.qq.com/sheet/e3_AQkA8wbaACcQuote2026',
   content:'# 2026 冬季新品原料报价表\n\n| 原料编码 | 原料名称 | 规格 | 核定集采价 | 主供方 | 生效周期 |\n| --- | --- | --- | --- | --- | --- |\n| RM-2601 | 高山手作黑糖浆 | 2.5 kg/桶 | ¥42.00 | 青禾风味供应链 | 2026Q4–2027Q1 |\n| RM-2604 | 冷藏厚椰乳 | 1 L × 12 盒/箱 | ¥138.00 | 华东乳品直配中心 | 2026Q4–2027Q1 |\n| RM-2609 | 宁夏枸杞桂圆基底包 | 500 g/袋 | ¥29.50 | 绿源草本配料厂 | 2026Q4–2027Q1 |\n',
   size:19840,updated:Date.parse('2026-12-13T16:15:00'),visited:0
  },
  {
   id:'folder-hq-sop',kind:'folder',section:'headquarters',source:'upload',
   name:'门店巡检归档',author:'林一',content:'',size:0,updated:Date.parse('2026-12-20T09:00:00'),visited:0
  },
  {
   id:'folder-hq-ops',kind:'folder',section:'headquarters',source:'upload',
   name:'门店运营制度',author:'林一',content:'',size:0,updated:Date.parse('2026-12-22T14:20:00'),visited:0
  },
  {
   id:'folder-hq-training',kind:'folder',section:'headquarters',source:'upload',
   name:'新品与培训素材',author:'陈清',content:'',size:0,updated:Date.parse('2026-12-21T11:30:00'),visited:0
  },
  {
   id:'folder-hq-activity',kind:'folder',section:'headquarters',source:'upload',
   name:'营销活动方案',author:'林一',content:'',size:0,updated:Date.parse('2026-12-19T16:45:00'),visited:0
  },
  {
   id:'doc-hq-sop-dec',parentId:'folder-hq-sop',section:'headquarters',source:'upload',
   name:'2026年12月华东区巡检汇总.md',author:'林一',
   content:'# 2026年12月华东区巡检汇总\n\n本月共抽检 14 家门店，平均分 92.4 分。后厨留样与冷链温控达标率 100%，午市叫号动线整改已全部闭环。\n',
   size:186,updated:Date.parse('2026-12-20T09:00:00'),visited:0
  },
  {
   id:'doc-hq-ops-shift',parentId:'folder-hq-ops',section:'headquarters',source:'upload',
   name:'门店值班经理交接规范.md',author:'林一',
   content:'# 门店值班经理交接规范\n\n早晚班交接需核对营业额、原料估清清单、设备巡检记录与次日预订桌位。\n',
   size:128,updated:Date.parse('2026-12-22T14:20:00'),visited:0
  },
  {
   id:'doc-hq-training-winter',parentId:'folder-hq-training',section:'headquarters',source:'upload',
   name:'冬季新品试吃话术指引.md',author:'陈清',
   content:'# 冬季新品试吃话术指引\n\n向候位及落座顾客重点介绍高山黑糖浆与厚椰乳风味，引导扫码领取新品尝鲜券。\n',
   size:132,updated:Date.parse('2026-12-21T11:30:00'),visited:0
  },
  {
   id:'doc-hq-activity-newyear',parentId:'folder-hq-activity',section:'headquarters',source:'upload',
   name:'元旦双人套餐门店执行包.md',author:'林一',
   content:'# 元旦双人套餐门店执行包\n\n含活动海报张贴位置、收银套餐核销步骤及高峰期出餐优先级说明。\n',
   size:120,updated:Date.parse('2026-12-19T16:45:00'),visited:0
  }
 ]);
 // Demo topic that cites more sources than the collapsed source list shows.
 const topicSourceOrder={
  'subtopic:team-operations':['team-operations','team-checklist','team-food-safety','team-equipment','team-hygiene','team-service','team-handover']
 };
 const headquartersExamples={
  'team-operations':[
   {heading:'开门前走一遍顾客动线',text:'从门口走到点单台，再到取餐区。看一眼门口的营业牌是否已翻面，站在队尾能否看清菜单，取餐台上的号码牌是否齐全。发现扫码牌失效时，先换上备用牌，再用手机试扫一次。'}
  ],
  'team-checklist':[
   {heading:'把缺货信息带到前台',text:'例如后厨清点时发现当日的柚子茶只够做十杯，晨会就要告诉点单员剩余份数和可替换的饮品。最后一杯售出后，由当班点单员同步更新柜台菜单和线上点单页。'}
  ],
  'team-service':[
   {heading:'巡检时记下地点和现象',text:'午市高峰后，带班人从用餐区走到取餐口。比如两位顾客都在同一处等错了餐，先把取餐标识移到队首能看见的位置，再观察下一轮叫号。交班本上写明改了什么、是否还需要跟进。'},
   {heading:'给下一班留一条能执行的交接',text:'交接本可以这样写：“取餐台二号叫号器没有声音，晚班已换用一号机。明早开店前请试播二号机，仍无声就联系维修。”接班人试过后补上结果，下一班就知道这件事是否已经处理。'}
  ],
  'team-handover':[
   {heading:'用一个具体案例提报',text:'例如门店发现外卖自取说明仍指向旧柜台，可以随单附上顾客看到的页面截图、门店名称和正确位置。总部据此判断要改的是这家店的地址说明，还是多家店共用的取餐模板。'},
   {heading:'改完后从门店端复核',text:'发布新说明后，请提报人用顾客能看到的入口再走一次流程。确认指引正确，再把新页面链接和生效日期补回原记录；培训手册如果引用了旧截图，也在同一次更新中替换。'}
  ],
  'file-1':[
   {heading:'拆开看八月午市',text:'示例门店在八月推出双人套餐后，周末午市的客单价有所提高。复盘时先把工作日和周末分开，再分别看堂食订单数、每单实收和折扣金额，以免把周末客流变化算成套餐带来的收益。'},
   {heading:'用下一周验证判断',text:'如果套餐点得多，等餐投诉也变多，可以选两家午市规模相近的门店，其中一家提前备好套餐配菜。连续记录同一时段的出餐用时和退单原因，周末一起对照，再决定是否调整其他门店的备餐安排。'}
  ]
 };
 const headquartersExtraTopics=[
  ['receiving','食材到店验收','核对到货温度、保质期和包装，异常批次当场隔离。',[
   ['冷链到货','冷藏品中心温度不高于 5°C，冷冻品不高于 -15°C。超出范围时拍照记录，并在收货单上注明拒收原因。'],
   ['标签与保质期','逐箱核对生产日期和保质期。临期原料单独贴标，优先安排当日使用。']
  ],['team-operations']],
  ['storage','原料分区存放','生熟分开、先进先出，冷库每日两次记录温度。',[
   ['分区规则','熟食放上层，生肉和水产放下层并加盖。调味料开封后写上开封日期。'],
   ['温度记录','开店前和午市结束各记录一次冷库温度，连续两次偏高时联系维修。']
  ],['team-checklist']],
  ['maintenance','设备日常保养','烤箱、冷柜和排烟设备按周期清洁并登记。',[
   ['每日清洁','闭店后清理烤盘油污，擦拭冷柜密封条。清洁完成后在设备表上签字。'],
   ['每周检查','每周一检查排烟罩滤网，油污较多时当天更换。']
  ],['team-operations']],
  ['repair','故障报修流程','设备异常先停用、再报修，维修结果补回交接本。',[
   ['提交报修','写明设备位置、故障现象和发生时间，附一张现场照片。'],
   ['维修后复核','维修完成后由值班经理试用一次，确认正常再恢复使用。']
  ],['team-handover']],
  ['shifts','高峰时段排班','按午市和晚市客流安排迎宾、点单和传菜岗位。',[
   ['排班依据','参考上周同一时段的客流，客流峰值前 30 分钟安排到岗。'],
   ['临时调班','调班需提前一天告知值班经理，并在排班表上更新。']
  ],['team-checklist']],
  ['mentoring','新人带教安排','新员工前三天跟岗，带教人每天记录学习进度。',[
   ['跟岗内容','第一天熟悉动线和菜单，第二天协助点单，第三天在带教人陪同下独立接待。']
  ],['team-service']],
  ['member-day','会员日活动执行','活动当天核对优惠规则，统一点单口径。',[
   ['活动前确认','活动前一天在收银系统预览优惠，确认折扣和赠品显示正确。'],
   ['现场说明','点单时主动告知会员优惠，顾客询问规则时以活动海报为准。']
  ],['team-handover']],
  ['daily-close','门店日结对账','闭店后核对收银、线上订单和备用金。',[
   ['对账步骤','先打印收银日报，再核对线上平台到账，最后清点现金和备用金。'],
   ['差异处理','差额超过 50 元时在日结表备注原因，并当天告知区域经理。']
  ],['team-service']]
 ];
 function compileTopics(section,files){
  const documents=files.filter(file=>file.kind!=='folder'&&file.section===section&&!file.deleted);
  const topics=[];
  function topic(title,group,ids,summary='',withSubtopics=false){
   const sources=documents.filter(file=>ids.includes(file.id));
   if(!sources.length)return;
   const sourceLinks=sources.map(({id,name})=>({id,name}));
   const children=[];
   const paragraphs=sources.map((file,index)=>{
    const lines=file.content.split(/\n+/).filter(Boolean);
    const heading=lines[0]?.startsWith('#')?lines.shift().replace(/^#+\s*/, ''):file.name;
    const text=/\.(md|txt)$/i.test(file.name)||file.source==='wecom'||file.id==='team-service'?lines.join('\n'):'';
    if(withSubtopics){
     const id='subtopic:'+file.id;
     const ordered=topicSourceOrder[id]?.map(sourceId=>documents.find(doc=>doc.id===sourceId)).filter(Boolean).map(({id,name})=>({id,name}));
     children.push({
      id,title:heading,summary:text,
      paragraphs:headquartersExamples[file.id]||[],sources:ordered?.length?ordered:[sourceLinks[index]]
     });
    }
    return {heading,text};
   });
   if(section==='headquarters'){
    for(const file of sources)paragraphs.push(...(headquartersExamples[file.id]||[]));
   }
   topics.push({id:ids[0],title,group,summary,paragraphs:paragraphs.filter(p=>p.text||paragraphs.length===1),sources:sourceLinks,children});
  }
  if(section==='headquarters'){
   topic('营业前准备与检查','门店运营',['team-operations','team-checklist'],'结合运营手册与检查清单，整理门店营业前的准备要求。',true);
   topic('巡检与闭店交接','',['team-service']);
   topic('门店问题跟进与资料更新','总部协作',['team-handover']);
   for(const [key,title,summary,sections,ids] of headquartersExtraTopics){
    const sources=documents.filter(file=>ids.includes(file.id)).map(({id,name})=>({id,name}));
    if(!sources.length)continue;
    topics.push({id:'hq-topic:'+key,title,group:'',summary,paragraphs:sections.map(([heading,text])=>({heading,text})),sources,children:[]});
   }
  }
  const included=new Set([
   ...topics.filter(entry=>!String(entry.id).startsWith('hq-topic:')).flatMap(entry=>entry.sources.map(source=>source.id)),
   ...topics.flatMap(entry=>(entry.children||[]).flatMap(child=>child.sources.map(source=>source.id)))
  ]);
  for(const file of documents){
   if(!included.has(file.id))topic(file.name.replace(/\.[^.]+$/,''),sections[section],[file.id]);
  }
  return topics;
 }
 function filterItems(items,tab='edited',query='',sortBy=tab==='viewed'?'visited':'updated',ascending=false){
  const needle=query.trim().toLocaleLowerCase();
  return items.filter(x=>!x.deleted&&(!needle||x.name.toLocaleLowerCase().includes(needle))&&(tab!=='viewed'||x.visited>0)&&(tab!=='favorites'||x.favorite)).sort((a,b)=>((b[sortBy]||0)-(a[sortBy]||0))*(ascending?-1:1));
 }
 function create({host,renderMarkdown=escape,onOpen=()=>{},onOpenConversation=()=>{},onAddToTask=()=>{},revealSidebarText=()=>{},cancelSidebarTextMotion=()=>{}}){
  let items=initial.map(x=>({...x}));try{const saved=JSON.parse(localStorage.getItem('catpaw-library-files'));if(Array.isArray(saved))items=saved.filter(x=>x&&typeof x.id==='string'&&typeof x.name==='string'&&typeof x.content==='string'&&Number.isFinite(x.updated));}catch(_){}
  for(const file of items){
   const index=initial.findIndex(sample=>sample.id===file.id);
   if(index<0)continue;
   if(!file.visited||file.sampleToday||file.visited===Date.parse(sampleVisits[index])){
    file.visited=initial[index].visited;
    file.sampleToday=initial[index].sampleToday;
   }
  }
  for(const [index,sample] of [...personalSamples,...teamDocuments,meetingFolder].entries()){
   const existing=items.find(file=>file.id===sample.id);
   if(existing&&sample.source&&!existing.source)existing.source=sample.source;
   if(existing&&sample.source==='wecom'){
    existing.wecomKind??=sample.wecomKind;
    existing.wecomImporter??=sample.wecomImporter;
    existing.wecomUrl??=sample.wecomUrl;
    if(existing.wecomAutoSync===undefined)existing.wecomAutoSync=sample.wecomAutoSync;
   }
   if(sample.conversationTitle&&existing?.source==='conversation'&&existing.section===sample.section&&existing.kind!=='folder'&&!existing.conversationTitle){
    existing.conversationTitle=sample.conversationTitle;
   }
   if(!existing)items.push({...sample});
   else if(!existing.visited||existing.sampleVisit||(sample.sampleVisit&&existing.visited===Date.parse(sampleVisits[index]))){
    existing.visited=sample.visited;
    existing.sampleVisit=sample.sampleVisit;
   }
  }
  const meetingNotes=items.find(file=>file.id==='sample-meeting-notes');
  if(!Object.hasOwn(meetingNotes,'parentId')&&meetingNotes.section==='personal'){
   meetingNotes.parentId=meetingFolder.id;
  }
  for(const sample of [...localOutputs,...cloudOutputs]){
   if(!items.some(file=>file.id===sample.id))items.push({...sample});
  }
  for(const file of items){
   if(file.section==='outputs'&&!file.conversationTitle&&sampleOutputConversations.has(file.id)){
    file.conversationTitle=sampleOutputConversations.get(file.id);
   }
  }
  const state={section:'quick',tab:'viewed',outputStorage:'local',personalSource:'all',quickSpace:'all',quickSource:'all',query:'',folderId:null};const pageSize=30;let currentPage=1;const icon=file=>`<img src="${base+file}" alt="" class="library-control-icon">`;
  const page=document.createElement('section');page.className='library-page';page.hidden=true;page.setAttribute('aria-label','资料库');host.appendChild(page);
  const nav=document.getElementById('libraryPageNav');
  const wecomMenuIcon='<svg class="wecom-menu-icon" viewBox="0.3 2.7 30.3 25.8" width="14" height="14" fill="none" aria-hidden="true"><path d="M13.053 2.7c7.033 0 12.754 4.954 12.754 11.084 0 .224-.01.445-.021.667l-.01.136-.102-.09a2.554 2.554 0 0 0-2.532-.504l-.091.03v-.451c-.16-4.558-4.573-8.24-10-8.24-1.13 0-2.217.16-3.232.454l-.43.133C5.673 7.164 3.05 10.241 3.05 13.821c0 2.52 1.3 4.788 3.365 6.348l.094.081a.9.9 0 0 1 .263.667l-.012.124-.351 1.996a.172.172 0 0 0 .254.178l2.293-1.323.085-.042c.2-.088.424-.1.633-.037l.4.115a11.53 11.53 0 0 0 2.98.385 11.59 11.59 0 0 0 3.437-.518l.073-.021.012.076a2.57 2.57 0 0 0 1.63 1.956l.166.064-.167.063a14.35 14.35 0 0 1-5.151.942 14.48 14.48 0 0 1-3.792-.5l-3.79 1.848a.96.96 0 0 1-1.374-.963l.345-3.292C1.9 19.938.3 17.025.3 13.788.3 7.653 6.018 2.7 13.054 2.7z" fill="#0082EF"/><path fill-rule="evenodd" clip-rule="evenodd" d="M25.29 15.105c.315.315.493.714.533 1.13h.003a4.591 4.591 0 0 0 1.42 2.798l.024.024a.467.467 0 0 1-.009.648.459.459 0 0 1-.648.01l-.024-.025c-.03-.036-.064-.07-.094-.103a4.629 4.629 0 0 0-2.686-1.32 1.877 1.877 0 0 1-1.148-.533 1.853 1.853 0 0 1 0-2.626 1.853 1.853 0 0 1 2.626 0l.003-.003z" fill="#2DBC00"/><path fill-rule="evenodd" clip-rule="evenodd" d="M30.275 22.61a1.836 1.836 0 0 1-1.13.533h-.003a4.624 4.624 0 0 0-2.701 1.326 1.291 1.291 0 0 0-.091.097l-.025.024a.467.467 0 0 1-.648-.009.459.459 0 0 1-.009-.648l.024-.024c.037-.03.07-.063.103-.094a4.63 4.63 0 0 0 1.32-2.686 1.877 1.877 0 0 1 .533-1.148 1.854 1.854 0 0 1 2.627 0 1.854 1.854 0 0 1 0 2.626v.003z" fill="#0082EF"/><path fill-rule="evenodd" clip-rule="evenodd" d="M22.773 27.595a1.836 1.836 0 0 1-.533-1.13h-.003a4.592 4.592 0 0 0-1.324-2.707.994.994 0 0 0-.097-.091l-.024-.024a.467.467 0 0 1 .01-.649.459.459 0 0 1 .647-.009l.025.025c.03.036.063.07.093.102a4.628 4.628 0 0 0 2.687 1.321 1.877 1.877 0 0 1 1.148.533 1.853 1.853 0 0 1 0 2.626 1.854 1.854 0 0 1-2.626 0l-.003.003z" fill="#FB6500"/><path fill-rule="evenodd" clip-rule="evenodd" d="M17.785 20.093a1.836 1.836 0 0 1 1.13-.533h.002a4.625 4.625 0 0 0 2.702-1.327c.033-.033.067-.066.09-.097l.025-.024a.467.467 0 0 1 .648.01c.182.181.185.46.01.647l-.025.025c-.036.03-.07.063-.103.093a4.63 4.63 0 0 0-1.32 2.687 1.877 1.877 0 0 1-.533 1.148 1.854 1.854 0 0 1-2.626 0 1.853 1.853 0 0 1 0-2.626v-.003z" fill="#FC0"/></svg>';
  page.innerHTML=`<div class="library-nav-track"><div class="library-nav-clip">${navigation}</div></div><div class="library-main"><div class="sidebar-panel-actions library-collapsed-head" hidden>${sidebarButton(false)}${notificationButton}</div><header class="nocode-toolbar"><div class="library-heading-group"><h1 data-library-heading>快速访问</h1><span class="team-access-tag" hidden>仅查看</span></div><div class="library-header-actions"><button type="button" class="team-manage" data-team-manage aria-label="管理" aria-description="前往企业管理后台" data-tooltip="前往企业管理后台" hidden>管理</button><span class="library-toolbar-divider" aria-hidden="true"></span>${searchButton}<button type="button" class="library-new-folder" data-output-folder aria-label="新建文件夹" data-tooltip="新建文件夹" hidden><svg class="ic" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M9.37497 1.50003C11.0351 1.50003 12.5692 2.38564 13.3994 3.82327C13.9616 4.79699 15.0006 5.39748 16.125 5.39749H17.7041C18.3561 5.39749 18.8811 5.39726 19.3076 5.42484C19.7402 5.45283 20.1235 5.51105 20.4883 5.65335C21.4648 6.03445 22.237 6.80764 22.6181 7.78421C22.7605 8.149 22.8196 8.53217 22.8476 8.96488C22.8752 9.39139 22.875 9.91621 22.875 10.5684V12C22.875 14.1001 22.8761 15.7511 22.7031 17.0381C22.5271 18.3465 22.1584 19.3905 21.3369 20.2119C20.5154 21.0334 19.4714 21.4022 18.1631 21.5782C16.8761 21.7512 15.2251 21.75 13.125 21.75H10.875C8.77487 21.75 7.12388 21.7512 5.83688 21.5782C4.52855 21.4022 3.48454 21.0334 2.66306 20.2119C1.84159 19.3905 1.4728 18.3465 1.29685 17.0381C1.12382 15.7511 1.12497 14.1001 1.12497 12V8.43167C1.12497 6.92188 1.1171 6.00089 1.34958 5.23148C1.85792 3.54922 3.17416 2.23299 4.85642 1.72464C5.62583 1.49216 6.54681 1.50003 8.05661 1.50003H9.37497ZM8.05661 3.00003C6.43811 3.00003 5.79375 3.00798 5.29001 3.16019C4.08855 3.52331 3.14825 4.46361 2.78513 5.66507C2.63292 6.16881 2.62497 6.81317 2.62497 8.43167V12C2.62497 14.1425 2.62671 15.6741 2.78317 16.8379C2.93675 17.9801 3.22721 18.655 3.7236 19.1514C4.22001 19.6478 4.89493 19.9383 6.03708 20.0918C7.2009 20.2483 8.73246 20.25 10.875 20.25H13.125C15.2675 20.25 16.799 20.2483 17.9629 20.0918C19.105 19.9383 19.7799 19.6478 20.2763 19.1514C20.7728 18.655 21.0632 17.9801 21.2168 16.8379C21.3732 15.6741 21.375 14.1425 21.375 12V10.5684C21.375 9.89677 21.3743 9.42844 21.3506 9.06156C21.3272 8.701 21.2835 8.49025 21.2207 8.32913C20.992 7.74337 20.5291 7.27948 19.9433 7.05081C19.7823 6.98797 19.5713 6.94426 19.2109 6.92093C18.8441 6.89721 18.3755 6.89749 17.7041 6.89749H16.125C14.4647 6.89748 12.9307 6.01109 12.1006 4.57327C11.5383 3.59969 10.4992 3.00003 9.37497 3.00003H8.05661ZM12.025 9.50003C12.453 9.50003 12.8 9.84704 12.8 10.275V12.6H15.125C15.553 12.6 15.9 12.9471 15.9 13.375C15.9 13.8031 15.553 14.15 15.125 14.15H12.8V16.4751C12.8 16.9031 12.453 17.2501 12.025 17.2501C11.597 17.25 11.25 16.9031 11.25 16.4751V14.15H8.92497C8.49697 14.15 8.14997 13.803 8.14997 13.375C8.14999 12.9471 8.49698 12.6001 8.92497 12.6H11.25V10.275C11.25 9.84705 11.597 9.50005 12.025 9.50003Z" fill="currentColor" stroke="none"/></svg></button><div class="nocode-tools"><div class="library-upload"><button type="button" class="library-upload-trigger" data-library-upload aria-expanded="false" aria-controls="libraryUploadPanel">${icon('upload.svg')}<span>上传</span></button><div class="compact-action-menu library-upload-panel" id="libraryUploadPanel" hidden><button type="button" class="row-menu-item" data-upload-kind="file">${icon('bd52f.svg')}上传文件</button><button type="button" class="row-menu-item" data-upload-kind="folder"><svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 15.5H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h3l2 2h6a2 2 0 0 1 2 2v1M2 8h14M14 17v-6m-3 3 3-3 3 3"/></svg>上传文件夹</button><button type="button" class="row-menu-item" data-upload-kind="wecom" data-divider hidden>${wecomMenuIcon}企业微信文档</button></div></div><div class="library-create"><button type="button" class="nocode-create" data-library-create aria-expanded="false" aria-controls="libraryCreatePanel">${icon('97bb6.svg')}创建</button><div id="libraryCreatePanel" class="compact-action-menu library-upload-panel library-create-panel" hidden>${Object.entries(createTypes).map(([type,entry])=>`<button type="button" class="row-menu-item" data-create-kind="${type}">${fileIcon({name:entry.ext,kind:type})}<span>${entry.label}</span><small>${entry.ext}</small></button>`).join('')}</div></div></div></div></header><div class="library-scroll"><div class="library-team-view" hidden></div><div class="library-list-top"><div class="team-switch quick-switch">${filterPicker('source','筛选资料来源',sourceLabels)}<div class="library-tabs quick-tabs" role="tablist" aria-label="资料库分类">${[['viewed','最近浏览'],['favorites','我收藏的']].map(([id,name])=>`<button type="button" role="tab" data-library-tab="${id}">${name}</button>`).join('')}</div><div class="library-tabs output-tabs" role="tablist" aria-label="产物位置" hidden><button type="button" role="tab" data-output-storage="local">本地</button><button type="button" role="tab" data-output-storage="cloud">云端</button></div><div class="quick-view-actions">${filterPicker('space','筛选归属资料',spaceLabels)}${filterPicker('quickSource','筛选资料来源',sourceLabels)}${columnPicker()}</div></div><p class="ds-inline-banner library-cloud-banner" data-cloud-outputs-banner hidden>${cloudUploadIcon}<span class="ds-inline-banner-text">上传到云端后，可在其他设备登录同一账号继续使用。本地文件会保留。</span></p><div data-personal-wecom-alert></div><nav class="library-breadcrumb" data-library-breadcrumb aria-label="文件路径" hidden></nav></div><div class="library-table-scroll"><table class="library-table"><thead><tr><th scope="col">名称</th><th scope="col" class="library-space">归属资料</th><th scope="col" class="library-source">来源</th><th scope="col" class="library-location">定位</th>${sortHeader('visited','最近浏览时间')}${sortHeader('size','大小')}<th scope="col"><span class="library-visually-hidden">操作</span></th></tr></thead><tbody></tbody></table><p class="library-empty" hidden></p></div></div><nav class="library-pagination" aria-label="分页" hidden></nav></div><div id="libraryFileMenu" class="library-menu compact-action-menu" role="menu" hidden></div><div class="ds-toast ds-toast-floating library-feedback" role="status" aria-atomic="true" hidden></div>`;
  const searchPanel=document.createElement('dialog');
  searchPanel.id='librarySearchPanel';
  searchPanel.className='library-search-dialog';
  searchPanel.setAttribute('aria-label','搜索资料');
  searchPanel.innerHTML=`<label class="library-search-field">${icon('search.svg')}<input type="search" role="combobox" aria-label="搜索资料" placeholder="搜索资料" autocomplete="off" aria-expanded="true" aria-controls="librarySearchResults" aria-autocomplete="list"></label>
   <p class="library-search-caption"></p><div id="librarySearchResults" role="listbox" aria-label="资料"></div><footer>支持 ↑↓ 选择、Enter 打开</footer>`;
  page.appendChild(searchPanel);
  const body=page.querySelector('tbody'),menu=page.querySelector('.library-menu'),search=searchPanel.querySelector('input');
  const main=page.querySelector('.library-main');
  const cloudTooltip=document.createElement('div');
  cloudTooltip.className='library-cloud-tooltip';
  cloudTooltip.id='libraryCloudTooltip';
  cloudTooltip.setAttribute('role','tooltip');
  cloudTooltip.hidden=true;
  cloudTooltip.innerHTML=`<strong>${cloudHintTitle}</strong><span id="libraryCloudTooltipBody">上传后，可在其他设备登录同一账号，在「云端产物」中查看和继续使用。本地文件会保留。</span>`;
  main.appendChild(cloudTooltip);

  function hideCloudTooltip(){cloudTooltip.hidden=true;}
  function showCloudTooltip(anchor){
   cloudTooltip.hidden=false;
   const bounds=main.getBoundingClientRect(),button=anchor.getBoundingClientRect();
   const {width,height}=cloudTooltip.getBoundingClientRect();
   const center=button.left+button.width/2-bounds.left;
   const left=Math.max(8,Math.min(center-width/2,bounds.width-width-8));
   const below=button.top-bounds.top<height+16;
   cloudTooltip.style.left=left+'px';
   cloudTooltip.style.top=(below?button.bottom-bounds.top+8:button.top-bounds.top-height-8)+'px';
  }
  body.addEventListener('pointerover',event=>{
   if(event.pointerType!=='touch'&&event.target.matches('.library-cloud-hint'))showCloudTooltip(event.target);
  });
  body.addEventListener('pointerout',event=>{
   if(event.target.matches('.library-cloud-hint:not(:focus-visible)'))hideCloudTooltip();
  });
  body.addEventListener('focusin',event=>{
   if(event.target.matches('.library-cloud-hint:focus-visible'))showCloudTooltip(event.target);
  });
  body.addEventListener('focusout',event=>{
   if(event.target.matches('.library-cloud-hint:not(:hover)'))hideCloudTooltip();
  });
  root.addEventListener?.('resize',()=>{hideCloudTooltip();closeMenu();});
  const results=searchPanel.querySelector('#librarySearchResults');
  function bindFilter(key,labels,onSelect){
   const filter=page.querySelector(`[data-library-filter="${key}"]`);
   const trigger=filter.querySelector('.library-filter-trigger');
   const menu=filter.querySelector('.library-filter-menu');
   const options=Array.from(menu.querySelectorAll('[data-filter-option]'));
   function close(){
    menu.hidden=true;
    trigger.setAttribute('aria-expanded','false');
   }
   function open(option){
    closeMenu();
    closeAllColumns();
    menu.hidden=false;
    trigger.setAttribute('aria-expanded','true');
    (option||menu.querySelector('[aria-checked="true"]')).focus();
   }
   trigger.addEventListener('click',()=>{if(menu.hidden)open();else close();});
   filter.addEventListener('focusout',event=>{
    if(!menu.hidden&&!filter.contains(event.relatedTarget))close();
   });
   document.addEventListener('click',event=>{
    if(!menu.hidden&&!filter.contains(event.target))close();
   });
   filter.addEventListener('keydown',event=>{
    const {key}=event;
    if(!menu.hidden&&(key==='Escape'||key==='Tab')){
     close();trigger.focus();
     if(key==='Escape'){event.preventDefault();event.stopPropagation();}
     return;
    }
    if(!['ArrowDown','ArrowUp','Home','End'].includes(key))return;
    event.preventDefault();
    const index=options.indexOf(event.target),last=options.length-1;
    let next=key==='End'?last:0;
    if(key==='ArrowDown')next=(index+1)%options.length;
    if(key==='ArrowUp')next=index<=0?last:index-1;
    if(menu.hidden)open(options[next]);else options[next].focus();
   });
   function setValue(value){
    trigger.querySelector('[data-filter-label]').textContent=labels[value];
    options.forEach(option=>option.setAttribute('aria-checked',String(option.dataset.filterOption===value)));
    onSelect(value);
   }
   return {
    close,
    setValue,
    setVisible(visible){filter.hidden=!visible;if(!visible)close();},
    select(value){
     setValue(value);close();trigger.focus();render();
    }
   };
  }
  const filters={
   source:bindFilter('source',sourceLabels,value=>{state.personalSource=value;}),
   quickSource:bindFilter('quickSource',sourceLabels,value=>{state.quickSource=value;}),
   space:bindFilter('space',spaceLabels,value=>{state.quickSpace=value;})
  };
  const uploadPanel=page.querySelector('#libraryUploadPanel');
  const uploadTrigger=page.querySelector('[data-library-upload]');
  let uploadDemo;
  function showUploadPanel(open){
   uploadPanel.hidden=!open;
   uploadTrigger.setAttribute('aria-expanded',String(open));
   if(open)uploadPanel.querySelector('button').focus();
  }
  const createTrigger=page.querySelector('[data-library-create]');
  const createPanel=page.querySelector('#libraryCreatePanel');
  const createDialog=document.createElement('dialog');
  createDialog.className='nocode-rename library-create-dialog';
  createDialog.setAttribute('aria-labelledby','libraryCreateTitle');
  createDialog.addEventListener('close',()=>{if(!createDialog.open)createDialog.removeAttribute('data-mode');});
  host.appendChild(createDialog);
  function showCreatePanel(open){
   createPanel.hidden=!open;
   createTrigger.setAttribute('aria-expanded',String(open));
   if(open)createPanel.querySelector('button').focus();
  }
  function startCreation(type,trigger=createTrigger){
   createDialog.removeAttribute('data-mode');
   const entry=createTypes[type];
   const section=state.section==='quick'?'personal':state.section;
   const storage=section==='outputs'?state.outputStorage:undefined;
   const trail=state.folderId?folderTrail(state.folderId):[];
   const baseLocation=section==='personal'?'我的资料':sections[section]+(storage?(storage==='local'?' / 本地':' / 云端'):'');
   const location=[baseLocation,...trail.map(item=>item.name)].join(' / ');
   const folder=type==='folder';
   showCreatePanel(false);
   trigger.focus();
   createDialog.innerHTML=`<form><header><h2 id="libraryCreateTitle">${folder?'新建文件夹':'新建文件'}</h2><button type="button" data-dismiss aria-label="关闭"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button></header><section class="library-create-field"><input name="name" aria-describedby="libraryCreateLocation" aria-label="${folder?'文件夹名称':'文件名称'}" maxlength="120" required><small id="libraryCreateLocation">创建位置： ${escape(location)}</small></section><div><button type="button" data-dismiss>取消</button><button type="submit" class="catpaw-primary-regular">创建</button></div></form>`;
   const form=createDialog.querySelector('form');
   const input=form.elements.name;
   input.value=entry.name;
   createDialog.querySelectorAll('[data-dismiss]').forEach(button=>button.onclick=()=>createDialog.close());
   input.oninput=()=>input.setCustomValidity('');
   form.onsubmit=event=>{
    event.preventDefault();
    let name=input.value.trim();
    if(!name){input.setCustomValidity('请输入名称');input.reportValidity();return;}
    if(!folder&&!name.toLowerCase().endsWith(entry.ext))name+=entry.ext;
    const item={id:'file-'+crypto.randomUUID(),section,storage,parentId:state.folderId||null,name,size:0,updated:Date.now(),visited:0,author:'我',shared:false,favorite:false,content:''};
    if(folder)item.kind='folder';
    if(entry.asset){
     item.kind=type;
     item.data=base+'blank'+entry.ext;
     item.size=type==='docx'?764:1311;
    }
    items.unshift(item);
    if(section==='personal'&&state.personalSource!=='all')filters.source.setValue('all');
    teamTab='files';state.tab='viewed';state.query='';search.value='';
    save();render();createDialog.close();
   };
   createDialog.showModal();
   input.focus();input.select();
  }
  function addUploadedFiles(entries){
   const next=entries.concat(items);
   localStorage.setItem('catpaw-library-files',JSON.stringify(next));
   items=next;
   syncKnowledge();
  }
  function fileSubtree(file){
   const children=new Map();
   for(const item of items){
    if(!item.parentId)continue;
    if(!children.has(item.parentId))children.set(item.parentId,[]);
    children.get(item.parentId).push(item);
   }
   const subtree=[file],seen=new Set([file.id]);
   for(const parent of subtree){
    for(const child of children.get(parent.id)||[]){
     if(seen.has(child.id))continue;
     seen.add(child.id);
     subtree.push(child);
    }
   }
   return subtree;
  }
  function chooseMoveDestination(files){
   const roots=(Array.isArray(files)?files:[files]).filter(file=>file&&!file.deleted);
   if(!roots.length)return;
   const subtree=roots.flatMap(fileSubtree);
   if(subtree.some(item=>viewOnlySpace(item.section)))return;
   const moving=new Set(subtree.map(item=>item.id));
   const descendants=new Set(roots.flatMap(file=>fileSubtree(file).slice(1).map(child=>child.id)));
   const movingRoots=new Set(roots.filter(file=>!descendants.has(file.id)).map(file=>file.id));
   const targets=[{section:'personal',label:sections.personal},
    ...teamSpaces.filter(section=>!viewOnlySpace(section)).map(section=>({section,label:sections[section]}))]
    .map(target=>({...target,name:target.label,parentIndex:-1}));
   const folders=items.filter(item=>item.kind==='folder'&&!item.deleted&&!moving.has(item.id));
   const listed=new Set();
   for(let parentIndex=0;parentIndex<targets.length;parentIndex++){
    const target=targets[parentIndex];
    for(const folder of folders){
     if(listed.has(folder.id))continue;
     if((folder.section||'personal')!==target.section||(folder.parentId||null)!==(target.parentId||null))continue;
     if(target.section==='outputs'&&(folder.storage||'local')!==target.storage)continue;
     listed.add(folder.id);
     targets.push({...target,parentIndex,parentId:folder.id,name:folder.name,label:target.label+' / '+folder.name});
    }
   }
   let current=-1;
   createDialog.setAttribute('data-mode','move');
   createDialog.innerHTML=`<form><header><h2 id="libraryCreateTitle">移动到</h2><button type="button" data-dismiss aria-label="关闭"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button></header>
    <nav class="library-move-breadcrumbs" aria-label="目标位置"></nav>
    <div class="library-move-folders" aria-label="目标文件夹"></div>
    <p class="library-move-error" role="alert"></p><footer><button type="button" data-dismiss>取消</button><button type="submit" class="ds-button primary" disabled>移动到此处</button></footer></form>`;
   const form=createDialog.querySelector('form');
   const submit=form.querySelector('[type="submit"]');
   function browse(index){
    current=index;
    const crumbs=[];
    for(let i=current;i>=0;i=targets[i].parentIndex)crumbs.unshift(i);
    const crumb=(index,name)=>`<button type="button" data-move-target="${index}"${index===current?' aria-current="location"':''}>${escape(name)}</button>`;
    const sep='<svg class="library-move-crumb-sep" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M8.13629 3.13642C8.42919 2.84352 8.90395 2.84353 9.19684 3.13642L17.5298 11.4694C17.6704 11.61 17.7495 11.8009 17.7496 11.9997C17.7496 12.1986 17.6705 12.3893 17.5298 12.53L9.19684 20.864C8.904 21.1566 8.42914 21.1566 8.13629 20.864C7.84347 20.5711 7.8436 20.0963 8.13629 19.8034L15.939 11.9997L8.13629 4.19696C7.8434 3.90407 7.8434 3.42931 8.13629 3.13642Z" fill="currentColor" stroke="none"/></svg>';
    form.querySelector('.library-move-breadcrumbs').innerHTML=[crumb(-1,'全部资料'),...crumbs.map(i=>crumb(i,targets[i].name))].join(sep);
    const folders=targets.map((target,i)=>({target,i})).filter(({target})=>target.parentIndex===current);
    form.querySelector('.library-move-folders').innerHTML=folders.map(({target,i})=>
     `<button type="button" data-move-target="${i}" title="${escape(target.label)}">${fileIcon({kind:'folder',name:target.name})}<span>${escape(target.name)}</span></button>`
    ).join('')||'<p class="library-move-empty">此文件夹中没有子文件夹</p>';
    const target=targets[current];
    submit.disabled=!target||roots.every(file=>target.section===(file.section||'personal')&&
     (target.section!=='outputs'||target.storage===(file.storage||'local'))&&
     (target.parentId||null)===(file.parentId||null));
    form.querySelector('.library-move-error').textContent='';
   }
   form.onclick=event=>{
    if(event.target.closest('[data-dismiss]')){createDialog.close();return;}
    const destination=event.target.closest('[data-move-target]');
    if(!destination)return;
    browse(Number(destination.dataset.moveTarget));
    form.querySelector('.library-move-breadcrumbs [aria-current]')?.focus({preventScroll:true});
   };
   form.onsubmit=event=>{
    event.preventDefault();
    const target=targets[current];
    if(!target||submit.disabled||!createDialog.open)return;
    const next=items.map(item=>{
     if(!moving.has(item.id))return item;
     const moved={...item,section:target.section,storage:target.storage};
     if(movingRoots.has(item.id)){moved.parentId=target.parentId||null;moved.updated=Date.now();}
     return moved;
    });
    try{localStorage.setItem('catpaw-library-files',JSON.stringify(next));}
    catch(_){form.querySelector('.library-move-error').textContent='未能保存，请重试。';return;}
    items=next;
    createDialog.close();
    selectedFiles.clear();
    syncKnowledge();render();focusFileActions(roots[0]);
    feedback('已移动到 '+target.label);
   };
   const initial=targets.findIndex(target=>target.section===(roots[0].section||'personal')&&
    (target.section!=='outputs'||target.storage===(roots[0].storage||'local'))&&
    (target.parentId||null)===(roots[0].parentId||null));
   browse(initial);
   createDialog.showModal();
  }
  function commitDemoUpload(samples){
   const names=new Set(items.filter(item=>item.section==='headquarters'&&!item.parentId&&!item.deleted).map(item=>item.name));
   const updated=Date.now();
   const entries=samples.map(sample=>{
    let name=sample.name;
    const stem=name.slice(0,-3);
    for(let copy=2;names.has(name);copy++)name=stem+' ('+copy+').md';
    names.add(name);
    return {...sample,name,id:'file-'+crypto.randomUUID(),section:'headquarters',source:'upload',author:'我',updated,visited:0,favorite:false,shared:false};
   });
   addUploadedFiles(entries);
   if(!page.hidden&&(state.section==='headquarters'||state.section==='quick'))render();
   return entries;
  }
  function commitCloudOutputUpload(samples){
   const updated=Date.now();
   const created=[];
   const entries=samples.map(sample=>{
    const existing=items.find(item=>!item.deleted&&item.section==='outputs'&&(item.storage||'local')==='cloud'&&!item.parentId&&item.name===sample.name);
    if(existing){
     existing.updated=updated;existing.visited=updated;existing.size=sample.size;
     if(sample.content!==undefined)existing.content=sample.content;
     if(sample.conversationTitle)existing.conversationTitle=sample.conversationTitle;
     return existing;
    }
    const entry={
     ...sample,
     id:'cloud-output-'+crypto.randomUUID(),
     section:'outputs',storage:'cloud',parentId:null,
     updated,visited:updated,sampleToday:false,favorite:false,shared:false,deleted:false
    };
    created.push(entry);
    return entry;
   });
   if(created.length)addUploadedFiles(created);
   else{
    localStorage.setItem('catpaw-library-files',JSON.stringify(items));
    syncKnowledge();
   }
   if(!page.hidden&&(state.section==='outputs'||state.section==='quick'))render();
   return entries;
  }
  function ensureUploadDemo(){
   uploadDemo??=root.CatPawLibraryUploadDemo.create({
    host,progressHost:page.querySelector('.library-main'),fileIcon,samples:uploadDemoSamples,commit:commitDemoUpload,
    viewFiles(entries){
     state.section='headquarters';teamTab='files';state.query='';search.value='';
     render();
     teamView.querySelector(`[data-library-open="${entries[0].id}"]`)?.focus();
    }
   });
   return uploadDemo;
  }
  let activeFolderId=null;
  function commitWeComTask(task){
   const updated=Date.now();
   const entry={
    id:'wecom-'+crypto.randomUUID(),
    section:task.section||state.section,
    parentId:task.parentId||null,
    source:'wecom',
    wecomKind:task.wecomKind||'doc',
    wecomUrl:task.wecomUrl||'',
    wecomImporter:'self',
    wecomAutoSync:Boolean(task.wecomAutoSync),
    wecomHasRemoteUpdate:false,
    name:task.name,
    author:'我',
    content:task.content||`# ${task.name}\n`,
    size:task.size||new Blob([task.content||'']).size,
    updated,
    visited:0,
    favorite:false,
    shared:false
   };
   addUploadedFiles([entry]);
   if(!page.hidden){
    if(activeFolderId&&activeFolderId===entry.parentId&&!editor.hidden){
     const folder=items.find(item=>item.id===activeFolderId&&!item.deleted);
     if(folder)openFile(folder);
    }else if(state.section===entry.section||state.section==='quick'){
     render();
    }
   }
   return entry;
  }
  function locateWeComEntries(entries){
   const first=entries?.[0];
   if(!first)return;
   state.section=first.section||'headquarters';
   teamTab='files';state.query='';search.value='';
   if(first.parentId){
    const folder=items.find(item=>item.id===first.parentId&&!item.deleted);
    if(folder){
     state.folderId=folder.id;
     closePreview();
     render();
     teamView.querySelector(`[data-library-open="${CSS.escape(first.id)}"]`)?.focus();
     return;
    }
   }
   state.folderId=null;
   closePreview();
   render();
   teamView.querySelector(`[data-library-open="${CSS.escape(first.id)}"]`)?.focus();
  }
  const wecomController=root.CatPawLibraryWeCom?.create({
   host,
   getSpaceInfo:sectionKey=>({key:sectionKey,label:sections[sectionKey]||'团队资料库'}),
   getFolders:sectionKey=>items.filter(item=>!item.deleted&&item.kind==='folder'&&item.section===sectionKey),
   hasDuplicateInSpace(sectionKey,url,name){
    const cleanUrl=String(url||'').trim();
    const cleanName=String(name||'').trim().toLowerCase();
    return items.some(item=>!item.deleted&&item.section===sectionKey&&item.source==='wecom'&&((cleanUrl&&item.wecomUrl===cleanUrl)||(cleanName&&item.name.toLowerCase()===cleanName)));
   },
   onImportBatch(tasks,meta){
    ensureUploadDemo().importWeComDocs?.(tasks,{
     opener:meta?.opener,
     destinationLabel:meta?.destinationLabel||sections[meta?.section||state.section],
     commitTask:commitWeComTask,
     viewFiles:locateWeComEntries
    });
   },
   onConcurrentDemo(){
    ensureUploadDemo().uploadFiles?.(uploadDemoSamples.slice(0,2));
   },
   onAuthChanged(){
    if(!page.hidden)render();
   },
   onFeedback(msg){
    feedback(msg);
   }
  });
  function runWeComManualSync(file){
   if(file.wecomSyncing)return;
   file.wecomSyncing=true;
   render();
   feedback(`正在同步「${file.name}」最新快照…`);
   setTimeout(()=>{
    file.wecomSyncing=false;
    if(file.wecomHasRemoteUpdate){
     file.wecomHasRemoteUpdate=false;
     file.content=file.content.trimEnd()+'\n\n## 最新同步补充（刚刚更新）\n- 已根据企业微信原文档最新修订同步快照，并通过内容安全审核。\n';
     file.size=new Blob([file.content]).size;
     file.updated=Date.now();
     save();
     if(!editor.hidden&&editor.querySelector('#libraryPreviewTitle')?.textContent===file.name)openFile(file);
     else render();
     feedback('已同步企业微信最新版本并通过审核');
    }else{
     render();
     feedback('当前已是最新版本，无需更新');
    }
   },620);
  }
  function openWeComOrigin(file){
   if(!file)return;
   feedback(`已在新窗口打开企业微信原文档：${file.name}`);
  }
  function shareWithFriend(file){
   const friends=[...new Set(teamDocuments.map(item=>item.author))];
   const dialog=document.createElement('dialog');
   dialog.className='artifact-share-dialog library-share-dialog';
   dialog.setAttribute('aria-labelledby','libraryShareTitle');
   dialog.innerHTML=`<form><header class="share-header"><h2 id="libraryShareTitle">分享给好友</h2></header>
    <div class="share-file">${fileIcon(file)}<span>${escape(file.name)}</span></div>
    <fieldset><legend>选择好友</legend>${friends.map(name=>`<label class="share-member-row"><span class="share-member-name">${escape(name)}</span><input class="ds-checkbox" type="checkbox" name="friend" value="${escape(name)}"></label>`).join('')}</fieldset>
    <footer><button type="button" class="ds-button" data-dismiss>取消</button><button type="submit" class="ds-button primary" disabled>分享</button></footer></form>`;
   host.appendChild(dialog);
   const form=dialog.querySelector('form');
   const submit=form.querySelector('[type="submit"]');
   form.onchange=()=>{submit.disabled=!form.querySelector(':checked')};
   form.querySelector('[data-dismiss]').onclick=()=>dialog.close();
   form.onsubmit=event=>{
    event.preventDefault();
    const recipients=new FormData(form).getAll('friend');
    if(!recipients.length)return;
    file.shared=true;
    save();render();dialog.close();
    feedback('已分享给'+recipients.join('、')+'（模拟）');
   };
   dialog.onclose=()=>{
    dialog.remove();
    page.querySelector(`[data-library-more="${CSS.escape(file.id)}"]`)?.focus({preventScroll:true});
   };
   dialog.showModal();
  }
  function chooseUpload(folder){
   const section=state.section==='quick'?'personal':state.section;
   const storage=section==='outputs'?state.outputStorage:undefined;
   const picker=document.createElement('input');
   picker.type='file';
   picker.multiple=true;
   if(folder)picker.webkitdirectory=true;
   else picker.accept='.md,.txt,.html,.htm,.pdf';
   picker.onchange=async()=>{
    const entries=[],folders=new Map();
    let skipped=0;
    try{
     for(const file of picker.files){
      if(file.size>1000000 || (folder&&!/\.(md|txt|html?|pdf)$/i.test(file.name))){skipped++;continue;}
      const entry={id:'file-'+crypto.randomUUID(),source:'upload',section,storage,name:file.name,size:file.size,updated:Date.now(),visited:0,shared:false,favorite:false,content:''};
      if(/\.pdf$/i.test(file.name)){
       entry.data=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(reader.error);reader.readAsDataURL(file)});
      }else entry.content=await file.text();
      let path='',parentId;
      for(const name of file.webkitRelativePath?.split('/').slice(0,-1)||[]){
       path+=name+'/';
       if(!folders.has(path)){
        const id='folder-'+crypto.randomUUID();
        folders.set(path,id);
        entries.push({id,parentId,source:'upload',section,storage,kind:'folder',name,size:0,content:'',visited:0,updated:entry.updated});
       }
       parentId=folders.get(path);
      }
      entry.parentId=parentId;
      entries.push(entry);
     }
     if(entries.length){
      addUploadedFiles(entries);
      teamTab='files';state.tab='viewed';state.query='';search.value='';render();
     }
     if(skipped)feedback('已跳过 '+skipped+' 个类型或大小不支持的文件');
    }catch{feedback('上传失败，请检查文件或本地存储空间后重试');}
   };
   picker.click();
  }
  let searchTrigger=null;
  function closeSearch(restoreFocus=false){
   if(!searchTrigger)return;
   searchPanel.close();
   search.value='';
   searchTrigger.setAttribute('aria-expanded','false');
   if(restoreFocus)searchTrigger.focus();
   searchTrigger=null;
   if(state.query){state.query='';search.value='';render();}
  }
  const editor=document.createElement('aside');
  editor.className='library-preview';
  editor.hidden=true;
  editor.setAttribute('aria-labelledby','libraryPreviewTitle');
  page.appendChild(editor);
  const searchFilePreview=document.createElement('dialog');
  searchFilePreview.className='library-search-file-preview';
  searchFilePreview.setAttribute('aria-labelledby','libraryPreviewTitle');
  host.appendChild(searchFilePreview);
  let previewOrigin=null;
  let returnToSearch=null;
  function closePreview(restoreFocus=false){
   activeFolderId=null;
   editor.hidden=true;
   editor.innerHTML='';
   if(searchFilePreview.open){
    searchFilePreview.close();
    page.appendChild(editor);
    const onReturn=returnToSearch;
    returnToSearch=null;
    if(restoreFocus)onReturn?.();
   }else if(restoreFocus&&previewOrigin)page.querySelector(previewOrigin)?.focus();
   previewOrigin=null;
  }
  searchFilePreview.addEventListener('cancel',event=>{event.preventDefault();closePreview(true);});
  searchFilePreview.addEventListener('keydown',event=>{
   if(event.key!=='Escape'||event.isComposing)return;
   event.preventDefault();event.stopPropagation();closePreview(true);
  });
  const rename=document.createElement('dialog');rename.className='nocode-rename';host.appendChild(rename);
  let menuTrigger=null,feedbackTimer;
  const teamView=page.querySelector('.library-team-view');
  const wikiScrollTimers=new WeakMap();
  teamView.addEventListener('scroll',event=>{
   const pane=event.target;
   if(!pane.matches('.team-wiki>article, .team-wiki .wiki-directory'))return;
   pane.classList.add('is-scrolling');
   clearTimeout(wikiScrollTimers.get(pane));
   wikiScrollTimers.set(pane,setTimeout(()=>pane.classList.remove('is-scrolling'),650));
  },{capture:true,passive:true});
  const descriptions={...teamDescriptions},wiki={},pending=new Map();
  const collapsedWikiGroups=new Set(),collapsedWikiTopics=new Set(),expandedWikiSources=new Set();
  const wikiChevronIcon='<svg class="wiki-node-icon wiki-chevron" viewBox="0 0 24 24" aria-hidden="true"><path d="M6.47 9.47a.75.75 0 0 1 1.06 0L12 13.94l4.47-4.47a.75.75 0 1 1 1.06 1.06l-5 5a.75.75 0 0 1-1.06 0l-5-5a.75.75 0 0 1 0-1.06Z" fill="currentColor"/></svg>';
  const wikiFileIcon='<svg class="wiki-node-icon wiki-file-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M2.92 19V5a3.42 3.42 0 0 1 3.41-3.42h7.45c.55 0 1.08.22 1.47.61l5.22 5.22c.18.18.32.39.43.62l.01.02c.11.26.17.54.17.84V19a3.42 3.42 0 0 1-3.41 3.42H6.33A3.42 3.42 0 0 1 2.92 19Zm13.41-2.75a.75.75 0 0 1 0 1.5H7.67a.75.75 0 0 1 0-1.5h8.66Zm0-4a.75.75 0 0 1 0 1.5H7.67a.75.75 0 0 1 0-1.5h8.66Zm-6-4a.75.75 0 0 1 0 1.5H7.67a.75.75 0 0 1 0-1.5h2.66ZM15.08 7c0 .32.26.58.59.58h2.85l-3.44-3.44V7ZM4.42 19c0 1.06.86 1.92 1.91 1.92h11.34c1.05 0 1.91-.86 1.91-1.92V9.08h-3.91A2.08 2.08 0 0 1 13.58 7V3.08H6.33c-1.05 0-1.91.86-1.91 1.92V19Z" fill="currentColor"/></svg>';
  let teamTab='files',topicId=null;
  function signature(section,files=items){
   const sources=files.filter(file=>file.kind!=='folder'&&file.section===section&&!file.deleted).sort((a,b)=>a.id.localeCompare(b.id));
   return (section==='headquarters'?'subtopics-v5:':'')+JSON.stringify(sources.map(file=>[file.id,file.name,file.updated,file.size]));
  }
  for(const section of teamSpaces){
   const key='catpaw-wiki-'+section;
   let stored;
   try{stored=JSON.parse(localStorage.getItem(key));descriptions[section]=localStorage.getItem(key+'-description')||teamDescriptions[section]}catch(_){}
   const defaults=[...teamDocuments,...initial];
   const seedStamp=Math.max(...teamDocuments.filter(file=>file.section===section).map(file=>file.updated))+300000;
   const freshStored=stored&&Array.isArray(stored.topics)&&Number.isFinite(stored.time)&&(section!=='headquarters'||String(stored.signature||'').startsWith('subtopics-v5:'));
   wiki[section]=freshStored?stored:{
    topics:compileTopics(section,defaults),time:seedStamp,
    signature:signature(section,defaults)
   };
  }
  function syncKnowledge(){
   for(const section of teamSpaces){
    const next=signature(section);
    if(pending.get(section)===next)continue;
    pending.delete(section);
    if(wiki[section].signature===next)continue;
    pending.set(section,next);
    setTimeout(()=>{
     if(pending.get(section)!==next)return;
     try{
      const snapshot={topics:compileTopics(section,items),time:Date.now(),signature:next};
      localStorage.setItem('catpaw-wiki-'+section,JSON.stringify(snapshot));
      wiki[section]=snapshot;
     }catch(_){/* Keep the last successful publication. */}
     pending.delete(section);
     if(!page.hidden&&state.section===section&&teamTab==='wiki')render();
    },300);
   }
  }
  function save(){try{localStorage.setItem('catpaw-library-files',JSON.stringify(items));}catch(_){} syncKnowledge(); }
  let toastDuration=0;
  const feedbackEl=page.querySelector('.library-feedback');
  function scheduleToastHide(){clearTimeout(feedbackTimer);if(toastDuration>0&&!feedbackEl.hidden)feedbackTimer=setTimeout(()=>{feedbackEl.hidden=true;},toastDuration);}
  feedbackEl.addEventListener('pointerenter',()=>clearTimeout(feedbackTimer));
  feedbackEl.addEventListener('pointerleave',scheduleToastHide);
  feedbackEl.addEventListener('focusin',()=>clearTimeout(feedbackTimer));
  feedbackEl.addEventListener('focusout',scheduleToastHide);
  function feedback(message,undo,kind){
   let iconSrc='assets/toast/success.svg',iconClass='ds-toast-icon';
   toastDuration=undo?8000:message.length>22?5000:3000;
   if(kind==='info'||message==='暂无新通知'||/^当前已是最新|^已在新窗口打开/.test(message)){iconSrc='assets/toast/info.svg';iconClass='ds-toast-icon is-dark-ink';}
   else if(kind==='loading'||/^正在/.test(message)){iconSrc='assets/toast/loading.svg';iconClass='ds-toast-icon is-spinning is-muted-ink';toastDuration=0;}
   else if(kind==='error'||/失败|无法访问|未能/.test(message)){iconSrc='assets/toast/error.svg';}
   else if(kind==='warning'||/已跳过|尚未上传|暂无可下载/.test(message)){iconSrc='assets/toast/warning.svg';}
   clearTimeout(feedbackTimer);
   feedbackEl.innerHTML=`<div class="ds-toast-content"><span class="${iconClass}"><img src="${iconSrc}" alt=""></span><p class="ds-toast-message">${escape(message)}</p></div>${undo?'<div class="ds-toast-actions"><div class="ds-toast-buttons"><button type="button" class="ds-toast-btn">撤销</button></div></div>':''}`;
   feedbackEl.hidden=false;
   if(undo)feedbackEl.querySelector('button').onclick=()=>{clearTimeout(feedbackTimer);undo();feedbackEl.hidden=true;};
   scheduleToastHide();
  }
  function formatSize(size){return size>=1000000?(size/1000000).toFixed(1)+' MB':size>=1000?(size/1000).toFixed(1)+'kb':size+' B'}
  const columns=page.querySelector('.library-columns');
  const hiddenColumns={quick:new Set(),outputs:new Set(),personal:new Set(['space']),...Object.fromEntries(teamSpaces.map(key=>[key,new Set()]))};
  function openColumnsControl(){
   if(columns.open)return columns;
   const tc=teamView.querySelector?.('.team-columns');
   return tc?.open?tc:null;
  }
  function closeAllColumns(){
   columns.open=false;
   const tc=teamView.querySelector?.('.team-columns');
   if(tc)tc.open=false;
  }
  columns.addEventListener('change',event=>{
   const {column}=event.target.dataset;
   if(event.target.checked)hiddenColumns[state.section].delete(column);
   else hiddenColumns[state.section].add(column);
  });
  let librarySort=null,teamSort=null;
  const quickTable=page.querySelector('.library-table');
  const selectedFiles=new Set();
  let visibleFiles=[],selectionContext='';
  const batchToolbar=document.createElement('div');
  batchToolbar.className='library-batch-actions';
  batchToolbar.hidden=true;
  page.querySelector('.quick-view-actions').appendChild(batchToolbar);
  function selectionCheckbox(file){
   const id=file?file.id:'all';
   return `<input type="checkbox" class="ds-checkbox library-select" data-library-select="${escape(id)}" aria-label="${file?'选择 '+escape(file.name):'选择当前列表全部资料'}"${selectedFiles.has(id)?' checked':''}>`;
  }
  function batchMarkup(){
   if(!selectedFiles.size)return '';
   const files=visibleFiles.filter(file=>selectedFiles.has(file.id));
   const editable=files.every(file=>!viewOnlySpace(file.section));
   return `<button type="button" class="library-selection-count" data-library-batch="clear" aria-label="清除选择，已选择 ${files.length} 项">已选择 ${files.length} 项</button><span class="library-toolbar-divider" aria-hidden="true"></span>${
    ['download','move','remove'].map(key=>`<button type="button" data-library-batch="${key}"${key!=='download'&&!editable?' disabled':''}><svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${fileActions[key][1]}</svg>${fileActions[key][0]}</button>`).join('')}`;
  }
  function prepareSelection(files){
   visibleFiles=files;
   const visible=new Set(files.map(file=>file.id));
   for(const id of selectedFiles)if(!visible.has(id))selectedFiles.delete(id);
   page.setAttribute('data-selecting',String(selectedFiles.size>0));
   batchToolbar.hidden=selectedFiles.size===0;
   batchToolbar.innerHTML=batchMarkup();
  }
  function syncSelectionCheckboxes(focusId){
   page.querySelectorAll('[data-library-select="all"]').forEach(input=>{
    input.checked=visibleFiles.length>0&&selectedFiles.size===visibleFiles.length;
    input.indeterminate=selectedFiles.size>0&&!input.checked;
    input.disabled=visibleFiles.length===0;
   });
   const table=teamSpaces.includes(state.section)?teamView:quickTable;
   if(focusId!==undefined)table.querySelector(`[data-library-select="${CSS.escape(focusId)}"]`)?.focus({preventScroll:true});
  }
  page.addEventListener('change',event=>{
   const checkbox=event.target;
   const teamCol=checkbox.dataset?.teamColumn;
   if(teamCol){
    if(checkbox.checked)hiddenColumns[state.section]?.delete(teamCol);
    else hiddenColumns[state.section]?.add(teamCol);
    return;
   }
   if(!checkbox.matches?.('[data-library-select]'))return;
   const id=checkbox.dataset.librarySelect;
   if(id==='all'){
    selectedFiles.clear();
    if(checkbox.checked)visibleFiles.forEach(file=>selectedFiles.add(file.id));
   }else if(checkbox.checked)selectedFiles.add(id);
   else selectedFiles.delete(id);
   render();
   const table=teamSpaces.includes(state.section)?teamView:quickTable;
   table.querySelector(`[data-library-select="${CSS.escape(id)}"]`)?.focus({preventScroll:true});
  });
  function folderTrail(folderId){
   const trail=[],seen=new Set();
   let id=folderId;
   while(id&&!seen.has(id)){
    seen.add(id);
    const folder=items.find(item=>item.id===id&&item.kind==='folder'&&!item.deleted);
    if(!folder)break;
    trail.unshift(folder);
    id=folder.parentId||null;
   }
   return trail;
  }
  function teamFiles(){
   return filterItems(items.filter(file=>(file.parentId||null)===(state.folderId||null)&&file.section===state.section),'edited',state.query,teamSort?.key??'updated',teamSort?.ascending);
  }
  function paginate(list){
   const totalPages=Math.max(1,Math.ceil(list.length/pageSize));
   currentPage=Math.min(Math.max(1,currentPage),totalPages);
   const start=(currentPage-1)*pageSize;
   return {items:list.slice(start,start+pageSize),total:list.length,page:currentPage,totalPages};
  }
  function renderPagination(total,pageNum,totalPages){
   const pager=page.querySelector('.library-pagination');
   if(!pager)return;
   pager.hidden=total===0;
   if(!total){pager.innerHTML='';return;}
   pager.innerHTML=`<span class="library-pagination-total">共 ${total} 个</span><div class="library-pagination-controls"><button type="button" class="library-page-btn" data-library-page="prev" aria-label="上一页"${pageNum<=1?' disabled':''}><svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M10 3.5 5.5 8 10 12.5" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg></button><span class="library-pagination-status" aria-live="polite">${pageNum} / ${totalPages}</span><button type="button" class="library-page-btn" data-library-page="next" aria-label="下一页"${pageNum>=totalPages?' disabled':''}><svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M6 3.5 10.5 8 6 12.5" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg></button></div>`;
  }
  function teamFileMarkup(){
   const files=teamFiles();
   const paged=paginate(files);
   prepareSelection(paged.items);
   renderPagination(paged.total,paged.page,paged.totalPages);
   if(!files.length)return '<p class="library-empty">没有找到资料</p>';
   const rows=paged.items.map(file=>{
    const id=escape(file.id),name=escape(file.name);
    return `<tr><td>${selectionCheckbox(file)}${itemButton(file)}</td>
     <td class="library-author">${escape(file.author||'我')}</td><td class="library-updated">${file.updated?visitFormat.format(file.updated):'—'}</td><td class="library-size">${file.kind==='folder'?'—':formatSize(file.size)}</td>
     <td><button type="button" class="library-more" data-library-more="${id}" aria-label="${name}的更多操作" aria-controls="libraryFileMenu" aria-haspopup="menu" aria-expanded="false">${icon('d8037.svg')}</button></td></tr>`;
   }).join('');
   return `<table class="team-files"><thead><tr><th scope="col">${selectionCheckbox()}名称</th><th scope="col" class="library-author">更新人</th>${sortHeader('updated','修改时间')}${sortHeader('size','大小')}<th scope="col" aria-label="操作"></th></tr></thead><tbody>${rows}</tbody></table>`;
  }
  function knowledgeMarkup(snapshot,status=''){
   const query=state.query.trim().toLowerCase();
   const matchesQuery=topic=>!query||[topic.title,topic.group,topic.summary,...topic.paragraphs.map(p=>p.text)].join(' ').toLowerCase().includes(query);
   const matches=snapshot.topics.map(topic=>{
    const children=topic.children||[];
    return {...topic,id:topic.id??topic.sources[0]?.id,children:matchesQuery(topic)?children:children.filter(matchesQuery)};
   }).filter(topic=>matchesQuery(topic)||topic.children.length);
   if(!matches.length)return '<p class="library-empty">暂无匹配的知识主题</p>';
   const blocks=[],grouped=new Map(),standalone=[];
   for(const root of matches){
    if(!root.group){standalone.push(root);continue;}
    if(!grouped.has(root.group)){
     const block={group:root.group,items:[]};
     grouped.set(root.group,block);
     blocks.push(block);
    }
    grouped.get(root.group).items.push(root);
   }
   if(standalone.length)blocks.push({group:null,items:standalone});
   // Only leaf topics open in the reader. Nodes with children just expand or collapse.
   const leaves=blocks.flatMap(block=>block.items).flatMap(root=>root.children.length?root.children:[root]);
   const topic=leaves.find(item=>item.id===topicId)||leaves[0];
   function topicButton(item){
    return `<button type="button" class="wiki-topic-btn" data-topic="${escape(item.id)}" aria-current="${item.id===topic.id?'page':'false'}" title="${escape(item.title)}">${wikiFileIcon}${scrollLabel(item.title)}</button>`;
   }
   function renderRootRow(root){
    if(!root.children.length)return `<li>${topicButton(root)}</li>`;
    const topicKey=state.section+':'+root.id;
    const topicCollapsed=!query&&collapsedWikiTopics.has(topicKey);
    const children=root.children.map(child=>`<li>${topicButton(child)}</li>`).join('');
    const row=`<button type="button" class="wiki-topic-toggle-row" data-wiki-toggle="${escape(root.id)}" aria-expanded="${!topicCollapsed}" title="${escape(root.title)}">${wikiChevronIcon}${scrollLabel(root.title)}</button>`;
    return `<li>${row}<ul class="wiki-subtopics" aria-label="${escape(root.title)}的子主题"${topicCollapsed?' hidden':''}>${children}</ul></li>`;
   }
   const directory=blocks.map(block=>{
    const rows=block.items.map(renderRootRow).join('');
    if(!block.group)return `<section class="wiki-topic-card wiki-topic-standalone"><ul>${rows}</ul></section>`;
    const groupKey=state.section+':'+block.group;
    const groupCollapsed=!query&&collapsedWikiGroups.has(groupKey);
    return `<section class="wiki-topic-card"><h4><button type="button" class="wiki-group-toggle" data-wiki-group="${escape(block.group)}" aria-expanded="${!groupCollapsed}" title="${escape(block.group)}">${wikiChevronIcon}${scrollLabel(block.group)}</button></h4><ul${groupCollapsed?' hidden':''}>${rows}</ul></section>`;
   }).join('');
   const sourceKey=state.section+':'+topic.id;
   const hasMoreSources=topic.sources.length>5;
   const sourcesExpanded=!hasMoreSources||expandedWikiSources.has(sourceKey);
   const visibleSources=sourcesExpanded?topic.sources:topic.sources.slice(0,5);
   const sourceToggle=hasMoreSources?`<button type="button" class="wiki-sources-toggle" data-wiki-sources="${escape(topic.id)}" aria-expanded="${sourcesExpanded}"><span>${sourcesExpanded?'收起':'展开'}</span>${wikiChevronIcon}</button>`:'';
   return `<div class="team-wiki">
    <aside aria-label="主题目录"><div class="wiki-directory">${directory}</div>${status?`<small class="wiki-updated">${status}</small>`:''}</aside>
    <article tabindex="0" aria-label="${escape(topic.title)}"><h2>${escape(topic.title)}</h2>
    ${topic.summary?`<p>${escape(topic.summary)}</p>`:''}<section>${topic.paragraphs.map(p=>`<h3>${escape(p.heading)}</h3><p>${escape(p.text)}</p>`).join('')}</section>
    <footer><h3>来源资料（${topic.sources.length}）</h3>${visibleSources.map(source=>`<button data-source="${escape(source.id)}">${fileIcon(source)}<span>${escape(source.name)}</span></button>`).join('')}${sourceToggle}</footer></article></div>`;
  }
  const labelObserver=typeof ResizeObserver==='function'?new ResizeObserver(entries=>{
   for(const {target} of entries){
    const label=target.closest('.library-scroll-label');
    const overflow=label.firstElementChild.offsetWidth-label.clientWidth;
    label.classList.toggle('is-clipped',overflow>1);
    if(overflow>1){
     label.style.setProperty('--label-offset',-(overflow+12)+'px');
     label.style.setProperty('--label-duration',Math.max(1,(overflow+12)/40)+'s');
    }
   }
  }):null;
  function observeScrollLabels(container){
   if(labelObserver)container.querySelectorAll('.library-scroll-label, .library-scroll-label>span').forEach(el=>labelObserver.observe(el));
  }
  const crumbChevronSvg='<svg class="library-crumb-sep" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M8.13629 3.13642C8.42919 2.84352 8.90395 2.84353 9.19684 3.13642L17.5298 11.4694C17.6704 11.61 17.7495 11.8009 17.7496 11.9997C17.7496 12.1986 17.6705 12.3893 17.5298 12.53L9.19684 20.864C8.904 21.1566 8.42914 21.1566 8.13629 20.864C7.84347 20.5711 7.8436 20.0963 8.13629 19.8034L15.939 11.9997L8.13629 4.19696C7.8434 3.90407 7.8434 3.42931 8.13629 3.13642Z" fill="currentColor" stroke="none"/></svg>';
  function breadcrumbMarkup(){
   const trail=state.folderId?folderTrail(state.folderId):[];
   if(!trail.length)return '';
   const rootLabel=sections[state.section];
   const parts=[`<button type="button" class="library-crumb" data-library-folder="">${escape(rootLabel)}</button>`];
   trail.forEach((folder,i)=>{
    parts.push(crumbChevronSvg);
    if(i<trail.length-1)parts.push(`<button type="button" class="library-crumb" data-library-folder="${escape(folder.id)}">${escape(folder.name)}</button>`);
    else parts.push(`<span class="library-crumb-current" aria-current="location">${escape(folder.name)}</span>`);
   });
   return parts.join('');
  }
  function renderTeam(focusId){
   const snapshot=wiki[state.section],reading=teamTab==='wiki';
   const status=reading?`${pending.has(state.section)?'更新中 · ':''}上次更新 ${visitFormat.format(snapshot.time)}`:'';
   if(reading)renderPagination(0,1,1);
   const content=reading?knowledgeMarkup(snapshot,status):teamFileMarkup();
   const statusInMenu=reading&&content.includes('class="team-wiki"');
   const editableSpace=!viewOnlySpace(state.section);
   const wecomAlertMarkup=reading?'':wecomAlertBanner(editableSpace);
   const crumbMarkup=reading?'':breadcrumbMarkup();
   const keepColsOpen=!reading&&Boolean(teamView.querySelector?.('.team-columns')?.open);
   const teamActionsMarkup=`<div class="team-view-actions"><div class="library-batch-actions">${batchMarkup()}</div>${columnPicker(teamColumnOptions,{team:true,hiddenSet:hiddenColumns[state.section],open:keepColsOpen})}</div>`;
   teamView.innerHTML=`<div class="team-view-top"><div class="team-intro"><p>${escape(descriptions[state.section])}</p></div>
    <div class="team-switch"><div class="library-tabs" role="tablist" aria-label="资料库内容"><button role="tab" data-team-tab="files" aria-selected="${!reading}">资料</button><button role="tab" data-team-tab="wiki" aria-selected="${reading}">AI 知识</button></div>
    ${reading?(statusInMenu?'':`<small>${status}</small>`):teamActionsMarkup}</div>
    ${wecomAlertMarkup}${crumbMarkup?`<nav class="library-breadcrumb" data-library-breadcrumb aria-label="文件路径">${crumbMarkup}</nav>`:''}</div>${reading?`<div class="team-wiki-wrap">${content}</div>`:`<div class="team-files-scroll">${content}</div>`}`;
   syncSelectionCheckboxes(focusId);
   if(reading)observeScrollLabels(teamView);
  }
  function wecomAlertBanner(editableSpace=true){
   const hasSelfAutoSync=editableSpace&&items.some(file=>!file.deleted&&file.section===state.section&&file.source==='wecom'&&file.wecomImporter==='self'&&file.wecomAutoSync);
   if(!wecomController?.shouldShowAlert(hasSelfAutoSync))return '';
   return `<div class="ds-inline-banner is-warning library-wecom-alert" role="status"><svg class="ds-inline-banner-icon library-wecom-alert-icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 8v4.5M12 16h.01"/></svg><span class="ds-inline-banner-text library-wecom-alert-text">${escape(wecomController.alertMessage())}，自动更新已暂停</span><div class="ds-inline-banner-actions"><button type="button" class="ds-inline-banner-action library-wecom-alert-fix" data-wecom-fix>去处理</button><button type="button" class="ds-inline-banner-close library-wecom-alert-close" data-wecom-dismiss-alert aria-label="关闭企微授权失效提示" title="本会话不再提示"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 6.5 17.5 17.5m0-11-11 11"/></svg></button></div></div>`;
  }
  function canManageSpace(){
   return state.section==='headquarters';
  }
  const locations=[];
  let locationIndex=-1;
  function trackLocation(){
   const {section,tab,outputStorage,folderId}=state;
   const last=locations[locationIndex];
   if(!last||last.section!==section||last.tab!==tab||last.outputStorage!==outputStorage||last.teamTab!==teamTab||last.topicId!==topicId||(last.folderId||null)!==(folderId||null)){
    locations.splice(locationIndex+1,Infinity,{section,tab,outputStorage,teamTab,topicId,folderId:folderId||null});
    locationIndex++;
   }
   page.querySelector('[data-library-history="back"]').disabled=locationIndex===0;
   page.querySelector('[data-library-history="forward"]').disabled=locationIndex===locations.length-1;
  }
  function render(){
   if(state.folderId){
    const currentFolder=items.find(item=>item.id===state.folderId&&item.kind==='folder'&&!item.deleted);
    if(!currentFolder||(currentFolder.section||'personal')!==state.section||(state.section==='outputs'&&(currentFolder.storage||'local')!==state.outputStorage)){
     state.folderId=null;
    }
   }
   activeFolderId=state.folderId||null;
   const selectionFocus=document.activeElement?.dataset?.librarySelect;
   const context=[state.section,state.tab,state.outputStorage,state.personalSource,state.quickSpace,state.quickSource,state.query,teamTab,state.folderId||''].join('|');
   if(context!==selectionContext){selectedFiles.clear();selectionContext=context;currentPage=1;}
   closeMenu();
   labelObserver?.disconnect();
   hideCloudTooltip();
   trackLocation();
   page.querySelectorAll('[data-library-tab]').forEach(button=>button.setAttribute('aria-selected',String(button.dataset.libraryTab===state.tab)));
   page.querySelector('[data-library-heading]').textContent=sections[state.section];
   const breadcrumb=page.querySelector('[data-library-breadcrumb]');
   if(breadcrumb){
    const markup=teamSpaces.includes(state.section)?'':breadcrumbMarkup();
    breadcrumb.innerHTML=markup;
    breadcrumb.hidden=!markup;
   }
   page.querySelectorAll('[data-library-section]').forEach(button=>{
    if(button.dataset.librarySection===state.section)button.setAttribute('aria-current','page');
    else button.removeAttribute('aria-current');
   });
   page.querySelector('[data-team-manage]').hidden=!canManageSpace();
   page.querySelector('.team-access-tag').hidden=!viewOnlySpace(state.section);
   const quick=state.section==='quick';
   const personal=state.section==='personal';
   const showSource=quick||personal;
   filters.source.setVisible(personal);
   filters.space.setVisible(quick);
   filters.quickSource.setVisible(quick);
   const outputs=state.section==='outputs';
   const showLocation=quick||personal||outputs;
   columns.querySelector('[data-column-option="space"]').hidden=outputs;
   columns.querySelector('[data-column-option="location"]').hidden=!showLocation;
   columns.querySelector('[data-column-option="source"]').hidden=!showSource;
   quickTable.querySelector('th.library-source').hidden=!showSource;
   quickTable.querySelector('th.library-space').hidden=outputs;
   quickTable.querySelector('th.library-location').hidden=!showLocation;
   const inTeam=teamSpaces.includes(state.section);
   const editableTeam=inTeam&&!viewOnlySpace(state.section);
   const showFolderShortcut=outputs||personal||editableTeam;
   page.querySelector('.library-header-actions').hidden=quick;
   page.querySelector('[data-output-folder]').hidden=!showFolderShortcut;
   createPanel.querySelector('[data-create-kind="folder"]').hidden=showFolderShortcut;
   const wecomSpace=editableTeam;
   uploadPanel.querySelector('[data-upload-kind="wecom"]').hidden=!wecomSpace;
   wecomController?.setDemoContext({visible:!page.hidden&&wecomSpace,section:state.section});
   page.querySelector('.quick-switch').hidden=inTeam;
   page.querySelector('.quick-tabs').hidden=!quick;
   page.querySelector('.output-tabs').hidden=!outputs;
   page.querySelectorAll('[data-output-storage]').forEach(button=>button.setAttribute('aria-selected',String(button.dataset.outputStorage===state.outputStorage)));
   if(inTeam)columns.open=false;
   else columns.querySelectorAll('[data-column]').forEach(input=>{
    input.checked=!hiddenColumns[state.section].has(input.dataset.column);
   });
   quickTable.setAttribute('data-section',state.section);
   const showCloudHint=outputs&&state.outputStorage==='local';
   quickTable.setAttribute('data-cloud-outputs',String(showCloudHint));
   page.querySelector('[data-cloud-outputs-banner]').hidden=!showCloudHint;
   page.querySelector('[data-personal-wecom-alert]').innerHTML=personal?wecomAlertBanner():'';
   page.setAttribute('data-team-space',String(inTeam));
   page.querySelector('.nocode-tools').hidden=outputs||viewOnlySpace(state.section);
   teamView.hidden=!inTeam;
   quickTable.hidden=inTeam;
   if(inTeam){
    page.querySelector('.library-empty').hidden=true;
    renderTeam(selectionFocus);
    updateSortHeaders(teamView,teamSort);
    return;
   }
   const scoped=quick
    ? items.filter(file=>file.kind!=='folder'&&(state.quickSpace==='all'||ownerSpace(file)===state.quickSpace))
    : items.filter(file=>(file.parentId||null)===(state.folderId||null)&&(file.section||'personal')===state.section&&(!outputs||(file.storage||'local')===state.outputStorage));
   updateSortHeaders(quickTable,librarySort);
   const source=quick?state.quickSource:personal?state.personalSource:'all';
   const visibleItems=source==='all'?scoped:scoped.filter(file=>fileSource(file)===source);
   const list=filterItems(visibleItems,quick?state.tab:'edited',state.query,librarySort?.key??'visited',librarySort?.ascending);
   const paged=paginate(list);
   prepareSelection(paged.items);
   renderPagination(paged.total,paged.page,paged.totalPages);
   quickTable.querySelector('th:first-child').innerHTML=selectionCheckbox()+'名称';
   const uploadedNames=showCloudHint?new Set(items.filter(item=>!item.deleted&&item.section==='outputs'&&(item.storage||'local')==='cloud'&&!item.parentId).map(item=>item.name)):null;
   body.innerHTML=paged.items.map(file=>{
    const locationCell=showLocation?`<td class="library-location">${conversationLocation(file)}</td>`:'';
    const spaceCell=outputs?'':`<td class="library-space">${sections[ownerSpace(file)]}</td>`;
    const sourceCell=showSource?`<td class="library-source">${file.source==='wecom'?'企业微信':(sourceLabels[fileSource(file)]||'—')}</td>`:'';
    const nameControl=showCloudHint&&file.kind!=='folder'?itemButtonWithCloudStatus(file,uploadedNames.has(file.name)):itemButton(file);
    return `<tr><td>${selectionCheckbox(file)}${nameControl}</td>${spaceCell}${sourceCell}${locationCell}<td class="library-visited">${visitCell(file.visited,file.sampleToday)}</td><td class="library-size">${file.kind==='folder'?'—':formatSize(file.size)}</td>
     <td><div class="library-row-actions">${showCloudHint?cloudUploadButton(file):''}<button type="button" class="library-more" data-library-more="${escape(file.id)}" aria-label="${escape(file.name)}的更多操作" aria-controls="libraryFileMenu" aria-haspopup="menu" aria-expanded="false">${icon('d8037.svg')}</button></div></td></tr>`;
   }).join('');
   syncSelectionCheckboxes(selectionFocus);
   if(showLocation)observeScrollLabels(body);
   const filtered=state.query||source!=='all'||(quick&&state.quickSpace!=='all');
   const empty=page.querySelector('.library-empty');empty.hidden=Boolean(list.length);empty.textContent=filtered?'没有找到匹配的文件':state.folderId?'此文件夹暂无文件':!quick?'暂无文件':({viewed:'暂无最近浏览的文件',favorites:'暂无收藏的文件'}[state.tab]);
  }
  function focusFileActions(file){
   const table=teamSpaces.includes(state.section)?teamView:quickTable;
   const buttons=Array.from(table.querySelectorAll('[data-library-more]'));
   const target=buttons.find(button=>button.dataset.libraryMore===file.id)||buttons[0]||page.querySelector('[data-library-section][aria-current="page"]');
   target?.focus({preventScroll:true});
  }
  function closeMenu(restoreFocus=false){
   menu.hidden=true;
   if(!menuTrigger)return;
   menuTrigger.setAttribute('aria-expanded','false');
   if(restoreFocus)menuTrigger.focus({preventScroll:true});
   menuTrigger=null;
  }
  function toggleFileMenu(trigger){
   if(menuTrigger===trigger){closeMenu(true);return;}
   const file=items.find(item=>!item.deleted&&item.id===trigger.dataset.libraryMore);
   if(!file)return;
   closeMenu();
   menuTrigger=trigger;
   trigger.setAttribute('aria-expanded','true');
   menu.setAttribute('aria-label',file.name+'的更多操作');
   menu.innerHTML=fileMenuMarkup(file);
   menu.hidden=false;
   const bounds=page.getBoundingClientRect(),anchor=trigger.getBoundingClientRect();
   const width=menu.offsetWidth,height=menu.offsetHeight;
   const below=anchor.bottom-bounds.top+4;
   const top=below+height<=bounds.height-8?below:anchor.top-bounds.top-height-4;
   menu.style.left=Math.max(8,Math.min(anchor.right-bounds.left-width,bounds.width-width-8))+'px';
   menu.style.top=Math.max(8,top)+'px';
   menu.querySelector('button').focus({preventScroll:true});
  }
  menu.addEventListener('keydown',event=>{
   if(event.key==='Tab'){closeMenu(true);return;}
   if(event.key==='Escape'){
    event.preventDefault();event.stopPropagation();closeMenu(true);return;
   }
   if(!['Home','End','ArrowUp','ArrowDown'].includes(event.key))return;
   const rows=Array.from(menu.querySelectorAll('[role="menuitem"]'));
   let index=rows.indexOf(event.target);
   if(event.key==='Home')index=0;
   else if(event.key==='End')index=rows.length-1;
   else index=(index+(event.key==='ArrowUp'?-1:1)+rows.length)%rows.length;
   event.preventDefault();rows[index].focus();
  });
  function open(){onOpen();page.hidden=false;host.classList.add('library-view');document.querySelectorAll('.sidebar-rail [aria-current]').forEach(el=>el.removeAttribute('aria-current'));nav.setAttribute('aria-current','page');render();}
  function close(){wecomController?.closeDialog(false);wecomController?.setDemoContext({visible:false});uploadDemo?.closePicker();showCreatePanel(false);if(createDialog.open)createDialog.close();closePreview();showUploadPanel(false);Object.values(filters).forEach(filter=>filter.close());closeAllColumns();closeSearch();page.hidden=true;host.classList.remove('library-view');nav.removeAttribute('aria-current');closeMenu();}
  nav.addEventListener('click',event=>{event.preventDefault();open()});
  let matches=[],selected=0;
  function selectResult(index){
   results.children[selected]?.setAttribute('aria-selected','false');
   selected=index;
   const row=results.children[index];
   if(row){
    row.setAttribute('aria-selected','true');
    search.setAttribute('aria-activedescendant',row.id);
    row.scrollIntoView({block:'nearest'});
   }else search.removeAttribute('aria-activedescendant');
  }
  function renderSearch(){
   const query=search.value.trim();
   const scoped=items.filter(file=>(state.section==='quick'||(file.section||'personal')===state.section)&&
    (state.section!=='outputs'||(file.storage||'local')===state.outputStorage));
   matches=filterItems(scoped,query?'edited':'viewed',query,'visited');
   searchPanel.querySelector('.library-search-caption').textContent=query?'搜索结果':'最近浏览';
   results.innerHTML=matches.map((file,i)=>`<div role="option" aria-selected="false" id="library-search-result-${i}" data-result-index="${i}">${fileIcon(file)}<div><strong>${escape(file.name)}</strong><small>${escape(sections[file.section]||sections.personal)}</small></div></div>`).join('')||
    `<p>${query?'没有找到匹配的资料':'暂无最近浏览的资料'}</p>`;
   results.scrollTop=0;
   selectResult(matches.length?0:-1);
  }
  function openResult(index){
   const file=matches[index];
   if(!file)return;
   closeSearch();
   openFile(file);
   previewOrigin='[data-library-search]';
  }
  search.addEventListener('input',renderSearch);
  search.addEventListener('keydown',event=>{
   if(event.isComposing||!matches.length)return;
   if(event.key==='Enter'){event.preventDefault();openResult(selected);}
   if(event.key==='ArrowDown'||event.key==='ArrowUp'){
    event.preventDefault();
    selectResult((selected+(event.key==='ArrowDown'?1:-1)+matches.length)%matches.length);
   }
  });
  results.addEventListener('click',event=>{
   const row=event.target.closest('[data-result-index]');
   if(row)openResult(Number(row.dataset.resultIndex));
  });
  searchPanel.addEventListener('cancel',event=>{event.preventDefault();closeSearch(true)});
  searchPanel.addEventListener('click',event=>{
   if(event.target!==searchPanel)return;
   const r=searchPanel.getBoundingClientRect();
   if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)closeSearch(true);
  });
  page.querySelector('.library-scroll').addEventListener('scroll',()=>{closeMenu();hideCloudTooltip();});
  page.addEventListener('keydown',event=>{
   if(event.key==='Escape'&&!cloudTooltip.hidden){hideCloudTooltip();return;}
   if(event.key==='Escape'&&!createPanel.hidden){showCreatePanel(false);createTrigger.focus();return;}
   if(event.key==='Escape'&&uploadTrigger.getAttribute?.('aria-expanded')==='true'){showUploadPanel(false);uploadTrigger.focus();return;}
   if(event.key==='Escape'&&!editor.hidden&&editor.contains(event.target)){closePreview(true);return;}
   const openCols=openColumnsControl();
   if(event.key==='Escape'&&openCols){openCols.open=false;openCols.querySelector('summary')?.focus();return;}
   if(event.key==='Escape'&&selectedFiles.size){selectedFiles.clear();render();quickTable.querySelector('[data-library-select="all"]')?.focus();return;}
   if(event.key==='Escape'){closeMenu();closeSearch(true);}
  });
  document.addEventListener('click',event=>{
   if(menuTrigger&&!menu.contains(event.target)&&!menuTrigger.contains(event.target))closeMenu();
   if(!createPanel.hidden&&!event.target.closest('.library-create'))showCreatePanel(false);
   if(!uploadPanel.hidden&&!event.target.closest('.library-upload'))showUploadPanel(false);
   const openCols=openColumnsControl();
   if(openCols&&!openCols.contains?.(event.target))openCols.open=false;
   if(searchTrigger&&!searchPanel.contains(event.target)&&!searchTrigger.contains(event.target))closeSearch();
  });
  function nameDialog(title,value,submit){rename.innerHTML=`<form><h2>${title}</h2><input name="name" aria-label="文件名称" value="${escape(value)}" maxlength="120" required><div><button type="button" data-library-cancel>取消</button><button type="submit">保存</button></div></form>`;rename.querySelector('[data-library-cancel]').onclick=()=>rename.close();rename.querySelector('form').onsubmit=event=>{event.preventDefault();const name=event.currentTarget.elements.name.value.trim();if(!name)return;submit(name);save();render();rename.close()};rename.showModal();}
  function openFile(file,readOnly=false){
   if(file.kind==='folder'){
    file.sampleToday=false;file.sampleVisit=false;file.visited=Date.now();save();
    closePreview();closeSearch();closeMenu();
    const targetSection=file.section||'personal';
    state.section=targetSection;
    if(targetSection==='outputs')state.outputStorage=file.storage||'local';
    if(teamSpaces.includes(targetSection))teamTab='files';
    state.folderId=file.id;
    state.query='';search.value='';
    render();
    return;
   }
   if(!editor.contains(document.activeElement))previewOrigin=`[data-${readOnly?'source':'library-open'}="${CSS.escape(file.id)}"]`;
   file.sampleToday=false;file.sampleVisit=false;file.visited=Date.now();save();
   const folder=file.kind==='folder';
   activeFolderId=folder?file.id:null;
   const isWecom=file.source==='wecom';
   const office=file.kind==='docx'||file.kind==='xlsx';
   const html=!folder&&/\.html?$/i.test(file.name),pdf=!folder&&/\.pdf$/i.test(file.name),editable=!isWecom&&!folder&&!office&&!readOnly&&!viewOnlySpace(file.section)&&!html&&!pdf;
   const wecomReadOnlyTag=isWecom?'<span class="workspace-tab-readonly-tag">仅查看</span>':'';
   const wecomHeaderAction=isWecom?`<button type="button" class="library-wecom-preview-origin" data-wecom-origin="${escape(file.id)}"><span>打开原文档</span><span aria-hidden="true">↗</span></button>`:'';
   const folderUploadAction=folder&&teamSpaces.includes(file.section)&&!viewOnlySpace(file.section)&&wecomController?`<button type="button" class="library-wecom-preview-origin" data-wecom-folder-import="${escape(file.id)}"><span>导入企微文档至此目录</span></button>`:'';
   const header=`<header class="tool-file-preview-head"><div class="workspace-tabs" role="tablist" aria-label="文件页签"><div class="workspace-tab active" role="tab" tabindex="0" id="libraryPreviewTab" aria-controls="libraryPreviewPanel" aria-labelledby="libraryPreviewTitle" aria-selected="true" title="${escape(file.name)}">${fileIcon(file)}<span class="workspace-tab-title" id="libraryPreviewTitle">${escape(file.name)}</span>${wecomReadOnlyTag}<button type="button" class="workspace-tab-close" data-library-close aria-label="关闭 ${escape(file.name)}" title="关闭"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 6.5 17.5 17.5m0-11-11 11"/></svg></button></div></div>${wecomHeaderAction}${folderUploadAction}${editable?'<button type="button" class="file-mode-toggle" data-library-edit>编辑</button><button type="button" class="file-edit-save" data-library-save hidden>保存</button><button type="button" class="file-edit-discard" data-library-discard hidden>取消</button>':''}</header>`;
   editor.innerHTML=header+(folder?`<div class="library-folder-contents">${items.filter(child=>child.parentId===file.id&&!child.deleted).map(itemButton).join('')||'暂无文件'}</div>`:html?'<iframe title="网页文件预览" sandbox></iframe>':(pdf||office)?`<div class="library-pdf-info"><p>${office?createTypes[file.kind].label:'PDF 文档'}</p><button type="button" data-library-download>下载文件</button></div>`:'<div class="tool-file-preview-body word-canvas"><div class="library-document-sheet" data-library-document></div></div>');
   const panel=editor.lastElementChild;
   panel.id='libraryPreviewPanel';
   panel.setAttribute('role','tabpanel');
   panel.setAttribute('aria-labelledby','libraryPreviewTab');
   const closeButton=editor.querySelector('[data-library-close]');
   closeButton.onclick=()=>closePreview(true);
   editor.hidden=false;
   render();
   closeButton.focus();
   if(folder)return;
   if(html)editor.querySelector('iframe').srcdoc=file.content;
   if(!html&&!pdf&&!office){
    const documentBody=editor.querySelector('[data-library-document]');
    function displayDocument(editing){
     if(editable){
      editor.querySelector('[data-library-edit]').hidden=editing;
      editor.querySelector('[data-library-save]').hidden=!editing;
      editor.querySelector('[data-library-discard]').hidden=!editing;
     }
     if(editing){
      documentBody.innerHTML='<textarea class="source-editor" aria-label="文档内容" spellcheck="false"></textarea>';
      const input=documentBody.querySelector('textarea');
      input.value=file.content;input.focus();
     }else{
      documentBody.innerHTML=(/\.md$/i.test(file.name)||isWecom)?`<article class="md">${renderMarkdown(file.content)}</article>`:`<pre class="library-plain-text">${escape(file.content)}</pre>`;
     }
    }
    displayDocument(false);
    if(editable){
     editor.querySelector('[data-library-edit]').onclick=()=>displayDocument(true);
     editor.querySelector('[data-library-discard]').onclick=()=>displayDocument(false);
     editor.querySelector('[data-library-save]').onclick=()=>{
      file.content=documentBody.querySelector('textarea').value;
      file.size=new TextEncoder().encode(file.content).length;
      file.updated=Date.now();file.author='我';save();render();displayDocument(false);feedback('已保存');
     };
    }
   }
   if(pdf&&/^data:application\/pdf;base64,/i.test(file.data||'')){
    const preview=document.createElement('iframe');preview.title=file.name;preview.src=file.data;
    editor.querySelector('.library-pdf-info').prepend(preview);
   }
   if(pdf&&file.id==='team-service'){editor.querySelector('.library-pdf-info p').textContent=file.content.replace(/^## /,'');}
   if(pdf||office){const download=editor.querySelector('[data-library-download]');download.disabled=!file.data;download.onclick=()=>downloadFile(file);}

  }
  function downloadFile(file){if(/\.pdf$/i.test(file.name)&&!file.data){feedback('此示例文件尚未上传原件');return;}const url=file.data||URL.createObjectURL(new Blob([file.content],{type:/\.html?$/i.test(file.name)?'text/html':'text/plain;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download=file.name;a.click();if(!file.data)URL.revokeObjectURL(url);}
  page.addEventListener('click',event=>{
   const wecomOriginBtn=event.target.closest('[data-wecom-origin]');
   if(wecomOriginBtn){
    const file=items.find(item=>!item.deleted&&item.id===wecomOriginBtn.dataset.wecomOrigin);
    openWeComOrigin(file);
    return;
   }
   const wecomFolderImportBtn=event.target.closest('[data-wecom-folder-import]');
   if(wecomFolderImportBtn){
    const folder=items.find(item=>!item.deleted&&item.id===wecomFolderImportBtn.dataset.wecomFolderImport);
    if(folder)wecomController?.openDialog({section:folder.section,folderId:folder.id,trigger:wecomFolderImportBtn});
    return;
   }
   const wecomFixBtn=event.target.closest('[data-wecom-fix]');
   if(wecomFixBtn){
    wecomController?.openDialog({section:state.section,trigger:wecomFixBtn});
    return;
   }
   if(event.target.closest('[data-wecom-dismiss-alert]')){
    wecomController?.dismissAlertForSession();
    return;
   }
   const batch=event.target.closest('[data-library-batch]');
   if(batch){
    if(batch.disabled)return;
    const action=batch.dataset.libraryBatch;
    const files=visibleFiles.filter(file=>selectedFiles.has(file.id));
    if(action==='clear'){selectedFiles.clear();render();return;}
    if(!files.length)return;
    if(action==='download'){
     const downloads=new Map(files.flatMap(fileSubtree).filter(file=>!file.deleted&&file.kind!=='folder').map(file=>[file.id,file]));
     if(!downloads.size){feedback('所选文件夹中暂无可下载的文件');return;}
     downloads.forEach(downloadFile);return;
    }
    if(files.some(file=>viewOnlySpace(file.section)))return;
    if(action==='move'){chooseMoveDestination(files);return;}
    if(action==='remove'){
     createDialog.removeAttribute('data-mode');
     createDialog.innerHTML=`<form><h2 id="libraryCreateTitle">删除所选资料？</h2><p>将所选的 ${files.length} 项资料移至回收站，文件夹内的资料也会一起移入。</p><p class="library-move-error" role="alert"></p><div><button type="button" data-dismiss>取消</button><button type="submit" class="catpaw-primary-regular">删除</button></div></form>`;
     createDialog.querySelector('[data-dismiss]').onclick=()=>createDialog.close();
     const form=createDialog.querySelector('form');
     form.onsubmit=event=>{
      event.preventDefault();
      const removed=new Set(files.flatMap(fileSubtree).filter(file=>!file.deleted).map(file=>file.id));
      const next=items.map(file=>removed.has(file.id)?{...file,deleted:true}:file);
      try{localStorage.setItem('catpaw-library-files',JSON.stringify(next));}
      catch(_){form.querySelector('.library-move-error').textContent='未能保存，请重试。';return;}
      items=next;selectedFiles.clear();createDialog.close();syncKnowledge();render();
      feedback('已移至回收站',()=>{
       const restored=items.map(file=>removed.has(file.id)?{...file,deleted:false}:file);
       try{localStorage.setItem('catpaw-library-files',JSON.stringify(restored));}
       catch(_){feedback('未能恢复，请重试。');return;}
       items=restored;syncKnowledge();render();
      });
     };
     createDialog.showModal();
     createDialog.querySelector('[data-dismiss]').focus();
    }
    return;
   }
   const crumbBtn=event.target.closest('[data-library-folder]');
   if(crumbBtn){
    state.folderId=crumbBtn.dataset.libraryFolder||null;
    state.query='';search.value='';
    closeMenu();render();return;
   }
   const pageBtn=event.target.closest('[data-library-page]');
   if(pageBtn){
    if(pageBtn.disabled)return;
    currentPage+=pageBtn.dataset.libraryPage==='next'?1:-1;
    selectedFiles.clear();
    render();
    (teamSpaces.includes(state.section)?teamView.querySelector('.team-files-scroll'):page.querySelector('.library-table-scroll'))?.scrollTo?.({top:0});
    return;
   }
   const option=event.target.closest('[data-filter-option]');
   if(option){filters[option.dataset.filterKey].select(option.dataset.filterOption);return;}
   const trigger=event.target.closest('[data-library-search]');
   if(trigger){
    if(searchTrigger){closeSearch(true);return;}
    closeMenu();
    searchTrigger=trigger;
    searchPanel.showModal();
    renderSearch();
    trigger.setAttribute('aria-expanded','true');
    search.focus();
    return;
   }
   const control=event.target.closest('.library-team-view button');
   if(control){
    const data=control.dataset;
    if(data.teamTab){teamTab=data.teamTab;if(teamTab==='wiki')state.folderId=null;topicId=null;state.query='';search.value='';render();return;}
    if(data.wikiGroup!==undefined){
     const aside=teamView.querySelector('.team-wiki .wiki-directory');
     const listScroll=aside?.scrollTop??0;
     const key=state.section+':'+data.wikiGroup;
     if(collapsedWikiGroups.has(key))collapsedWikiGroups.delete(key);else collapsedWikiGroups.add(key);
     render();
     const nextAside=teamView.querySelector('.team-wiki .wiki-directory');
     if(nextAside)nextAside.scrollTop=listScroll;
     teamView.querySelector(`[data-wiki-group="${CSS.escape(data.wikiGroup)}"]`)?.focus({preventScroll:true});
     return;
    }
    if(data.wikiToggle!==undefined){
     const aside=teamView.querySelector('.team-wiki .wiki-directory');
     const listScroll=aside?.scrollTop??0;
     const key=state.section+':'+data.wikiToggle;
     if(collapsedWikiTopics.has(key))collapsedWikiTopics.delete(key);else collapsedWikiTopics.add(key);
     render();
     const nextAside=teamView.querySelector('.team-wiki .wiki-directory');
     if(nextAside)nextAside.scrollTop=listScroll;
     teamView.querySelector(`[data-wiki-toggle="${CSS.escape(data.wikiToggle)}"]`)?.focus({preventScroll:true});
     return;
    }
    if(data.topic!==undefined){
     const listScroll=teamView.querySelector('.team-wiki .wiki-directory').scrollTop;
     topicId=data.topic;render();
     teamView.querySelector('.team-wiki .wiki-directory').scrollTop=listScroll;
     teamView.querySelector('[data-topic][aria-current="page"]')?.focus({preventScroll:true});
     return;
    }
    if(data.wikiSources!==undefined){
     const aside=teamView.querySelector('.team-wiki .wiki-directory');
     const article=teamView.querySelector('.team-wiki>article');
     const listScroll=aside?.scrollTop??0,articleScroll=article?.scrollTop??0;
     const key=state.section+':'+data.wikiSources;
     if(expandedWikiSources.has(key))expandedWikiSources.delete(key);else expandedWikiSources.add(key);
     render();
     const nextAside=teamView.querySelector('.team-wiki .wiki-directory');
     const nextArticle=teamView.querySelector('.team-wiki>article');
     if(nextAside)nextAside.scrollTop=listScroll;
     if(nextArticle)nextArticle.scrollTop=articleScroll;
     teamView.querySelector(`[data-wiki-sources="${CSS.escape(data.wikiSources)}"]`)?.focus({preventScroll:true});
     return;
    }
    if(data.source){const file=items.find(item=>item.id===data.source&&!item.deleted);
     if(file)openFile(file,true);else feedback('来源资料已删除，无法访问');return;}
   }
   const historyControl=event.target.closest('[data-library-history]');
   if(historyControl){
    const next=locationIndex+(historyControl.dataset.libraryHistory==='back'?-1:1);
    const location=locations[next];
    if(!location)return;
    closePreview();closeSearch();closeMenu();
    locationIndex=next;
    state.section=location.section;state.tab=location.tab;state.outputStorage=location.outputStorage;teamTab=location.teamTab;topicId=location.topicId;state.folderId=location.folderId||null;
    state.query='';search.value='';
    render();return;
   }
   const sidebarButtonClicked=event.target.closest('[data-library-sidebar]');
   if(sidebarButtonClicked){
    const collapsed=sidebarButtonClicked.dataset.librarySidebar==='collapse';
    const sidebar=page.querySelector('#librarySidebar');
    sidebar.inert=collapsed;
    page.setAttribute('data-sidebar-collapsed',String(collapsed));
    if(collapsed)cancelSidebarTextMotion();
    else revealSidebarText(sidebar,'.sidebar-panel-title,.library-nav-row > span');
    const expand=page.querySelector('[data-library-sidebar="expand"]');
    closeSearch();
    page.querySelector('.library-collapsed-head').hidden=!collapsed;
    expand.hidden=!collapsed;
    closeMenu();
    (collapsed?expand:page.querySelector('[data-library-sidebar="collapse"]')).focus({preventScroll:true});
    return;
   }
   const section=event.target.closest('[data-library-section]');
   if(section){closePreview();teamTab='files';topicId=null;teamSort=null;state.folderId=null;state.query='';search.value='';state.section=section.dataset.librarySection;closeMenu();render();return;}
   const sort=event.target.closest('[data-library-sort]');
   if(sort){
    const inTeam=teamSpaces.includes(state.section);
    const key=sort.dataset.librarySort;
    if(inTeam)teamSort=nextSort(teamSort,key);
    else librarySort=nextSort(librarySort,key);
    closeMenu();render();
    if(inTeam)teamView.querySelector(`[data-library-sort="${key}"]`)?.focus({preventScroll:true});
    return;
   }
   const storageTab=event.target.closest('[data-output-storage]');
   if(storageTab){state.outputStorage=storageTab.dataset.outputStorage;state.folderId=null;closeMenu();closePreview();render();return;}
   const tab=event.target.closest('[data-library-tab]');if(tab){state.tab=tab.dataset.libraryTab;closeMenu();render();return;}
   const cloudUpload=event.target.closest('[data-library-cloud-upload]');
   if(cloudUpload){
    hideCloudTooltip();
    const file=items.find(item=>!item.deleted&&item.id===cloudUpload.dataset.libraryCloudUpload);
    if(!file)return;
    ensureUploadDemo().uploadFiles([file],{
     opener:cloudUpload,
     commit:commitCloudOutputUpload,
     viewFiles(entries){
      state.section='outputs';state.outputStorage='cloud';state.query='';search.value='';
      closeMenu();closePreview();render();
      quickTable.querySelector(`[data-library-open="${entries[0].id}"]`)?.focus();
     }
    });
    return;
   }
   const more=event.target.closest('[data-library-more]');
   if(more){toggleFileMenu(more);return;}
   const action=event.target.closest('[data-library-action]');
   if(action){
    const file=items.find(item=>!item.deleted&&item.id===menuTrigger?.dataset.libraryMore);
    const key=action.dataset.libraryAction;
    const savedTrigger=menuTrigger;
    closeMenu(true);
    if(!file||!fileMenuGroups(file).flat().includes(key))return;
    switch(key){
     case 'wecomSyncNow':{
      if(file.wecomSyncing)break;
      if(wecomController&&!wecomController.isAuthorized()){
       wecomController.openDialog({section:file.section,trigger:savedTrigger,intent:{type:'sync',file,callback:()=>runWeComManualSync(file)}});
      }else runWeComManualSync(file);
      break;
     }
     case 'wecomToggleAuto':{
      if(file.wecomSyncing)break;
      if(file.wecomAutoSync){
       file.wecomAutoSync=false;
       save();render();focusFileActions(file);
       feedback('已关闭自动更新');
      }else if(wecomController&&!wecomController.isAuthorized()){
       wecomController.openDialog({
        section:file.section,
        trigger:savedTrigger,
        intent:{
         type:'enableAuto',
         file,
         callback:()=>{
          file.wecomAutoSync=true;
          save();render();focusFileActions(file);
          feedback('已恢复企微授权并开启每日自动更新');
         }
        }
       });
      }else{
       file.wecomAutoSync=true;
       save();render();focusFileActions(file);
       feedback('已开启自动更新，将纳入每日定时轮询');
      }
      break;
     }
     case 'task':onAddToTask(file);break;
     case 'rename':nameDialog('重命名',file.name,name=>{file.name=name;file.author='我';file.updated=Date.now()});break;
     case 'share':shareWithFriend(file);break;
     case 'move':chooseMoveDestination(file);break;
     case 'favorite':file.favorite=!file.favorite;save();render();focusFileActions(file);break;
     case 'download':downloadFile(file);break;
     case 'remove':{
      const removed=fileSubtree(file).filter(item=>!item.deleted);
      removed.forEach(item=>{item.deleted=true;});
      save();render();focusFileActions(file);
      feedback('已移至回收站',()=>{
       removed.forEach(item=>{item.deleted=false;});
       save();render();focusFileActions(file);
      });
      break;
     }
    }
    return;
   }
   closeMenu();
   const conversationButton=event.target.closest('[data-library-conversation]');
   if(conversationButton){
    const file=items.find(item=>item.id===conversationButton.dataset.libraryConversation);
    if(file?.conversationTitle&&!file.deleted)onOpenConversation(file);
    return;
   }
   const fileButton=event.target.closest('[data-library-open]');if(fileButton){const file=items.find(x=>x.id===fileButton.dataset.libraryOpen);if(file)openFile(file);return;}
   if(event.target.closest('[data-library-notifications]')){feedback('暂无新通知',null,'info');return;}
   const folderTrigger=event.target.closest('[data-output-folder]');
   if(folderTrigger){startCreation('folder',folderTrigger);return;}
   if(event.target.closest('[data-library-create]')){showUploadPanel(false);showCreatePanel(createPanel.hidden);return;}
   const createChoice=event.target.closest('[data-create-kind]');
   if(createChoice){startCreation(createChoice.dataset.createKind);return;}
   if(event.target.closest('[data-library-upload]')){showUploadPanel(uploadPanel.hidden);return;}
   const choice=event.target.closest('[data-upload-kind]');
   if(choice){
    showUploadPanel(false);uploadTrigger.focus();
    if(choice.dataset.uploadKind==='wecom'){
     wecomController?.openDialog({section:state.section,folderId:activeFolderId,trigger:uploadTrigger});
    }else if(state.section==='headquarters'&&choice.dataset.uploadKind==='file'){
     ensureUploadDemo().open(uploadTrigger);
    }else chooseUpload(choice.dataset.uploadKind==='folder');
   }

  });
  function searchFileLocation(file,byId){
   const section=file.section||'personal';
   if(file.deleted||file.kind==='folder'||(section!=='personal'&&section!=='outputs'))return null;
   const parts=[sections[section]];
   if(section==='outputs')parts.push(file.storage==='cloud'?'云端':'本地');
   const folders=[],seen=new Set([file.id]);
   let parentId=file.parentId;
   while(parentId){
    const folder=byId.get(parentId);
    if(!folder||folder.deleted||folder.kind!=='folder'||(folder.section||'personal')!==section||seen.has(parentId))return null;
    seen.add(parentId);
    folders.push(folder.name);
    parentId=folder.parentId;
   }
   return parts.concat(folders.reverse()).join(' / ');
  }
  function getSearchFiles(){
   const byId=new Map(items.map(file=>[file.id,file]));
   return items.flatMap(file=>{
    const location=searchFileLocation(file,byId);
    return location?[{id:file.id,name:file.name,kind:file.kind,visited:file.visited,location,content:file.content||''}]:[];
   });
  }
  function openSearchFile(id,onReturn){
   const byId=new Map(items.map(file=>[file.id,file]));
   const file=byId.get(id);
   if(!file||!searchFileLocation(file,byId))return false;
   returnToSearch=onReturn;
   searchFilePreview.appendChild(editor);
   searchFilePreview.showModal();
   openFile(file);
   return true;
  }
  syncKnowledge();
  return {open,close,getSearchFiles,openSearchFile};
 }
 root.CatPawLibraryPage={create,filterItems,initial};
})(typeof globalThis!=='undefined'?globalThis:this);
