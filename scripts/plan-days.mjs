#!/usr/bin/env node
/**
 * 42 天排餐生成器 · 营养配额驱动版（v4）
 *
 * v3 的问题：修正热量/蛋白的那一步会把主菜换成低热量的「蒸蛋羹」，
 *   于是同一道菜连续 4 天出现（体检里「5 天内重复」97 条全是它）。
 *   根因有两个：
 *     1) 修正阶段没有"最近吃过"约束，换回昨天吃过的菜毫无代价；
 *     2) 修正阶段没保住当天的蛋白轮换档位（该吃猪肉那天被换成了蛋）。
 *
 * v4 的改动：
 *   1) 修正阶段：候选菜必须是 2 天内没吃过的，且主蛋白必须保住轮换档位
 *   2) 修正阶段：修掉 usedToday 记账错误（原来删的是新菜 id，旧菜 id 一直占着）
 *   3) 相邻两天吃同一道菜的惩罚从 -600 提到 -2000，等于硬性避开
 *   4) 主食粗细搭配从 D2 起生效（D1 允许白粥/米汤）
 *   5) 输出 src/data/day-nutrition.json（前端「今日营养搭配」卡片用）
 *
 * 输出：src/data/days.json（App 用）＋ authoring/source/days.json（Excel 用）
 *      ＋ src/data/day-nutrition.json（营养小结）
 */
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { classifyAll, tabooConflicts, groupsOfIngredient, GROUPS, RED_MEAT, CALCIUM_SOURCE } from './nutrition-rules.mjs'

const ROOT = path.resolve(import.meta.dirname, '..')
const SRC = path.join(ROOT, 'authoring/source')

const recipes = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/recipes.json'), 'utf-8'))
const reminders = JSON.parse(fs.readFileSync(path.join(SRC, 'reminders.json'), 'utf-8'))
const aversions = JSON.parse(fs.readFileSync(path.join(SRC, 'aversions.json'), 'utf-8'))
const { PHASES, dayTargets } = await import(pathToFileURL(path.join(ROOT, 'src/data/phases.ts')).href)

const classMap = classifyAll(recipes)
const num = (s) => Number(String(s ?? '').replace(/[^\d.]/g, '')) || 0
const kcalOf = (r) => num(r.nutrition?.kcal)
const proteinOf = (r) => num(r.nutrition?.protein)
const phaseOf = (day) => PHASES.find((p) => day >= p.startDay && day <= p.endDay)
const groupsOf = (r) => classMap.get(r.id)?.groups ?? []

/** 一道菜里的蔬菜重量（只算真正的蔬菜） */
function vegGrams(r) {
  let g = 0
  for (const ing of r.ingredients ?? []) {
    const gs = groupsOfIngredient(ing.name)
    if (!gs.includes('darkVeg') && !gs.includes('lightVeg')) continue
    const m = String(ing.name).match(/(\d+)\s*(g|ml|个|根|颗|朵|片)/)
    if (!m) continue
    const v = Number(m[1])
    if (m[2] === 'g' || m[2] === 'ml') g += v
    else g += v * 100
  }
  return g
}

/** 当天已经排了多少蔬菜（用于控制一天总量在 400–600g） */
let vegSoFar = 0

/* ==================== 主餐蛋白轮换（7 天一轮） ==================== */
// 14 天一轮：同一个餐位两周内不撞档位，菜品池才够周转开
const PROTEIN_CYCLE = {
  breakfast: [
    'egg', 'dairy', 'egg', 'soy', 'dairy', 'egg', 'soy',
    'egg', 'soy', 'egg', 'dairy', 'egg', 'dairy', 'egg',
  ],
  lunch: [
    'fish', 'poultry', 'fish', 'pork', 'poultry', 'beef', 'fish',
    'shrimp', 'fish', 'poultry', 'beef', 'pork', 'fish', 'poultry',
  ],
  dinner: [
    'pork', 'beef', 'pork', 'lamb', 'pork', 'soy', 'beef',
    'beef', 'pork', 'fish', 'beef', 'pork', 'poultry', 'beef',
  ],
}
const SNACK2_CYCLE = ['dairy', 'dairy', 'nut', 'dairy', 'dairy', 'dairy', 'nut']

