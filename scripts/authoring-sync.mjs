#!/usr/bin/env node
/**
 * 内容源 ↔ Excel 双向同步
 *
 *   node scripts/authoring-sync.mjs --export   authoring/source/*.json → authoring/*.xlsx
 *   node scripts/authoring-sync.mjs --import   authoring/*.xlsx → authoring/source/*.json
 *
 * 内容源（JSON）是批量生成的母版；Excel 是给营养师/月嫂审阅与修改的可视化视图。
 * 行格式与 xlsx-to-json.mjs 完全一致，改完 Excel 用 --import 回导即可。
 */
import fs from 'node:fs'
import path from 'node:path'
import XLSX from 'xlsx'

const ROOT = path.resolve(import.meta.dirname, '..')
const SRC = path.join(ROOT, 'authoring/source')

const RECIPE_HEADERS = [
  'id', 'name', 'category', 'phaseTags', 'serves', 'ingredients', 'steps',
  'nutrition_kcal', 'nutrition_protein', 'substitutes', 'substituteStaples',
  'tabooFlags', 'tips', 'difficulty', 'duration',
]
const DAY_HEADERS = [
  'day', 'phase', 'theme', 'focus',
  'breakfast_dishes', 'breakfast_staples', 'breakfast_note',
  'lunch_dishes', 'lunch_staples',
  'dinner_dishes', 'dinner_staples',
  'snack1_dishes', 'snack1_staples',
  'snack2_dishes', 'snack2_staples',
  'reminderIds', 'tabooIds',
]
const AVERSION_HEADERS = ['id', 'name', 'aliases', 'category', 'scope', 'phases', 'conditions', 'severity', 'reason', 'substitute']
const REMINDER_HEADERS = ['id', 'title', 'frequency', 'fromDay', 'endDay', 'day', 'category', 'body', 'priority']

const splitList = (v) => String(v ?? '').split(';').map((s) => s.trim()).filter(Boolean)
const joinList = (v) => (Array.isArray(v) ? v.join('; ') : String(v ?? ''))

function writeXlsx(fileName, headers, rows) {
  const ws = XLSX.utils.aoa_to_sheet([headers, ...rows.map((r) => headers.map((h) => r[h] ?? ''))])
  ws['!cols'] = headers.map((h) => ({ wch: Math.max(12, Math.min(42, h.length * 2 + 8)) }))
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, 'Sheet1')
  XLSX.writeFile(wb, path.join(ROOT, 'authoring', fileName))
  console.log(`  ✓ authoring/${fileName}（${rows.length} 行）`)
}

function readSource(name) {
  const p = path.join(SRC, name)
  if (!fs.existsSync(p)) return []
  return JSON.parse(fs.readFileSync(p, 'utf-8'))
}

function exportXlsx() {
  console.log('内容源 → Excel：')

  // 菜谱：recipes-*.json 合并
  const recipeFiles = fs
    .readdirSync(SRC)
    .filter((f) => f.startsWith('recipes-') && f.endsWith('.json'))
    .sort()
  const recipes = recipeFiles.flatMap((f) => readSource(f))
  const seen = new Set()
  for (const r of recipes) {
    if (!r.id) throw new Error('菜谱缺少 id')
    if (seen.has(r.id)) throw new Error(`重复 id：${r.id}`)
    seen.add(r.id)
  }
  writeXlsx('recipes.xlsx', RECIPE_HEADERS, recipes.map((r) => ({
    id: r.id,
    name: r.name,
    category: r.category,
    phaseTags: joinList(r.phaseTags),
    serves: r.serves ?? '1 人份',
    ingredients: joinList(r.ingredients),
    steps: joinList(r.steps),
    nutrition_kcal: r.nutrition_kcal ?? '',
    nutrition_protein: r.nutrition_protein ?? '',
    substitutes: joinList(r.substitutes),
    substituteStaples: joinList(r.substituteStaples),
    tabooFlags: joinList(r.tabooFlags),
    tips: joinList(r.tips),
    difficulty: r.difficulty ?? '简单',
    duration: r.duration ?? '',
  })))

  writeXlsx('days.xlsx', DAY_HEADERS, readSource('days.json'))
  writeXlsx('aversions.xlsx', AVERSION_HEADERS, readSource('aversions.json'))
  writeXlsx('reminders.xlsx', REMINDER_HEADERS, readSource('reminders.json'))
}

