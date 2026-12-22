// Sample conversation data. Store credits in hundredths and aggregate along each delegation.
window.CatPawExpertTeam = (() => {
  const choices = window.CatPawExpertTeams;
  const name = choices[0].name;
  const prompt = window.CatPawSanlitun.prompt;
  const followup = '如果要进入三里屯商圈，应该先实地核验哪些条件？';
  const [planner, analyst, advisor] = choices[0].members;
  const planning = {kind:'member',name:'选址规划专家',portrait:planner.portrait,own:296,
    task:'整理三里屯商圈的选址条件和核验顺序。',
    result:'结合竞争分布、到访客群和铺位成本，整理选址建议。'};
  const competition = {kind:'member',name:'竞争格局专家',portrait:analyst.portrait,own:276,
    task:'核对三里屯太古里周边竞品的距离、数量和业态分布。',
    result:'核心圈层内有 2,298 家同业态竞品，500 米内有 295 家。多数近距竞品客流低于披露下限，不能由门店数量推断需求缺口。',
    children:[{kind:'agent',name:'竞品数据核对',avatar:'14-purple',own:70,task:'对齐竞品统计范围和距离分档。',result:'3,600 米是核心圈层。设施统计中的 2,302 家与竞品名单的 2,298 家口径不同，已分别保留。'}]};
  const audience = {kind:'member',name:'客群研究专家',portrait:advisor.portrait,own:155,
    task:'对照区域画像与点位到访画像，核对人群、消费和时段差异。',
    result:'到访者中 18–34 岁占 69%，周末日均到访比工作日高 54%。建议优先验证日间至傍晚的短时体验需求。'};
  const siteExpert = {kind:'expert',name:'开店选址评估',own:191,task:'评估三里屯候选铺位的选址条件。',result:'建议实地核验目标铺位租金、空置情况和近邻门店客流。'};
  const chartCheck = {kind:'agent',name:'图表核对',own:50,task:'核对报告图表与正文的数据口径。',result:'已核对图表中的到访人群、周末客流和周边门店数量。'};
  const websiteDesign = {kind:'agent',name:'网站设计',own:1045,task:'将三里屯商圈评估整理成网页报告。',result:'已生成三里屯商圈竞争与客群评估报告的 HTML 版本。'};
  const mixedReview = {
    id:'expert-agent-review',
    root:{kind:'main',name:'主对话',own:187,children:[competition,audience,competition.children[0],{...chartCheck,avatar:'11'}]},
  };
  const mixedProcessReview = {
    id:'expert-agent-process-review',
    root:{kind:'main',name:'主对话',own:187,children:[competition,audience,competition.children[0],{...chartCheck,avatar:'11'},
      {kind:'process',name:'导出选址报告',task:'后台导出完整报告与数据明细。'}]},
  };
  const rounds = [];
  function createRound(text, followupTurn) {
    const round = {id:rounds.length, prompt:text, at:new Date(), followupTurn, complete:false};
    rounds.push(round);
    configureRound(round,true);
    return round;
  }
  function findChoice(selectedName) {
    return choices.find(choice=>choice.name===selectedName || (choice.legacyName && choice.legacyName===selectedName));
  }
  function configureRound(round,recruit,originalExpert,selectedName = name) {
    round.recruit = recruit ? findChoice(selectedName) || choices[0] : null;
    round.team = Boolean(round.recruit && round.recruit.kind !== 'expert');
    const members = round.followupTurn ? [{...competition,own:410,children:[],task:'列出目标铺位的实地核验项。',result:'优先核验 500 米内同业态门店客流、铺位租金与空置情况，再进行小规模试运营。'}] : [competition,audience];
    round.root = {kind:'main',name:'主对话',own:round.followupTurn?190:187,children:[]};
    if (round.recruit?.kind === 'expert') {
      round.root.children = [{kind:'expert',name:round.recruit.name,own:siteExpert.own,
        task:'结合客流变化与周边竞争情况，核对候选铺位的收入和成本假设。',
        result:'周末到访更集中。建议分工作日与周末估算收入，补齐租金和人力成本后再测算盈亏平衡点。'}];
    } else if (round.team) {
      round.root.teamName = round.recruit.name;
      round.root.own = round.followupTurn ? 220 : 187;
      round.root.children = round.followupTurn ? members : [...members,siteExpert,chartCheck,websiteDesign];
    } else if (originalExpert) {
      round.root.children.push({kind:'expert',name:originalExpert,own:round.root.own,task:round.prompt});
      round.root.own = 0;
    }
    round.result = '优先核验目标铺位 500 米内的门店、实际到访和租金条件。';
    round.summary = [['竞争强度','核对低于披露下限的近距竞品客流。'],['消费需求','分工作日与周末，小规模验证短时体验付费意愿。'],['选址成本','补齐租金、物业费与空置数据，再测算盈亏平衡点。']];
  }
  const total = node => node.own + (node.children || []).reduce((sum, child) => sum + total(child), 0);
  const amount = cents => (cents / 100).toFixed(2);
  const avatar = node => {
    const team = findChoice(node.name);
    const src = node.portrait || team?.image || `assets/subagent-soft-geometric/${node.avatar || '07'}.svg`;
    return `<img class="stage-agent-avatar" width="24" height="24" src="${src}" alt="">`;
  };
  const arrow = '<img src="assets/chevron-right-figma.svg" width="14" height="14" alt="">';
  const escapeText = value => String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
  const row = (label,cost) => `<div class="et-cost-row"><span>${escapeText(label)}</span><b>${amount(cost)}</b></div>`;
  function memberButton(round, node, path, running = false) {
    return `<button class="et-member" type="button" ${running ? 'disabled' : ''} data-et-round="${round.id}" data-et-path="${path}" data-summary-agent="${node.name}">
      ${avatar(node)}<span>${node.name}</span>${node.kind === 'agent' && !running ? arrow : ''}</button>`;
  }
  function members(round, running) {
    const buttons = round.root.children.map((node,i)=>node.kind==='member' ? memberButton(round,node,String(i),running) : '').join('');
    if (!buttons) return '';
    return `<div class="et-member-list">${buttons}</div>`;
  }
  const teamBadgeIcon = '<svg class="market-team-badge-icon" viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false"><g stroke="currentColor" stroke-width="0.45" stroke-linejoin="round" stroke-linecap="round"><path d="M3.5 7.25004C3.5 4.76474 5.51471 2.75 8 2.75C10.4853 2.75 12.5 4.76474 12.5 7.25004C12.5 9.73533 10.4853 11.7501 8 11.7501C5.51471 11.7501 3.5 9.73533 3.5 7.25004ZM8 4.25C6.34315 4.25 5 5.59316 5 7.25004C5 8.90692 6.34315 10.2501 8 10.2501C9.65685 10.2501 11 8.90692 11 7.25004C11 5.59316 9.65685 4.25 8 4.25Z" fill-rule="evenodd" clip-rule="evenodd" fill="currentColor"/><path d="M15.6032 15.1157C16.174 14.8836 16.8121 14.75 17.5003 14.75C20.2959 14.75 22.25 16.9434 22.25 19C22.25 19.4142 22.5858 19.75 23 19.75C23.4142 19.75 23.75 19.4142 23.75 19C23.75 16.0566 21.0648 13.25 17.5003 13.25C16.6156 13.25 15.7858 13.4222 15.0382 13.7262C14.6545 13.8822 14.4699 14.3197 14.6259 14.7034C14.7819 15.0872 15.2195 15.2717 15.6032 15.1157Z" fill="currentColor"/><path d="M1.75 20.5C1.75 17.9835 4.29449 15.25 8.00041 15.25C11.7062 15.25 14.25 17.9834 14.25 20.5C14.25 20.9142 14.5858 21.25 15 21.25C15.4142 21.25 15.75 20.9142 15.75 20.5C15.75 17.0166 12.3892 13.75 8.00041 13.75C3.61176 13.75 0.25 17.0165 0.25 20.5C0.25 20.9142 0.585786 21.25 1 21.25C1.41421 21.25 1.75 20.9142 1.75 20.5Z" fill="currentColor"/><path d="M17.5 4.75C15.567 4.75 14 6.31701 14 8.25C14 10.183 15.567 11.75 17.5 11.75C19.4329 11.75 20.9999 10.183 20.9999 8.25C20.9999 6.31701 19.4329 4.75 17.5 4.75ZM15.5 8.25C15.5 7.14542 16.3954 6.25 17.5 6.25C18.6045 6.25 19.4999 7.14542 19.4999 8.25C19.4999 9.35458 18.6045 10.25 17.5 10.25C16.3954 10.25 15.5 9.35458 15.5 8.25Z" fill-rule="evenodd" clip-rule="evenodd" fill="currentColor"/></g></svg>';
  const teamBadgeMarkup = `<span class="market-team-badge" role="img" aria-label="专家团" title="专家团">${teamBadgeIcon}</span>`;
  function question(id='expert-team-question') {
    return window.CatPawClarificationDemo.renderQuestionCard({
      id, title:'招募专家/专家团', iconSrc:'assets/clarification/question-outline.svg',
      navigation:'<button type="button" class="ds-button ghost icon-only xs" data-et-close aria-label="关闭专家与专家团推荐" title="关闭"><img src="assets/clarification/close.svg" width="16" height="16" alt=""></button>',
      body:`<div class="clarify-options" role="group" aria-labelledby="${id}">${choices.map(choice=>`<button type="button" class="clarify-option" data-et-pick="${choice.name}">${avatar(choice)}<span class="et-option-copy">
        <span class="et-option-heading"><strong>${choice.name}</strong>${choice.kind === 'team' ? teamBadgeMarkup : ''}</span>
        <small class="et-reason">${choice.reason}</small>
      </span><span class="et-option-match${choice.demoMatchPercent >= 95 ? ' is-high-match' : ''}">匹配度 ${choice.demoMatchPercent}%</span></button>`).join('')}</div>`,
      actions:`<small class="clarify-hint" data-et-seconds></small><button type="button" class="ds-button" data-et-skip>跳过</button>`
    });
  }
  function replyModel() {
    return '<span class="et-reply-model"><span class="et-model-name"><img class="deepseek-model-icon" src="assets/deepseek-model.svg" alt="" aria-hidden="true" width="16" height="16">DeepSeek-V4.1-Flash</span><button type="button" class="et-model-overflow" data-info-tooltip="DeepSeek-V4.1-Flash" aria-label="使用的模型：DeepSeek-V4.1-Flash"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="1.5" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none"/><circle cx="19" cy="12" r="1.5" fill="currentColor" stroke="none"/></svg></button></span>';
  }
  function roundPoints(round, {openAgentDetails = false, localConversation = false, parentPath = '', agentRoundId = round.id, placement = 'auto'} = {}) {
    const cost = amount(total(round.root));
    const icon = '<img class="et-points-icon" src="assets/points-outline-figma.svg" alt="" width="16" height="16">';
    if (!round.root.children?.length) {
      return `<span class="et-usage"><span class="et-points-amount" aria-label="共消耗 ${cost} 积分">${icon}${cost}</span></span>${replyModel()}`;
    }
    return `<span class="et-usage"><button type="button" class="et-points-amount" data-et-points data-et-placement="${placement}" aria-label="共消耗 ${cost} 积分，查看明细" aria-expanded="false" aria-controls="et-breakdown-${round.id}"><img class="et-points-icon" src="assets/points-outline-figma.svg" alt="" width="16" height="16">${cost}</button><span class="et-popover compact-action-menu" id="et-breakdown-${round.id}" popover="manual" role="group" aria-label="本轮积分明细">${history(round.root,{localConversation,parentPath,agentRoundId:openAgentDetails ? agentRoundId : undefined})}${row('共消耗积分',total(round.root))}</span></span>${replyModel()}`;
  }
  function panel(round, path, running = false, renderMeta) {
    const parts = path.split('.').map(Number);
    const node = parts.reduce((parent,i)=>parent.children[i],round.root);
    const children = node.children || [];
    const result = escapeText(node.result || round.result);
    const execution = `<details class="slt-history"><summary><span>已处理</span></summary><div class="slt-log"><p>已完成${escapeText(node.name)}的核验任务。</p>${children.map((child,i)=>`<div>${memberButton(round,child,path + '.' + i)}<p>${escapeText(child.result || '')}</p></div>`).join('')}</div></details>`;
    const meta = running ? '' : renderMeta('assistant',round.at || null,roundPoints({id:round.id + '-' + path.replaceAll('.','-'),root:node},{openAgentDetails:true,localConversation:true,parentPath:path + '.',agentRoundId:round.id}));
    const childRows = children.map(child => [child.name, child.task, child.portrait || `assets/subagent-soft-geometric/${child.avatar || '07'}.svg`]);
    const runningBody = children.length
      ? `<div class="slt-reply"><div class="slt-log"><p>我已将细分核对任务指派给团队伙伴，正在同步推进核验。</p>${window.CatPawSanlitun?.assignTeamRecord ? window.CatPawSanlitun.assignTeamRecord(childRows) : ''}</div></div><div class="stage-thinking et-live-status" data-global-state="reading"><div class="stage-thinking-status"><span class="global-status-paw" aria-hidden="true"></span><strong class="stage-global-label">处理任务中</strong></div></div>`
      : `<div class="stage-thinking et-live-status" data-global-state="reading"><div class="stage-thinking-status"><span class="global-status-paw" aria-hidden="true"></span><strong class="stage-global-label">执行中</strong></div></div>`;
    const firstChild = children[0];
    const dock = running && children.length
      ? `<div class="et-panel-dock"><div class="et-panel-disclosure" data-et-panel-disclosure><div class="et-panel-capsule-list" role="group" aria-label="团队成员进度">${children.map((child, i) => {
          const childAvatar = child.portrait || `assets/subagent-soft-geometric/${child.avatar || '07'}.svg`;
          const pct = 42 + ((i * 19) % 41);
          return `<button type="button" class="background-agent-choice et-panel-choice" data-et-round="${round.id}" data-et-path="${path}.${i}" data-summary-agent="${escapeText(child.name)}" data-agent-avatar="${childAvatar}">${avatar(child)}<span class="et-panel-choice-copy"><strong>${escapeText(child.name)}</strong><span>${escapeText(child.task)}</span></span><span class="background-agent-choice-status"><small>${pct}%</small><svg class="ic background-agent-choice-arrow" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg></span></button>`;
        }).join('')}</div><button type="button" class="et-panel-capsule" data-et-panel-toggle aria-expanded="false" aria-label="${children.length} 个团队成员工作中，展开查看进度"><span class="et-panel-capsule-avatars">${children.map(avatar).join('')}</span><span class="et-panel-capsule-text"><span class="et-panel-capsule-count">${children.length} 个团队成员</span><span class="background-running-label">工作中</span></span><svg class="ic et-panel-capsule-arrow" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 15 6-6 6 6"/></svg></button></div></div>`
      : '';
    return `<section class="et-panel" aria-label="${node.name}执行详情"><div class="et-panel-scroll">
      <div class="conversation-message user-message">
        <div class="conversation-message-body">
          <span class="et-sent-team">${avatar(node)}${escapeText(node.name)}</span>
          <div class="message-bubble">${escapeText(node.task)}</div>
        </div>
      </div>
      <div class="conversation-message assistant-message et-turn">
        <div class="assistant-content">
          ${running ? runningBody : `<div class="slt-reply">${execution}<article class="md conversation-reply"><p>${result}</p></article></div>${meta}`}
        </div>
      </div>
    </div>${dock}</section>`;
  }
  function history(node, {collapsible = true, expanded = false, agentRoundId, parentPath = '', localConversation = false} = {}) {
    function participant(child) {
      const label = escapeText(child.name);
      const index = (node.sourceChildren || node.children)?.indexOf(child);
      const path = child.kind === 'team' ? parentPath : parentPath + index;
      const canOpen = agentRoundId !== undefined && index >= 0;
      const action = `data-et-round="${agentRoundId}" data-et-path="${path}" data-summary-agent="${label}"`;
      if (!child.children?.length) {
        return canOpen
          ? `<button type="button" class="et-cost-row et-cost-link" ${action}><span>${label}</span><b>${amount(child.own)}</b></button>`
          : row(child.name,child.own);
      }
      const nested = `<div class="et-children ${child.kind==='team'?'et-team-children':'et-agent-children'}">${history(child,{collapsible,expanded,agentRoundId,parentPath:child.kind === 'team' ? path : path + '.'})}</div>`;
      if (!collapsible) return row(child.name,total(child)) + nested;
      const name = canOpen ? `<button type="button" class="et-cost-name et-cost-link" ${action}>${label}</button>` : label;
      return `<details class="et-branch"${expanded?' open':''}><summary><span>${name}</span><b>${amount(total(child))}</b></summary>${nested}</details>`;
    }
    const children = node.children || [];
    const experts = children.filter(child=>child.kind==='expert');
    const members = children.filter(child=>child.kind==='member');
    const agents = children.filter(child=>child.kind==='agent');
    function group(label,items) {
      if (!items.length) return '';
      return `<section class="et-cost-group" aria-label="${label}"><h4>${label}</h4>${items.map(participant).join('')}</section>`;
    }
    if (localConversation) {
      return group('对话',[{name:'主对话',own:node.own}]) + group('子智能体',agents);
    }
    if (node.kind==='team') return children.map(participant).join('');
    const expertRows = node.teamName && members.length
      ? [{name:node.teamName,kind:'team',own:0,children:[...members,...experts],sourceChildren:children}] : [...members,...experts];
    const own = node.kind==='main' ? group('对话',[{name:'主对话',own:node.own}]) : '';
    return group('专家',expertRows) + group('子智能体',agents) + own;
  }
  return {name,choices,findChoice,prompt,followup,rounds,mixedReview,mixedProcessReview,total,panel,history,avatar,question,members,roundPoints,createRound,configureRound};
})();