/* ==================== 滚动 7 天配额 ==================== */
const WEEK_TARGET = { redMeat: 3, fish: 2, poultry: 1, egg: 2, soy: 3, dairy: 5, nut: 2, darkVeg: 4, coarse: 4 }
const WEEK_MAX = { liver: 2, blood: 2 }

const recent = new Map()
const groupDays = []

function windowCounts(day) {
  const c = { redMeat: 0, fish: 0, poultry: 0, egg: 0, soy: 0, dairy: 0, nut: 0, darkVeg: 0, coarse: 0, liver: 0, blood: 0 }
  for (let d = Math.max(0, day - 7); d < day; d++) {
    const gs = groupDays[d]
    if (!gs) continue
    if (gs.has('pork') || gs.has('beef') || gs.has('lamb')) c.redMeat++
    if (gs.has('fish') || gs.has('shrimp')) c.fish++
    if (gs.has('poultry')) c.poultry++
    if (gs.has('egg')) c.egg++
    if (gs.has('soy')) c.soy++
    if (gs.has('dairy')) c.dairy++
    if (gs.has('nut')) c.nut++
    if (gs.has('darkVeg')) c.darkVeg++
    if (gs.has('coarseGrain') || gs.has('tuber')) c.coarse++
    if (gs.has('liver')) c.liver++
    if (gs.has('blood')) c.blood++
  }
  return c
}

/* ==================== 餐型模板 ==================== */
const SLOT_LABEL = { breakfast: '早餐', lunch: '午餐', dinner: '晚餐', snack1: '加餐 1', snack2: '加餐 2' }

function templateFor(day) {
  if (day <= 2)
    return [
      { slot: 'breakfast', cats: ['staple', 'protein'] },
      { slot: 'lunch', cats: ['staple', 'protein', 'soup'] },
      { slot: 'dinner', cats: ['staple', 'protein'] },
      { slot: 'snack1', cats: ['snack'] },
    ]
  if (day === 3)
    return [
      { slot: 'breakfast', cats: ['staple', 'protein'] },
      { slot: 'lunch', cats: ['staple', 'protein', 'soup'] },
      { slot: 'dinner', cats: ['staple', 'protein', 'soup'] },
      { slot: 'snack1', cats: ['snack'] },
    ]
  if (day <= 7)
    return [
      { slot: 'breakfast', cats: ['staple', 'protein'] },
      { slot: 'lunch', cats: ['staple', 'protein', 'soup', 'veggie'] },
      { slot: 'dinner', cats: ['staple', 'protein', 'veggie'] },
      { slot: 'snack1', cats: ['snack'] },
      { slot: 'snack2', cats: ['snack'] },
    ]
  return [
    { slot: 'breakfast', cats: ['staple', 'protein'] },
    { slot: 'lunch', cats: ['staple', 'protein', 'soup', 'veggie'] },
    { slot: 'dinner', cats: ['staple', 'protein', 'veggie'] },
    { slot: 'snack1', cats: ['snack'] },
    { slot: 'snack2', cats: ['snack'] },
  ]
}

/* ==================== 挑菜 ==================== */
function validFor(recipe, phaseId, day) {
  if (!recipe.phaseTags?.includes(phaseId)) return false
  return tabooConflicts(recipe, phaseId, day).length === 0
}

/** 最近吃过越近，惩罚越重；相邻两天基本等于禁用 */
function recencyPenalty(id, day) {
  const last = recent.get(id)
  if (last === undefined) return 0
  const g = day - last
  if (g <= 1) return -2000
  if (g === 2) return -500
  if (g === 3) return -200
  if (g === 4) return -100
  if (g === 5) return -50
  if (g === 6) return -30
  if (g === 7) return -45
  if (g <= 13) return -18
  return -6
}

