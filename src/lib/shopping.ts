import type { DayPlan, Recipe } from '../types/index.ts'

/**
 * 食材解析与分类：把 "土豆 1 个（200g）" 这类字符串拆成
 * { name: '土豆', qty: 1, unit: '个', raw: '1 个（200g）' }
 */

export interface ParsedIngredient {
  /** 原始字符串 */
  raw: string
  /** 归一化后的名称（合并同义词） */
  name: string
  /** 数量（解析不出为 null） */
  qty: number | null
  /** 单位 */
  unit: string
  /** 原始用量描述 */
  amount: string
}

const UNIT_RE =
  '(g|kg|ml|个|片|根|朵|张|把|勺|汤匙|茶匙|颗|粒|条|块|只|头|包|瓶|袋|听|罐|碗|杯|份|枚|滴|斤|两|克|人份|段)'

/** 同义词归一：把同一食材的不同写法合并 */
const SYNONYMS: Record<string, string> = {
  清水: '水',
  温水: '水',
  '温水或牛奶': '水 / 牛奶',
  水: '水',
  牛奶: '牛奶',
  纯牛奶: '牛奶',
  干香菇: '香菇',
  鲜香菇: '香菇',
  香菇: '香菇',
  铁棍山药: '山药',
  山药: '山药',
  贝贝南瓜: '南瓜',
  南瓜: '南瓜',
  细挂面: '细面',
  细面: '细面',
  '去皮鸡腿肉': '鸡腿肉',
  鸡腿肉: '鸡腿肉',
  鸡胸肉末: '鸡胸肉',
  鸡胸肉: '鸡胸肉',
  猪里脊肉末: '猪肉（里脊/肉末）',
  猪里脊: '猪肉（里脊/肉末）',
  猪肉末: '猪肉（里脊/肉末）',
  猪肋排: '排骨',
  五花肉: '五花肉',
  猪蹄: '猪蹄',
  牛里脊肉末: '牛肉末',
  牛里脊: '牛肉',
  牛腱肉: '牛腱',
  牛腩: '牛腩',
  淀粉水: '淀粉',
  淀粉: '淀粉',
  食用油: '油',
  植物油: '油',
  油: '油',
  生抽: '生抽',
  老抽: '老抽',
  姜末: '姜',
  姜: '姜',
  蒜蓉: '蒜',
  蒜: '蒜',
  蒜苗: '蒜苗',
  葱段: '葱',
  葱: '葱',
  盐: '盐',
  海盐: '盐',
  嫩豆腐: '豆腐',
  豆腐: '豆腐',
  青菜叶: '青菜',
  小青菜: '青菜',
  青菜: '青菜',
  小油菜: '油菜',
  绿花菜: '西兰花',
  西兰花: '西兰花',
  白菜: '白菜',
  娃娃菜: '娃娃菜',
  圆白菜: '圆白菜',
  甜玉米: '玉米',
  玉米: '玉米',
  青豆: '青豆',
  绿豆芽: '豆芽',
  豆芽: '豆芽',
  长茄子: '茄子',
  茄子: '茄子',
  黄瓜: '黄瓜',
  紫薯: '紫薯',
  红薯: '红薯',
  红薯叶: '红薯叶',
  土豆: '土豆',
  莲藕: '莲藕',
  莴笋: '莴笋',
  菜心: '菜心',
  秋葵: '秋葵',
  空心菜: '空心菜',
  菠菜: '菠菜',
  苋菜: '苋菜',
  芦笋: '芦笋',
  丝瓜: '丝瓜',
  冬瓜: '冬瓜',
  西葫芦: '西葫芦',
  胡萝卜: '胡萝卜',
  白萝卜: '白萝卜',
  番茄: '番茄',
  青椒: '青椒',
  彩椒: '彩椒',
  洋葱: '洋葱',
  香菜: '香菜',
  木耳: '木耳',
  干木耳: '木耳',
  干银耳: '银耳',
  银耳: '银耳',
  干海带丝: '海带',
  紫菜: '紫菜',
  红枣: '红枣',
  枸杞: '枸杞',
  干榛蘑: '榛蘑',
  干辣椒: '干辣椒',
  苹果: '苹果',
  香蕉: '香蕉',
  雪梨: '雪梨',
  青木瓜: '木瓜',
  柠檬: '柠檬',
  核桃仁: '核桃仁',
  板栗仁: '板栗',
  板栗: '板栗',
  毛豆: '毛豆',
  豌豆: '豌豆',
  花生: '花生',
  腰果: '腰果',
  芝麻: '芝麻',
  黑芝麻粉: '黑芝麻粉',
  白芝麻: '白芝麻',
  三文鱼: '三文鱼',
  鲈鱼: '鲈鱼',
  鲫鱼: '鲫鱼',
  鳕鱼: '鳕鱼',
  龙利鱼: '龙利鱼',
  黑鱼: '黑鱼',
  基围虾: '基围虾',
  虾仁: '虾仁',
  虾皮: '虾皮',
  鸡蛋: '鸡蛋',
  熟蛋黄: '蛋黄',
  无糖原味酸奶: '酸奶',
  猪肚: '猪肚',
  猪骨: '猪骨',

  大米: '大米',
  小米: '小米',
  小米面: '小米面',
  中筋面粉: '面粉',
  面粉: '面粉',
  即食燕麦: '燕麦',
  燕麦: '燕麦',
  糙米: '糙米',
  糯米粉: '糯米粉',
  宽粉: '宽粉',
  饺子皮: '饺子皮',
  隔夜米饭: '米饭',
  蒸鱼豉油: '蒸鱼豉油',
  蚝油: '蚝油',
  香醋: '醋',
  料酒: '料酒',
  八角: '八角',
  黑胡椒: '黑胡椒',
  番茄膏: '番茄膏',
  咖喱块: '咖喱块',
  冰糖: '冰糖',
  蜂蜜: '蜂蜜',
  酵母: '酵母',
}