// The top-layer breakdown stays accessible when the reply is near a scroll boundary.
(() => {
  let active = null;
  let pinned = false;
  let hideTimer;
  const resize = new ResizeObserver(place);
  function close() {
    clearTimeout(hideTimer);
    resize.disconnect();
    if (active) {
      active.popup.hidePopover();
      active.trigger.setAttribute('aria-expanded','false');
    }
    active = null;
    pinned = false;
  }
  function place() {
    if (!active) return;
    const {trigger,popup} = active;
    if (!trigger.isConnected || !trigger.getClientRects().length) return close();
    const r = trigger.getBoundingClientRect();
    const windowBox = document.getElementById('window').getBoundingClientRect();
    const left = Math.max(8,windowBox.left + 8);
    const right = Math.min(innerWidth - 8,windowBox.right - 8);
    const top = Math.max(8,windowBox.top + 8);
    const bottom = Math.min(innerHeight - 8,windowBox.bottom - 8);
    popup.style.left = Math.max(left,Math.min(r.left,right-popup.offsetWidth))+'px';
    const above = Math.max(0,r.top - top - 4);
    const below = Math.max(0,bottom - r.bottom - 4);
    const openAbove = trigger.dataset.etPlacement !== 'below' && (above >= below || above >= popup.scrollHeight);
    popup.style.maxHeight = Math.max(0,openAbove ? above : below)+'px';
    popup.style.top = (openAbove ? r.top-popup.offsetHeight-4 : r.bottom+4)+'px';
  }
  function show(trigger) {
    clearTimeout(hideTimer);
    if (active?.trigger === trigger) return;
    close();
    const popup = document.getElementById(trigger.getAttribute('aria-controls'));
    active = {trigger,popup};
    popup.showPopover();
    resize.observe(popup);
    trigger.setAttribute('aria-expanded','true');
    place();
  }
  function leave(event) {
    if (pinned || !active || event.relatedTarget?.closest?.('.et-usage') === active.trigger.parentElement) return;
    if (event.target.closest?.('.et-usage')) hideTimer = setTimeout(close,150);
  }
  document.addEventListener('pointerover',event=>{
    const trigger = event.target.closest('[data-et-points]');
    if (trigger && event.pointerType==='mouse') show(trigger);
    else if (event.target.closest('.et-popover')) clearTimeout(hideTimer);
  });
  document.addEventListener('focusin',event=>{
    const trigger=event.target.closest('[data-et-points]');
    if(trigger) show(trigger);
    if(event.target.closest('.et-popover'))clearTimeout(hideTimer);
    else if(!trigger && active)close();
  });
  document.addEventListener('pointerout',leave);
  document.addEventListener('click',event=>{
    const trigger=event.target.closest('[data-et-points]');
    if(trigger) {
      if(active?.trigger===trigger && pinned)close();
      else {show(trigger);pinned=true;}
    } else if(active && (event.target.closest('.et-cost-link') || !event.target.closest('.et-usage')))close();
  });
  document.addEventListener('keydown',event=>{if(active && event.key==='Escape'){active.trigger.focus();close();}});
  window.addEventListener('resize',place);
  document.addEventListener('scroll',place,true);
})();

