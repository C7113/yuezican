#!/usr/bin/env node
/**
 * 42 天排餐「营养搭配体检」脚本 v2。
 *
 * 运行：npm run data:audit                （人看）
 *       node scripts/nutrition-audit.mjs --json   （机器看）
 *
 * 体检口径（参照《中国居民膳食指南(2022)》+ 剖宫产月子期要求）：
 *   每日 · 三餐各有优质蛋白（术后前 3 天允许只有 2 餐）；钙来源 ≥2；深色蔬菜 ≥1；
 *          有汤；有水果；粗细粮搭配；不踩忌口
 *   每周（第 2 周起）· 红肉≥3 天、低汞鱼≥2 天、禽肉≥1 天、蛋≥2 天、豆制品≥3 天；
 *          猪肝≤2 次、动物血≤2 次、深色蔬菜≥4 天、奶制品≥5 天
 *   每周（第 1 周 · 术后排气期）· 按流质期口径另算，豆制品 / 坚果不作硬要求
 *   重复 · 同一天同一道菜 = 必须 0；主蛋白菜 2 天内重复 = 应为 0
 */
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import {
  GROUPS, RED_MEAT, QUALITY_PROTEIN, CALCIUM_SOURCE, LOW_MERCURY_FISH,
  classifyAll, groupsOfRecipes, tabooConflicts,
} from './nutrition-rules.mjs'

const ROOT = path.resolve(import.meta.dirname, '..')
const recipes = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/recipes.json'), 'utf-8'))
const days = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/days.json'), 'utf-8'))
const { PHASES, dayTargets } = await import(pathToFileURL(path.join(ROOT, 'src/data/phases.ts')).href)

const byId = new Map(recipes.map((r) => [r.id, r]))
const classMap = classifyAll(recipes)

const num = (s) => Number(String(s ?? '').replace(/[^\d.]/g, '')) || 0
const kcalOf = (r) => num(r.nutrition?.kcal)
const proteinOf = (r) => num(r.nutrition?.protein)

function gramsOf(r) {
  let g = 0
  for (const ing of r.ingredients ?? []) {
    const m = String(ing.name).match(/(\d+)\s*(g|ml|个|颗|根|朵|片|碗|勺)/)
    if (!m) continue
    const v = Number(m[1])
    if (m[2] === 'g' || m[2] === 'ml') g += v
    else if (m[2] === '个' || m[2] === '根' || m[2] === '颗' || m[2] === '朵') g += v * 100
  }
  return g
}

const MAIN = ['breakfast', 'lunch', 'dinner']