function scoreRecipe(r, { day, group, targetKcal, counts }) {
  let s = recencyPenalty(r.id, day)
  const gs = groupsOf(r)
  if (group) s += gs.includes(group) ? 120 : -60
  if (targetKcal) s -= Math.abs(kcalOf(r) - targetKcal) * 0.12
  const vg = vegGrams(r)
  if (vg > 0) {
    if (vegSoFar + vg > 560) s -= 120
    else if (vegSoFar + vg > 460) s -= 30
    // 蔬菜还不够 300g 时优先补上
    if (vegSoFar < 300) s += 45
    else if (vegSoFar < 380) s += 14
  }
  if (day <= 3) s -= Math.max(0, proteinOf(r) - 12) * 14
  if (counts) {
    for (const g of gs) {
      if (WEEK_TARGET[g] && (counts[g] ?? 0) < WEEK_TARGET[g]) s += (WEEK_TARGET[g] - counts[g]) * 6
    }
    if (gs.includes('pork') || gs.includes('beef') || gs.includes('lamb')) {
      if ((counts.redMeat ?? 0) < WEEK_TARGET.redMeat) s += 18
    }
    if (gs.includes('darkVeg') && (counts.darkVeg ?? 0) < WEEK_TARGET.darkVeg) s += 18
    if (gs.includes('liver') && (counts.liver ?? 0) >= WEEK_MAX.liver) s -= 600
    if (gs.includes('blood') && (counts.blood ?? 0) >= WEEK_MAX.blood) s -= 600
  }
  return s
}

/** 修正阶段的软性最近惩罚（比主选择的温和，但足以把菜分散开） */
function softRecency(id, day) {
  const last = recent.get(id)
  if (last === undefined) return 0
  const g = day - last
  if (g <= 1) return -6
  if (g === 2) return -3.5
  if (g === 3) return -2
  if (g === 4) return -1.2
  if (g <= 7) return -0.8
  if (g <= 13) return -0.4
  return -0.15
}

function pick(cands, opts) {
  let best = null
  let bestScore = -Infinity
  for (const r of cands) {
    const sc = scoreRecipe(r, opts)
    if (sc > bestScore) {
      bestScore = sc
      best = r
    }
  }
  return best
}

function pool(category, phaseId, day, extra = () => true) {
  return recipes.filter((r) => r.category === category && validFor(r, phaseId, day) && extra(r))
}

/* ==================== 主流程 ==================== */
const prevDays = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/days.json'), 'utf-8'))
const prevByDay = new Map(prevDays.map((d) => [d.day, d]))

const days = []
const usedAll = new Set()

