#!/usr/bin/env node
/**
 * 营养搭配规则库（排餐 + 体检共用）。
 *
 * 作用：把一道菜按"食材"映射到食物类别，
 * 从而能回答"这 42 天奶够不够、铁够不够、深色蔬菜够不够、蛋白质来源有没有轮换"。
 *
 * 类别口径参考《中国居民膳食指南(2022)》：
 *  - 谷薯类分精白 / 粗杂粮
 *  - 蔬菜分深色（深绿、橘红、紫红、菌藻）/ 浅色
 *  - 薯类单列（土豆、山药、南瓜、红薯、芋头）
 *  - 动物性食物按鱼虾、禽肉、畜肉（猪/牛/羊）、蛋、奶分开，用于轮换
 *  - 猪肝 / 动物血 单列，属于补铁的高频但限量食材
 */

export const GROUPS = {
  dairy: '奶制品',
  soy: '豆制品',
  egg: '蛋类',
  fish: '鱼类',
  shrimp: '虾蟹',
  poultry: '禽肉',
  pork: '猪肉',
  beef: '牛肉',
  lamb: '羊肉',
  liver: '动物肝脏',
  blood: '动物血',
  nut: '坚果种子',
  fruit: '水果',
  darkVeg: '深色蔬菜',
  lightVeg: '浅色蔬菜',
  tuber: '薯类',
  coarseGrain: '粗杂粮',
  refinedGrain: '精白谷物',
  mushroom: '菌藻类',
}

/** 畜肉子类：可互换的"红肉"，用于补铁 */
export const RED_MEAT = ['pork', 'beef', 'lamb']
/** 动物性优质蛋白（轮换用） */
export const QUALITY_PROTEIN = ['fish', 'shrimp', 'poultry', 'pork', 'beef', 'lamb', 'egg', 'dairy', 'soy']
/** 补铁食物（红肉 + 肝 + 血） */
export const IRON_SOURCE = [...RED_MEAT, 'liver', 'blood']
/** 钙来源 */
export const CALCIUM_SOURCE = ['dairy', 'soy', 'nut', 'shrimp', 'darkVeg']
/** 低汞鱼（可常规吃） */
export const LOW_MERCURY_FISH = ['fish', 'shrimp']

/** 关键词 → 类别。顺序即优先级，先匹配到的先算。 */
const RULES = [
  ['liver', /猪肝|鸡肝|鸭肝|牛肝|羊肝|肝/],
  ['blood', /鸭血|猪血|鸡血|血豆腐/],
  ['shrimp', /虾|蟹|贝类/],
  ['fish', /鲈鱼|龙利鱼|鳕鱼|三文鱼|鲫鱼|带鱼|黄花鱼|鲳鱼|巴沙鱼|鱼/],
  ['egg', /鸡蛋|蛋黄|蛋白|蛋/],
  ['dairy', /牛奶|酸奶|奶酪|奶粉|淡奶油|炼乳|黄油|乳/],
  ['soy', /豆腐|豆干|腐竹|豆浆|黄豆|豆芽|毛豆|豆皮|鹰嘴豆/],
  ['poultry', /鸡|鸭|鹅|鸽|鹌鹑|乌鸡/],
  ['pork', /(?<![牛羊])猪|里脊|肋排|五花|排骨|猪蹄|前蹄|后蹄/],
  ['beef', /牛/],
  ['lamb', /羊/],
  ['nut', /核桃|芝麻|花生|杏仁|腰果|南瓜子|瓜子|葵花籽/],
  ['mushroom', /木耳|紫菜|海带|香菇|口蘑|平菇|金针菇|杏鲍菇|茶树菇|榛蘑|蘑菇|银耳/],
  ['darkVeg', /菠菜|西兰花|油菜|小油菜|苋菜|芦笋|红薯叶|空心菜|韭菜|秋葵|彩椒|芥蓝|苦瓜|豌豆苗|紫甘蓝|莴笋|竹笋|生菜|油菜/],
  ['lightVeg', /白菜|圆白菜|卷心菜|黄瓜|茄子|冬瓜|丝瓜|西葫芦|娃娃菜|菜心|豆芽|蒜苗|胡萝卜|洋葱|青椒|番茄|南瓜|萝卜/],
  ['tuber', /土豆|红薯|山药|芋头|莲藕|玉米/],
  ['coarseGrain', /小米|燕麦|藜麦|糙米|黑米|紫米|红豆|黑豆|绿豆|荞麦|高粱|魔芋|玉米/],
  ['refinedGrain', /大米|白粥|米饭|面粉|挂面|馒头|饺子皮|面条|糯米|澄粉/],
  ['fruit', /苹果|香蕉|梨|橙|猕猴桃|蓝莓|草莓|葡萄|火龙果|牛油果|木瓜|橘子|西瓜|桃|芒果|菠萝|雪梨|柚|柠檬|红枣|枸杞|桂圆|葡萄干|樱桃/],
]