// Shared arrowless tooltips for overflow tags and compact reply metadata.
(() => {
  const tooltip = document.createElement('div');
  tooltip.id = 'overflowInfoTooltip';
  tooltip.className = 'overflow-info-tooltip';
  tooltip.setAttribute('popover','manual');
  tooltip.setAttribute('role','tooltip');
  document.body.append(tooltip);
  let trigger = null;
  let pinned = false;
  let hideTimer;
  function close() {
    clearTimeout(hideTimer);
    tooltip.hidePopover();
    trigger?.removeAttribute('aria-describedby');
    trigger = null;
    pinned = false;
  }
  function show(next) {
    clearTimeout(hideTimer);
    if (trigger === next) return;
    close();
    trigger = next;
    const value = next.dataset.infoTooltip;
    tooltip.replaceChildren();
    if (value.startsWith('[')) {
      for (const label of JSON.parse(value)) {
        const tag = document.createElement('span');
        tag.className = 'market-badge';
        tag.textContent = label;
        tooltip.append(tag);
      }
    } else tooltip.textContent = value;
    next.setAttribute('aria-describedby',tooltip.id);
    tooltip.showPopover();
    const box = next.getBoundingClientRect();
    tooltip.style.left = Math.max(8,Math.min(box.left,innerWidth-tooltip.offsetWidth-8))+'px';
    const above = box.top-tooltip.offsetHeight-6;
    tooltip.style.top = Math.max(8,above >= 8 ? above : Math.min(box.bottom+6,innerHeight-tooltip.offsetHeight-8))+'px';
  }
  document.addEventListener('pointerover',event => {
    const next = event.target.closest('[data-info-tooltip]');
    if (next && event.pointerType === 'mouse') show(next);
    if (tooltip.contains(event.target)) clearTimeout(hideTimer);
  });
  document.addEventListener('focusin',event => {
    const next = event.target.closest('[data-info-tooltip]');
    if (next) show(next);
    else if (!pinned) close();
  });
  document.addEventListener('pointerout',event => {
    if (pinned || !trigger) return;
    if (trigger.contains(event.relatedTarget) || tooltip.contains(event.relatedTarget)) return;
    hideTimer = setTimeout(close,120);
  });
  document.addEventListener('click',event => {
    const next = event.target.closest('[data-info-tooltip]');
    if (next) {
      if (trigger === next && pinned) close();
      else { show(next); pinned = true; }
    } else if (!tooltip.contains(event.target)) close();
  });
  document.addEventListener('keydown',event => { if (event.key === 'Escape') close(); });
  document.addEventListener('scroll',event => { if (!tooltip.contains(event.target)) close(); },true);
  window.addEventListener('resize',close);
})();