/** 分类：显式映射优先，其余按关键词推断 */
const EXPLICIT_CATEGORY: Record<string, string> = {
  水: '基础',
  牛奶: '肉蛋奶',
  酸奶: '肉蛋奶',
  鸡蛋: '肉蛋奶',
  蛋黄: '肉蛋奶',
  豆腐: '肉蛋奶',
  '猪肉（里脊/肉末）': '肉蛋奶',
  五花肉: '肉蛋奶',
  排骨: '肉蛋奶',
  猪蹄: '肉蛋奶',
  猪肝: '肉蛋奶',
  牛肉: '肉蛋奶',
  牛腱: '肉蛋奶',
  牛腩: '肉蛋奶',
  牛肉末: '肉蛋奶',
  鸡胸肉: '肉蛋奶',
  鸡腿肉: '肉蛋奶',
  三文鱼: '水产',
  鲈鱼: '水产',
  鲫鱼: '水产',
  鳕鱼: '水产',
  龙利鱼: '水产',
  黑鱼: '水产',
  基围虾: '水产',
  虾仁: '水产',
  虾皮: '水产',
  苹果: '水果',
  香蕉: '水果',
  雪梨: '水果',
  木瓜: '水果',
  柠檬: '水果',
  核桃仁: '干货坚果',
  黑芝麻粉: '干货坚果',
  板栗: '干货坚果',
  毛豆: '干货坚果',
  红枣: '干货坚果',
  枸杞: '干货坚果',
  香菇: '干货坚果',
  木耳: '干货坚果',
  银耳: '干货坚果',
  海带: '干货坚果',
  紫菜: '干货坚果',
  榛蘑: '干货坚果',
  大米: '主食杂粮',
  米饭: '主食杂粮',
  小米: '主食杂粮',
  小米面: '主食杂粮',
  面粉: '主食杂粮',
  燕麦: '主食杂粮',
  糙米: '主食杂粮',
  糯米粉: '主食杂粮',
  宽粉: '主食杂粮',
  细面: '主食杂粮',
  饺子皮: '主食杂粮',
  紫薯: '主食杂粮',
  红薯: '主食杂粮',
  土豆: '主食杂粮',
  山药: '主食杂粮',
  南瓜: '主食杂粮',
  玉米: '主食杂粮',
  莲藕: '主食杂粮',
  荞麦面: '主食杂粮',
  盐: '调味',
  油: '调味',
  生抽: '调味',
  老抽: '调味',
  蒸鱼豉油: '调味',
  蚝油: '调味',
  醋: '调味',
  料酒: '调味',
  姜: '调味',
  蒜: '调味',
  蒜苗: '调味',
  葱: '调味',
  八角: '调味',
  黑胡椒: '调味',
  淀粉: '调味',
  酵母: '调味',
  冰糖: '调味',
  蜂蜜: '调味',
  咖喱块: '调味',
  番茄膏: '调味',
}

