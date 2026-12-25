#!/usr/bin/env node
/**
 * 数据校验：内容写错时让构建失败，而不是带着脏数据上线。
 * 运行：npm run data:validate
 */
import fs from 'node:fs'
import path from 'node:path'
import type { Aversion, DayPlan, KbEntry, Recipe, Reminder } from '../src/types/index.ts'
import { PHASES, phaseOfDay, dayTargets } from '../src/data/phases.ts'
import { KB_ENTRIES } from '../src/data/kb.ts'

const ROOT = path.resolve(import.meta.dirname, '..')
const DATA = path.join(ROOT, 'src/data')

const errors: string[] = []
const warnings: string[] = []

function readJson<T>(name: string, fallback: T): T {
  const p = path.join(DATA, name)
  if (!fs.existsSync(p)) {
    warnings.push(`缺少数据文件 ${name}，已跳过相关校验`)
    return fallback
  }
  try {
    return JSON.parse(fs.readFileSync(p, 'utf-8')) as T
  } catch (e) {
    errors.push(`${name} 不是合法 JSON：${(e as Error).message}`)
    return fallback
  }
}

const recipes = readJson<Recipe[]>('recipes.json', [])
const days = readJson<DayPlan[]>('days.json', [])
const aversions = readJson<Aversion[]>('aversions.json', [])
const reminders = readJson<Reminder[]>('reminders.json', [])

const RECIPE_CATEGORIES = ['staple', 'protein', 'veggie', 'soup', 'snack', 'tonic']
const PHASE_IDS = PHASES.map((p) => p.id)
const SEVERITIES = ['forbidden', 'limit', 'caution']
const SCOPES = ['all', 'phase', 'condition', 'personal']
const FREQUENCIES = ['daily', 'fromDay', 'once', 'weekly']
const KB_CATEGORIES = [
  'ingredient', 'taboo', 'symptom', 'phase', 'redline', 'faq', 'technique', 'metric',
]
const KB_SEVERITIES = ['green', 'yellow', 'orange', 'red']

/* ---------------- 通用去重检查 ---------------- */
function checkUnique<T extends { id: string }>(items: T[], label: string) {
  const seen = new Set<string>()
  for (const it of items) {
    if (!it.id) {
      errors.push(`${label} 存在缺少 id 的记录`)
      continue
    }
    if (seen.has(it.id)) errors.push(`${label} id 重复：${it.id}`)
    seen.add(it.id)
  }
  return seen
}

/* ---------------- recipes ---------------- */
const recipeIds = checkUnique(recipes, 'recipes')
for (const r of recipes) {
  if (!r.name) errors.push(`recipe ${r.id} 缺少 name`)
  if (!RECIPE_CATEGORIES.includes(r.category))
    errors.push(`recipe ${r.id} category 非法：${r.category}（应为 ${RECIPE_CATEGORIES.join('/')}）`)
  if (!r.phaseTags?.length) errors.push(`recipe ${r.id} 缺少 phaseTags`)
  for (const p of r.phaseTags ?? []) {
    if (!PHASE_IDS.includes(p)) errors.push(`recipe ${r.id} phaseTag 非法：${p}`)
  }
  if (!r.ingredients?.length) errors.push(`recipe ${r.id} 缺少 ingredients`)
  if (!r.steps?.length) errors.push(`recipe ${r.id} 缺少 steps（详细制作步骤必填）`)
  for (const s of r.steps ?? []) {
    if (!s.text) errors.push(`recipe ${r.id} 存在空步骤`)
  }
  if (!r.nutrition?.kcal) warnings.push(`recipe ${r.id} 缺少热量估算`)
  for (const sub of r.substitutes ?? []) {
    if (!recipeIds.has(sub)) errors.push(`recipe ${r.id} 的替换菜不存在：${sub}`)
    if (sub === r.id) errors.push(`recipe ${r.id} 的替换菜不能是自己`)
  }
  if (!r.substituteStaples?.length) warnings.push(`recipe ${r.id} 缺少替换主食`)
}

/* ---------------- days ---------------- */
checkUnique(days.map((d) => ({ id: 'day-' + d.day })), 'days')
const aversionIds = checkUnique(aversions, 'aversions')
const reminderIds = checkUnique(reminders, 'reminders')
const seenDays = new Set<number>()

