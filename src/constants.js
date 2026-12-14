/* ==========================================================================
   业务常量、阶段定义、话术模板与预设标签
   ========================================================================== */

export const STAGES = [
  { id: 'new', label: '新客录入', short: '新客', color: '#4A7C9B', desc: '初次留资 / 渠道报备' },
  { id: 'contacted', label: '需求沟通', short: '沟通', color: '#B78338', desc: '明确预算 / 学区 / 资格' },
  { id: 'viewing', label: '约看/带看中', short: '带看', color: '#2C648D', desc: '持续实地看盘对比' },
  { id: 'negotiating', label: '高意向逼定', short: '逼定', color: '#C8433B', desc: '锁定房源 / 复访谈价' },
  { id: 'closed', label: '认购成交', short: '成交', color: '#217853', desc: '已下定 / 网签 / 核佣' },
  { id: 'lost', label: '暂缓/流失', short: '暂缓', color: '#7D8582', desc: '后期节日或降价再激活' },
];

export const STAGE_MAP = Object.fromEntries(STAGES.map((s) => [s.id, s]));

export const TIERS = [
  { id: 'A', label: 'A级 · 急迫高意向', short: 'A级', desc: '1-2个月内必买，资格资金明确' },
  { id: 'B', label: 'B级 · 持续看房', short: 'B级', desc: '3-6个月购房，对比选筹中' },
  { id: 'C', label: 'C级 · 长线培育', short: 'C级', desc: '半年以上观望，需定期触达' },
  { id: 'D', label: 'D级 · 暂缓/无效', short: 'D级', desc: '已购他处或暂无明确计划' },
];

export const BUSINESS_TYPES = [
  { id: 'new_home', label: '新房' },
  { id: 'second_hand', label: '二手房' },
  { id: 'upgrade', label: '卖旧买新置换' },
];

export const BUSINESS_TYPE_MAP = Object.fromEntries(BUSINESS_TYPES.map((b) => [b.id, b]));

export const PAYMENT_TYPES = [
  '首套商贷',
  '公积金 / 组合贷',
  '二套贷款',
  '全款 / 置换全款',
  '需先卖旧房腾名额/资金',
  '资格待核实',
];

export const SOURCES = [
  '短视频 / 抖音',
  '小红书私信',
  '微信朋友圈 / 转发',
  '老客转介绍',
  '贝壳 / 端口线索',
  '案场自然到访',
  '渠道报备 / 驻守',
  '其他来源',
];

export const FOLLOWUP_TYPES = [
  { id: 'wechat', label: '微信沟通' },
  { id: 'call', label: '电话回访' },
  { id: 'viewing', label: '实地带看' },
  { id: 'revisit', label: '案场复访' },
  { id: 'negotiate', label: '报价/谈价' },
  { id: 'deal', label: '认购/签约' },
  { id: 'note', label: '内部备忘' },
];

export const FOLLOWUP_TYPE_MAP = Object.fromEntries(FOLLOWUP_TYPES.map((f) => [f.id, f]));

export const QUICK_FOLLOWUP_TAGS = [
  '已发户型图及价格表',
  '约好本周末带看',
  '对地段和地铁满意',
  '觉得总价略超预算',
  '需和家人/父母商量',
  '等旧房挂牌/出售进度',
  '已发日照与对比复盘',
  '重点看中小学学区',
  '未接通，已发微信留言',
  '客户提出申请额外优惠',
];

export const PROPERTY_STATUSES = [
  { id: 'shortlist', label: '重点意向', badge: 'badge-overdue' },
  { id: 'viewed', label: '已带看对比', badge: 'badge-brand' },
  { id: 'candidate', label: '备选未看', badge: 'badge-info' },
  { id: 'excluded', label: '已排除', badge: 'badge-neutral' },
];

export const PROPERTY_STATUS_MAP = Object.fromEntries(PROPERTY_STATUSES.map((p) => [p.id, p]));

export const FOCUS_PRESETS = [
  '名校学区',
  '近地铁口',
  '高得房率新规',
  '南向采光日照',
  '次新小区',
  '品牌物业',
  '低密板楼',
  '江景/公园',
  '总价可控',
  '现房/准现房',
];