function importXlsx() {
  console.log('Excel → 内容源：')
  fs.mkdirSync(SRC, { recursive: true })

  const read = (file) => {
    const p = path.join(ROOT, 'authoring', file)
    if (!fs.existsSync(p)) return []
    const wb = XLSX.readFile(p)
    const ws = wb.Sheets[wb.SheetNames[0]]
    return XLSX.utils.sheet_to_json(ws, { defval: '' })
  }

  // 菜谱：按类别回写
  const byCat = {}
  for (const r of read('recipes.xlsx')) {
    const cat = String(r.category || 'staple')
    ;(byCat[cat] = byCat[cat] ?? []).push({
      id: String(r.id).trim(),
      name: String(r.name).trim(),
      category: cat,
      phaseTags: splitList(r.phaseTags),
      serves: String(r.serves).trim(),
      ingredients: String(r.ingredients).trim(),
      steps: String(r.steps).trim(),
      nutrition_kcal: String(r.nutrition_kcal).trim(),
      nutrition_protein: String(r.nutrition_protein).trim(),
      substitutes: splitList(r.substitutes),
      substituteStaples: splitList(r.substituteStaples),
      tabooFlags: splitList(r.tabooFlags),
      tips: splitList(String(r.tips ?? '').split('|').map((s) => s.trim()).filter(Boolean).join('|')),
      difficulty: String(r.difficulty).trim(),
      duration: String(r.duration).trim(),
    })
  }
  for (const [cat, arr] of Object.entries(byCat)) {
    fs.writeFileSync(path.join(SRC, `recipes-${cat}.json`), JSON.stringify(arr, null, 2), 'utf-8')
    console.log(`  ✓ authoring/source/recipes-${cat}.json（${arr.length} 道）`)
  }

  const dump = (file, name, map) => {
    const rows = read(file).map(map)
    fs.writeFileSync(path.join(SRC, name), JSON.stringify(rows, null, 2), 'utf-8')
    console.log(`  ✓ authoring/source/${name}（${rows.length} 行）`)
  }

  dump('days.xlsx', 'days.json', (r) => ({
    day: Number(r.day),
    phase: String(r.phase).trim(),
    theme: String(r.theme).trim(),
    focus: splitList(String(r.focus ?? '').split('|').map((s) => s.trim()).filter(Boolean).join('|')),
    breakfast_dishes: splitList(r.breakfast_dishes),
    breakfast_staples: splitList(r.breakfast_staples),
    breakfast_note: String(r.breakfast_note ?? '').trim(),
    lunch_dishes: splitList(r.lunch_dishes),
    lunch_staples: splitList(r.lunch_staples),
    dinner_dishes: splitList(r.dinner_dishes),
    dinner_staples: splitList(r.dinner_staples),
    snack1_dishes: splitList(r.snack1_dishes),
    snack1_staples: splitList(r.snack1_staples),
    snack2_dishes: splitList(r.snack2_dishes),
    snack2_staples: splitList(r.snack2_staples),
    reminderIds: splitList(r.reminderIds),
    tabooIds: splitList(r.tabooIds),
  }))

  dump('aversions.xlsx', 'aversions.json', (r) => ({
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

  dump('reminders.xlsx', 'reminders.json', (r) => ({
    id: String(r.id).trim(),
    title: String(r.title).trim(),
    frequency: String(r.frequency).trim(),
    fromDay: r.fromDay ? Number(r.fromDay) : '',
    endDay: r.endDay ? Number(r.endDay) : '',
    day: r.day ? Number(r.day) : '',
    category: String(r.category).trim(),
    body: String(r.body).trim(),
    priority: Number(r.priority ?? 2),
  }))
}

const mode = process.argv[2]
if (mode === '--export') exportXlsx()
else if (mode === '--import') importXlsx()
else {
  console.log('用法：node scripts/authoring-sync.mjs --export | --import')
  process.exit(1)
}