/** 判定单条食材属于哪些类别 */
export function groupsOfIngredient(text) {
  const t = String(text ?? '')
  const out = []
  for (const [g, re] of RULES) {
    if (re.test(t)) {
      out.push(g)
      break // 一条食材只归一个主类，避免"鸡胸肉"同时算禽肉和猪肉
    }
  }
  return out
}

/**
 * 给一道菜打标签。
 * 食材里没有出现的类别不算（例如"牛奶蛋羹"同时是奶制品 + 蛋类）。
 */
export function classifyRecipe(recipe) {
  const set = new Set()
  const foods = []
  for (const ing of recipe.ingredients ?? []) {
    const gs = groupsOfIngredient(ing.name)
    for (const g of gs) {
      set.add(g)
      foods.push({ name: ing.name, group: g, label: GROUPS[g] })
    }
  }
  return { groups: [...set], foods }
}

/** 一次给整个菜谱库打标签 */
export function classifyAll(recipes) {
  const map = new Map()
  for (const r of recipes) map.set(r.id, classifyRecipe(r))
  return map
}

/** 一组菜里有哪几类（合并） */
export function groupsOfRecipes(recipes, classMap) {
  const set = new Set()
  for (const r of recipes) {
    const c = classMap.get(r.id)
    if (c) for (const g of c.groups) set.add(g)
  }
  return set
}

/** 粗细搭配判定：一份主食里是否含粗杂粮 */
export function hasCoarseGrain(recipe, classMap) {
  const c = classMap.get(recipe.id)
  return !!c?.groups.includes('coarseGrain')
}

/* ==================== 忌口规则（按阶段 / 按天生效的真实食材） ==================== */
/**
 * phases : 生效阶段（null = 全部阶段）
 * fromDay/toDay : 生效天数区间（1–42），用于"排气后才解禁"这类按天变化的情况
 *                 （toDay:3 = 只在前 3 天禁；fromDay:4 = 从第 4 天起才禁）
 */
export const TABOO_RULES = [
  // 排气前（D1–D3）豆类/洋葱/碳酸饮料产气 → toDay:3 表示只在 D1–D3 禁，D4 起解禁
  { id: 'KB-TAB-BEANS-GAS', phases: ['P1'], toDay: 3, kw: ['豆芽', '豆浆', '豆腐', '腐竹', '黄豆', '洋葱', '碳酸', '可乐'] },
  { id: 'KB-TAB-DAIRY-EARLY', phases: ['P1'], toDay: 3, kw: ['牛奶', '酸奶', '奶酪', '奶粉', '炼乳'] },
  { id: 'KB-TAB-COLD-FOOD', phases: ['P1'], kw: ['凉拌', '刺身', '冰淇淋', '冷饮', '冰水'] },
  { id: 'KB-TAB-THICK-BROTH', phases: ['P1'], kw: ['猪蹄', '浓汤', '老母鸡', '骨头汤', '高汤'] },
  { id: 'KB-TAB-BLOOD-ACTIVATING', phases: ['P1'], kw: ['山楂', '薏米', '红花', '当归', '三七', '生化汤'] },
  { id: 'KB-TAB-COARSE-FIBER', phases: ['P1'], kw: ['麸皮'] },
  { id: 'KB-TAB-ALCOHOL', phases: null, kw: ['酒酿', '醪糟', '米酒', '月子酒', '白酒', '啤酒', '黄酒'] },
  { id: 'KB-TAB-RAW-FOOD', phases: null, kw: ['生鱼片', '溏心蛋', '生腌', '沙拉', '寿司', '未消毒牛奶'] },
  { id: 'KB-TAB-PICKLED-SMOKED', phases: null, kw: ['腊肉', '香肠', '咸菜', '培根', '熏肉', '腊肠'] },
  { id: 'KB-ING-BARLEY', phases: null, kw: ['大麦', '麦芽'] },
  { id: 'KB-ING-COFFEE', phases: null, kw: ['咖啡', '浓茶', '拿铁'] },
  { id: 'KB-ING-HAWTHORN', phases: ['P1'], kw: ['山楂'] },
  { id: 'KB-ING-YOIMI', phases: ['P1'], kw: ['薏米', '薏仁'] },
  { id: 'KB-ING-CHIVES', phases: null, kw: ['韭菜'] },
]

/** 这道菜在指定阶段/天数有没有踩忌口（真实食材级检查） */
export function tabooConflicts(recipe, phaseId, day) {
  const hits = []
  for (const rule of TABOO_RULES) {
    if (rule.phases && !rule.phases.includes(phaseId)) continue
    if (rule.fromDay !== undefined && typeof day === 'number' && day < rule.fromDay) continue
    if (rule.toDay !== undefined && typeof day === 'number' && day > rule.toDay) continue
    for (const ing of recipe.ingredients ?? []) {
      const name = String(ing.name)
      if (name.includes('料酒')) continue
      if (rule.kw.some((k) => name.includes(k))) {
        hits.push(rule.id)
        break
      }
    }
  }
  return hits
}