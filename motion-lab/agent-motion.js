const ns='http://www.w3.org/2000/svg', animations=[];let paused=matchMedia('(prefers-reduced-motion: reduce)').matches;
const isEn=()=>document.documentElement.dataset.labLang==='en';
const copyByLang={
 zh:{
  heading:'指派任务给团队伙伴',
  names:['核对延迟时长','评估影响范围','排查高频异常','复核异常结论'],
  taskDescriptions:[
   '核对到店与出餐时间戳，定位耗时最长的异常环节。',
   '按门店与时段对比受影响订单量，评估履约影响范围。',
   '检索重复出现的异常记录，梳理共性触发原因。',
   '交叉核对已有分析结论，并校验支撑数据明细。'
  ],
  stageActions:[
   ['核对各环节时间戳','对比延迟分布规律','整理延迟分析结论','延迟分析已完成'],
   ['核对门店覆盖范围','对比受影响订单量','复核影响程度','影响评估已完成'],
   ['检索重复异常记录','归类共性触发原因','复核异常规律','高频异常已排查'],
   ['交叉核对已有结论','校验支撑数据明细','整理复核意见','异常结论已复核']
  ],
  captions:['A 持续派发','B 成员卡片 / 当前动作','C 成员胶囊','D 折叠派发（Demo 应用版）'],
  prefix:'指派任务给',
  done:'已完成',
  detailDone:'已完成，延迟分析已就绪',
  detailRunning:'独立执行中，正在分析异常数据',
  expand:'展开全部内容',
  collapse:'收起内容'
 },
 en:{
  heading:'Assign tasks to teammates',
  names:['Check delay duration','Assess impact scope','Investigate recurring issues','Verify exception findings'],
  taskDescriptions:[
   'Verify arrival and prep timestamps to pinpoint the slowest bottleneck.',
   'Compare affected order volume by store and time slot to gauge impact.',
   'Search repeated anomaly records and group common root triggers.',
   'Cross-check existing conclusions and validate the underlying metrics.'
  ],
  stageActions:[
   ['Check step timestamps','Compare delay patterns','Draft delay summary','Delay analysis ready'],
   ['Verify store coverage','Compare affected orders','Review impact level','Impact assessment ready'],
   ['Search repeat anomalies','Group common triggers','Review anomaly patterns','Recurring issues checked'],
   ['Cross-check findings','Validate source metrics','Draft review notes','Findings verified']
  ],
  captions:['A Member list','B Member cards / Live action','C Member capsules','D Collapsible dispatch (Live Demo)'],
  prefix:'Assigned to',
  done:'Done',
  detailDone:'Completed, delay analysis ready',
  detailRunning:'Running independently, analyzing anomalies',
  expand:'Expand full text',
  collapse:'Collapse text'
 }
};
const L=()=>copyByLang[isEn()?'en':'zh'];
let names=L().names;
const agentAssets=['07-success','09','11-purple','15-link'];
const agentAvatar=index=>`<img src="../assets/subagent-soft-geometric/${agentAssets[index]}.svg" alt="" draggable="false">`;
const assignIcon='<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M3.5 7.25004C3.5 4.76474 5.51471 2.75 8 2.75C10.4853 2.75 12.5 4.76474 12.5 7.25004C12.5 9.73533 10.4853 11.7501 8 11.7501C5.51471 11.7501 3.5 9.73533 3.5 7.25004ZM8 4.25C6.34315 4.25 5 5.59316 5 7.25004C5 8.90692 6.34315 10.2501 8 10.2501C9.65685 10.2501 11 8.90692 11 7.25004C11 5.59316 9.65685 4.25 8 4.25Z" fill-rule="evenodd" clip-rule="evenodd"/><path d="M15.6032 15.1157C16.174 14.8836 16.8121 14.75 17.5003 14.75C20.2959 14.75 22.25 16.9434 22.25 19C22.25 19.4142 22.5858 19.75 23 19.75C23.4142 19.75 23.75 19.4142 23.75 19C23.75 16.0566 21.0648 13.25 17.5003 13.25C16.6156 13.25 15.7858 13.4222 15.0382 13.7262C14.6545 13.8822 14.4699 14.3197 14.6259 14.7034C14.7819 15.0872 15.2195 15.2717 15.6032 15.1157Z"/><path d="M1.75 20.5C1.75 17.9835 4.29449 15.25 8.00041 15.25C11.7062 15.25 14.25 17.9834 14.25 20.5C14.25 20.9142 14.5858 21.25 15 21.25C15.4142 21.25 15.75 20.9142 15.75 20.5C15.75 17.0166 12.3892 13.75 8.00041 13.75C3.61176 13.75 0.25 17.0165 0.25 20.5C0.25 20.9142 0.585786 21.25 1 21.25C1.41421 21.25 1.75 20.9142 1.75 20.5Z"/><path d="M17.5 4.75C15.567 4.75 14 6.31701 14 8.25C14 10.183 15.567 11.75 17.5 11.75C19.4329 11.75 20.9999 10.183 20.9999 8.25C20.9999 6.31701 19.4329 4.75 17.5 4.75ZM15.5 8.25C15.5 7.14542 16.3954 6.25 17.5 6.25C18.6045 6.25 19.4999 7.14542 19.4999 8.25C19.4999 9.35458 18.6045 10.25 17.5 10.25C16.3954 10.25 15.5 9.35458 15.5 8.25Z" fill-rule="evenodd" clip-rule="evenodd"/></svg>';
const headingMarkup=`<button type="button" class="heading" aria-expanded="true"><span class="heading-icon" aria-hidden="true">${assignIcon}</span><span class="heading-copy">${L().heading}</span></button>`;