for (let day = 1; day <= 42; day++) {
  const phase = phaseOf(day)
  const phaseId = phase.id
  const t = dayTargets(day)
  const counts = windowCounts(day)
  const tpl = templateFor(day)
  const chosen = []
  const usedToday = new Set()
  vegSoFar = 0

  const take = (cands, opts) => {
    const avail = cands.filter((r) => !usedToday.has(r.id))
    const r = pick(avail, { day, counts, ...opts })
    if (!r) return null
    usedToday.add(r.id)
    vegSoFar += vegGrams(r)
    return r
  }

  /* ---- 主餐：主食 + 蛋白 ---- */
  for (const m of tpl.filter((x) => ['breakfast', 'lunch', 'dinner'].includes(x.slot))) {
    const wantGroup = PROTEIN_CYCLE[m.slot][(day - 1) % 14]
    const protPool = pool('protein', phaseId, day)
    let prot = take(protPool.filter((r) => groupsOf(r).includes(wantGroup)), { group: wantGroup })
    if (!prot) prot = take(protPool, { group: wantGroup })
    if (prot) chosen.push({ slot: m.slot, cat: 'protein', recipe: prot, want: wantGroup })

    let staplePool = pool('staple', phaseId, day)
    if (day >= 4) {
      // D4 起是正餐主食，别拿米汤/米糊这种"汤"当主食
      staplePool = staplePool.filter((r) => !/米汤|米糊|米油|菜汤/.test(r.name))
    }
    if (day <= 3) {
      // 术后前三天是流质/半流质：主食选清粥类，别用带肉带蛋的高蛋白主食
      staplePool = staplePool.filter((r) => !/蛋|肉|鸡|鱼|虾|牛奶/.test(r.name))
    }
    const wantCoarse = day >= 2
    const coarseStaples = staplePool.filter((r) => {
      const gs = groupsOf(r)
      return gs.includes('coarseGrain') || gs.includes('tuber')
    })
    let staple = take(wantCoarse ? coarseStaples : staplePool, { targetKcal: 210 })
    if (!staple) staple = take(staplePool, { targetKcal: 210 })
    if (staple) chosen.push({ slot: m.slot, cat: 'staple', recipe: staple })
  }

  /* ---- 汤 ---- */
  for (const slot of tpl.filter((x) => x.cats.includes('soup')).map((x) => x.slot)) {
    let soupPool = pool('soup', phaseId, day)
    if (day <= 3) soupPool = soupPool.filter((r) => proteinOf(r) <= 8)
    else soupPool = soupPool.filter((r) => proteinOf(r) <= 20)
    const soup = take(soupPool, {})
    if (soup) chosen.push({ slot, cat: 'soup', recipe: soup })
  }

  /* ---- 蔬菜（至少 1 份深色） ---- */
  const vegSlots = tpl.filter((x) => x.cats.includes('veggie')).map((x) => x.slot)
  const vegPicked = []
  for (const slot of vegSlots) {
    const vegPool = pool('veggie', phaseId, day)
    const needDark = day >= 4 && !vegPicked.some((v) => groupsOf(v).includes('darkVeg'))
    const cand = needDark ? vegPool.filter((r) => groupsOf(r).includes('darkVeg')) : vegPool
    const veg = take(cand, {})
    if (!veg) {
      const alt = take(vegPool, {})
      if (alt) {
        vegPicked.push(alt)
        chosen.push({ slot, cat: 'veggie', recipe: alt })
      }
      continue
    }
    vegPicked.push(veg)
    chosen.push({ slot, cat: 'veggie', recipe: veg })
  }

  /* ---- 加餐：水果 + 奶/坚果 ---- */
  const snackPool = pool('snack', phaseId, day)
  const fruit = take(snackPool.filter((r) => groupsOf(r).includes('fruit')), {})
  if (fruit) chosen.push({ slot: 'snack1', cat: 'snack', recipe: fruit })

  const wantSnack2 = SNACK2_CYCLE[(day - 1) % 7]
  const chain = wantSnack2 === 'nut' ? ['nut', 'dairy', 'soy'] : ['dairy', 'soy', 'nut']
  let snack2 = null
  for (const g of chain) {
    snack2 = take(snackPool.filter((r) => groupsOf(r).includes(g)), { group: g })
    if (snack2) break
  }
  if (!snack2) snack2 = take(snackPool, {})
  if (snack2) chosen.push({ slot: 'snack2', cat: 'snack', recipe: snack2 })

  /* ---- 热量 / 蛋白修正 ---- */
  let kcal = chosen.reduce((s, c) => s + kcalOf(c.recipe), 0)
  let protein = chosen.reduce((s, c) => s + proteinOf(c.recipe), 0)
  const targetMid = (t.kcal[0] + t.kcal[1]) / 2
  const protMid = (t.protein[0] + t.protein[1]) / 2
  const kcalHi = t.kcal[1] * 1.02
  const kcalLo = t.kcal[0] * 0.95
  const protHi = t.protein[1] * 1.0
  const protLo = t.protein[0] * 0.92

  for (let pass = 0; pass < 20; pass++) {
    const kOk = kcal >= kcalLo && kcal <= kcalHi
    const pOk = protein >= protLo && protein <= protHi
    if (kOk && pOk) break
    const proteinOver = protein > protHi
    const proteinUnder = protein < protLo
    const kcalOver = kcal > kcalHi
    const kcalUnder = kcal < kcalLo
    let best = null
    for (const c of chosen) {
      // 只调整主食和主蛋白（真正决定热量和蛋白的两类），
      // 汤 / 蔬菜 / 加餐保持排餐器原样，避免同一道汤反复出现
      if (c.cat !== 'protein' && c.cat !== 'staple') continue
      const cur = c.recipe
      const without = new Set()
      for (const o of chosen) {
        if (o === c) continue
        for (const g of groupsOf(o.recipe)) without.add(g)
      }
      const alts = pool(c.cat, phaseId, day).filter((r) => {
        if (r.id === cur.id || usedToday.has(r.id)) return false
        // 2 天内吃过的不要再换回来（这是蒸蛋羹连着出现 4 天的元凶）
        const last = recent.get(r.id)
        if (last !== undefined && day - last <= 2) return false
        const dK = kcalOf(r) - kcalOf(cur)
        const dP = proteinOf(r) - proteinOf(cur)
        // 正餐主食不能被换成米汤 / 稀糊这类"流质"
        if (c.cat === 'staple' && day >= 4) {
          const curGs = groupsOf(cur)
          const curCoarse = curGs.includes('coarseGrain') || curGs.includes('tuber')
          const altCoarse = groupsOf(r).includes('coarseGrain') || groupsOf(r).includes('tuber')
          if (curCoarse && !altCoarse) return false
        }
        if (c.cat === 'staple' && day >= 4 && /米汤|米糊|米油|菜汤/.test(r.name)) return false
        // 方向：超标往下调，不足往上调；两样都超标时，改一样就行
        if (proteinOver && kcalOver) {
          if (dP >= 0 && dK >= 0) return false
        } else if (proteinOver) {
          if (dP >= 0) return false
        } else if (kcalOver) {
          if (dK >= 0) return false
        } else if (proteinUnder) {
          if (dP <= 0) return false
        } else if (kcalUnder) {
          if (dK <= 0) return false
        }
        // 主蛋白必须保住当天的轮换档位
        if (c.want && !groupsOf(r).includes(c.want)) return false
        const after = new Set([...without, ...groupsOf(r)])
        const lost = groupsOf(cur).filter((g) => !after.has(g))
        // 只保护"这天不能没有"的来源：蔬菜 / 奶 / 豆 / 坚果 / 水果。
        // 肉蛋鱼这些由 want（轮换档位）保证，换菜时档位不变，覆盖面就不会塌。
        const critical = ['darkVeg', 'dairy', 'soy', 'nut', 'fruit']
        if (lost.some((g) => critical.includes(g))) return false
        return true
      })
      for (const alt of alts) {
        const nk = kcal + kcalOf(alt) - kcalOf(cur)
        const np = protein + proteinOf(alt) - proteinOf(cur)
        const before = Math.abs(kcal - targetMid) / 100 + Math.abs(protein - protMid) / 10
        const after = Math.abs(nk - targetMid) / 100 + Math.abs(np - protMid) / 10
        const score = after + softRecency(alt.id, day)
        if (score < before && (!best || score < best.score)) best = { c, alt, after, nk, np, score }
      }
    }
    if (!best) break
    const oldId = best.c.recipe.id
    best.c.recipe = best.alt
    usedToday.delete(oldId)
    usedToday.add(best.alt.id)
    kcal = best.nk
    protein = best.np
  }

  /* ---- 记录 ---- */
  for (const c of chosen) {
    recent.set(c.recipe.id, day)
    usedAll.add(c.recipe.id)
  }
  const dayGroups = new Set(chosen.flatMap((c) => groupsOf(c.recipe)))
  groupDays[day - 1] = dayGroups

  /* ---- 组装餐位 ---- */
  const meals = []
  for (const m of tpl) {
    const mine = chosen.filter((c) => c.slot === m.slot)
    if (!mine.length) continue
    const ids = mine.map((c) => c.recipe.id)
    const stapleOptions = []
    if (['breakfast', 'lunch', 'dinner'].includes(m.slot)) {
      const ranked = pool('staple', phaseId, day)
        .filter((r) => !ids.includes(r.id))
        .map((r) => ({
          r,
          coarse: groupsOf(r).includes('coarseGrain') || groupsOf(r).includes('tuber'),
          last: recent.get(r.id),
        }))
        .sort((a, b) => {
          if (a.coarse !== b.coarse) return a.coarse ? -1 : 1
          const al = a.last === undefined ? 999 : a.last
          const bl = b.last === undefined ? 999 : b.last
          if (al !== bl) return al - bl
          return kcalOf(a.r) - kcalOf(b.r)
        })
      for (const x of ranked) {
        if (stapleOptions.length >= 3) break
        stapleOptions.push(x.r.name)
      }
    }
    meals.push({
      slot: m.slot,
      label: SLOT_LABEL[m.slot],
      dishIds: ids,
      stapleOptions,
      note: noteFor(m.slot, day),
    })
  }

  days.push({
    day,
    phase: phaseId,
    theme: prevByDay.get(day)?.theme ?? `第 ${day} 天`,
    focus: buildFocus(day, chosen, prevByDay.get(day)?.focus ?? []),
    meals,
    reminderIds: reminders
      .filter((r) => {
        if (r.frequency === 'daily') return true
        if (r.frequency === 'fromDay') {
          if (Number(r.fromDay) > day) return false
          return r.endDay === '' || r.endDay === undefined || Number(r.endDay) >= day
        }
        if (r.frequency === 'once') return Number(r.day) === day
        return false
      })
      .map((r) => r.id),
    tabooIds: aversions
      .filter(
        (a) =>
          (a.scope === 'all' && a.severity === 'forbidden') ||
          (a.scope === 'phase' && a.phases.includes(phaseId)),
      )
      .map((a) => a.id),
    _kcal: Math.round(kcal),
    _protein: Math.round(protein),
    _groups: [...dayGroups],
  })
}