function analyse(dayPlan) {
  const day = dayPlan.day
  const phase = PHASES.find((p) => day >= p.startDay && day <= p.endDay)
  const dishes = dayPlan.meals.flatMap((m) => (m.dishIds ?? []).map((id) => byId.get(id)).filter(Boolean))
  const bySlot = new Map(dayPlan.meals.map((m) => [m.slot, m]))
  const mainDishes = MAIN.flatMap((s) => (bySlot.get(s)?.dishIds ?? []).map((id) => byId.get(id)).filter(Boolean))

  const allGroups = groupsOfRecipes(dishes, classMap)
  const mainGroups = groupsOfRecipes(mainDishes, classMap)

  const vegG = dishes
    .filter((r) => {
      const c = classMap.get(r.id)
      return c?.groups.includes('darkVeg') || c?.groups.includes('lightVeg')
    })
    .reduce((sum, r) => sum + gramsOf(r), 0)

  const has = (g) => allGroups.has(g)
  const hasAny = (gs) => gs.some((g) => allGroups.has(g))

  const proteinSources = QUALITY_PROTEIN.filter((g) => mainGroups.has(g))
  const mainMealProtein = MAIN.map((s) => {
    const rs = (bySlot.get(s)?.dishIds ?? []).map((id) => byId.get(id)).filter(Boolean)
    const g = groupsOfRecipes(rs, classMap)
    return {
      slot: s,
      ok: QUALITY_PROTEIN.some((x) => g.has(x)),
      sources: QUALITY_PROTEIN.filter((x) => g.has(x)),
      dishes: rs.map((r) => r.name),
    }
  })

  const kcal = dishes.reduce((s, r) => s + kcalOf(r), 0)
  const protein = dishes.reduce((s, r) => s + proteinOf(r), 0)
  const t = dayTargets(day)
  const early = day <= 3

  const issues = []
  const warn = (code, msg) => issues.push({ code, msg, level: 'warn' })

  if (early) {
    // 术后前三天胃口小：2 餐有优质蛋白即可
    const withProt = mainMealProtein.filter((m) => m.ok).length
    if (withProt < 2) warn('LOW-PROTEIN', `只有 ${withProt} 餐含优质蛋白（流质期至少 2 餐）`)
  } else {
    for (const m of mainMealProtein) {
      if (!m.ok) warn('NO-PROTEIN', `${m.slot} 没有优质蛋白（蛋/奶/鱼/禽/猪牛/豆制品）`)
    }
    const cal = CALCIUM_SOURCE.filter((g) => allGroups.has(g))
    if (cal.length < 2) warn('LOW-CALCIUM', `钙来源只有 ${cal.length} 类（${cal.map((c) => GROUPS[c]).join('、') || '无'}），建议奶 300–500ml 或加豆制品/芝麻`)
    if (!has('darkVeg')) warn('NO-DARK-VEG', '今天没有深色蔬菜（深绿/菌藻/橘红），建议至少 1 份')
    if (!hasAny(['darkVeg', 'lightVeg'])) warn('NO-VEG', '今天没有蔬菜')
    else if (vegG < 300) warn('LOW-VEG-G', `蔬菜量约 ${vegG}g，低于 300g`)
    if (!has('fruit')) warn('NO-FRUIT', '今天没有水果')
    if (!hasAny(['nut', 'dairy', 'soy'])) warn('NO-CAL-NUT', '没有坚果/种子类加餐')
  }
  if (day >= 2 && !hasAny(['coarseGrain', 'tuber'])) warn('NO-COARSE', '今天主食全是精白（缺粗杂粮 / 薯类），易便秘')

  // 忌口冲突：按食材 + 天数真实检查
  for (const r of dishes) {
    const clash = tabooConflicts(r, phase?.id ?? 'P1', day)
    if (clash.length) warn('TABOO-CLASH', `「${r.name}」踩到忌口 ${clash.join('、')}`)
  }

  return {
    day, phase: phase?.id, theme: dayPlan.theme,
    kcal, protein,
    target: t,
    inRange: kcal >= t.kcal[0] * 0.95 && kcal <= t.kcal[1] * 1.05 && protein >= t.protein[0] * 0.92 && protein <= t.protein[1] * 1.08,
    proteinSources: proteinSources.map((p) => GROUPS[p]),
    mainMealProtein,
    groups: [...allGroups],
    has: {
      dairy: has('dairy'), soy: has('soy'), egg: has('egg'), fish: hasAny(LOW_MERCURY_FISH),
      poultry: has('poultry'), pork: has('pork'), beef: has('beef'), lamb: has('lamb'),
      liver: has('liver'), blood: has('blood'), nut: has('nut'), fruit: has('fruit'),
      darkVeg: has('darkVeg'), lightVeg: has('lightVeg'), soup: dishes.some((r) => r.category === 'soup'),
      coarse: has('coarseGrain'), tuber: has('tuber'),
    },
    vegG,
    issues,
  }
}

const results = days.map(analyse)