let firstAgentCompleted=false, firstProgress=0, selectedCapsule=0;
const packets=[];
const packetGroups=3;
const dispatchEase=gsap.parseEase('power4.out');
for(const panel of document.querySelectorAll('.panel[data-mode="current"]')){
const demo=panel.querySelector('.demo');demo.innerHTML=headingMarkup+'<div class="rows">'+names.map((n,i)=>`<div class="row" data-agent-index="${i}"><span class="agent-icon" aria-hidden="true">${agentAvatar(i)}</span><span class="agent-row-name">${n}</span><span class="agent-row-tool"></span><span class="agent-row-progress"><span class="agent-row-track" role="progressbar" aria-label="${n}" aria-valuemin="0" aria-valuemax="100"><span class="agent-row-fill"></span></span><span class="agent-row-percent"></span></span></div>`).join('')+'</div>';
}
const cardDemo=document.querySelector('.agent-cards-demo');
const cardShapeAvatars=["<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 160 160\" width=\"160\" height=\"160\" role=\"img\" aria-label=\"四宫格\"><defs><linearGradient id=\"card-subject-0\" gradientUnits=\"userSpaceOnUse\" x1=\"28\" y1=\"28\" x2=\"132\" y2=\"132\"><stop offset=\"0\" stop-color=\"#9AEBB1\"/><stop offset=\".45\" stop-color=\"#87E4A4\"/><stop offset=\"1\" stop-color=\"#67D78E\"/></linearGradient></defs><rect width=\"160\" height=\"160\" fill=\"#F6FBF7\"/><g class=\"agent-rolling-shape\" fill=\"url(#card-subject-0)\"><rect x=\"28\" y=\"28\" width=\"48\" height=\"48\" rx=\"12\"/><rect x=\"84\" y=\"28\" width=\"48\" height=\"48\" rx=\"12\"/><rect x=\"28\" y=\"84\" width=\"48\" height=\"48\" rx=\"12\"/><rect x=\"84\" y=\"84\" width=\"48\" height=\"48\" rx=\"12\"/></g></svg>", "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 160 160\" width=\"160\" height=\"160\" role=\"img\" aria-label=\"圆角菱形\"><defs><linearGradient id=\"card-subject-1\" gradientUnits=\"userSpaceOnUse\" x1=\"28\" y1=\"28\" x2=\"132\" y2=\"132\"><stop offset=\"0\" stop-color=\"#FFD6B9\"/><stop offset=\".45\" stop-color=\"#FFD2B2\"/><stop offset=\"1\" stop-color=\"#FFCCA6\"/></linearGradient></defs><rect width=\"160\" height=\"160\" fill=\"#FFF6EF\"/><g class=\"agent-rolling-shape\" fill=\"url(#card-subject-1)\"><g transform=\"rotate(45 80 80)\"><rect x=\"40\" y=\"40\" width=\"80\" height=\"80\" rx=\"12\"/></g></g></svg>", "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 160 160\" width=\"160\" height=\"160\" role=\"img\" aria-label=\"正三圆\"><defs><linearGradient id=\"card-subject-2\" gradientUnits=\"userSpaceOnUse\" x1=\"28\" y1=\"28\" x2=\"132\" y2=\"132\"><stop offset=\"0\" stop-color=\"#C7B3FF\"/><stop offset=\".45\" stop-color=\"#BEA6FF\"/><stop offset=\"1\" stop-color=\"#B08EFF\"/></linearGradient></defs><rect width=\"160\" height=\"160\" fill=\"#F6F3FF\"/><g class=\"agent-rolling-shape\" fill=\"url(#card-subject-2)\"><g transform=\"translate(0 4)\"><circle cx=\"80\" cy=\"49\" r=\"24\"/><circle cx=\"53.15\" cy=\"95.5\" r=\"24\"/><circle cx=\"106.85\" cy=\"95.5\" r=\"24\"/></g></g></svg>", "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 160 160\" width=\"160\" height=\"160\" role=\"img\" aria-label=\"正六边形\"><defs><linearGradient id=\"card-subject-3\" gradientUnits=\"userSpaceOnUse\" x1=\"28\" y1=\"28\" x2=\"132\" y2=\"132\"><stop offset=\"0\" stop-color=\"#B0D3FF\"/><stop offset=\".45\" stop-color=\"#A1CAFF\"/><stop offset=\"1\" stop-color=\"#87BCFF\"/></linearGradient></defs><rect width=\"160\" height=\"160\" fill=\"#F4F9FF\"/><g class=\"agent-rolling-shape\" fill=\"url(#card-subject-3)\"><path d=\"M131,88.66025403784438 L113,119.83716857408417 Q108,128.49742261192856 98,128.49742261192856 L62.000000000000014,128.49742261192858 Q52.000000000000014,128.49742261192858 47.000000000000014,119.8371685740842 L29,88.66025403784438 Q24,80 28.999999999999996,71.3397459621556 L46.99999999999997,40.16283142591583 Q51.99999999999997,31.502577388071444 61.99999999999997,31.502577388071444 L98,31.502577388071437 Q108,31.502577388071437 113,40.162831425915826 L131,71.33974596215562 Q136,80 131,88.66025403784438Z\"/></g></svg>"];
const cardShapeAnimations=new Map();

