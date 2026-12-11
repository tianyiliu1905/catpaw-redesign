/* A local replay of the visible 妙手 conversation. No recorded commands are executed. */
window.CatPawSanlitun = (() => {
  const title = '三里屯商圈竞争环境与客群画像分析';
  const prompt = '分析一下三里屯商圈周边的竞争环境和客群画像';
  const intro = '我来用选址专家能力查询三里屯商圈的实际数据。我会先检索三里屯的真实 POI，再提交针对「休闲娱乐 / 生活方式」业态的商圈竞争环境与客群报告。';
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
  function expertReview(teamRow) {
    return `${teamRow ? `<p>竞争格局专家已委派子智能体核对竞品名单，客群研究专家会复核点位到访和区域活动量的差异。</p>
      ${disclosure('子智能体已返回竞品数据核对结果','核心圈层内同业态竞品 2,298 家，设施统计中的 2,302 家使用不同口径。','<img src="assets/subagent-soft-geometric/14-purple.svg" alt="">',false,'子智能体正在核对竞品统计范围')}` : ''}
      <p>我会请开店选址评估专家复核点位和区域的客流口径，再整理可视化报告。</p>
      ${disclosure('选址专家已复核客流口径','点位周末日均到访比工作日高 54%，区域工作日活动量比周末高 29%。','<img src="assets/capability-market/business-analyst.png" alt="">',false,'选址专家正在复核客流口径')}`;
  }
  const soloIntro = '我会先检索三里屯的点位和业态数据，再请经营分析专家结合到访客流核对收入与成本假设。';
  const reviewNote = '我会委派「网站设计」制作报告页面，由「图表核对」逐项核对评分卡、客群画像和时段图表。';
  function processRows(recruitmentRow, soloReview) {
    return `<p>${soloReview ? soloIntro : intro}</p>
      ${soloReview ? '' : recruitmentRow}
      ${group('已定位北京三里屯太古里',lookup.slice(0,3),false,'正在登录并检索三里屯 POI')}
      <p>已找到北京三里屯太古里。接下来按休闲娱乐与生活方式业态提交评估，核对核心圈层的竞品分布和到访客群。</p>
      ${group('已提交选址评估任务',lookup.slice(3,8),false,'正在核对业态并提交选址评估')}
      <p>报告还在生成中（选址报告通常需要几分钟），我继续等待。</p>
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
    const cards = reports.map(({ extension, icon, size }) => {
      const name = file + '.' + extension;
      const href = folder + name;
      const preview = `href="${href}" target="_blank" rel="noopener" data-slt-preview`;
      // Browsers can treat separate file URLs as different origins and ignore download.
      const saveLabel = location.protocol === 'file:' ? '打开原文件以另存为' : '下载';
      return `<div class="conversation-artifact">
        <a class="conversation-artifact-open" ${preview} aria-label="打开产物：${name}"><span class="conversation-artifact-icon"><img src="assets/artifact-${icon}.svg" alt=""></span><span class="conversation-artifact-info"><strong>${name}</strong><small>${size}</small></span></a>
        <a class="ds-button ghost compact icon-only" href="${href}" download="${name}" target="_blank" rel="noopener" aria-label="${saveLabel}：${name}" title="${saveLabel}"><svg viewBox="0 0 24 24" class="ic" aria-hidden="true"><path d="M12 3v13m-4-4 4 4 4-4"/><path d="M4 13v5a3 3 0 0 0 3 3h10a3 3 0 0 0 3-3v-5"/></svg></a>
        <a class="ds-button compact conversation-artifact-open-action" ${preview} aria-label="打开：${name}">打开</a>
      </div>`;
    }).join('');
    return `<div class="slt-reply"><div class="slt-body"><p>${(full?paragraphs:[paragraphs[0],paragraphs[2]]).join('')}</p></div>
    <section class="slt-artifacts artifact-card-list" aria-label="交付文件"><div class="artifact-card-group">${cards}</div></section></div>`;
  }
  return {title,prompt,intro,soloIntro,reviewNote,browserIcon,liveExecution,processedHistory,execution,delivery};
})();

document.addEventListener('click',event => {
  const link = event.target.closest('[data-slt-preview]');
  if (!link || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  const name = decodeURIComponent(new URL(link.href).pathname.split('/').pop());
  document.dispatchEvent(new CustomEvent('slt-open-report', {detail:{name}}));
});