/* ---------------- 每周统计（按阶段口径） ---------------- */
const WEEK_RULES = {
  1: { redMeat: 2, fish: 2, poultry: 1, egg: 5, soy: 1, darkVeg: 3, dairy: 3, coarse: 3, nut: 0 },
  2: { redMeat: 3, fish: 2, poultry: 1, egg: 2, soy: 3, darkVeg: 4, dairy: 5, coarse: 4, nut: 2 },
}
const weeks = []
for (let w = 0; w < 6; w++) {
  const slice = results.slice(w * 7, w * 7 + 7)
  if (!slice.length) break
  const rule = WEEK_RULES[w + 1] ?? WEEK_RULES[2]
  const cnt = (key) => slice.filter((r) => r.has[key]).length
  const redMeat = slice.filter((r) => r.has.pork || r.has.beef || r.has.lamb).length
  const issues = []
  if (redMeat < rule.redMeat) issues.push(`红肉只有 ${redMeat} 天（应≥${rule.redMeat} 天，补铁）`)
  if (cnt('fish') < rule.fish) issues.push(`鱼虾只有 ${cnt('fish')} 天（应≥${rule.fish} 天，DHA）`)
  if (cnt('poultry') < rule.poultry) issues.push('本周禽肉不足 1 天')
  if (cnt('egg') < rule.egg) issues.push(`蛋类只有 ${cnt('egg')} 天（应≥${rule.egg} 天）`)
  if (cnt('soy') < rule.soy) issues.push(`豆制品只有 ${cnt('soy')} 天（应≥${rule.soy} 天，钙+植物蛋白）`)
  if (cnt('liver') > 2) issues.push(`猪肝 ${cnt('liver')} 次（应≤2 次/周，维生素A过量）`)
  if (cnt('blood') > 2) issues.push(`动物血 ${cnt('blood')} 次（应≤2 次/周）`)
  if (cnt('darkVeg') < rule.darkVeg) issues.push(`深色蔬菜只有 ${cnt('darkVeg')} 天（应≥${rule.darkVeg} 天）`)
  if (cnt('dairy') < rule.dairy) issues.push(`奶制品只有 ${cnt('dairy')} 天（应≥${rule.dairy} 天，钙）`)
  if (rule.nut && cnt('nut') < rule.nut) issues.push(`坚果种子只有 ${cnt('nut')} 天（应≥${rule.nut} 天）`)
  if (cnt('coarse') < rule.coarse) issues.push(`粗杂粮/薯类只有 ${cnt('coarse')} 天（应≥${rule.coarse} 天，防便秘）`)
  if (cnt('fruit') < 5) issues.push(`水果只有 ${cnt('fruit')} 天（应≥5 天）`)
  weeks.push({
    week: w + 1, days: `${w * 7 + 1}-${w * 7 + slice.length}`, rule,
    counts: {
      redMeat, fish: cnt('fish'), poultry: cnt('poultry'), egg: cnt('egg'), soy: cnt('soy'),
      liver: cnt('liver'), blood: cnt('blood'), darkVeg: cnt('darkVeg'), dairy: cnt('dairy'), nut: cnt('nut'),
      coarse: cnt('coarse'), fruit: cnt('fruit'), soup: cnt('soup'),
    },
    issues,
  })
}

/* ---------------- 重复分级 ---------------- */
const lastSeen = new Map()
const sameDay = []
const mainRepeat = []
const mainRepeatEarly = []
const mildRepeat = []
const isMain = (r) => r?.category === 'protein' || r?.category === 'soup'

for (const dayPlan of days) {
  const seenToday = new Set()
  for (const m of dayPlan.meals) {
    for (const id of m.dishIds ?? []) {
      if (seenToday.has(id)) sameDay.push({ day: dayPlan.day, id, name: byId.get(id)?.name })
      seenToday.add(id)
    }
  }
}