let taskDescriptions=L().taskDescriptions;
cardDemo.innerHTML=headingMarkup+'<div class="agent-card-grid">'+names.map((name,i)=>`
 <button class="agent-card" type="button" data-agent-index="${i}" data-state="running" aria-expanded="false" aria-controls="agentCardDetail">
  <span class="agent-card-top"><span class="agent-icon" aria-hidden="true">${cardShapeAvatars[i]}</span><span class="agent-card-name">${name}</span></span>
  <span class="agent-card-bottom"><span class="agent-card-action"></span><span class="agent-card-state"><span class="agent-state-copy"></span></span></span>
 </button>`).join('')+'</div><section class="agent-card-detail" id="agentCardDetail" aria-label="成员任务详情" hidden><div class="agent-detail-top"><strong></strong><button class="agent-detail-close" type="button" aria-label="关闭任务详情">×</button></div><p></p><span class="agent-detail-status"></span></section>';
const detail=cardDemo.querySelector('.agent-card-detail');
function closeAgentCard(){
 cardDemo.querySelectorAll('.agent-card').forEach(card=>card.setAttribute('aria-expanded','false'));
 detail.hidden=true;
}
cardDemo.querySelectorAll('.agent-card').forEach(card=>{
 card.addEventListener('click',()=>{
  const expand=card.getAttribute('aria-expanded')!=='true';closeAgentCard();
  if(!expand)return;
  const i=Number(card.dataset.agentIndex);card.setAttribute('aria-expanded','true');
  detail.querySelector('strong').textContent=L().names[i];
  detail.querySelector('p').textContent=L().taskDescriptions[i];
  detail.querySelector('.agent-detail-status').textContent=i===0&&firstAgentCompleted?L().detailDone:L().detailRunning;
  detail.hidden=false;
 });
});
detail.querySelector('.agent-detail-close').onclick=()=>{
 const selected=cardDemo.querySelector('.agent-card[aria-expanded="true"]');closeAgentCard();selected?.focus();
};
cardDemo.addEventListener('keydown',event=>{
 if(event.key==='Escape'){
  const selected=cardDemo.querySelector('.agent-card[aria-expanded="true"]');closeAgentCard();selected?.focus();
 }
});
let stageActions=L().stageActions;
const capsulesDemo=document.querySelector('.agent-capsules-demo');
capsulesDemo.innerHTML=headingMarkup+'<div class="agent-capsules" aria-label="选择团队成员">'+names.map((name,i)=>`<button type="button" class="agent-chip" data-agent-index="${i}" aria-pressed="${i===0}"><span class="agent-icon" aria-hidden="true">${agentAvatar(i)}</span><span>${name}</span><span class="chip-done" aria-hidden="true" hidden>✓</span></button>`).join('')+'</div>';
function syncChipBorderGeometry(chip){
 const {width,height}=chip.getBoundingClientRect();if(!width||!height)return;
 const svg=chip.querySelector('.chip-progress-border');
 svg.setAttribute('viewBox',`0 0 ${width} ${height}`);
 const inset=1,radius=Math.min(parseFloat(getComputedStyle(chip).borderTopLeftRadius)-inset,(width-2*inset)/2,(height-2*inset)/2),left=inset,top=inset,right=width-inset,bottom=height-inset,mid=height/2;
 const d=`M${left} ${mid}V${top+radius}A${radius} ${radius} 0 0 1 ${left+radius} ${top}H${right-radius}A${radius} ${radius} 0 0 1 ${right} ${top+radius}V${bottom-radius}A${radius} ${radius} 0 0 1 ${right-radius} ${bottom}H${left+radius}A${radius} ${radius} 0 0 1 ${left} ${bottom-radius}Z`;
 svg.querySelectorAll('.chip-perimeter').forEach(path=>path.setAttribute('d',d));
 const track=svg.querySelector('.chip-border-track'),length=track.getTotalLength();
 const count=Math.round(length/8),spacing=length/count;
 // Sample the circular perimeter, so every stripe turns with the local tangent.
 const point=s=>track.getPointAtLength((s+length)%length);
 let stripes='';
 for(let i=0;i<count;i++){
  const center=i*spacing;
  const corners=[[-1.7,-1],[.3,-1],[1.7,1],[-.3,1]].map(([offset,normal])=>{
   const q=point(center+offset),before=point(center+offset-.1),after=point(center+offset+.1);
   const dx=after.x-before.x,dy=after.y-before.y,n=Math.hypot(dx,dy);
   return `${q.x-dy/n*normal},${q.y+dx/n*normal}`;
  });
  stripes+=`M${corners.join('L')}Z`;
 }
 svg.querySelectorAll('.chip-hatch').forEach(path=>path.setAttribute('d',stripes));
}
const chipBorderObserver=new ResizeObserver(entries=>entries.forEach(entry=>syncChipBorderGeometry(entry.target)));
capsulesDemo.querySelectorAll('.agent-chip').forEach((chip,index)=>{
 const svg=document.createElementNS(ns,'svg');svg.classList.add('chip-progress-border');svg.setAttribute('aria-hidden','true');
 const make=(tag,attributes={})=>{const node=document.createElementNS(ns,tag);for(const [key,value] of Object.entries(attributes))node.setAttribute(key,value);return node;};
 const defs=make('defs'),mask=make('mask',{id:`chip-progress-mask-${index}`,maskUnits:'userSpaceOnUse',x:0,y:0,width:'100%',height:'100%','mask-type':'luminance'});
 const progress=make('path',{class:'chip-perimeter chip-progress-outline',pathLength:100});progress.style.stroke='white';mask.append(progress);defs.append(mask);svg.append(defs);
 const track=make('path',{class:'chip-perimeter chip-border-track'});track.style.stroke='#e5e5e5';
 const grayHatch=make('path',{class:'chip-hatch',fill:'#f5f5f5'});svg.append(track,grayHatch);
 const colorGroup=make('g',{mask:`url(#chip-progress-mask-${index})`});
 const colorTrack=make('path',{class:'chip-perimeter chip-border-track'});colorTrack.style.stroke='var(--chip-progress-color)';
 const colorHatch=make('path',{class:'chip-hatch'});colorHatch.style.fill='oklch(from var(--chip-progress-color) l calc(c * 1.45) h)';
 colorGroup.append(colorTrack,colorHatch);svg.append(colorGroup);chip.append(svg);
 chipBorderObserver.observe(chip);syncChipBorderGeometry(chip);
});
function agentCompletionPercent(index){return index===0?(firstAgentCompleted?100:[36,60,82][firstProgress]):[0,52,28,16][index];}
const ganttDemo=document.querySelector('.agent-gantt-demo');
let selectedGantt=0;
const demoDispatchRows=names.map((name,i)=>[
 name,
 stageActions[i][0],
 `../assets/subagent-soft-geometric/${agentAssets[i]}.svg`
]);
ganttDemo.innerHTML=`<details class="demo-dispatch-record" open><summary><span class="heading-icon" aria-hidden="true">${assignIcon}</span><span class="heading-copy">${L().heading}</span></summary><div class="demo-dispatch-content"><div class="demo-dispatch-list">${demoDispatchRows.map(([name,text,src],i)=>`<div class="demo-dispatch-row" data-dispatch-row data-agent-index="${i}"><div class="demo-dispatch-main"><span class="demo-dispatch-prefix"><span class="demo-dispatch-verb">${L().prefix}</span><button type="button" class="demo-dispatch-mention"><img class="demo-dispatch-avatar" src="${src}" alt="" draggable="false"><span>${name}</span></button></span><span class="demo-dispatch-text">${text}</span></div><button type="button" class="demo-dispatch-toggle" aria-expanded="false" aria-label="${L().expand}" hidden><svg viewBox="0 0 16 16" aria-hidden="true"><path class="demo-icon-expand" d="m5 6 3-3 3 3M5 10l3 3 3-3"/><path class="demo-icon-collapse" d="m5 4 3 3 3-3M5 12l3-3 3 3"/></svg></button></div>`).join('')}</div></div></details>`;
function syncDemoDispatchOverflow(){
 ganttDemo.querySelectorAll('[data-dispatch-row]').forEach(row=>{
  const main=row.querySelector('.demo-dispatch-main');
  const btn=row.querySelector('.demo-dispatch-toggle');
  if(!main||!btn)return;
  const expanded=row.classList.contains('is-expanded');
  const overflow=expanded||main.scrollWidth>main.clientWidth+1;
  btn.hidden=!overflow;
  row.classList.toggle('is-expandable',overflow);
 });
}
ganttDemo.addEventListener('click',event=>{
 const toggle=event.target.closest('.demo-dispatch-toggle');
 const row=toggle?toggle.closest('[data-dispatch-row]'):event.target.closest('[data-dispatch-row].is-expandable .demo-dispatch-text')?.closest('[data-dispatch-row]');
 if(!row)return;
 const expanded=row.classList.toggle('is-expanded');
 const btn=row.querySelector('.demo-dispatch-toggle');
 if(btn){btn.setAttribute('aria-expanded',String(expanded));btn.setAttribute('aria-label',expanded?L().collapse:L().expand);}
 syncDemoDispatchOverflow();
});
new ResizeObserver(syncDemoDispatchOverflow).observe(ganttDemo);
function playDemoDispatchEntrance(){
 if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 ganttDemo.querySelectorAll('[data-dispatch-row]').forEach((row,index)=>{
  const a=row.animate([{opacity:0,transform:'translateY(5px)'},{opacity:1,transform:'translateY(0)'}],{duration:360,delay:index*130,easing:'cubic-bezier(.22,1,.36,1)',fill:'backwards'});
  a.playbackRate=Number(document.getElementById('speed').value);if(paused)a.pause();animations.push(a);
 });
}
function syncGantt(){
 ganttDemo.querySelectorAll('[data-dispatch-row]').forEach((row,i)=>{
  const textEl=row.querySelector('.demo-dispatch-text');
  if(textEl)textEl.textContent=currentAction(i);
 });
 syncDemoDispatchOverflow();
}
function agentProgress(i){return i===0?(firstAgentCompleted?3:firstProgress):i===1?1:0;}
function currentAction(i){const phase=agentProgress(i);return stageActions[i][Math.max(0,phase)];}
const agentToolSteps=[
 ['读取表格','分析数据','整理报告'],
 ['读取表格','分析数据','整理报告'],
 ['检索记录','分析数据','整理报告'],
 ['阅读文档','交叉核对','整理报告']
];
const agentToolIcons={
 'Read spreadsheet':'<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M9 9v12M15 9v12M3 15h18"/>',
 'Analyze data':'<path d="M4 20h16M7 16v-5m5 5V5m5 11V8"/>',
 'Search records':'<circle cx="10" cy="10" r="6"/><path d="m15 15 5 5"/>',
 'Read document':'<path d="M14 3H5v18h14V8zM14 3v5h5M8 12h8M8 16h6"/>',
 'Cross-check data':'<path d="M9 6h11M9 12h11M9 18h11M3 6l1 1 2-2M3 12l1 1 2-2M3 18l1 1 2-2"/>',
 'Write report':'<path d="M14 3H5v18h14V8zM14 3v5h5M8 12h8M8 16h6"/>'
};