const VEGGIE_KEYWORDS = [
  '西兰花', '油菜', '菠菜', '茄子', '娃娃菜', '菜心', '莴笋', '南瓜', '秋葵', '青菜',
  '生菜', '冬瓜', '丝瓜', '圆白菜', '白菜', '口蘑', '胡萝卜', '西兰花', '菠菜', '青椒',
  '彩椒', '洋葱', '香菜', '空心菜', '苋菜', '芦笋', '豆芽', '黄瓜', '红薯叶', '西葫芦',
  '银耳', '木耳', '干辣椒', '莴笋', '生菜', '白萝卜', '菠菜',
]

const FRUIT_KEYWORDS = ['苹果', '香蕉', '雪梨', '木瓜', '柠檬', '橙', '葡萄', '火龙果', '猕猴桃', '西瓜']

export function categoryOf(name: string): string {
  if (EXPLICIT_CATEGORY[name]) return EXPLICIT_CATEGORY[name]
  if (VEGGIE_KEYWORDS.some((k) => name.includes(k))) return '蔬菜'
  if (FRUIT_KEYWORDS.some((k) => name.includes(k))) return '水果'
  if (/鱼|虾|蟹|贝/.test(name)) return '水产'
  if (/肉|鸡|鸭|牛|猪|羊|蛋|奶|豆腐/.test(name)) return '肉蛋奶'
  if (/米|面|粉|薯|豆|燕麦|糙米/.test(name)) return '主食杂粮'
  if (/枣|枸杞|菇|耳|紫菜|海带|核桃|栗|芝麻|花生|腰果/.test(name)) return '干货坚果'
  return '调味'
}

/** 解析一条用料 */
export function parseIngredient(raw: string): ParsedIngredient {
  const s = raw.trim()
  const m = s.match(new RegExp(`^(.+?)\\s*(\\d[\\d.]*\\s*${UNIT_RE}.*)$`))
  let name = s
  let amount = ''
  let qty: number | null = null
  let unit = ''
  if (m) {
    name = m[1].trim()
    amount = m[2].trim()
    const qm = amount.match(/^(\d+(?:\.\d+)?)\s*(.*)$/)
    if (qm) {
      qty = Number(qm[1])
      unit = (qm[2].match(new RegExp(`^(${UNIT_RE})`)) ?? [])[1] ?? ''
    }
  }
  const canon = SYNONYMS[name] ?? name
  return { raw: s, name: canon, qty, unit, amount }
}

/** 采购清单条目 */
export interface ShoppingItem {
  name: string
  category: string
  /** 出现次数（几道菜用到） */
  count: number
  /** 出现过的用量描述（去重） */
  amounts: string[]
  /** 涉及的菜名（最多 4 个） */
  dishes: string[]
}

export const SHOPPING_CATEGORY_ORDER = [
  '肉蛋奶', '水产', '蔬菜', '水果', '主食杂粮', '干货坚果', '调味', '基础',
]

/**
 * 汇总采购清单。
 * @param days   参与汇总的排餐
 * @param recipes 菜谱索引
 */
export function buildShoppingList(
  days: DayPlan[],
  recipeMap: Map<string, Recipe>,
): ShoppingItem[] {
  const map = new Map<string, ShoppingItem>()
  for (const d of days) {
    for (const meal of d.meals) {
      for (const id of meal.dishIds) {
        const r = recipeMap.get(id)
        if (!r) continue
        for (const ing of r.ingredients) {
          const p = parseIngredient(ing.name)
          if (!p.name) continue
          let item = map.get(p.name)
          if (!item) {
            item = {
              name: p.name,
              category: categoryOf(p.name),
              count: 0,
              amounts: [],
              dishes: [],
            }
            map.set(p.name, item)
          }
          item.count += 1
          if (p.amount && !item.amounts.includes(p.amount)) item.amounts.push(p.amount)
          if (!item.dishes.includes(r.name)) item.dishes.push(r.name)
        }
      }
    }
  }
  return [...map.values()].sort((a, b) => {
    const ci = SHOPPING_CATEGORY_ORDER.indexOf(a.category) - SHOPPING_CATEGORY_ORDER.indexOf(b.category)
    if (ci !== 0) return ci
    return b.count - a.count
  })
}

/** 生成可复制的纯文本清单 */
export function shoppingListToText(items: ShoppingItem[], title: string): string {
  const lines: string[] = [`【${title}】`, '']
  let cat = ''
  for (const it of items) {
    if (it.category !== cat) {
      cat = it.category
      lines.push(`【${cat}】`)
    }
    const amt = it.amounts.length ? `（${it.amounts.slice(0, 3).join(' / ')}）` : ''
    lines.push(`□ ${it.name}${amt}`)
  }
  lines.push('', '—— 月子餐 · 剖宫产恢复食谱')
  return lines.join('\n')
}




