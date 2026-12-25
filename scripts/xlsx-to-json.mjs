#!/usr/bin/env node
/**
 * authoring/*.xlsx → src/data/*.json
 * 字段映射与分隔符约定见 scripts/authoring-init.mjs 顶部注释。
 */
import fs from 'node:fs'
import path from 'node:path'
import XLSX from 'xlsx'

const ROOT = path.resolve(import.meta.dirname, '..')
const SRC = path.join(ROOT, 'authoring')
const OUT = path.join(ROOT, 'src/data')

const splitList = (v) =>
  String(v ?? '')
    .split(';')
    .map((s) => s.trim())
    .filter(Boolean)
const splitLines = (v) =>
  String(v ?? '')
    .split('|')
    .map((s) => s.trim())
    .filter(Boolean)

function readSheet(file) {
  const p = path.join(SRC, file)
  if (!fs.existsSync(p)) return []
  const wb = XLSX.readFile(p)
  const ws = wb.Sheets[wb.SheetNames[0]]
  return XLSX.utils.sheet_to_json(ws, { defval: '' })
}

/* ---------------- recipes ---------------- */
function buildRecipes() {
  return readSheet('recipes.xlsx').map((r) => ({
    id: String(r.id).trim(),
    name: String(r.name).trim(),
    category: String(r.category).trim(),
    phaseTags: splitList(r.phaseTags),
    serves: String(r.serves).trim(),
    ingredients: splitList(r.ingredients).map((s) => {
      const [name, amount = '适量'] = s.split('::').map((x) => x.trim())
      return { name, amount }
    }),
    steps: splitList(r.steps).map((s) => {
      const [text = '', time = '', tip = ''] = s.split('::').map((x) => x.trim())
      return { text, time: time || undefined, tip: tip || undefined }
    }),
    nutrition: {
      kcal: String(r.nutrition_kcal).trim(),
      protein: String(r.nutrition_protein).trim(),
    },
    substitutes: splitList(r.substitutes),
    substituteStaples: splitList(r.substituteStaples),
    tabooFlags: splitList(r.tabooFlags),
    tips: splitLines(r.tips),
    difficulty: String(r.difficulty).trim() || '简单',
    duration: String(r.duration).trim(),
  }))
}

/* ---------------- days ---------------- */
function buildDays() {
  const rows = readSheet('days.xlsx')
  const slot = (row, key) => ({
    slot: key,
    label: { breakfast: '早餐', lunch: '午餐', dinner: '晚餐', snack1: '加餐 1', snack2: '加餐 2' }[key],
    dishIds: splitList(row[`${key}_dishes`]),
    stapleOptions: splitList(row[`${key}_staples`]),
    note: String(row[`${key}_note`] ?? '').trim() || undefined,
  })
  return rows.map((r) => ({
    day: Number(r.day),
    phase: String(r.phase).trim(),
    theme: String(r.theme).trim(),
    focus: splitLines(r.focus),
    meals: ['breakfast', 'lunch', 'dinner', 'snack1', 'snack2']
      .filter((k) => splitList(r[`${k}_dishes`]).length > 0)
      .map((k) => slot(r, k)),
    reminderIds: splitList(r.reminderIds),
    tabooIds: splitList(r.tabooIds),
  }))
}

/* ---------------- aversions ---------------- */
function buildAversions() {
  return readSheet('aversions.xlsx').map((r) => ({
    id: String(r.id).trim(),
    name: String(r.name).trim(),
    aliases: splitList(r.aliases),
    category: String(r.category).trim(),
    scope: String(r.scope).trim(),
    phases: splitList(r.phases),
    conditions: splitList(r.conditions),
    severity: String(r.severity).trim(),
    reason: String(r.reason).trim(),
    substitute: String(r.substitute).trim(),
  }))
}

/* ---------------- reminders ---------------- */
function buildReminders() {
  return readSheet('reminders.xlsx').map((r) => ({
    id: String(r.id).trim(),
    title: String(r.title).trim(),
    frequency: String(r.frequency).trim(),
    fromDay: r.fromDay ? Number(r.fromDay) : undefined,
    endDay: r.endDay ? Number(r.endDay) : undefined,
    day: r.day ? Number(r.day) : undefined,
    category: String(r.category).trim(),
    body: String(r.body).trim(),
    priority: Number(r.priority ?? 2),
  }))
}

function write(name, data) {
  fs.mkdirSync(OUT, { recursive: true })
  const p = path.join(OUT, name)
  fs.writeFileSync(p, JSON.stringify(data, null, 2), 'utf-8')
  console.log(`  ✓ src/data/${name}（${data.length} 条）`)
}

console.log('Excel → JSON：')
write('recipes.json', buildRecipes())
write('days.json', buildDays())
write('aversions.json', buildAversions())
write('reminders.json', buildReminders())
console.log('\n完成。下一步：npm run data:validate')

