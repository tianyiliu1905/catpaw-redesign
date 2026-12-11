/* Interactive reference for a single location assessment in the design catalog. */
(() => {
  const host = document.getElementById('conversation-flow');
  const team = window.CatPawExpertTeam;
  const round = team.createRound(team.prompt, false);
  const tabs = ['需求问答', '工具执行', '方案确认', '结果总结', '输出完成'];
  const paths = {
    read: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5Z"/><path d="M14 3v5h5"/><path class="tool-icon-read-line" d="M9 13h6"/><path class="tool-icon-read-line" d="M9 17h6"/>',
    table: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M9 9v11M15 9v11"/><path class="tool-icon-table-row" d="M3 14h18"/>',
    process: '<rect x="3" y="4" width="18" height="16" rx="3"/><path d="m7 9 3 3-3 3m6 0h4"/>',
    pause: '<path d="M8 5v14M16 5v14"/>',
    copy: '<path d="M17 6a3 3 0 0 0-3-3H6a3 3 0 0 0-3 3v9a3 3 0 0 0 3 3"/><rect x="8" y="9" width="13" height="12" rx="3"/>',
    like: '<path d="M3 10h4v11H3zM7 11l5-8c2 0 3 1 2 5l-.5 2H20a1.5 1.5 0 0 1 1.5 2l-2 8a2 2 0 0 1-2 1H7"/>',
    play: '<path d="m8 4 11 8-11 8z"/>'
  };
  const icon = name => `<svg class="flow-icon" viewBox="0 0 24 24" aria-hidden="true">${paths[name]}</svg>`;
  let stage = 0;
  let frame = 0;
  let timer;
  let playing = false;
  let playback = 0;
  const motion = window.CatPawLineMotion;
  let decision = '';
  let vote = '';
  host.innerHTML = `<div class="flow-tabs" role="tablist" aria-label="对话流程">${tabs.map((label,i) =>
    `<button type="button" role="tab" id="flow-tab-${i}" aria-controls="flow-panel">${label}</button>`).join('')}</div>
    <div class="slt-catalog-motion" hidden>${motion.controls()} <button type="button" class="flow-action" data-action="replay-text">重播文字</button></div>
    <div role="tabpanel" id="flow-panel" tabindex="0"></div>`;
  const panel = host.querySelector('[role=tabpanel]');
  const tabButtons = [...host.querySelectorAll('[role=tab]')];
  const action = (name, label, primary = false) => `<button type="button" class="flow-action${primary?' primary':''}" data-action="${name}">${label}</button>`;
  function request(recruit) {
    return `<div class="flow-request">${recruit ? `<span class="et-sent-team">${team.avatar(recruit)} ${recruit.name}</span>` : ''}<p>${round.prompt}</p></div>`;
  }
  function examplePicker(value) {
    return `<label class="qa-case-picker">问答场景
      <select data-qa-case><option value="team"${value==='team'?' selected':''}>专家与专家团推荐</option>
      <option value="meal"${value==='meal'?' selected':''}>补充缺失的套餐需求</option></select></label>`;
  }

  // A persistent instance keeps a partially answered questionnaire when the reader changes examples.
  function mealExample(questionId) {
    const api = window.CatPawClarificationDemo;
    const example = document.createElement('div');
    example.className = 'qa-meal-example';
    example.innerHTML = `<div class="flow-request"><p>${api.prompt}</p></div>
      <div class="qa-meal-thread"></div><div class="conversation-composer-wrap"><div class="qa-meal-card"></div><p class="ai-content-notice">内容由 AI 生成</p></div>
      <button type="button" class="flow-action" hidden>重新填写</button>`;
    const thread = example.querySelector('.qa-meal-thread');
    const card = example.querySelector('.qa-meal-card');
    const restart = example.lastElementChild;
    const controller = api.createController({
      thread, host:card, composer:card, questionId, intro:false,
      onChange:phase => { restart.hidden = phase !== 'done'; }
    });
    thread.innerHTML = controller.initial();
    controller.activate(true);
    restart.addEventListener('click',()=>{controller.reset();card.querySelector('button:not(:disabled)')?.focus();});
    return example;
  }

  let questionCase = 'team';
  const flowMeal = mealExample('flow-meal-question');
  const questionCatalog = document.getElementById('ds-question-demo');
  const catalogMeal = mealExample('catalog-meal-question');
  const catalogTeam = document.getElementById('ds-team-question');

  function recommendationCountdown(container, onExpire) {
    let observer;
    let interval;
    return () => {
      observer?.disconnect();
      clearInterval(interval);
      const label = container.querySelector('[data-et-seconds]');
      if (!label) return;
      const card = label.closest('.clarify-card');
      let seconds = 20;
      const update = () => { label.textContent = seconds + ' 秒后自动跳过'; };
      update();
      observer = new IntersectionObserver(([entry]) => {
        if (!container.contains(label)) return;
        clearInterval(interval);
        if (!entry.isIntersecting) return;
        interval = setInterval(() => {
          if (document.hidden) return;
          seconds--;
          if (seconds === 0) onExpire(card.contains(document.activeElement));
          else update();
        }, 1000);
      });
      observer.observe(card);
    };
  }
  const syncCatalogCountdown = recommendationCountdown(catalogTeam, focus => finishCatalogTeam(undefined, focus));
  const syncFlowCountdown = recommendationCountdown(panel, focus => configure(undefined, focus));

  function showCatalogTeam() {
    catalogTeam.innerHTML = team.question('catalog-team-question') + '<p class="ai-content-notice">内容由 AI 生成</p>';
    syncCatalogCountdown();
  }
  function finishCatalogTeam(name, focus) {
    catalogTeam.innerHTML = '<p role="status"></p><button type="button" class="flow-action" data-reset>重新选择</button>';
    catalogTeam.querySelector('[role=status]').textContent = name ? '已选择' + name + '。' : '已跳过，沿用当前配置。';
    syncCatalogCountdown();
    if (focus) catalogTeam.querySelector('[data-reset]').focus();
  }
  showCatalogTeam();
  catalogTeam.addEventListener('click',event=>{
    const button = event.target.closest('button');
    if (!button) return;
    if (button.hasAttribute('data-reset')) {
      showCatalogTeam();
      catalogTeam.querySelector('[data-et-pick]').focus();
    } else if (button.matches('[data-et-pick], [data-et-skip], [data-et-close]')) {
      finishCatalogTeam(button.dataset.etPick, true);
    }
  });
  questionCatalog.insertAdjacentHTML('afterbegin',examplePicker('meal'));
  questionCatalog.append(catalogMeal);
  questionCatalog.querySelector('[data-qa-case]').addEventListener('change',event=>{
    catalogTeam.hidden = event.target.value !== 'team';
    catalogMeal.hidden = !catalogTeam.hidden;
  });
  function question() {
    return examplePicker(questionCase) + (questionCase==='team' ? request(false) + '<p>我会先定位三里屯太古里，再核对竞品分布与到访客群。</p>' + team.question() + '<p class="ai-content-notice">内容由 AI 生成</p>' : '');
  }
  function record(symbol, title, body, active = false) {
    return `<details class="flow-record" data-tool-state="${active?'running':'done'}"><summary><span class="stage-tool-icon">${symbol}</span>${title}</summary><div class="flow-detail">${body}</div></details>`;
  }
  function recruitment() {
    if (round.recruit.kind === 'expert') return record(team.avatar(round.recruit),'已招纳'+round.recruit.name,round.root.children[0].result);
    const members = round.root.children.filter(member=>member.kind==='member');
    const controls = members.map((member,i) => `<button class="et-member" type="button" aria-expanded="false" aria-controls="flow-member-${i}">
      ${team.avatar(member)}${member.name}<img src="assets/chevron-right-figma.svg" width="14" height="14" alt=""></button>`).join('');
    const details = members.map((member,i) => `<div id="flow-member-${i}" class="flow-detail" hidden>
      <p>${member.task}</p><p>${member.result}</p>
      ${(member.children || []).map(child => record(team.avatar(child),'已委派子智能体处理'+child.name,child.result)).join('')}</div>`).join('');
    const portrait = `<img class="flow-expert-avatar" src="${round.recruit.image}" alt="">`;
    return record(portrait,'已招纳'+round.recruit.name,`<div class="flow-members">${controls}</div>${details}`);
  }
  const calls = [
    {
      key:'read', start:0, end:1, symbol:icon('read'),
      get intro(){return round.recruit?.kind === 'expert' ? window.CatPawSanlitun.soloIntro : window.CatPawSanlitun.intro;},
      running:['正在检索三里屯','查询关键词：三里屯。'],
      done:['已定位北京三里屯太古里','POI 2480257 位于北京市朝阳区三里屯路11号。']
    },
    {
      key:'table', start:1, end:2, symbol:icon('table'),
      intro:'接下来按休闲娱乐与生活方式业态提交商圈评估。',
      running:['正在提交选址评估','使用城市编码 110000 和业态编码 35 提交评估。'],
      done:['已提交选址评估','已返回报告任务，等待正文生成。']
    },
    {
      key:'expert', start:2, end:3, symbol:'<img class="flow-expert-avatar" src="assets/capability-market/business-analyst.png" alt="">',
      intro:'先请开店选址评估专家核对点位客流与区域活动量的统计口径。',
      running:['选址专家正在核对两种客流口径','比较点位到访与网格活动人次。'],
      done:['选址专家已分别核对点位客流和区域活动量','点位周末到访比工作日高 54%，区域工作日活动量比周末高 29%。']
    },
    {
      key:'export', start:3, end:6, symbol:icon('process'),
      intro:'报告已返回。我会保留 Markdown 原文，再制作可视化报告。',
      running:['正在后台启动报告预览','已生成 HTML，正在启动本地预览服务。'],
      done:['后台预览任务已结束','已保留报告文件。']
    },
    {
      key:'browser', start:4, end:5, symbol:window.CatPawSanlitun.browserIcon,
      get intro(){return round.team ? window.CatPawSanlitun.reviewNote : '我会打开报告，核对评分卡、竞争分布、客群画像和时段图表。';},
      running:['正在浏览器中检查图表','正在定位客群画像和夜间时段对照图。'],
      done:['已在浏览器中检查报告','综合评分为 54.7/100，选址判定为「备选」。']
    }
  ];
  const lastFrame = Math.max(...calls.map(call => call.end));
  function executionCalls() {
    if (round.recruit?.kind !== 'expert') return calls;
    const expert = round.root.children[0];
    return calls.map(call => call.key === 'expert' ? {
      ...call, symbol:team.avatar(expert), intro:expert.task,
      running:[expert.name+'正在核对经营假设',expert.task],
      done:[expert.name+'已完成经营分析',expert.result]
    } : call);
  }
  function execution() {
    const blocks = executionCalls().map(call => {
      const recruited = call.key === 'read' && round.team
        ? `<div class="flow-tool-group" data-from="${call.start}">${recruitment()}</div>` : '';
      const delegation = call.key === 'expert' && round.team ?
        `<p data-from="2">竞争格局专家核对近距竞品，客群研究专家复核到访人群。</p><div class="flow-tool-group" data-from="2">
        ${record(team.avatar(round.root.children.find(member=>member.name==='竞争格局专家').children[0]),'竞争格局专家已委派子智能体核对竞品数据','已分开记录设施统计与竞品名单的统计口径。')}</div>` : '';
      return delegation + `<p data-from="${call.start}">${call.intro}</p>
        ${recruited}
        <details class="flow-record" data-from="${call.start}" data-call="${call.key}">
          <summary><span class="stage-tool-icon">${call.symbol}</span><span class="stage-tool-copy"></span></summary>
          <div class="flow-detail"></div>
        </details>`;
    }).join('');
    return request(round.recruit) + `<div class="flow-tools-bar">${action('prev-frame','上一步')}${action('play','播放动画')}${action('next-frame','下一步')}</div>
      ${blocks}<p data-from="5">报告的 HTML 可视化版与 Markdown 原文均已生成。</p>
      <div data-from="${lastFrame}">${action('review','查看待确认方案')}</div>`;
  }
  function updateExecution(animate=false) {
    const arriving = [];
    for (const item of panel.querySelectorAll('[data-from]')) {
      const visible = frame >= Number(item.dataset.from);
      if (visible && item.hidden) {
        if (item.tagName === 'DIV') arriving.push(...item.children);
        else arriving.push(item);
      }
      item.hidden = !visible;
      if (!visible && item.matches('details')) item.open = false;
    }
    for (const call of executionCalls()) {
      const row = panel.querySelector(`[data-call="${call.key}"]`);
      const state = frame < call.end ? 'running' : 'done';
      if (row.dataset.toolState === state) continue;
      row.dataset.toolState = state;
      const [title,detail] = call[state];
      row.querySelector('.stage-tool-copy').textContent = title;
      row.querySelector('.flow-detail').textContent = detail;
    }
    panel.querySelector('[data-action=prev-frame]').disabled = frame === 0;
    panel.querySelector('[data-action=next-frame]').disabled = frame === lastFrame;
    panel.querySelector('[data-action=play]').innerHTML = icon(playing?'pause':'play') +
      (playing?'暂停动画':frame===lastFrame?'重播动画':'播放动画');
    panel.classList.toggle('flow-paused',!playing);
    return animate ? motion.play(arriving) : Promise.resolve();
  }
  function confirmation() {
    return `<p>选址评估已完成。三里屯客群年轻，但近距同业态竞争密集。</p>
      ${record(icon('read'),'已核对报告正文','核心圈层竞品 2,298 家，500 米内有 295 家。')}
      <div class="flow-confirm"><strong>要在结论里附上关键数据吗？</strong><p>回复中会列出近距竞品数量、年轻客群占比和周末到访情况。</p>
      ${decision ? `<span class="flow-muted">${decision==='include'?'已选择附上关键数据':'已选择仅保留结论'}</span> ${action('revise','更改选择')}` :
        action('include','附上关键数据',true)+action('omit','仅保留结论')}</div>
      ${decision ? '<p>我会按你确认的范围整理最终回复。</p>'+action('finish','查看总结') : ''}`;
  }
  function result() {
    return request(round.recruit) + window.CatPawSanlitun.execution(round.recruit ? recruitment() : '',round.recruit?.kind === 'expert') +
      `<div class="flow-result">${window.CatPawSanlitun.delivery(decision!=='omit')}</div>
      <div class="flow-meta"><button data-action="copy" aria-label="复制回复" title="复制回复">${icon('copy')}</button>
      ${[['up','点赞'],['down','点踩']].map(([key,label])=>`<button data-action="${key}" aria-label="${label}" title="${label}" aria-pressed="${vote===key}">${icon('like')}</button>`).join('')}
      <time>11:40</time>${team.roundPoints(round)}<span role="status"></span></div>
      <div class="flow-composer"><textarea rows="1" aria-label="后续问题草稿" placeholder="继续对话"></textarea></div><p class="ai-content-notice">内容由 AI 生成</p>`;
  }
  function stop() {
    playing=false;
    playback++;
    clearTimeout(timer);
    motion.finish();
  }
  function render() {
    tabButtons.forEach((tab,i) => {tab.setAttribute('aria-selected',String(stage===i)); tab.tabIndex = stage===i ? 0 : -1;});
    const controls = host.querySelector('.slt-catalog-motion');
    controls.hidden = stage!==1 && stage!==3;
    controls.querySelector('[data-action=replay-text]').hidden = stage!==3;
    panel.setAttribute('aria-labelledby',tabButtons[stage].id);
    panel.innerHTML = [question,execution,confirmation,result,result][stage]();
    if (stage===0 && questionCase==='meal') panel.append(flowMeal);
    syncFlowCountdown();
    panel.dataset.stage = stage;
    if (stage === 1) panel.querySelectorAll('[data-from]').forEach(item=>{item.hidden=true;});
  }
  async function advancePlayback(id) {
    await updateExecution(true);
    if (id!==playback) return;
    if (frame===lastFrame) {
      playing=false;
      updateExecution();
      return;
    }
    timer=setTimeout(()=>{frame++; advancePlayback(id);},1200);
  }
  function play(restart=false) {
    stop();
    if (restart || frame===lastFrame) {
      frame=0;
      panel.querySelectorAll('[data-from]').forEach(item=>{item.hidden=true;});
    }
    playing=true;
    advancePlayback(playback);
  }
  function replayResult() {
    motion.play(motion.replyItems(panel));
  }
  function select(i,focus=false) {
    stop();
    stage=i;
    render();
    if(i===1) {
      frame=lastFrame;
      if(!matchMedia('(prefers-reduced-motion: reduce)').matches) play(true); else updateExecution();
    }
    if(i===3) replayResult();
    if(focus) tabButtons[i].focus();
  }
  host.addEventListener('change',event=>{
    if (event.target.matches('[data-qa-case]')) {
      questionCase = event.target.value;
      render();
      panel.querySelector('[data-qa-case]').focus({preventScroll:true});
      return;
    }
  });
  function configure(name, focus) {
    team.configureRound(round,Boolean(name),undefined,name);
    decision=''; vote='';
    select(1,focus);
  }
  host.addEventListener('click',async event=>{
    const button=event.target.closest('button');
    if(!button) return;
    const roster = button.closest('.flow-members');
    if (roster) {
      const open = button.getAttribute('aria-expanded') === 'false';
      for (const member of roster.children) {
        const expanded = open && member === button;
        member.setAttribute('aria-expanded',String(expanded));
        document.getElementById(member.getAttribute('aria-controls')).hidden = !expanded;
      }
      return;
    }
    if(tabButtons.includes(button)) return select(tabButtons.indexOf(button));
    if(button.matches('[data-et-pick], [data-et-skip], [data-et-close]')) return configure(button.dataset.etPick, true);
    const cmd=button.dataset.action;
    if(cmd==='replay-text') return replayResult();
    if(cmd==='play') {
      if(playing){stop(); updateExecution();} else play();
      panel.querySelector('[data-action=play]').focus();
    } else if(cmd==='prev-frame'||cmd==='next-frame') {
      stop();
      frame += cmd==='next-frame' ? 1 : -1;
      updateExecution(cmd==='next-frame');
      if (button.disabled) panel.querySelector('[data-action=play]').focus({preventScroll:true});
    } else if(cmd==='review') select(2,true);
    else if(cmd==='include'||cmd==='omit') {
      decision=cmd; render(); panel.querySelector('[data-action=finish]').focus();
    } else if(cmd==='revise') {
      decision=''; render(); panel.querySelector('[data-action=include]').focus();
    } else if(cmd==='finish') select(3,true);
    else if(cmd==='up'||cmd==='down') {
      vote=vote===cmd?'':cmd;
      panel.querySelectorAll('.flow-meta [aria-pressed]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.action===vote)));
    } else if(cmd==='copy') {
      const status=panel.querySelector('[role=status]');
      try {await navigator.clipboard.writeText(panel.querySelector('.flow-result').innerText);status.textContent='已复制';}
      catch {status.textContent='请选中回复并复制';}
    }
  });
  host.addEventListener('keydown',event=>{
    const i=tabButtons.indexOf(event.target);
    if(i<0) return;
    const next={ArrowRight:(i+1)%tabs.length,ArrowLeft:(i+tabs.length-1)%tabs.length,Home:0,End:tabs.length-1}[event.key];
    if(next!==undefined){event.preventDefault();select(next,true);}
  });
  document.querySelector('main').addEventListener('catalogchange',()=>{
    if(!host.getClientRects().length){stop();if(stage===1){frame=lastFrame;updateExecution();}}
  });
  render();
})();
