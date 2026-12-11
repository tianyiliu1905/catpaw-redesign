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
      {name:'协作规划专家', portrait:'assets/expert-teams/collaboration-planner.jpg', leader:true, description:'拆解任务，协调交付。'},
      {name:'数据分析专家', portrait:'assets/expert-teams/data-analyst.jpg', description:'分析数据，定位问题。'},
      {name:'策略建议专家', portrait:'assets/expert-teams/strategy-advisor.jpg', description:'制定方案，提供建议。'},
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
    demoMatchPercent: 76,
    image: 'assets/expert-teams/business-analysis-expert.png',
    reason: '分析经营指标、收入与成本，定位问题并整理优化建议。',
    tags: ['经营指标', '成本分析', '经营复盘'],
    prompts: ['根据门店月报分析本月毛利下降的原因', '对比各门店的收入和成本，找出需要优先跟进的门店'],
  },
];
