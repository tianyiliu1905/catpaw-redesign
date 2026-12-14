// Shared by the conversation picker and the Experts page.
globalThis.CatPawExpertTeams = [
  {
    kind: 'team',
    name: '商圈选址专家团',
    demoMatchPercent: 98,
    image: 'assets/expert-teams/group-portraits/location-assessment-v1.png',
    reason: '竞争格局专家核对周边竞品，客群研究专家分析到访人群与消费时段。',
    tags: ['竞争格局', '客群研究'],
    members: [
      {name:'协作规划专家', portrait:'assets/expert-teams/collaboration-planner.jpg', leader:true, description:'负责拆解商圈选址评估任务与分析清单，统筹协调各专家并行推进，把控调研节奏与最终报告交付质量。'},
      {name:'数据分析专家', portrait:'assets/expert-teams/data-analyst.jpg', description:'负责汇总商圈人流热力、周边竞品密度、客单价区间与消费时段分布等多维数据，通过横向对比同城核心商圈与历史开店表现，定位客群转化瓶颈、租金坪效风险及营收波动原因，并输出结构化指标清单与可验证的量化分析结论。'},
      {name:'策略建议专家', portrait:'assets/expert-teams/strategy-advisor.jpg', description:'基于客群画像、竞品格局与租金测算结果，制定差异化选址定位与开店落地方案，输出优先级建议与风险预案。'},
    ],
    prompts: [
      globalThis.CatPawSanlitun?.prompt || '帮我评估三里屯商圈的选址条件',
      '对比三里屯和国贸商圈，哪个更适合开一家精品咖啡店？',
      '帮我列一份三里屯意向铺位的实地考察清单',
    ],
  },
  {
    kind: 'team',
    name: '市场调研团',
    legacyName: '市场调研专家团',
    demoMatchPercent: 92,
    image: 'assets/expert-teams/group-portraits/market-research-v1.png',
    reason: '梳理行业趋势、竞品分布和目标客群，整理市场调研结论。',
    tags: ['市场调研', '竞品分析', '目标客群'],
    members: [
      {name:'调研规划专家', portrait:'assets/expert-teams/market-research-planner.png', leader:true, description:'规划调研，统筹交付。'},
      {name:'行业趋势专家', portrait:'assets/expert-teams/market-industry-analyst.png', description:'跟踪趋势，判断机会。'},
      {name:'竞品分析专家', portrait:'assets/expert-teams/market-competitor-analyst.png', description:'对比竞品，提炼差异。'},
      {name:'客群研究专家', portrait:'assets/expert-teams/market-customer-researcher.png', description:'研究客群，洞察需求。'},
    ],
    prompts: ['对比三里屯周边咖啡店的定价和目标客群', '根据这些访谈记录整理顾客最关心的问题'],
  },
  {
    kind: 'expert',
    name: '经营分析专家',
    legacyName: '经营分析专家团',
    demoMatchPercent: 88,
    image: 'assets/expert-teams/business-analysis-expert.png',
    reason: '分析经营指标、收入与成本，定位问题并整理优化建议。',
    tags: ['经营指标', '成本分析', '经营复盘'],
    prompts: ['根据门店月报分析本月毛利下降的原因', '对比各门店的收入和成本，找出需要优先跟进的门店'],
  },
];