function syncProgressDisplays(){
 syncGantt();
 document.querySelectorAll('.rows .row').forEach((row,index)=>{
  const action=currentAction(index);
  const slot=row.querySelector('.agent-row-tool');
  slot.innerHTML=`<span>${action}</span>`;
  slot.title=`当前步骤：${action}`;
  const value=agentCompletionPercent(index);
  row.querySelector('.agent-row-fill').style.transform=`scaleX(${value/100})`;
  row.querySelector('.agent-row-track').setAttribute('aria-valuenow',String(value));
  row.querySelector('.agent-row-percent').textContent=`${value}%`;
 });
 cardDemo.querySelectorAll('.agent-card').forEach((card,i)=>{card.querySelector('.agent-card-action').textContent=currentAction(i);});
 capsulesDemo.querySelectorAll('.agent-chip').forEach((chip,i)=>{
  chip.setAttribute('aria-pressed',String(i===selectedCapsule));
  chip.dataset.state=agentProgress(i)===3?'done':'running';
  chip.querySelector('.chip-done').hidden=agentProgress(i)!==3;
  const value=agentCompletionPercent(i),previous=Number(chip.dataset.progress??value);
  chip.dataset.progress=String(value);chip.setAttribute('aria-label',`${names[i]}，已完成 ${value}%`);
  const border=chip.querySelector('.chip-progress-outline');border.style.strokeDashoffset=String(100-value);
  if(value!==previous&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
   const motion=border.animate([{strokeDashoffset:100-previous},{strokeDashoffset:100-value}],{duration:500,easing:'cubic-bezier(.23,1,.32,1)'});
   motion.playbackRate=Number(document.getElementById('speed').value);if(paused)motion.pause();animations.push(motion);
  }

 });
 document.getElementById('advance').disabled=firstProgress>=2||firstAgentCompleted;
}
capsulesDemo.querySelector('.agent-capsules').addEventListener('click',event=>{
 const chip=event.target.closest('.agent-chip');if(!chip)return;
 selectedCapsule=Number(chip.dataset.agentIndex);syncProgressDisplays();
});
document.getElementById('advance').onclick=()=>{if(firstAgentCompleted)return;firstProgress=Math.min(2,firstProgress+1);syncProgressDisplays();};
syncProgressDisplays();
function completeFirstAgent(){
 if(firstAgentCompleted)return;
 firstAgentCompleted=true;firstProgress=3;syncProgressDisplays();
 const row=document.querySelector('.rows .row'),card=cardDemo.querySelector('.agent-card');
 row.dataset.state='done';card.dataset.state='done';
 for(const route of new Set(packets.filter(packet=>packet.agentIndex===0).map(packet=>packet.route))){
  route.classList.add('is-complete');route.parentNode.append(route);
 }
 card.querySelector('.agent-state-copy').textContent=L().done;
 const shapeMotion=cardShapeAnimations.get(0);shapeMotion?.cancel();cardShapeAnimations.delete(0);
 const chipMotion=capsuleProgressAnimations.get(0);chipMotion?.cancel();capsuleProgressAnimations.delete(0);
 const firstChipBorder=capsulesDemo.querySelector('.agent-chip[data-agent-index="0"] .chip-progress-outline');
 if(firstChipBorder)firstChipBorder.style.strokeDashoffset='0';
 document.getElementById('complete').disabled=true;
 for(const packet of packets){
  if(packet.agentIndex!==0)continue;
  const i=animations.indexOf(packet.animation);if(i>=0)animations.splice(i,1);
  packet.animation?.cancel();packet.animation=null;packet.p.setAttribute('d','');
 }
 if(card.getAttribute('aria-expanded')==='true')detail.querySelector('.agent-detail-status').textContent=L().detailDone;
 if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 for(const icon of [row.querySelector('.agent-icon img'),card.querySelector('.agent-icon img, .agent-icon svg'),capsulesDemo.querySelector('.agent-chip .agent-icon img')]){
  icon.style.transformOrigin='center bottom';
  const a=icon.animate([
   {transform:'translateY(0) scale(1)',offset:0},
   {transform:'translateY(0) scale(1.06,.92)',offset:.08},
   {transform:'translateY(-6px) scale(.97,1.04)',offset:.28},
   {transform:'translateY(0) scale(1.06,.94)',offset:.6},
   {transform:'translateY(-3px) scale(.98,1.02)',offset:.73},
   {transform:'translateY(0) scale(1.03,.97)',offset:.9},
   {transform:'translateY(0) scale(1)',offset:1}
  ],{duration:1800,easing:'cubic-bezier(.23,1,.32,1)'});
  a.playbackRate=Number(document.getElementById('speed').value);if(paused)a.pause();animations.push(a);
 }
}
function replayAgents(){
 firstAgentCompleted=false;firstProgress=0;selectedCapsule=0;selectedGantt=0;closeAgentCard();syncProgressDisplays();
 for(const packet of packets)packet.route.classList.remove('is-complete');
 const row=document.querySelector('.rows .row'),card=cardDemo.querySelector('.agent-card');
 delete row.dataset.state;card.dataset.state='running';
 card.querySelector('.agent-state-copy').textContent='';document.getElementById('complete').disabled=false;
 start();
}
document.getElementById('complete').onclick=completeFirstAgent;
const duration=packets.length?Math.max(1100,Math.min(2600,(Math.max(...packets.map(x=>x.length))+40)*14))*1.25:1600;
const packetInterval=duration*.375; // 50% longer than the previous duration / 4 interval.
const packetCycle=packetInterval*packetGroups;
function startCardShapeMotion(){
 cardShapeAnimations.clear();
 if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 cardDemo.querySelectorAll('.agent-card').forEach((card,index)=>{
  const shape=card.querySelector('.agent-rolling-shape');
  if(!shape||card.dataset.state!=='running')return;
  const turns=index===2?3:index===3?6:4;
  const frames=[{transform:'rotate(0deg)',offset:0}];
  for(let step=1;step<=turns;step++){
   frames.push({transform:`rotate(${(step-1)*360/turns}deg)`,offset:(step-1+.18)/turns,easing:'cubic-bezier(.23,1,.32,1)'});
   frames.push({transform:`rotate(${step*360/turns}deg)`,offset:(step-.08)/turns});
   frames.push({transform:`rotate(${step*360/turns}deg)`,offset:step/turns});
  }
  const motion=shape.animate(frames,{duration:turns*900,iterations:Infinity,easing:'linear'});
  motion.playbackRate=Number(document.getElementById('speed').value);if(paused)motion.pause();
  cardShapeAnimations.set(index,motion);animations.push(motion);
 });
}
const capsuleProgressAnimations=new Map();
function startCapsuleProgressMotion(){
 capsuleProgressAnimations.clear();
 if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 const durations=[5400,6200,6800,7600];
 const starts=[86,68,78,90];
 capsulesDemo.querySelectorAll('.agent-chip').forEach((chip,index)=>{
  const border=chip.querySelector('.chip-progress-outline');
  if(!border)return;
  if(index===0&&firstAgentCompleted){border.style.strokeDashoffset='0';return;}
  const motion=border.animate([
   {strokeDashoffset:starts[index]},
   {strokeDashoffset:0}
  ],{duration:durations[index],iterations:1,easing:'cubic-bezier(.22,.68,0,1)',fill:'forwards'});
  motion.playbackRate=Number(document.getElementById('speed').value);
  if(paused)motion.pause();
  capsuleProgressAnimations.set(index,motion);
  animations.push(motion);
 });
}
function start(){animations.forEach(a=>a.cancel());animations.length=0;const epoch=document.timeline.currentTime;
startCardShapeMotion();
startCapsuleProgressMotion();
playDemoDispatchEntrance();
for(const label of document.querySelectorAll('.heading-copy')){
 const a=label.animate([{backgroundPosition:'100% 0',offset:0},{backgroundPosition:'100% 0',offset:.12},{backgroundPosition:'0% 0',offset:.88},{backgroundPosition:'0% 0',offset:1}],{duration:1800,iterations:Infinity,easing:'linear'});
 a.startTime=epoch;a.playbackRate=Number(document.getElementById('speed').value);if(paused)a.pause();animations.push(a);
}
for(const packet of packets){if(firstAgentCompleted&&packet.agentIndex===0)continue;const {p,length,mode}=packet;const frames=mode==='current'?[{opacity:0,offset:0},{opacity:1,offset:.02},{opacity:1,offset:.55},{opacity:.4,offset:.8},{opacity:0,offset:1}]:[{opacity:0,offset:0},{opacity:1,offset:.06},{opacity:1,offset:.8},{opacity:0,offset:.9},{opacity:0,offset:1}];const cycleFrames=frames.map(frame=>({...frame,offset:frame.offset*duration/packetCycle}));cycleFrames.push({opacity:0,offset:1});const a=p.animate(cycleFrames,{duration:packetCycle,delay:packet.group*packetInterval,iterations:Infinity,easing:'linear'});a.startTime=epoch;a.playbackRate=Number(document.getElementById('speed').value);if(paused)a.pause();packet.animation=a;animations.push(a);}document.getElementById('play').textContent=paused?'继续':'暂停';}
// Keep the original travel timing; move each tail gradient with its packet.
const alignedTravel=Math.max(...packets.filter(packet=>packet.mode==='aligned').map(packet=>packet.length))+28;
function drawPackets(){
 for(const {p,gradient,route,length,mode,group,animation} of packets){
  if(!animation)continue;
  const elapsed=(animation.currentTime||0)-group*packetInterval;
  if(elapsed<0){p.setAttribute('d','');continue;}
  const phase=(elapsed%packetCycle)/duration;
  if(phase>=1){p.setAttribute('d','');continue;}
  const travel=mode==='aligned'?alignedTravel*Math.min(phase/.85,1):-2+(length+2)*dispatchEase(phase);
  const tailLength=40*(1-Math.max(0,(phase-.55)/.45));
  const end=Math.min(length,travel),begin=Math.max(0,travel-tailLength);
  if(begin>=end){p.setAttribute('d','');continue;}
  const points=[];
  for(let distance=begin;distance<end;distance+=.5)points.push(route.getPointAtLength(distance));
  points.push(route.getPointAtLength(end));
  const tail=points[0],head=points[points.length-1];
  gradient.setAttribute('x1',tail.x);gradient.setAttribute('y1',tail.y);
  gradient.setAttribute('x2',head.x);gradient.setAttribute('y2',head.y);
  p.setAttribute('d',points.map((point,i)=>`${i?'L':'M'}${point.x} ${point.y}`).join(' '));
 }
 requestAnimationFrame(drawPackets);
}
requestAnimationFrame(drawPackets);
document.addEventListener('click',event=>{
 const heading=event.target.closest('button.heading');
 if(!heading)return;
 const demo=heading.closest('.demo');
 if(!demo)return;
 const nextExpanded=heading.getAttribute('aria-expanded')!=='true';
 heading.setAttribute('aria-expanded',String(nextExpanded));
 for(const child of demo.children){
  if(child===heading)continue;
  if(child.matches('.agent-card-detail')){
   if(!nextExpanded)closeAgentCard();
   continue;
  }
  child.hidden=!nextExpanded;
 }
});
function syncAgentLanguage(){
 const dict=L();
 names=dict.names;
 taskDescriptions=dict.taskDescriptions;
 stageActions=dict.stageActions;
 document.querySelectorAll('.heading-copy').forEach(el=>{el.textContent=dict.heading;});
 document.querySelectorAll('.comparisons > .comparison > .case-caption').forEach((el,i)=>{if(dict.captions[i])el.textContent=dict.captions[i];});
 document.querySelectorAll('.rows .row').forEach((row,i)=>{
  const nameEl=row.querySelector('.agent-row-name');
  if(nameEl)nameEl.textContent=names[i];
 });
 cardDemo.querySelectorAll('.agent-card').forEach((card,i)=>{
  const nameEl=card.querySelector('.agent-card-name');
  if(nameEl)nameEl.textContent=names[i];
  if(i===0&&firstAgentCompleted)card.querySelector('.agent-state-copy').textContent=dict.done;
 });
 const expandedCard=cardDemo.querySelector('.agent-card[aria-expanded="true"]');
 if(expandedCard){
  const i=Number(expandedCard.dataset.agentIndex);
  detail.querySelector('strong').textContent=names[i];
  detail.querySelector('p').textContent=taskDescriptions[i];
  detail.querySelector('.agent-detail-status').textContent=i===0&&firstAgentCompleted?dict.detailDone:dict.detailRunning;
 }
 capsulesDemo.querySelectorAll('.agent-chip').forEach((chip,i)=>{
  const labelEl=chip.querySelector('.agent-icon + span');
  if(labelEl)labelEl.textContent=names[i];
 });
 ganttDemo.querySelectorAll('[data-dispatch-row]').forEach((row,i)=>{
  const verbEl=row.querySelector('.demo-dispatch-verb');
  if(verbEl)verbEl.textContent=dict.prefix;
  const nameEl=row.querySelector('.demo-dispatch-mention span');
  if(nameEl)nameEl.textContent=names[i];
  const textEl=row.querySelector('.demo-dispatch-text');
  if(textEl)textEl.textContent=currentAction(i);
  const btn=row.querySelector('.demo-dispatch-toggle');
  if(btn)btn.setAttribute('aria-label',row.classList.contains('is-expanded')?dict.collapse:dict.expand);
 });
 syncProgressDisplays();
}
window.addEventListener('lab-lang-change',syncAgentLanguage);
syncAgentLanguage();
document.getElementById('play').onclick=()=>{paused=!paused;animations.forEach(a=>paused?a.pause():a.play());document.getElementById('play').textContent=paused?'继续':'暂停';};document.getElementById('replay').onclick=replayAgents;document.getElementById('speed').onchange=e=>animations.forEach(a=>a.updatePlaybackRate(Number(e.target.value)));start();


