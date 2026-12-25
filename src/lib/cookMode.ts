import type { DayPlan, Recipe } from '@/types'

/**
 * 照着做模式：把"今天吃什么"翻译成"今天几点做什么、提前要准备什么"。
 * 主要使用者是丈夫/月嫂等执行者，所以强调时间顺序、前置准备和单菜耗时。
 */

/** 需要提前处理的食材规则 */
interface PrepRule {
  match: RegExp
  title: string
  detail: string
  /** 提前多久：小时数；-1 表示前一晚 */
  leadHours: number
}

const PREP_RULES: PrepRule[] = [
  {
    match: /榛蘑/,
    title: '提前泡发榛蘑',
    detail: '干榛蘑提前一晚用冷水泡上，泡发的水留着炖汤（天然味精），滤掉沉渣再用',
    leadHours: -1,
  },
  {
    match: /干海带丝|干海带/,
    title: '提前泡发海带',
    detail: '提前 2 小时泡开，泡好后焯 5 分钟去盐，切段备用',
    leadHours: 2,
  },
  {
    match: /干银耳/,
    title: '提前泡发银耳',
    detail: '提前 2 小时温水泡发，剪掉黄色根部撕小朵，泡发水留着炖',
    leadHours: 2,
  },
  {
    match: /干木耳|木耳/,
    title: '提前泡发木耳',
    detail: '提前 2 小时冷水泡发（不要泡过夜，会变质），撕小朵后焯水 2 分钟',
    leadHours: 2,
  },
  {
    match: /干香菇|香菇/,
    title: '提前泡发香菇',
    detail: '提前 2 小时温水泡发，泡菇水留用；鲜香菇不用泡，洗完切片即可',
    leadHours: 2,
  },
  {
    match: /隔夜米饭/,
    title: '提前做好隔夜饭',
    detail: '前一晚多煮一锅米饭摊开放凉冷藏，第二天炒饭用（必须是隔夜饭，新饭会结团）',
    leadHours: -1,
  },
  {
    match: /三文鱼|鳕鱼|龙利鱼|鲈鱼|鲫鱼|黑鱼|基围虾|虾仁/,
    title: '提前解冻水产',
    detail: '放冷藏室解冻（别用微波炉/热水），解冻后当天必须做完，塑料袋垫着防血水',
    leadHours: 3,
  },
  {
    match: /牛腩|牛腱|排骨|猪蹄|五花肉|鸡腿肉|鸡胸肉/,
    title: '提前分装肉',
    detail: '提前按每顿用量分装冷冻，早上直接取一袋化（冷藏解冻），化开后就不要再冻回去',
    leadHours: 12,
  },
  {
    match: /酵母|发糕|馒头|花卷/,
    title: '提前发面',
    detail: '酵母用 35℃ 温水化开发面 40 分钟，蒸 25 分钟；发面和蒸制合计要提前 1.5 小时',
    leadHours: 1.5,
  },
  {
    match: /饺子/,
    title: '提前包好饺子',
    detail: '白菜挤干水分再包，摆在刷油的蒸屉上；包好先冷藏，吃前 12 分钟上锅蒸',
    leadHours: 2,
  },
  {
    match: /糯米(?!粉)|汤圆|粽子/,
    title: '糯米类需提前浸泡',
    detail: '提前一晚泡发，蒸煮时间也要预留足',
    leadHours: -1,
  },
]

export interface PrepTask {
  title: string
  detail: string
  /** '前一晚' 或 '今天 X:00 前' */
  when: string
  order: number
  /** 关联的菜名 */
  dishes: string[]
}

/** 从当天菜谱里推导需要提前准备的事项 */
export function prepTasks(plan: DayPlan | undefined, recipeMap: Map<string, Recipe>): PrepTask[] {
  if (!plan) return []
  const map = new Map<string, PrepTask>()
  const dishNames: string[] = []

  for (const meal of plan.meals) {
    for (const id of meal.dishIds) {
      const r = recipeMap.get(id)
      if (!r) continue
      dishNames.push(r.name)
      for (const ing of r.ingredients) {
        for (const rule of PREP_RULES) {
          if (!rule.match.test(ing.name)) continue
          const key = rule.title
          const existing = map.get(key)
          if (existing) {
            if (!existing.dishes.includes(r.name)) existing.dishes.push(r.name)
          } else {
            map.set(key, {
              title: rule.title,
              detail: rule.detail,
              when: rule.leadHours < 0 ? '前一晚' : `今天 ${rule.leadHours} 小时前`,
              order: rule.leadHours < 0 ? 0 : rule.leadHours,
              dishes: [r.name],
            })
          }
        }
      }
    }
  }
  return [...map.values()].sort((a, b) => a.order - b.order)
}

/** 餐次时间安排 */
export const MEAL_TIMES: Record<string, string> = {
  breakfast: '早 7:00',
  lunch: '午 11:30',
  snack1: '上午加餐 9:30',
  snack2: '下午加餐 15:30',
  dinner: '晚 18:00',
}

/** 估算每道菜的耗时（按步骤时长累加，取整） */
export function dishMinutes(recipe: Recipe): number {
  let min = 0
  for (const s of recipe.steps) {
    const t = s.time ?? ''
    const m = t.match(/^(\d+(?:\.\d+)?)\s*(分钟|小时)/)
    if (!m) continue
    const v = Number(m[1])
    min += m[2] === '小时' ? v * 60 : v
  }
  if (min === 0) {
    const d = recipe.duration.match(/(\d+)/)
    min = d ? Number(d[1]) : 20
  }
  return Math.max(10, Math.round(min / 5) * 5)
}

/** 今日任务：按时间排的执行清单 */
export interface CookTask {
  time: string
  label: string
  dishes: { name: string; minutes: number; steps: number; id: string }[]
  stapleOptions: string[]
  note?: string
}

export function cookTasks(plan: DayPlan | undefined, recipeMap: Map<string, Recipe>): CookTask[] {
  if (!plan) return []
  const order = ['breakfast', 'snack1', 'lunch', 'snack2', 'dinner']
  const tasks: CookTask[] = []
  for (const slot of order) {
    const meal = plan.meals.find((m) => m.slot === slot)
    if (!meal) continue
    const dishes = meal.dishIds
      .map((id) => recipeMap.get(id))
      .filter((r): r is Recipe => Boolean(r))
      .map((r) => ({ name: r.name, minutes: dishMinutes(r), steps: r.steps.length, id: r.id }))
    tasks.push({
      time: MEAL_TIMES[slot] ?? '',
      label: meal.label,
      dishes,
      stapleOptions: meal.stapleOptions,
      note: meal.note,
    })
  }
  return tasks
}

/** 一句话总结：今天要做几道菜、总耗时多少 */
export function daySummary(tasks: CookTask[]): { dishCount: number; minutes: number } {
  const dishCount = tasks.reduce((s, t) => s + t.dishes.length, 0)
  const minutes = tasks.reduce((s, t) => s + t.dishes.reduce((a, d) => a + d.minutes, 0), 0)
  return { dishCount, minutes }
}