/* ==================== 辅助 ==================== */
function noteFor(slot, day) {
  if (day <= 2) return '少量多次，别贪量'
  if (day <= 4) return '循序渐进，别一下子吃太油'
  if (slot === 'lunch') return '这餐吃七成饱，留点胃口给加餐'
  if (slot === 'dinner') return '汤撇净浮油，主食别过量'
  if (slot.startsWith('snack')) return '两餐之间的垫肚子，别拿零食替代正餐'
  return undefined
}

function buildFocus(day, chosen, prevFocus) {
  const gs = new Set(chosen.flatMap((c) => groupsOf(c.recipe)))
  const bits = []
  if (gs.has('darkVeg')) bits.push('深色蔬菜已安排（补铁 + 维C）')
  if (gs.has('dairy')) bits.push('奶制品已安排（补钙）')
  if (gs.has('fish') || gs.has('shrimp')) bits.push('低汞鱼安排在今天（DHA）')
  if (gs.has('pork') || gs.has('beef') || gs.has('lamb')) bits.push('红肉安排在今天（补铁补蛋白）')
  if (gs.has('soy')) bits.push('豆制品已安排（植物蛋白 + 钙）')
  if (gs.has('coarseGrain') || gs.has('tuber')) bits.push('粗杂粮/薯类已搭配（防便秘）')
  const keep = (prevFocus ?? []).filter((f) => !/深色蔬菜已安排|奶制品已安排|红肉安排|粗杂粮/.test(f)).slice(0, 2)
  return [...keep, bits.slice(0, 2).join('，')].filter(Boolean)
}