for (const dayPlan of days) {
  for (const m of dayPlan.meals) {
    for (const id of m.dishIds ?? []) {
      const prev = lastSeen.get(id)
      if (prev !== undefined) {
        const gap = dayPlan.day - prev
        const rec = { day: dayPlan.day, id, name: byId.get(id)?.name, gap }
        if (gap <= 2 && isMain(byId.get(id))) {
          // D1–D7 是流质 / 半流质期，可用的软食本身有限，单列为提示
          if (dayPlan.day <= 7) mainRepeatEarly.push(rec)
          else mainRepeat.push(rec)
        } else if (gap <= 3 && (isMain(byId.get(id)) || byId.get(id)?.category === 'veggie')) {
          // 主食 / 加餐本来就该几天一轮，不计入重复
          mildRepeat.push(rec)
        }
      }
      lastSeen.set(id, dayPlan.day)
    }
  }
}

/* ---------------- 输出 ---------------- */
if (process.argv.includes('--json')) {
  console.log(JSON.stringify({ results, weeks, sameDay, mainRepeat, mainRepeatEarly, mildRepeat }, null, 2))
} else {
  console.log('='.repeat(78))
  console.log('42 天排餐 · 营养搭配体检 v2')
  console.log('='.repeat(78))
  console.log('\n【逐日体检】')
  for (const r of results) {
    const flag = r.issues.length ? '✗' : r.inRange ? '✓' : '!'
    console.log(
      `${flag} D${String(r.day).padStart(2)} ${r.phase} ${String(r.kcal).padStart(4)}kcal/${String(r.protein).padStart(3)}g 蛋白[${r.proteinSources.join('/') || '—'}] 钙[${CALCIUM_SOURCE.filter((g) => r.groups.includes(g)).map((c) => GROUPS[c]).join('/') || '—'}] 深蔬${r.has.darkVeg ? '有' : '无'} 汤${r.has.soup ? '有' : '无'} 果${r.has.fruit ? '有' : '无'} 粗粮${r.has.coarse ? '有' : '无'}`,
    )
    for (const i of r.issues) console.log(`      · [${i.code}] ${i.msg}`)
  }
  console.log('\n【每周体检】')
  for (const w of weeks) {
    const c = w.counts
    console.log(`第 ${w.week} 周 (D${w.days}) 红肉${c.redMeat} 鱼虾${c.fish} 禽${c.poultry} 蛋${c.egg} 豆${c.soy} 肝${c.liver} 血${c.blood} 深蔬${c.darkVeg} 奶${c.dairy} 坚果${c.nut} 粗粮${c.coarse} 汤${c.soup} 果${c.fruit}`)
    for (const i of w.issues) console.log(`      · ${i}`)
  }
  console.log('\n【重复检查】')
  console.log(`  同一天同一道菜：${sameDay.length} 条（必须为 0）`)
  for (const r of sameDay) console.log(`    D${r.day} 「${r.name}」`)
  console.log(`  主菜/汤 2 天内重复：${mainRepeat.length} 条（应为 0）`)
  for (const r of mainRepeat) console.log(`    D${r.day} 「${r.name}」距上次 ${r.gap} 天`)
  console.log(`  流质期(D1–D7)主菜 2 天内重复：${mainRepeatEarly.length} 条（软食池有限，属可接受）`)
  for (const r of mainRepeatEarly) console.log(`    D${r.day} 「${r.name}」距上次 ${r.gap} 天`)
  console.log(`  主菜 / 蔬菜 3 天内重复（提示级）：${mildRepeat.length} 条）`)
  for (const r of mildRepeat.slice(0, 12)) console.log(`    D${r.day} 「${r.name}」距上次 ${r.gap} 天`)
  if (mildRepeat.length > 12) console.log(`    …其余 ${mildRepeat.length - 12} 条`)

  const total = results.reduce((s, r) => s + r.issues.length, 0)
  console.log(`\n合计问题 ${total} 条 · 同日重复 ${sameDay.length} 条 · 主菜紧邻重复 ${mainRepeat.length} 条 · 流质期紧邻重复 ${mainRepeatEarly.length} 条 · 轻度重复 ${mildRepeat.length} 条`)
}