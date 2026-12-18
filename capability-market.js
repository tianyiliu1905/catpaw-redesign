/* Local capability marketplace demo, using source assets from Figma 4943:60580. */
(function(root){
  'use strict';
  const base='assets/capability-market/';
  const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const experts = [
    ['美团本地生活','rabbit.png','生活服务','限免',true,['优惠券','团购美食'],'帮您一键领取美团优惠券，搜索附近团购美食并下单，探索今日活动。',['帮我领美团优惠券','推荐附近的团购美食']],
    ['企业微信助手','b8aa3.png','开发工具','试用将到期 12.15',false,['消息','文档','日程'],'整理企业微信消息、邮件、文档和待办，协助安排日程与会议。',['整理今天的待办事项','帮我准备明天的会议议程']],
    ['小红书运营专家','d5596.png','内容创作','付费使用',false,['笔记运营','内容策划'],'规划小红书笔记，梳理内容方向并优化标题和正文。',['为新品发布策划三篇笔记','帮我优化这篇笔记的标题']],
    ['爆款选题策划专家','6b2cb.png','内容创作','付费使用',false,['选题策划'],'结合受众兴趣和内容趋势，整理选题方向与创作提纲。',['围绕春季上新策划五个选题']],
    ['营销分析专家','bf247.png','投资理财','付费使用',true,['营销分析','经营复盘'],'分析营销活动的转化表现，定位投放问题并整理复盘建议。',['对比两个渠道的转化效果','帮我复盘这次促销活动']],
    ['内容创作专家','1ce70.png','内容创作','已付费',false,['内容创作'],'从素材梳理到成稿，协助撰写、改写和校对内容。',['把这份提纲写成一篇文章']],
    ['财务管家','c7637.png','投资理财','已付费',false,['收支分析','预算'],'整理收支明细，核对预算执行情况并归纳费用变化。',['按类别汇总本月支出']],
    ['客户支持专家','91aa4.png','生活服务','已付费',false,['客户服务'],'归纳客户诉求，起草清晰、得体的服务回复。',['帮我回复这条售后咨询']],
    ['营销文案审核专家','b8aa3.png','内容创作','已付费',false,['文案审核'],'检查营销文案的用词、表述一致性和信息遗漏。',['审核这份活动宣传文案']],
    ['PPT 制作专家','d5596.png','内容创作','已付费',false,['演示文稿'],'梳理汇报结构，将材料整理为逐页演示提纲。',['把这份报告整理成演示大纲']],
    ['流量分析专家','6d732.png','信息资讯','订阅将到期 12.15',false,['流量分析'],'比较流量来源与访问趋势，分析渠道变化的原因。',['分析本周流量下降的原因']],
  ].map(([name,image,category,status,auth,tags,description,prompts])=>({kind:'expert',name,image,category,status,auth,tags,description,prompts,example:prompts[0]}));

  const businessAnalyst = {
    kind:'expert', name:'商业分析专家', author:'@CatPaw', version:'v1.4.0', downloads:486, image:'business-analyst.png',
    category:'信息资讯', status:'已付费', tags:['行业研究','经营分析','数据分析','报告撰写'],
    description:'商业分析专家，专注于桌面研究与数据分析场景，覆盖 CSV/XLSX 数据处理、市场调研、竞品分析、行业研究、指标异动归因、OKR/KPI 复盘、经营诊断、用户反馈分析以及分析报告/周报/月报撰写。内置常用分析方法，可根据你提供的数据梳理关键指标、解释变化原因，并整理成可分享的报告。',
    prompts:['分析这份 Excel 数据并生成报告','帮我做竞品对比分析','分析指标下降原因并提出建议','基于数据撰写周报/月报'],
  };
  const recommendations = root.CatPawExpertTeams.map((choice, index) => ({
    kind:'expert', expertType:choice.kind, category:'信息资讯', status:index === 0 ? '限免' : '可使用',
    author:'@CatPaw', version:['v1.2.0','v1.1.0','v1.0.0'][index] || 'v1.0.0', downloads:[328,216,184][index] || 200,
    name:choice.name, portrait:choice.image, description:choice.reason,
    tags:choice.tags, prompts:choice.prompts, members:choice.members,
  }));
  experts.push(businessAnalyst, ...recommendations);
  const featuredLongTeam = { ...recommendations[0], name: '商圈选址与竞品分析专家团' };
  const featuredExperts = [businessAnalyst, recommendations[0], experts[4], experts[10], featuredLongTeam];
  const enterpriseExperts = new Set(['企业微信助手','客户支持专家','商业分析专家',...recommendations.map(choice=>choice.name)]);
  function filterItems(items,{query='',category='全部',owned=false},names=[]){
    const needle=query.trim().toLocaleLowerCase();
    return items.filter(item=>(!owned||names.includes(item.name))&&(category==='全部'||item.category===category)&&(!needle||`${item.name} ${item.description} ${(item.tags||[]).join(' ')}`.toLocaleLowerCase().includes(needle)));
  }
  function create({host,onOpen=()=>{},onUse=()=>{},getOwned=()=>[],onInstall=()=>{},getOtherItems=()=>[]}){
    const state={kind:'expert',source:'enterprise',expertType:'all',category:'全部',query:''};
    let custom=[];try{custom=JSON.parse(localStorage.getItem('catpaw-market-custom')||'[]').filter(x=>x&&typeof x.name==='string'&&['expert','skill','mcp'].includes(x.kind)).slice(0,100);}catch(_){}
    const page=document.createElement('section');page.className='capability-market';page.hidden=true;page.setAttribute('aria-label','专家、技能和连接器广场');host.appendChild(page);
    const nav=document.getElementById('capabilityPageNav');
    const label=()=>({expert:'专家',skill:'技能',mcp:'连接器'}[state.kind]);
    const image=(file,cls='',alt='')=>`<img class="${cls}" src="${base+file}" alt="${escape(alt)}">`;
    const toolbarIcon=(file)=>image(file,'market-control-icon');
    const promptChevron = '<svg class="market-prompt-chevron" viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="m5.56 3.11 4.88 4.89-4.88 4.89" fill="none" stroke="currentColor" stroke-width="1.22" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    const downloadIcon = '<svg class="market-detail-meta-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 3.5v10.8m-4.5-3.3 3.8 3.8a1 1 0 0 0 1.4 0l3.8-3.8" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M3 15.5v2.2a2.8 2.8 0 0 0 2.8 2.8h12.4a2.8 2.8 0 0 0 2.8-2.8v-2.2" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    const teamBadgeIcon = '<svg class="market-team-badge-icon" viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false"><g stroke="currentColor" stroke-width="0.45" stroke-linejoin="round" stroke-linecap="round"><path d="M3.5 7.25004C3.5 4.76474 5.51471 2.75 8 2.75C10.4853 2.75 12.5 4.76474 12.5 7.25004C12.5 9.73533 10.4853 11.7501 8 11.7501C5.51471 11.7501 3.5 9.73533 3.5 7.25004ZM8 4.25C6.34315 4.25 5 5.59316 5 7.25004C5 8.90692 6.34315 10.2501 8 10.2501C9.65685 10.2501 11 8.90692 11 7.25004C11 5.59316 9.65685 4.25 8 4.25Z" fill-rule="evenodd" clip-rule="evenodd" fill="currentColor"/><path d="M15.6032 15.1157C16.174 14.8836 16.8121 14.75 17.5003 14.75C20.2959 14.75 22.25 16.9434 22.25 19C22.25 19.4142 22.5858 19.75 23 19.75C23.4142 19.75 23.75 19.4142 23.75 19C23.75 16.0566 21.0648 13.25 17.5003 13.25C16.6156 13.25 15.7858 13.4222 15.0382 13.7262C14.6545 13.8822 14.4699 14.3197 14.6259 14.7034C14.7819 15.0872 15.2195 15.2717 15.6032 15.1157Z" fill="currentColor"/><path d="M1.75 20.5C1.75 17.9835 4.29449 15.25 8.00041 15.25C11.7062 15.25 14.25 17.9834 14.25 20.5C14.25 20.9142 14.5858 21.25 15 21.25C15.4142 21.25 15.75 20.9142 15.75 20.5C15.75 17.0166 12.3892 13.75 8.00041 13.75C3.61176 13.75 0.25 17.0165 0.25 20.5C0.25 20.9142 0.585786 21.25 1 21.25C1.41421 21.25 1.75 20.9142 1.75 20.5Z" fill="currentColor"/><path d="M17.5 4.75C15.567 4.75 14 6.31701 14 8.25C14 10.183 15.567 11.75 17.5 11.75C19.4329 11.75 20.9999 10.183 20.9999 8.25C20.9999 6.31701 19.4329 4.75 17.5 4.75ZM15.5 8.25C15.5 7.14542 16.3954 6.25 17.5 6.25C18.6045 6.25 19.4999 7.14542 19.4999 8.25C19.4999 9.35458 18.6045 10.25 17.5 10.25C16.3954 10.25 15.5 9.35458 15.5 8.25Z" fill-rule="evenodd" clip-rule="evenodd" fill="currentColor"/></g></svg>';
    const teamBadgeMarkup = `<span class="market-team-badge" role="img" aria-label="专家团" title="专家团">${teamBadgeIcon}</span>`;
    const typeFilter = `<div class="market-type-filter" role="radiogroup" aria-label="专家类型">
      ${[['all','全部'],['expert','专家'],['team','专家团']].map(([value,text])=>
        `<label><input type="radio" name="market-expert-type" value="${value}" data-expert-type="${value}"${value==='all'?' checked':''}><span>${text}</span></label>`
      ).join('')}</div>`;
    page.innerHTML=`<header class="market-toolbar"><div class="market-tabs market-kinds" role="tablist" aria-label="能力类型">${[['expert','专家'],['skill','技能'],['mcp','连接器']].map(([kind,text])=>`<button type="button" role="tab" data-market-kind="${kind}">${text}</button>`).join('')}</div><div class="market-tools"><button type="button" data-market-refresh>${toolbarIcon('5c90d.svg')}刷新</button><label class="market-search">${toolbarIcon('04bee.svg')}<input type="search" aria-label="搜索专家" placeholder="搜索专家"></label><i class="market-tool-divider"></i><button class="market-upload" type="button" data-market-import aria-label="导入专家">${toolbarIcon('2c710.svg')}</button><button type="button" class="market-create" data-market-create>${toolbarIcon('b04d2.svg')}<span>创建专家</span></button></div></header><div class="market-scroll"><section class="market-featured"><div class="market-featured-heading"><h2>${image('34864.svg','market-wheat')}精选专家${image('7a46a.svg','market-wheat market-wheat-right')}</h2><div><button type="button" data-market-prev aria-label="上一组精选专家">${toolbarIcon('e3240.svg')}</button><button type="button" data-market-next aria-label="下一组精选专家">${toolbarIcon('f03b1.svg')}</button></div></div><div class="market-featured-viewport"><div class="market-featured-track"></div></div></section><div class="market-source-row"><div class="market-tabs market-ownership" role="tablist" aria-label="资源来源"><button type="button" role="tab" data-market-source="enterprise">企业</button><button type="button" role="tab" data-market-source="market">市场</button><button type="button" role="tab" data-market-source="installed">已安装</button></div>${typeFilter}</div><div class="market-categories" role="group" aria-label="分类筛选"></div><div class="market-cards"></div></div><div class="ds-toast ds-toast-floating market-feedback" role="status" aria-atomic="true" hidden></div>`;
    const search=page.querySelector('input'),cards=page.querySelector('.market-cards'),featured=page.querySelector('.market-featured-track');
    let feedbackTimer;
    function feedback(text){
      const el=page.querySelector('.market-feedback');
      const isError=/^请导入|失败/.test(text);
      const iconSrc=isError?'assets/toast/error.svg':'assets/toast/success.svg';
      const duration=text.length>22?5000:3000;
      clearTimeout(feedbackTimer);
      el.innerHTML=`<div class="ds-toast-content"><span class="ds-toast-icon"><img src="${iconSrc}" alt=""></span><p class="ds-toast-message">${escape(text)}</p></div>`;
      el.hidden=false;
      feedbackTimer=setTimeout(()=>{el.hidden=true},duration);
    }
    function allItems(){
      const items=state.kind==='expert'?experts:getOtherItems(state.kind);
      const list=[...items,...custom.filter(x=>x.kind===state.kind)];
      if(state.source==='installed')for(const name of getOwned(state.kind))if(!list.some(x=>x.name===name))list.push((state.kind==='expert' && featuredExperts.find(item=>item.name===name)) || {kind:state.kind,name,description:'已添加，可在对话中选择使用。',category:'全部',tags:[],status:'已添加'});
      return list;
    }
    function avatar(item,size=''){
      if (item.portrait) return `<img class="market-avatar ${size}" src="${escape(item.portrait)}" alt="">`;
      return item.image?image(item.image,`market-avatar ${size}`):`<span class="market-avatar market-avatar-existing ${size}">${item.avatar||escape(item.name.slice(0,1))}</span>`;
    }
    function statusBadges(item){
      const status = item.status || '可添加';
      const type = status === '限免' ? 'free' : /到期/.test(status) ? 'expiring' : status === '付费使用' ? 'paid' : '';
      const statusBadge = `<span class="market-badge market-badge-status ${type}">${type==='free'?image('a2aec.svg','market-badge-icon'):''}${escape(status)}</span>`;
      const authBadge = item.auth ? `<span class="market-badge market-badge-status market-badge-auth">${image('4a050.svg','market-badge-icon')}需授权</span>` : '';
      return statusBadge + authBadge;
    }
    function badges(item){
      const tags = item.tags || [];
      const divider = tags.length ? '<span class="market-badge-divider" aria-hidden="true"></span>' : '';
      return statusBadges(item) + divider + tags.map(tag=>`<span class="market-badge market-badge-tag">${escape(tag)}</span>`).join('') + '<button type="button" class="market-badge-count" data-info-tooltip="[]" aria-label="更多标签" hidden></button>';
    }
    function detailTrigger(item) {
      const teamBadge = item.expertType === 'team' ? teamBadgeMarkup : '';
      return `<button type="button" class="market-detail-trigger" data-market-detail="${escape(item.name)}" aria-haspopup="dialog">${escape(item.name)}</button>${teamBadge}`;
    }
    function fitFeaturedBadges(row) {
      if (!row.clientWidth) return;
      const badges = [...row.querySelectorAll('.market-badge-tag')];
      const counter = row.lastElementChild;
      for (const badge of badges) badge.hidden = false;
      counter.hidden = true;
      const right = row.getBoundingClientRect().right;
      if (!badges.length || badges.at(-1).getBoundingClientRect().right <= right) return;

      counter.hidden = false;
      for (let i = badges.length - 1; i >= 0; i--) {
        badges[i].hidden = true;
        counter.textContent = '+' + (badges.length - i);
        if (counter.getBoundingClientRect().right <= right) break;
      }
      const hiddenTags = badges.filter(badge=>badge.hidden).map(badge=>badge.textContent);
      counter.dataset.infoTooltip = JSON.stringify(hiddenTags);
      counter.setAttribute('aria-label', '更多标签：' + hiddenTags.join('、'));
    }
    function fitCardTitle(heading) {
      const target = heading.querySelector('.market-detail-trigger, .market-card-title');
      if (!target) return;
      if (target.scrollWidth > target.clientWidth + 0.5) {
        target.title = target.textContent;
      } else {
        target.removeAttribute('title');
      }
    }
    function syncFeaturedFade() {
      featured.parentElement.classList.toggle('is-at-end',featured.scrollLeft+featured.clientWidth>=featured.scrollWidth-1);
    }
    featured.addEventListener('scroll',syncFeaturedFade,{passive:true});
    if (typeof ResizeObserver !== 'undefined') new ResizeObserver(syncFeaturedFade).observe(featured);
    const badgeObserver = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(entries => {
      for (const entry of entries) fitFeaturedBadges(entry.target);
    });
    const titleObserver = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(entries => {
      for (const entry of entries) fitCardTitle(entry.target);
    });
    document.fonts?.ready?.then(() => {
      if (page.hidden) return;
      for (const heading of page.querySelectorAll('.market-feature-intro h3, .market-card h3')) fitCardTitle(heading);
    });
    function render(){
      page.querySelectorAll('[data-market-kind]').forEach(b=>b.setAttribute('aria-selected',String(b.dataset.marketKind===state.kind)));
      const isExpert = state.kind === 'expert';
      page.querySelector('.market-type-filter').hidden = !isExpert;
      const installed = state.source === 'installed';
      page.querySelectorAll('[data-market-source]').forEach(tab=>{
        const source = tab.dataset.marketSource;
        tab.hidden = source === 'enterprise' && !isExpert;
        tab.setAttribute('aria-selected', String(source === state.source));
        if (source === 'installed') tab.textContent = isExpert ? '已安装' : '我的';
      });
      search.placeholder=`搜索${label()}`;search.setAttribute('aria-label',search.placeholder);
      page.querySelector('[data-market-create] span').textContent=`创建${label()}`;page.querySelector('[data-market-import]').setAttribute('aria-label',`导入${label()}`);
      page.querySelector('.market-featured').hidden=!isExpert||installed;
      const categories=['全部','生活服务','开发工具','网站部署','内容创作','投资理财','信息资讯'];
      page.querySelector('.market-categories').innerHTML=categories.map(c=>`<button type="button" data-market-category="${c}" aria-pressed="${state.category===c}">${c}</button>`).join('');
      const owned = getOwned(state.kind);
      const catalog = allItems();
      const sourceItems = state.source === 'enterprise' ? catalog.filter(item=>enterpriseExperts.has(item.name)) : catalog;
      const typedItems = !isExpert || state.expertType === 'all' ? sourceItems :
        sourceItems.filter(item=>(item.expertType || 'expert')===state.expertType);
      const items = filterItems(typedItems,{...state,owned:installed},owned);
      cards.innerHTML=items.length?items.map(item=>`<article class="market-card" data-market-item="${escape(item.name)}"><div class="market-card-head">${avatar(item)}<div class="market-card-info"><h3>${item.kind==='expert'?detailTrigger(item):`<span class="market-card-title">${escape(item.name)}</span>`}</h3><div class="market-badges">${badges(item)}</div></div><button type="button" class="market-install catpaw-primary-small" data-market-install="${escape(item.name)}">${owned.includes(item.name)?'使用':'安装'}</button></div><p>${escape(item.description||'')}</p></article>`).join(''):'<p class="market-empty">'+(state.query?'没有找到匹配的'+label():installed?(isExpert?'还没有安装':'还没有添加')+label():'暂无'+label())+'</p>';
      badgeObserver?.disconnect();
      titleObserver?.disconnect();
      featured.innerHTML=featuredExperts.map((item,index)=>`<article class="market-feature-card">
        <div class="market-feature-intro">${avatar(item,'market-avatar-large')}<div>
          <h3>${detailTrigger(item)}</h3>
          <p>${escape(item.description)}</p>
        </div></div>
        <button type="button" class="market-install catpaw-primary-small" data-market-install="${escape(item.name)}">${owned.includes(item.name)?'使用':'安装'}</button>
        <div class="market-badges">${badges(item)}</div>
        <button type="button" data-market-try="${index}">${image('e9ff6.svg','market-feature-divider')}${image('featured-chat-figma.svg','market-prompt-icon')}<span>试试这样问：“${escape(item.prompts[0])}”</span>${promptChevron}</button>
      </article>`).join('');
      for (const row of page.querySelectorAll('.market-badges')) {
        fitFeaturedBadges(row);
        badgeObserver?.observe(row);
      }
      for (const heading of page.querySelectorAll('.market-feature-intro h3, .market-card h3')) {
        fitCardTitle(heading);
        titleObserver?.observe(heading);
      }
      syncFeaturedFade();
    }
    function open(){onOpen();page.hidden=false;host.classList.add('capability-view');document.querySelectorAll('.sidebar-rail [aria-current]').forEach(el=>el.removeAttribute('aria-current'));nav.setAttribute('aria-current','page');render();}
    function close(){page.hidden=true;host.classList.remove('capability-view');nav.removeAttribute('aria-current');}
    nav.addEventListener('click',event=>{event.preventDefault();open()});
    search.addEventListener('input',()=>{state.query=search.value;render()});
    page.addEventListener('change',event=>{
      const type = event.target.dataset.expertType;
      if (type) { state.expertType = type; render(); }
    });
    function persist(){try{localStorage.setItem('catpaw-market-custom',JSON.stringify(custom));}catch(_){} }
    const editor=document.createElement('dialog');editor.className='market-editor';host.appendChild(editor);
    const detail = document.createElement('dialog');
    detail.className = 'market-detail';
    detail.setAttribute('aria-labelledby','market-detail-title');
    host.appendChild(detail);
    let selectedItem;
    function openDetail(item) {
      selectedItem = item;
      const prompts = item.prompts || (item.example ? [item.example] : []);
      const detailHeadBadges = (item.expertType === 'team' ? teamBadgeMarkup : '') + statusBadges(item);
      const author = item.author || '@CatPaw';
      const version = item.version || 'v2.0';
      const downloads = item.downloads ?? 200;
      const metaRow = `<div class="market-detail-meta"><span>${escape(author)}</span><span class="market-detail-meta-divider" aria-hidden="true"></span><span>${escape(version)}</span><span class="market-detail-meta-divider" aria-hidden="true"></span><span class="market-detail-downloads" aria-label="安装次数 ${escape(downloads)}">${downloadIcon}${escape(downloads)}</span></div>`;
      detail.innerHTML = `<header>${avatar(item)}<div class="market-detail-head-info"><div class="market-detail-title-row"><h2 id="market-detail-title">${escape(item.name)}</h2><div class="market-detail-head-badges">${detailHeadBadges}</div></div>${metaRow}</div></header>
      <div class="market-detail-scroll">
        <section><h3>详细介绍</h3><p class="market-detail-copy">${escape(item.description)}</p>
          <button type="button" class="market-detail-expand" aria-expanded="false" hidden>展开</button></section>
        ${item.tags?.length ? `<section><h3>标签</h3><div class="market-detail-tags">${item.tags.map(tag=>`<span>${escape(tag)}</span>`).join('')}</div></section>` : ''}
        ${item.expertType==='team' && item.members?.length ? `<section class="market-team-section"><h3>团队成员</h3><div class="market-team-members">${item.members.map(member=>`<article class="market-team-member">${avatar(member)}<div><div class="market-team-member-heading"><h4>${escape(member.name)}</h4>${member.leader?'<span class="market-team-leader">负责人</span>':''}</div><p class="market-team-member-copy">${escape(member.description)}</p><button type="button" class="market-detail-expand market-team-member-expand" aria-expanded="false" hidden>展开</button></div></article>`).join('')}</div></section>` : ''}
        ${prompts.length ? `<section><h3>试试这样问我</h3><div class="market-detail-prompts">${prompts.map(q=>`<button type="button" data-detail-prompt="${escape(q)}">“${escape(q)}”${image('ba448.svg','market-control-icon')}</button>`).join('')}</div></section>` : ''}
      </div><button type="button" class="market-detail-close" aria-label="关闭" autofocus>
        <svg width="16" height="16" viewBox="0 0 20 20" aria-hidden="true" focusable="false"><path d="m4.167 4.167 11.666 11.666m0-11.666L4.167 15.833" fill="none" stroke="currentColor" stroke-width="1.25" stroke-linecap="round"/></svg>
      </button>
      <footer><button type="button" class="catpaw-primary-regular" data-detail-use>立即使用</button></footer>`;
      const scroller = detail.querySelector('.market-detail-scroll');
      let scrollTimer;
      scroller.addEventListener('scroll', () => {
        scroller.classList.add('is-scrolling');
        clearTimeout(scrollTimer);
        scrollTimer = setTimeout(() => scroller.classList.remove('is-scrolling'), 650);
      }, {passive:true});
      detail.showModal();
      syncExpandButton();
    }
    function syncExpandButton() {
      if (!detail.open) return;
      for (const button of detail.querySelectorAll('.market-detail-expand')) {
        const copy = button.previousElementSibling;
        if (copy && button.getAttribute('aria-expanded') === 'false') {
          button.hidden = copy.scrollHeight <= copy.clientHeight + 1;
        }
      }
    }
    function useExpert(item, example) {
      if (!getOwned('expert').includes(item.name)) onInstall(item);
      close();
      onUse({...item,example});
    }
    detail.addEventListener('click',event=>{
      const button = event.target.closest('button');
      if (button?.matches('.market-detail-expand')) {
        const expanded = button.getAttribute('aria-expanded')==='false';
        button.setAttribute('aria-expanded',String(expanded));
        button.textContent = expanded ? '收起' : '展开';
        button.previousElementSibling?.classList.toggle('is-expanded',expanded);
      } else if (button?.matches('[data-detail-use],[data-detail-prompt]')) {
        detail.close();
        useExpert(selectedItem,button.dataset.detailPrompt || '');
      } else if (button?.matches('.market-detail-close') || event.target === detail) {
        detail.close();
      }
    });
    if (typeof ResizeObserver !== 'undefined') new ResizeObserver(syncExpandButton).observe(detail);
    page.addEventListener('click',event=>{
      const kind=event.target.closest('[data-market-kind]');if(kind){state.kind=kind.dataset.marketKind;if(state.source==='enterprise' && state.kind!=='expert')state.source='market';state.category='全部';state.query='';search.value='';render();return;}
      const source=event.target.closest('[data-market-source]');if(source){state.source=source.dataset.marketSource;render();return;}
      const category=event.target.closest('[data-market-category]');if(category){state.category=category.dataset.marketCategory;render();return;}
      if(event.target.closest('[data-market-refresh]')){render();feedback('已刷新');return;}
      const prev=event.target.closest('[data-market-prev]'),next=event.target.closest('[data-market-next]');if(prev||next){const step=featured.querySelector('.market-feature-card').getBoundingClientRect().width+parseFloat(getComputedStyle(featured).gap);featured.scrollBy({left:(next?1:-1)*step,behavior:'smooth'});return;}
      const install=event.target.closest('[data-market-install]');if(install){const item=[...allItems(),...featuredExperts].find(x=>x.name===install.dataset.marketInstall);if(!item)return;if(getOwned(state.kind).includes(item.name)){close();onUse(item);}else{onInstall(item);render();feedback(`已添加${item.name}`);}return;}
      const trial = event.target.closest('[data-market-try]');
      if (trial) {
        const item = featuredExperts[Number(trial.dataset.marketTry)];
        useExpert(item,item.prompts[0]);
        return;
      }
      const trigger = event.target.closest('[data-market-detail]');
      if (trigger) {
        const item = [...allItems(),...featuredExperts].find(entry=>entry.name===trigger.dataset.marketDetail);
        if (item) openDetail(item);
        return;
      }
      if(event.target.closest('[data-market-create]')){
        editor.innerHTML=`<form><h2>创建${label()}</h2><label>名称<input name="name" required maxlength="50" autocomplete="off"></label><label>描述<textarea name="description" rows="3" required maxlength="300"></textarea></label><div><button type="button" data-market-cancel>取消</button><button type="submit">创建</button></div></form>`;
        editor.querySelector('[data-market-cancel]').onclick=()=>editor.close();editor.querySelector('form').onsubmit=event=>{event.preventDefault();const form=event.currentTarget,name=form.elements.name.value.trim(),desc=form.elements.description.value.trim();if(!name||!desc)return;if(allItems().some(x=>x.name===name)){form.elements.name.setCustomValidity('该名称已存在');form.elements.name.reportValidity();form.elements.name.oninput=()=>form.elements.name.setCustomValidity('');return;}const item={kind:state.kind,name,description:desc,category:'全部',tags:[],status:'已创建'};custom.push(item);persist();onInstall(item);editor.close();state.source='installed';state.query='';search.value='';state.category='全部';render();};editor.showModal();return;
      }
      if(event.target.closest('[data-market-import]')){
        const picker=document.createElement('input');picker.type='file';picker.accept='application/json,.json';picker.onchange=async()=>{try{const file=picker.files[0];if(!file)return;const raw=JSON.parse(await file.text());if(typeof raw.name!=='string'||!raw.name.trim()||typeof raw.description!=='string')throw Error();const item={kind:state.kind,name:raw.name.trim().slice(0,50),description:raw.description.slice(0,300),category:'全部',tags:[],status:'已导入'};if(allItems().some(x=>x.name===item.name))throw Error();custom.push(item);persist();onInstall(item);render();feedback('已导入');}catch(_){feedback('请导入包含 name 和 description 的有效 JSON 文件，名称不可重复。')}};picker.click();
      }
    });
    return {open,close};
  }
  root.CatPawCapabilityMarket={create,filterItems,experts};
})(typeof globalThis!=='undefined'?globalThis:this);