/* ==================== 输出 ==================== */
fs.writeFileSync(path.join(ROOT, 'src/data/days.json'), JSON.stringify(days.map(({ _kcal, _protein, _groups, ...d }) => d), null, 2), 'utf-8')

const rows = days.map((d) => {
  const bySlot = Object.fromEntries(d.meals.map((m) => [m.slot, m]))
  const g = (slot, field) => {
    const m = bySlot[slot]
    if (!m) return ''
    if (field === 'dishes') return m.dishIds.join('; ')
    if (field === 'staples') return m.stapleOptions.join('; ')
    return m.note ?? ''
  }
  return {
    day: d.day,
    phase: d.phase,
    theme: d.theme,
    focus: d.focus.join(' | '),
    breakfast_dishes: g('breakfast', 'dishes'),
    breakfast_staples: g('breakfast', 'staples'),
    breakfast_note: g('breakfast', 'note'),
    lunch_dishes: g('lunch', 'dishes'),
    lunch_staples: g('lunch', 'staples'),
    dinner_dishes: g('dinner', 'dishes'),
    dinner_staples: g('dinner', 'staples'),
    snack1_dishes: g('snack1', 'dishes'),
    snack1_staples: g('snack1', 'staples'),
    snack2_dishes: g('snack2', 'dishes'),
    snack2_staples: g('snack2', 'staples'),
    reminderIds: d.reminderIds.join('; '),
    tabooIds: d.tabooIds.join('; '),
  }
})
fs.writeFileSync(path.join(SRC, 'days.json'), JSON.stringify(rows, null, 2), 'utf-8')

