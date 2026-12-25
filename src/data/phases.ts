import type { Phase, PhaseId } from '../types/index.ts'

/**
 * 剖宫产恢复六阶段。
 * 与传统"月子三阶段"不同，这里按剖宫产术后病理进程（切口愈合、恶露、泌乳、体能）划分。
 */
export const PHASES: Phase[] = [
  {
    id: 'P1',
    startDay: 1,
    endDay: 7,
    name: '术后排气期',
    theme: '通气通便、清淡易消化、伤口抗炎',
    goals: [
      '恢复胃肠功能，顺利排气排便',
      '维持足够热量与蛋白，避免低血糖和伤口愈合不良',
      '减少胀气、便秘、腹胀带来的不适',
      '切口无感染、无渗液',
    ],
    kcalRange: [1400, 1750],
    proteinRange: [65, 90],
    mustEat: ['米汤', '稀米糊', '蒸蛋羹', '软面条', '瘦肉粥', '南瓜', '苹果泥'],
    tabooIds: [],
    principles: [
      '以医院医嘱为最高准则；出院前饮食方案由主诊医生决定',
      '排气前以流质/半流质为主，避免豆类、洋葱、碳酸饮料等产气食物',
      '排气后按「流质 → 半流质 → 软食 → 普通软食」每 1–2 天进阶一档',
      '不喝浓肉汤、不吃油炸；汤水只喝清汤并撇净浮油',
      '卧床期间仍需翻身、咳嗽时按压切口，麻醉清醒后尽早下床活动',
    ],
  },
  {
    id: 'P2',
    startDay: 8,
    endDay: 14,
    name: '伤口愈合期',
    theme: '开胃口、补蛋白、补铁补钙',
    goals: [
      '切口愈合、结痂稳定，拆线复查顺利',
      '恶露量减少、颜色转淡，无异味',
      '纠正贫血，补充蛋白质与微量元素',
      '开始建立规律泌乳',
    ],
    kcalRange: [1800, 2000],
    proteinRange: [85, 120],
    mustEat: ['瘦猪肉', '鸡胸肉', '鲈鱼', '猪肝（每周 1–2 次）', '鸭血', '深绿叶菜', '牛奶', '豆腐'],
    tabooIds: [],
    principles: [
      '蛋白质按 1.2–1.5 g/kg 体重安排，优先优质蛋白',
      '补铁同时补维生素 C（彩椒、西兰花、猕猴桃），与茶咖啡间隔 1–2 小时',
      '钙片与铁剂间隔 2 小时；钙片与部分抗生素间隔 2 小时',
      '汤水可以开始喝，但仍撇油，控制盐在 5 g/日以内',
      '恶露未净、量仍偏多时继续避开活血食材',
    ],
  },
  {
    id: 'P3',
    startDay: 15,
    endDay: 21,
    name: '恶露收尾与泌乳建立期',
    theme: '汤水加蛋白、防堵奶、防便秘',
    goals: [
      '恶露干净（白色或无）',
      '奶量趋于稳定，乳腺管通畅',
      '体重稳步回升但不过快',
      '胃肠功能接近正常，膳食纤维充足',
    ],
    kcalRange: [2000, 2200],
    proteinRange: [90, 130],
    mustEat: ['鲫鱼豆腐汤', '木瓜排骨', '通草丝瓜汤（少量）', '杂粮饭', '西兰花', '牛油果', '坚果'],
    tabooIds: [],
    principles: [
      '奶量已稳定后不再盲目加汤，脂肪摄入控制在总热量 30% 以内',
      '每 2–3 小时哺乳一次并排空，防止涨奶硬块',
      '保证 25–30 g 膳食纤维/日（蔬菜 500 g + 全谷物 + 水果）',
      '每日饮水 2000–3000 ml，汤、羹、粥都计入',
      '出现乳房硬块先冷敷、调整哺乳姿势，不暴力揉搓',
    ],
  },
  {
    id: 'P4',
    startDay: 22,
    endDay: 28,
    name: '气血修复与体能重建期',
    theme: '气血同补、恢复体力、修复盆底',
    goals: [
      '气血与体能恢复，能规律活动',
      '盆底肌与腹直肌功能开始训练',
      '继续维持奶量与营养密度',
      '情绪与睡眠逐步稳定',
    ],
    kcalRange: [2000, 2200],
    proteinRange: [95, 130],
    mustEat: ['瘦牛肉', '三文鱼', '虾', '菠菜', '黑木耳', '红枣（少量）', '核桃', '全麦馒头'],
    tabooIds: [],
    principles: [
      '开始温和的盆底肌训练（凯格尔）与散步，逐步增加活动量',
      '避免久坐久站、突然抱重物、提超过宝宝体重的物品',
      '进补以平补为主，忌大补致堵奶；含激素或不明成分的保健品不使用',
      '每天保证 400–500 g 蔬菜，其中深色蔬菜占一半',
      '低汞鱼每周 2–3 份，DHA 来源优先深海鱼与藻油',
    ],
  },
  {
    id: 'P5',
    startDay: 29,
    endDay: 35,
    name: '泌乳稳定与脏器功能恢复期',
    theme: '奶量稳定、消化顺畅、体重缓慢回落',
    goals: [
      '奶量与成分稳定，满足宝宝生长',
      '规律的排便与睡眠',
      '体重较孕前缓慢下降但不激进',
      '情绪稳定，参与轻量运动',
    ],
    kcalRange: [1900, 2100],
    proteinRange: [85, 120],
    mustEat: ['杂粮饭', '鸡胸肉', '龙利鱼', '秋葵', '魔芋', '无糖酸奶', '各类水果'],
    tabooIds: [],
    principles: [
      '不主动节食，哺乳期每日热量不低于 1800 kcal',
      '每周减重不超过 0.5 kg，先减精制糖与油炸，再减主食',
      '每周运动 3 次以上，每次 20 分钟中等强度以下',
      '继续避免酒精与含酒精月子酒、醪糟',
      '妈妈自身气血与情绪同等重要，可安排家人轮班',
    ],
  },
  {
    id: 'P6',
    startDay: 36,
    endDay: 42,
    name: '产褥收尾与体重管理期',
    theme: '复查准备、状态回正、习惯养成',
    goals: [
      '顺利通过产后 42 天复查',
      '恶露干净、子宫复旧、伤口愈合',
      '建立可持续的饮食与作息习惯',
      '体重与体脂缓慢回到孕前水平',
    ],
    kcalRange: [1800, 2000],
    proteinRange: [80, 110],
    mustEat: ['杂粮饭', '鸡蛋', '瘦肉', '深色蔬菜', '低糖水果', '坚果（限量）', '豆制品'],
    tabooIds: [],
    principles: [
      '42 天复查后再决定是否进一步减重',
      '关注自身长期健康，不与他人产后身材比较',
      '保持哺乳期基本营养，添加辅食后仍以自身需求为准',
      '恢复正常三餐节奏，家人共同承担照护',
      '情绪持续低落超过 2 周，或出现自伤念头，立即寻求专业帮助',
    ],
  },
]

