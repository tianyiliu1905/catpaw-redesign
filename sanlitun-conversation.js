/* A local replay of the visible 妙手 conversation. No recorded commands are executed. */
window.CatPawSanlitun = (() => {
  const title = '三里屯商圈竞争环境与客群画像分析';
  const prompt = '分析一下三里屯商圈周边的竞争环境和客群画像';
  const intro = '我将作为选址规划专家查询三里屯商圈的实际数据。我会先检索三里屯的真实 POI，再提交针对「休闲娱乐 / 生活方式」业态的商圈竞争环境与客群报告。';
  const file = '三里屯商圈竞争与客群评估报告';
  const folder = './reports/sanlitun-2026-12-09/';
  const escape = s => s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
  const paragraphs = [
    '<strong>三里屯太古里可列为备选。</strong>休闲娱乐与生活方式业态的选址评分为 54.7/100。',
    '500 米内有 295 家同业态门店。到访者中 69% 为 18–34 岁，周末日均到访量比工作日高 54%。',
    '建议先核实目标铺位的租金和近邻门店的实际客流，再小规模测试日间短时体验项目。'
  ];
  // Tool labels follow the original groups. Results are compact display excerpts.
  const lookup = [
    ['Login with verification code','Bash\n$ python scripts/login.py --phone "••••" --code "••••••"\n{"status": "LOGIN_SUCCESS"}'],
    ['Search POI for Sanlitun',`Bash
$ python scripts/search_poi.py --keywords "三里屯"
匹配 5 条。已选中北京三里屯太古里（POI 2480257）。
该购物中心位于北京市朝阳区三里屯路11号。`],
    ['Inspect categories reference for leisure','休闲娱乐与生活方式对应的类别编号为 35。'],
    ['List leisure subcategories','娱乐体验、休闲运动、养生保健、玩乐活动'],
    ['Find Beijing city_id from region tree','北京市的 city_id 为 110000。'],
    ['Inspect region tree structure','核对城市与行政区层级。'],
    ['Count region levels','检查地区树的层级数量。'],
    ['Submit location assessment report task','Bash\n$ python scripts/submit_report.py --report-type location_assessment …\npoi_id: 2480257\ncity_id: 110000\ncategory_id: 35\n任务已提交，当前状态为 pending。可使用 report_result 查询结果。'],
    ['Poll report result','报告生成中。'],['Poll report result again','报告生成中。'],
    ['Poll until report completes','等待选址评估返回。'],['Continue polling report','报告仍在生成。']
  ];
  const polling = [
    ['Continue polling report','等待报告生成。'],['Poll report status again','查询当前任务状态。'],
    ['Poll report status again','继续等待返回结果。'],['Inspect last poll payload','检查上一次查询的返回内容。'],
    ['Poll report status again','报告已生成，可以提取正文。']
  ];
  const extraction = [['Extract report text','提取报告正文到 report_raw.md。'],['Check for literal escape sequences','正文没有转义残留。']];
  const files = [
    ['List report headings','正文共十二章，从综合选址结论到选址策略建议。'],
    ...['',' L170-309',' L309-448',' L449-608',' L449-528',' L528-607'].map(range =>
      [`${range===' L449-608'?'读取文件失败':'已读取文件'} report_raw.md${range}`,range===' L449-608'?'本次读取失败，随后分为两段读取。':'读取报告原文章节。']),
    ['List workspace contents','检查报告输出目录。'],['Create output dir and copy markdown',folder.slice(2)+file+'.md']
  ];
  const charts = [
    ...[319,236,191,109,619].map((n,i)=>[`已创建 _p${i+1}.html +${n} -0`,'写入可视化报告片段。']),
    ['已编辑 _p1.html +3 -3','调整报告模板。'],['Concatenate parts and validate chart ids','合并报告片段并校验图表标识。'],
    ['Inspect poi-mix chart block','核对设施构成图表。'],['已编辑 '+file+'.html +9 -5','更新设施构成图表。'],
    ['Opening the report in browser','打开 HTML 报告。'],['Serve report directory over HTTP','启动本地预览。'],
    ['Rendering the report page','渲染报告页面。'],['Checking score charts','核对评分雷达图。'],
    ['Checking competition charts','查看竞争分布图。'],['Locate traffic chart config','定位交通图表配置。'],
    ['已编辑 '+file+'.html +13 -2','更新交通图表。'],['Add color note to traffic chart caption','补充交通图例说明。'],
    ['Checking audience charts','核对客群画像。'],['Inspecting page state','检查预览页面状态。'],
    ['Restart local HTTP server persistently','重新启动预览服务。'],['Checking audience charts','复核客群图表。'],
    ['Scrolling to audience section','定位客群画像章节。'],['Checking page end','查看报告末尾。'],
    ['Checking travel mode chart','核对出行结构。'],['Checking hourly demand charts','核对分时需求。'],
    ['Force all x labels on the night comparison chart','显示夜间对照图的全部横轴标签。'],
    ['Checking gauge card','查看评分卡。'],['Checking gauge card','复核评分显示。'],
    ['Run static server in background task','在后台运行本地预览。'],['Checking gauge card','复核评分卡。'],
    ['Scrolling to gauge','定位综合评分。'],['Checking gauge and mix charts','核对评分与业态构成。'],
    ['Checking gauge card','确认评分卡。'],['停止任务','停止临时预览任务。'],['生成产物',file+'.html / '+file+'.md']
  ];
  const browserIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="12" rx="3"/><path d="M3 13h18m-9 3v4m-4 0h8"/></svg>';
  const terminal = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="3"/><path d="m7 9 3 3-3 3m6 0h4"/></svg>';
  const bulb = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 17c0-3-4-4-4-8a7 7 0 0 1 14 0c0 4-4 5-4 8M9 18h6m-5 3h4"/></svg>';
  function disclosure(label,body,symbol=terminal,open=false,running='') {
    if (running) {
      return `<details class="slt-record stage-tool-call" data-slt-running="${running}"><summary>
        <span class="stage-tool-icon" aria-hidden="true">${symbol}</span><span class="stage-tool-copy slt-label">${label}</span>
        <svg viewBox="0 0 24 24" class="ic stage-call-chevron" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>
        </summary><div class="slt-content stage-call-details"><span class="slt-running-detail">${running}…</span><div class="slt-output">${body}</div></div></details>`;
    }
    return `<details class="slt-record"${open?' open':''}><summary>${symbol}<span class="slt-label">${label}</span></summary><div class="slt-content">${body}</div></details>`;
  }
  function group(label,records,open=false,running='',symbol=terminal) {
    return disclosure(label,records.map(([name,detail],i)=>{
      const lookupIndex = lookup.indexOf(records[i]);
      const thought = i===0 || lookupIndex >= 0 && ![9,11].includes(lookupIndex) ? disclosure('思考完成',escape(detail.split('\n').at(-1)),bulb) : '';
      return thought+disclosure(escape(name),`<pre>${escape(detail)}</pre>`);
    }).join(''),symbol,open,running);
  }
  // Expert-team coordination records: assigning tasks to members and messaging a member.
  const assignIcon = '<svg class="slt-filled-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M3.5 7.25004C3.5 4.76474 5.51471 2.75 8 2.75C10.4853 2.75 12.5 4.76474 12.5 7.25004C12.5 9.73533 10.4853 11.7501 8 11.7501C5.51471 11.7501 3.5 9.73533 3.5 7.25004ZM8 4.25C6.34315 4.25 5 5.59316 5 7.25004C5 8.90692 6.34315 10.2501 8 10.2501C9.65685 10.2501 11 8.90692 11 7.25004C11 5.59316 9.65685 4.25 8 4.25Z" fill-rule="evenodd" clip-rule="evenodd"/><path d="M15.6032 15.1157C16.174 14.8836 16.8121 14.75 17.5003 14.75C20.2959 14.75 22.25 16.9434 22.25 19C22.25 19.4142 22.5858 19.75 23 19.75C23.4142 19.75 23.75 19.4142 23.75 19C23.75 16.0566 21.0648 13.25 17.5003 13.25C16.6156 13.25 15.7858 13.4222 15.0382 13.7262C14.6545 13.8822 14.4699 14.3197 14.6259 14.7034C14.7819 15.0872 15.2195 15.2717 15.6032 15.1157Z"/><path d="M1.75 20.5C1.75 17.9835 4.29449 15.25 8.00041 15.25C11.7062 15.25 14.25 17.9834 14.25 20.5C14.25 20.9142 14.5858 21.25 15 21.25C15.4142 21.25 15.75 20.9142 15.75 20.5C15.75 17.0166 12.3892 13.75 8.00041 13.75C3.61176 13.75 0.25 17.0165 0.25 20.5C0.25 20.9142 0.585786 21.25 1 21.25C1.41421 21.25 1.75 20.9142 1.75 20.5Z"/><path d="M17.5 4.75C15.567 4.75 14 6.31701 14 8.25C14 10.183 15.567 11.75 17.5 11.75C19.4329 11.75 20.9999 10.183 20.9999 8.25C20.9999 6.31701 19.4329 4.75 17.5 4.75ZM15.5 8.25C15.5 7.14542 16.3954 6.25 17.5 6.25C18.6045 6.25 19.4999 7.14542 19.4999 8.25C19.4999 9.35458 18.6045 10.25 17.5 10.25C16.3954 10.25 15.5 9.35458 15.5 8.25Z" fill-rule="evenodd" clip-rule="evenodd"/></svg>';
  const messageIcon = '<svg class="slt-filled-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8.98899 5.30778C10.169 2.90545 12.6404 1.25 15.5 1.25C19.5041 1.25 22.75 4.49594 22.75 8.5C22.75 9.57209 22.5168 10.5918 22.0977 11.5093C21.9883 11.7488 21.967 11.975 22.0156 12.1568L22.143 12.6328C22.5507 14.1566 21.1566 15.5507 19.6328 15.143L19.1568 15.0156C19.0215 14.9794 18.8616 14.982 18.6899 15.0307C18.1798 19.3775 14.4838 22.75 10 22.75C8.65003 22.75 7.36949 22.4438 6.2259 21.8963C5.99951 21.7879 5.7766 21.7659 5.59324 21.815L4.3672 22.143C2.84337 22.5507 1.44927 21.1566 1.857 19.6328L2.18504 18.4068C2.2341 18.2234 2.21211 18.0005 2.10373 17.7741C1.55623 16.6305 1.25 15.35 1.25 14C1.25 9.50945 4.63273 5.80897 8.98899 5.30778ZM10.735 5.28043C15.0598 5.64011 18.4914 9.14511 18.736 13.5016C18.9986 13.4766 19.2714 13.4935 19.5445 13.5666L20.0205 13.694C20.4293 13.8034 20.8034 13.4293 20.694 13.0205L20.5666 12.5445C20.4095 11.9571 20.5119 11.3708 20.7333 10.8861C21.0649 10.1602 21.25 9.35275 21.25 8.5C21.25 5.32436 18.6756 2.75 15.5 2.75C13.5181 2.75 11.7692 3.75284 10.735 5.28043ZM10 6.75C5.99594 6.75 2.75 9.99594 2.75 14C2.75 15.121 3.00392 16.1807 3.45667 17.1264C3.69207 17.6181 3.79079 18.2087 3.63407 18.7945L3.30602 20.0205C3.19664 20.4293 3.57066 20.8034 3.97949 20.694L5.20553 20.3659C5.79126 20.2092 6.38191 20.3079 6.87362 20.5433C7.81932 20.9961 8.87896 21.25 10 21.25C14.0041 21.25 17.25 18.0041 17.25 14C17.25 9.99594 14.0041 6.75 10 6.75Z" fill-rule="evenodd" clip-rule="evenodd"/></svg>';
  const assignRows = [
    ['竞争格局专家','核对三里屯太古里核心圈层内休闲娱乐与生活方式业态的竞品名单和数量。要求：区分设施统计与门店口径的差异，标注头部品牌和近半年新开门店，必要时委派子智能体并行核对。'],
    ['客群研究专家','复核点位到访与区域活动量的差异。要求：按工作日和周末拆分 18–34 岁核心客群占比，单独说明夜间时段的需求变化，并注明数据来源。'],
    ['开店选址评估专家','结合竞品密度和客群结论，复核点位与区域的客流口径。要求：给出休闲娱乐业态的选址评分和铺位实地核验建议，结论需引用另外两位专家的数据。']
  ];
  const syncMessageRows = [
    ['竞争格局专家','报告生成期间请优先核对三里屯太古里 500 米内的头部同业态品牌与近半年新开门店，区分设施统计与门店清单口径。'],
    ['客群研究专家','请补充工作日与周末夜间时段的到访客群对比，重点标注 18–34 岁核心客群的消费偏好与停留时长。']
  ];
  const messageRows = [
    ['开店选址评估专家','竞争格局专家已返回核对结果：核心圈层同业态竞品 2,298 家（设施统计的 2,302 家为不同口径）。请以此为准复核客流口径，并在评分说明里注明数据来源。']
  ];
  const memberAvatars = {
    '选址规划专家': 'assets/expert-teams/collaboration-planner.jpg',
    '竞争格局专家': 'assets/expert-teams/data-analyst.jpg',
    '客群研究专家': 'assets/expert-teams/strategy-advisor.jpg',
    '开店选址评估专家': 'assets/expert-teams/group-portraits/location-assessment-v1.png',
    '竞品数据核对': 'assets/subagent-soft-geometric/14-purple.svg',
    '图表核对': 'assets/subagent-soft-geometric/11.svg'
  };
  function dispatchRecord(label,verb,symbol,rows,running) {
    const body = `<div class="slt-dispatch-list">${rows.map(([name,text,avatarSrc])=>{
      const src = avatarSrc || memberAvatars[name] || '';
      const avatarImg = src ? `<img class="slt-dispatch-avatar" src="${src}" alt="">` : '';
      return `<div class="slt-dispatch-row" data-dispatch-row><div class="slt-dispatch-main"><span class="slt-dispatch-prefix">${verb}<button type="button" class="slt-dispatch-mention" data-summary-agent="${escape(name)}" data-agent-detail="${escape(text)}" data-agent-status="执行中" data-agent-avatar="${src}">${avatarImg}<span>${escape(name)}</span></button></span><span class="slt-dispatch-text">${escape(text)}</span></div><button type="button" class="slt-dispatch-toggle" aria-expanded="false" aria-label="展开全部内容" hidden><svg viewBox="0 0 16 16" aria-hidden="true"><path class="slt-icon-expand" d="m5 6 3-3 3 3M5 10l3 3 3-3"/><path class="slt-icon-collapse" d="m5 4 3 3 3-3M5 12l3-3 3 3"/></svg></button></div>`;
    }).join('')}</div>`;
    return disclosure(label,body,symbol,false,running);
  }
  function assignTeamRecord(rows = assignRows, running = '') {
    return dispatchRecord('指派任务给团队伙伴','指派任务给',assignIcon,rows,running);
  }
  function sendMessageRecord(rows = messageRows, running = '') {
    return rows.map(row => {
      const [name, , avatarSrc] = row;
      const src = avatarSrc || memberAvatars[name] || '';
      const symbol = src ? `<img src="${src}" alt="">` : messageIcon;
      const runningLabel = running ? (running === '正在发送消息' ? `正在发送信息给${name}` : running) : '';
      return dispatchRecord(`发送信息给${name}`,'发送给',symbol,[row],runningLabel);
    }).join('');
  }
  function expertReview(teamRow) {
    return `${teamRow ? `<p>竞争格局专家已委派子智能体核对竞品名单，客群研究专家会复核点位到访和区域活动量的差异。</p>
      ${disclosure('接收竞品数据核对的信息','核心圈层内同业态竞品 2,298 家，设施统计中的 2,302 家使用不同口径。','<img src="assets/subagent-soft-geometric/14-purple.svg" alt="">',false,'正在接收竞品数据核对的信息')}
      <p>我把竞品核对结果发给开店选址评估专家，请它按统一口径复核客流。</p>
      ${sendMessageRecord(messageRows,'正在发送消息')}` : ''}
      <p>我会请开店选址评估专家复核点位和区域的客流口径，再整理可视化报告。</p>
      ${disclosure('接收开店选址评估专家的信息','点位周末日均到访比工作日高 54%，区域工作日活动量比周末高 29%。','<img src="assets/expert-teams/group-portraits/location-assessment-v1.png" alt="">',false,'正在接收开店选址评估专家的信息')}`;
  }
  const soloIntro = '我会先检索三里屯的点位和业态数据，再请经营分析专家结合到访客流核对收入与成本假设。';
  const reviewNote = '我会委派「网站设计」制作报告页面，由「图表核对」逐项核对评分卡、客群画像和时段图表。';
  function processRows(recruitmentRow, soloReview) {
    return `${soloReview ? '' : recruitmentRow}
      <p>${soloReview ? soloIntro : intro}</p>
      ${soloReview || !recruitmentRow ? '' : `<p>我来给专家团成员分别指派任务，三位专家并行工作。</p>${assignTeamRecord(assignRows,'正在指派任务给团队伙伴')}`}
      ${group('已定位北京三里屯太古里',lookup.slice(0,3),false,'正在登录并检索三里屯 POI')}
      <p>已找到北京三里屯太古里。接下来按休闲娱乐与生活方式业态提交评估，核对核心圈层的竞品分布和到访客群。</p>
      ${group('已提交选址评估任务',lookup.slice(3,8),false,'正在核对业态并提交选址评估')}
      <p>报告还在生成中（选址报告通常需要几分钟），我继续等待。</p>
      ${soloReview || !recruitmentRow ? '' : `<p>趁报告生成，我把重点核验要求同步发给竞争格局专家和客群研究专家。</p>${sendMessageRecord(syncMessageRows,'正在发送消息')}`}
      ${group('已收到选址报告',lookup.slice(8).concat(polling),false,'正在查询后台报告进度')}
      <p>报告已生成完成，正在提取正文。</p>
      ${group('已提取报告正文',extraction,false,'正在提取并检查 Markdown 正文')}
      ${soloReview ? recruitmentRow : expertReview(recruitmentRow)}
      <p>正文没有转义残留，无需解压处理。现在生成可视化 HTML。</p>
      ${group('已查看文件、运行命令',files,false,'正在读取报告章节')}
      <p>现在开始生成可视化报告。</p>
      ${group('已生成可视化报告',charts.slice(0,9),false,'正在写入报告并核对图表配置')}
      ${group('已在后台启动报告预览',charts.slice(9,11),false,'正在后台启动本地预览')}
      <p>${recruitmentRow && !soloReview ? reviewNote : '我会在浏览器中核对评分卡、客群画像和夜间时段图表，再交付两份报告。'}</p>
      ${group('已在浏览器中核对报告图表',charts.slice(11,-2),false,'正在浏览器中检查报告图表',browserIcon)}
      ${group('后台预览任务已结束',charts.slice(-2),false,'正在停止后台预览服务')}`;
  }
  function liveExecution(recruitmentRow, soloReview = false) {
    return `<div class="slt-reply slt-log">${processRows(recruitmentRow, soloReview)}</div>`;
  }
  function processedHistory(rows,label='已处理') {
    return `<div class="slt-reply"><details class="slt-history"><summary><span>${label}</span></summary><div class="slt-log">${rows}</div></details></div>`;
  }
  function execution(recruitmentRow, soloReview = false) {
    return processedHistory(processRows(recruitmentRow, soloReview),'已处理 35m 24s');
  }
  function delivery(full=true){
    const reports = [
      { extension: 'html', icon: 'html', size: '121.5 K' },
      { extension: 'md', icon: 'markdown', size: '60.5 K' }
    ];
    const downloadSvg = '<svg viewBox="0 0 24 24" class="ic" aria-hidden="true"><path d="M11.25 13.3951V2.01293C11.25 1.59158 11.5858 1.25 12 1.25C12.4142 1.25 12.75 1.59158 12.75 2.01293V13.3951L16.4697 9.61139C16.7626 9.31345 17.2374 9.31345 17.5303 9.61139C17.8232 9.90933 17.8232 10.3924 17.5303 10.6903L12.5303 15.7765C12.3897 15.9196 12.1989 16 12 16C11.8011 16 11.6103 15.9196 11.4697 15.7765L6.46967 10.6903C6.17678 10.3924 6.17678 9.90933 6.46967 9.61139C6.76256 9.31345 7.23744 9.31345 7.53033 9.61139L11.25 13.3951Z" fill="currentColor" stroke="none"/><path d="M21.2116 18.2635C21.2494 17.7887 21.25 17.1789 21.25 16.3039V13.0197C21.25 12.5946 21.5858 12.25 22 12.25C22.4142 12.25 22.75 12.5946 22.75 13.0197V16.3369C22.75 17.1711 22.75 17.844 22.7066 18.3889C22.662 18.9499 22.5676 19.4426 22.3413 19.8986C21.9817 20.6228 21.4081 21.2116 20.7025 21.5805C20.2582 21.8128 19.7781 21.9097 19.2315 21.9555C18.7006 22 18.045 22 17.2321 22H6.76788C5.95505 22 5.29944 22 4.76853 21.9555C4.2219 21.9097 3.74175 21.8128 3.29753 21.5805C2.59193 21.2115 2.01825 20.6228 1.65873 19.8986C1.43238 19.4426 1.33803 18.9499 1.29336 18.3889C1.24999 17.844 1.24999 17.1712 1.25 16.3369V13.0197C1.25 12.5946 1.58579 12.25 2 12.25C2.41421 12.25 2.75 12.5946 2.75 13.0197V16.3039C2.75 17.1789 2.75058 17.7887 2.78838 18.2635C2.82546 18.7293 2.8946 18.997 2.99524 19.1997C3.21095 19.6341 3.55516 19.9874 3.97852 20.2089C4.17604 20.3121 4.4368 20.383 4.89068 20.4211C5.35331 20.4599 5.94755 20.4605 6.8 20.4605H17.2C18.0525 20.4605 18.6467 20.4599 19.1093 20.4211C19.5632 20.383 19.824 20.3121 20.0215 20.2089C20.4448 19.9875 20.789 19.6341 21.0048 19.1997C21.1054 18.997 21.1745 18.7293 21.2116 18.2635Z" fill="currentColor" stroke="none"/></svg>';
    const shareSvg = '<svg viewBox="0 0 24 24" class="ic" aria-hidden="true"><path d="M10.1348 1.90034C10.5751 1.89664 10.9354 2.25011 10.9395 2.69038C10.9432 3.13083 10.5888 3.4912 10.1484 3.49507C8.55778 3.50856 7.39389 3.56042 6.49609 3.73628C5.62067 3.90778 5.05672 4.1864 4.62402 4.61909C4.11559 5.12752 3.81663 5.82055 3.6582 6.99897C3.49669 8.20035 3.49512 9.78233 3.49512 11.998C3.49512 14.2134 3.4967 15.7948 3.6582 16.996C3.81663 18.1745 4.1156 18.8675 4.62402 19.3759C5.13245 19.8844 5.8255 20.1833 7.00391 20.3417C8.20519 20.5032 9.78657 20.5048 12.002 20.5048C14.2176 20.5048 15.7995 20.5032 17.001 20.3417C18.1793 20.1833 18.8725 19.8844 19.3809 19.3759C19.8136 18.9433 20.0923 18.3792 20.2637 17.5039C20.4395 16.606 20.4914 15.4422 20.5049 13.8515C20.5087 13.4111 20.8691 13.0568 21.3096 13.0605C21.7498 13.0646 22.1033 13.4248 22.0996 13.8652C22.0861 15.4503 22.0368 16.7504 21.8291 17.8105C21.6171 18.8928 21.2306 19.782 20.5088 20.5039C19.6546 21.3581 18.5691 21.7406 17.2139 21.9228C15.8924 22.1005 14.2009 22.0996 12.0557 22.0996H11.9492C9.80403 22.0996 8.11254 22.1005 6.79102 21.9228C5.43576 21.7406 4.35031 21.3581 3.49609 20.5039C2.64189 19.6496 2.25938 18.5642 2.07715 17.2089C1.89948 15.8875 1.90038 14.1959 1.90039 12.0507V11.9443C1.90038 9.79908 1.89948 8.1076 2.07715 6.78608C2.25938 5.43084 2.64189 4.34537 3.49609 3.49116C4.21792 2.76934 5.10709 2.38288 6.18945 2.17085C7.24962 1.96318 8.54958 1.91378 10.1348 1.90034ZM16.0869 2.13374C16.3984 1.82226 16.9033 1.82231 17.2148 2.13374L21.8662 6.78511C22.1776 7.09662 22.1777 7.60157 21.8662 7.91304L17.2148 12.5644C16.9033 12.8755 16.3983 12.8757 16.0869 12.5644C15.7754 12.2529 15.7754 11.747 16.0869 11.4355L19.376 8.14643H13.8604C12.4526 8.14647 11.6249 8.83273 11.3379 9.12104L11.1592 9.30073L10.9814 9.47749C10.6931 9.76447 10.0068 10.5923 10.0068 11.9999V14.791C10.0067 15.2313 9.64942 15.5878 9.20898 15.5878C8.76869 15.5877 8.41131 15.2312 8.41113 14.791V11.9999C8.41113 10.026 9.3853 8.81549 9.85645 8.34663L10.207 7.99604C10.6759 7.5249 11.8865 6.55076 13.8604 6.55073H19.376L16.0869 3.26167C15.7756 2.95021 15.7756 2.44523 16.0869 2.13374Z" fill="currentColor" stroke="none"/></svg>';
    const moreSvg = '<svg viewBox="0 0 24 24" class="ic" aria-hidden="true"><g fill="currentColor" stroke="none"><circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/></g></svg>';
    const cards = reports.map(({ extension, icon, size }) => {
      const name = file + '.' + extension;
      const href = folder + name;
      const preview = `href="${href}" target="_blank" rel="noopener" data-slt-preview`;
      const saveLabel = '下载';
      return `<div class="conversation-artifact" data-background-artifact-name="${name}">
        <a class="conversation-artifact-open" ${preview} aria-label="打开产物：${name}"><span class="conversation-artifact-icon"><img src="assets/artifact-${icon}.svg" alt=""></span><span class="conversation-artifact-info"><strong>${name}</strong><small class="conversation-artifact-meta"><span>${size}</span><span aria-hidden="true">打开</span></small></span></a>
        <div class="conversation-artifact-actions">
          <a class="conversation-artifact-quick-action" href="${href}" download="${name}" target="_blank" rel="noopener" data-tooltip="${saveLabel}" data-tooltip-placement="top" aria-label="${saveLabel}：${name}">${downloadSvg}</a>
          <button class="conversation-artifact-quick-action" type="button" data-artifact-quick-action="share" data-tooltip="分享" data-tooltip-placement="top" aria-label="分享：${name}">${shareSvg}</button>
          <button class="conversation-artifact-more" type="button" aria-label="${name}的更多操作" aria-haspopup="menu" aria-expanded="false" aria-controls="conversationArtifactMenu">${moreSvg}</button>
        </div>
      </div>`;
    }).join('');
    return `<div class="slt-reply"><div class="slt-body"><p>${(full?paragraphs:[paragraphs[0],paragraphs[2]]).join('')}</p></div>
    <section class="slt-artifacts artifact-card-list" aria-label="交付文件"><div class="artifact-card-group">${cards}</div></section></div>`;
  }
  return {title,prompt,intro,soloIntro,reviewNote,browserIcon,assignTeamRecord,sendMessageRecord,liveExecution,processedHistory,execution,delivery};
})();