/* ---------------- 营养小结（前端卡片用） ---------------- */
/** 只统计真正的蔬菜重量（清水、米饭这些不算） */
function gramsOf(r) {
  let g = 0
  for (const ing of r.ingredients ?? []) {
    const gs = groupsOfIngredient(ing.name)
    if (!gs.includes('darkVeg') && !gs.includes('lightVeg')) continue
    const m = String(ing.name).match(/(\d+)\s*(g|ml|个|颗|根|朵|片|碗|勺)/)
    if (!m) continue
    const v = Number(m[1])
    if (m[2] === 'g' || m[2] === 'ml') g += v
    else if (m[2] === '个' || m[2] === '根' || m[2] === '颗' || m[2] === '朵') g += v * 100
  }
  return g
}

const nutritionOut = days.map((d) => {
  const dishes = d.meals.flatMap((m) => m.dishIds.map((id) => recipes.find((r) => r.id === id)).filter(Boolean))
  const gs = new Set(d._groups)
  const vegG = Math.round(
    dishes.reduce((s, r) => s + gramsOf(r), 0),
  )
  const proteinSources = ['egg', 'dairy', 'fish', 'shrimp', 'poultry', 'pork', 'beef', 'lamb', 'soy'].filter((g) => gs.has(g))
  const calcium = CALCIUM_SOURCE.filter((g) => gs.has(g))
  const iron = RED_MEAT.filter((g) => gs.has(g)).concat(gs.has('liver') ? ['liver'] : [], gs.has('blood') ? ['blood'] : [])
  const t = dayTargets(d.day)
  const tips = []
  if (gs.has('darkVeg')) tips.push('深色蔬菜已安排，补铁 + 维C')
  if (gs.has('dairy')) tips.push('奶制品已安排，补钙')
  if (gs.has('fish') || gs.has('shrimp')) tips.push('低汞鱼虾在今天，补 DHA')
  if (gs.has('pork') || gs.has('beef') || gs.has('lamb')) tips.push('红肉在今天，补铁又补蛋白')
  if (gs.has('soy')) tips.push('豆制品在今天，植物蛋白 + 钙')
  if (gs.has('coarseGrain') || gs.has('tuber')) tips.push('粗杂粮 / 薯类已搭配，防便秘')
  if (gs.has('fruit')) tips.push('水果已安排，维生素和纤维')
  if (gs.has('liver') || gs.has('blood')) tips.push('补铁食材在今天，搭配维C食物吸收更好')
  return {
    day: d.day,
    phase: d.phase,
    kcal: d._kcal,
    protein: d._protein,
    kcalTarget: t.kcal,
    proteinTarget: t.protein,
    vegG,
    proteinSources: proteinSources.map((g) => GROUPS[g]),
    calcium: calcium.map((g) => GROUPS[g]),
    iron: [...new Set(iron)].map((g) => GROUPS[g]),
    has: {
      soup: dishes.some((r) => r.category === 'soup'),
      fruit: gs.has('fruit'),
      darkVeg: gs.has('darkVeg'),
      coarse: gs.has('coarseGrain') || gs.has('tuber'),
      dairy: gs.has('dairy'),
      nut: gs.has('nut'),
    },
    tips,
  }
})
fs.writeFileSync(path.join(ROOT, 'src/data/day-nutrition.json'), JSON.stringify(nutritionOut, null, 2), 'utf-8')

console.log('42 天排餐（营养配额 v4）完成：')
for (const d of days) {
  const t = dayTargets(d.day)
  const flag = d._kcal < t.kcal[0] * 0.95 || d._kcal > t.kcal[1] * 1.05 || d._protein < t.protein[0] * 0.92 || d._protein > t.protein[1] * 1.08 ? ' ⚠' : ''
  console.log(`  D${String(d.day).padStart(2)} ${d.phase} ${String(d._kcal).padStart(4)}kcal/${String(d._protein).padStart(3)}g ${d.meals.length}餐 ${d.theme}${flag}`)
}
console.log(`\n共启用 ${usedAll.size} / ${recipes.length} 道菜`)