export const PHASE_MAP: Record<PhaseId, Phase> = PHASES.reduce(
  (acc, p) => {
    acc[p.id] = p
    return acc
  },
  {} as Record<PhaseId, Phase>,
)

export function phaseOfDay(day: number): Phase | undefined {
  return PHASES.find((p) => day >= p.startDay && day <= p.endDay)
}

export function phaseOfDayNumber(day: number): PhaseId | undefined {
  return phaseOfDay(day)?.id
}



/**
 * 术后前 3 天的饮食是"渐进恢复"而不是"吃够量"：
 * 胃口、肠道功能都还没恢复，强行吃到阶段目标会加重腹胀与呕吐。
 * 因此这里给 D1–D3 单独设定更低的每日目标，D4 起回到阶段区间。
 */
const EARLY_DAYS: Record<number, { kcal: [number, number]; protein: [number, number] }> = {
  1: { kcal: [1100, 1350], protein: [56, 72] },
  2: { kcal: [1150, 1420], protein: [58, 76] },
  3: { kcal: [1250, 1550], protein: [64, 84] },
}

/** 某一天的每日热量 / 蛋白质目标区间 */
export function dayTargets(
  day: number,
): { kcal: [number, number]; protein: [number, number]; phase: Phase } {
  const phase = phaseOfDay(day)
  const base = { kcal: phase?.kcalRange ?? [1800, 2000], protein: phase?.proteinRange ?? [80, 95], phase: phase as Phase }
  const early = EARLY_DAYS[day]
  if (!early) return base
  return { kcal: early.kcal, protein: early.protein, phase: base.phase }
}