export const SCRIPT_CATEGORIES = [
  { id: 'all', label: '全部话术' },
  { id: 'icebreak', label: '破冰初联' },
  { id: 'after_view', label: '带看复盘' },
  { id: 'push', label: '异议逼定' },
  { id: 'upgrade', label: '置换催卖' },
  { id: 'wakeup', label: '沉默唤醒' },
  { id: 'custom', label: '我的自定义' },
];

export const DEFAULT_SCRIPTS = [
  {
    id: 'tpl-1',
    category: 'icebreak',
    title: '短视频/线上留资 · 首联破冰',
    tag: '高回复率',
    body: '{{称呼}}您好，我是{{顾问署名}}！刚看到您关注{{意向板块}}的房子，您大概看{{预算}}左右、{{意向户型}}这个区间对吗？\n\n我手里正好整理了{{意向板块}}近期真实成交底价表和3套性价比最高的新规/次新房源对比，发您一份先参考看看，您不方便接电话的话直接微信回我就行~',
  },
  {
    id: 'tpl-2',
    category: 'after_view',
    title: '带看结束后 2 小时 · 复盘锁意向',
    tag: '必发模板',
    body: '{{称呼}}今天看房辛苦啦！刚把您今天看过的【{{最近楼盘}}】优缺点和周边同价位替代方案整理好了：\n\n1）您最看重的点：{{核心关注}}\n2）今天顾虑的点：{{核心抗性}}\n\n如果咱们把楼层/日照和总价重新算一笔账，您觉得【{{最近楼盘}}】在您心里能打几分？需要我帮您提前去摸一下业主/案场底价吗？',
  },
  {
    id: 'tpl-3',
    category: 'push',
    title: '嫌单价/总价偏高 · 价值拆解促复访',
    tag: '价格异议',
    body: '{{称呼}}完全理解您的顾虑，买房是大额支出，多算账是对的。不过我刚帮您对比了下{{意向板块}}近三个月成交记录，【{{最近楼盘}}】得房率和流通性确实高出一截，折算套内单价其实反而是更有优势的。\n\n这周案场/房东这边我探到一点松动空间，如果您和家人商量得差不多了，这周末我约您再复看一次采光和实景，顺便帮您把极限优惠谈下来？',
  },
  {
    id: 'tpl-4',
    category: 'upgrade',
    title: '卖旧买新置换客 · 节奏同步提醒',
    tag: '置换专用',
    body: '{{称呼}}最近您那套旧房带看反馈怎么样？现在改善置换最怕“旧房刚卖掉，心仪的好楼层涨价或被别人定了”。\n\n目前{{意向板块}}{{预算}}段位里，像【{{最近楼盘}}】这种好户型库存不多了，建议咱们双线并行：旧房这边我也能帮您看看挂牌价和展示策略，新房这边我先帮您盯着好房源动态，有捡漏房第一时间通知您！',
  },
  {
    id: 'tpl-5',
    category: 'wakeup',
    title: '14天沉默客唤醒 · 新笋盘/政策切入',
    tag: '防流失',
    body: '{{称呼}}好久没打扰您啦~ 今天刚盘到{{意向板块}}一套特别匹配您之前要求（{{意向户型}} / {{预算}}）的房源，房东诚心出/开发商刚放特价工抵房，比上个月便宜了不少。\n\n不知道您最近购房计划有没有推进？如果您还在这个片区看，我把户型图和实拍视频发您扫一眼，完全不耽误时间~',
  },
  {
    id: 'tpl-6',
    category: 'after_view',
    title: '周末约看确认 · 路线与天气贴心提示',
    tag: '专业加分',
    body: '{{称呼}}您好，明天看房行程我已经帮您排好啦，预计看2-3套精准房源（含【{{最近楼盘}}】），全程控制在2小时左右不走冤枉路。\n\n明天我提前15分钟到约定地点接您，车上备了水和户型对比资料。咱们明天见，有时间变动随时发我~',
  },
];