for (const d of days) {
  if (seenDays.has(d.day)) errors.push(`days 中第 ${d.day} 天重复`)
  seenDays.add(d.day)
  if (d.day < 1 || d.day > 42) errors.push(`day 超出 1–42：${d.day}`)

  const expect = phaseOfDay(d.day)
  if (expect && d.phase !== expect.id)
    errors.push(`day ${d.day} 阶段标注错误：应为 ${expect.id}，实际 ${d.phase}`)
  if (!expect) warnings.push(`day ${d.day} 不在任何阶段范围内`)

  if (!d.meals?.length) errors.push(`day ${d.day} 没有任何餐位`)
  const mainMeals = (d.meals ?? []).filter((m) => ['breakfast', 'lunch', 'dinner'].includes(m.slot))
  if (mainMeals.length < 3) errors.push(`day ${d.day} 三餐不完整`)

  for (const m of d.meals ?? []) {
    for (const id of m.dishIds ?? []) {
      if (!recipeIds.has(id)) errors.push(`day ${d.day} ${m.slot} 引用了不存在的菜谱：${id}`)
    }
    if (!m.dishIds?.length) errors.push(`day ${d.day} ${m.slot} 没有菜品`)
    if (['breakfast', 'lunch', 'dinner'].includes(m.slot) && !m.stapleOptions?.length)
      errors.push(`day ${d.day} ${m.slot} 缺少主食选项`)
  }

  for (const rid of d.reminderIds ?? []) {
    if (!reminderIds.has(rid)) errors.push(`day ${d.day} 引用了不存在的提醒：${rid}`)
  }
  for (const tid of d.tabooIds ?? []) {
    if (!aversionIds.has(tid)) errors.push(`day ${d.day} 引用了不存在的忌口：${tid}`)
  }

  // 营养合计（按天目标：术后前 3 天单独设定更低区间）
  if (expect) {
    const dt = dayTargets(d.day)
    let kcal = 0
    let protein = 0
    for (const m of d.meals ?? []) {
      for (const id of m.dishIds ?? []) {
        const rec = recipes.find((x) => x.id === id)
        if (!rec) continue
        const k = Number((rec.nutrition?.kcal ?? '').replace(/[^\d.]/g, ''))
        const p = Number((rec.nutrition?.protein ?? '').replace(/[^\d.]/g, ''))
        if (!Number.isNaN(k)) kcal += k
        if (!Number.isNaN(p)) protein += p
      }
    }
    const [minK, maxK] = dt.kcal
    const [minP, maxP] = dt.protein
    if (kcal && (kcal < minK * 0.85 || kcal > maxK * 1.15))
      warnings.push(`day ${d.day} 合计热量 ${kcal} kcal 偏离阶段区间 ${minK}–${maxK}`)
    if (protein && (protein < minP * 0.85 || protein > maxP * 1.2))
      warnings.push(`day ${d.day} 合计蛋白 ${protein}g 偏离阶段区间 ${minP}–${maxP}g`)
  }
}

// 7 天内同菜重复
for (let i = 0; i < days.length; i++) {
  const win = days.slice(i, i + 7)
  if (win.length < 7) break
  const counter = new Map<string, number>()
  for (const d of win) {
    for (const m of d.meals ?? []) {
      for (const id of m.dishIds ?? []) counter.set(id, (counter.get(id) ?? 0) + 1)
    }
  }
  for (const [id, c] of counter) {
    if (c >= 5) warnings.push(`day ${days[i].day}–${days[i + 6].day} 内「${id}」出现 ${c} 次，建议轮换`)
  }
}

/* ---------------- aversions ---------------- */
for (const a of aversions) {
  if (!a.name) errors.push(`aversion ${a.id} 缺少 name`)
  if (!SCOPES.includes(a.scope)) errors.push(`aversion ${a.id} scope 非法：${a.scope}`)
  if (!SEVERITIES.includes(a.severity)) errors.push(`aversion ${a.id} severity 非法：${a.severity}`)
  for (const p of a.phases ?? []) {
    if (!PHASE_IDS.includes(p)) errors.push(`aversion ${a.id} phase 非法：${p}`)
  }
  if (!a.reason) errors.push(`aversion ${a.id} 缺少 reason`)
  if (!a.substitute) warnings.push(`aversion ${a.id} 缺少 substitute（应给替代建议）`)
}

/* ---------------- reminders ---------------- */
for (const r of reminders) {
  if (!r.title) errors.push(`reminder ${r.id} 缺少 title`)
  if (!FREQUENCIES.includes(r.frequency)) errors.push(`reminder ${r.id} frequency 非法：${r.frequency}`)
  if (!r.body) errors.push(`reminder ${r.id} 缺少 body`)
  if (r.frequency === 'fromDay' && !r.fromDay) errors.push(`reminder ${r.id} frequency=fromDay 但缺少 fromDay`)
  if (r.frequency === 'once' && !r.day) errors.push(`reminder ${r.id} frequency=once 但缺少 day`)
}

/* ---------------- 知识库 ---------------- */
const kbIds = new Set<string>()
for (const e of KB_ENTRIES as KbEntry[]) {
  if (!e.id) {
    errors.push('KB 存在缺少 id 的条目')
    continue
  }
  if (kbIds.has(e.id)) errors.push(`KB id 重复：${e.id}`)
  kbIds.add(e.id)
  if (!KB_CATEGORIES.includes(e.category)) errors.push(`KB ${e.id} category 非法：${e.category}`)
  if (!KB_SEVERITIES.includes(e.severity)) errors.push(`KB ${e.id} severity 非法：${e.severity}`)
  if (!e.title) errors.push(`KB ${e.id} 缺少 title`)
  if (!e.verdict) errors.push(`KB ${e.id} 缺少 verdict（必须给出明确结论）`)
  if (!e.reference) warnings.push(`KB ${e.id} 缺少 reference（应写明依据）`)
  for (const p of e.phases ?? []) {
    if (!PHASE_IDS.includes(p)) errors.push(`KB ${e.id} phase 非法：${p}`)
  }
  if (!e.points?.length && !e.howTo?.length)
    warnings.push(`KB ${e.id} 既没有要点也没有建议做法`)
}

/* ---------------- 输出 ---------------- */
console.log('数据校验结果')
console.log(`  菜谱 ${recipes.length} 道 ｜ 排餐 ${days.length} 天 ｜ 忌口 ${aversions.length} 条 ｜ 提醒 ${reminders.length} 条 ｜ 知识库 ${KB_ENTRIES.length} 条`)
if (warnings.length) {
  console.log(`\n⚠ ${warnings.length} 条提醒：`)
  for (const w of warnings.slice(0, 40)) console.log(`  - ${w}`)
  if (warnings.length > 40) console.log(`  ...另有 ${warnings.length - 40} 条`)
}
if (errors.length) {
  console.log(`\n✗ ${errors.length} 条错误（必须修复）：`)
  for (const e of errors) console.log(`  - ${e}`)
  process.exit(1)
}
console.log('\n✓ 校验通过')