document.addEventListener('click',event => {
  const link = event.target.closest('[data-slt-preview]');
  if (link && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) {
    event.preventDefault();
    const name = decodeURIComponent(new URL(link.href).pathname.split('/').pop());
    document.dispatchEvent(new CustomEvent('slt-open-report', {detail:{name}}));
    return;
  }
  const toggle = event.target.closest('.slt-dispatch-toggle');
  const row = toggle ? toggle.closest('[data-dispatch-row]') : event.target.closest('[data-dispatch-row].is-expandable .slt-dispatch-text')?.closest('[data-dispatch-row]');
  if (row) {
    const expanded = row.classList.toggle('is-expanded');
    const btn = row.querySelector('.slt-dispatch-toggle');
    if (btn) {
      btn.setAttribute('aria-expanded', String(expanded));
      btn.setAttribute('aria-label', expanded ? '收起内容' : '展开全部内容');
    }
  }
});

function syncDispatchOverflow(scope = document) {
  scope.querySelectorAll?.('[data-dispatch-row]').forEach(row => {
    const main = row.querySelector('.slt-dispatch-main');
    const btn = row.querySelector('.slt-dispatch-toggle');
    if (!main || !btn || !main.clientWidth) return;
    const expanded = row.classList.contains('is-expanded');
    if (expanded) {
      row.classList.remove('is-expanded');
      const overflows = main.scrollWidth > main.clientWidth + 1;
      row.classList.add('is-expanded');
      row.classList.toggle('is-expandable', overflows);
      btn.hidden = !overflows;
    } else {
      const overflows = main.scrollWidth > main.clientWidth + 1;
      row.classList.toggle('is-expandable', overflows);
      btn.hidden = !overflows;
    }
  });
}
const dispatchResizeObserver = typeof ResizeObserver === 'function'
  ? new ResizeObserver(entries => entries.forEach(entry => syncDispatchOverflow(entry.target)))
  : null;
document.addEventListener('toggle', event => {
  if (event.target.matches?.('details.slt-record') && event.target.open) {
    const list = event.target.querySelector('.slt-dispatch-list');
    if (list) dispatchResizeObserver?.observe(list);
    requestAnimationFrame(() => syncDispatchOverflow(event.target));
  }
}, true);
window.addEventListener('resize', () => requestAnimationFrame(() => syncDispatchOverflow()));
