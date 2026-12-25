#!/usr/bin/env node
/**
 * 把新菜谱合并进 authoring/source/recipes-*.json（扁平格式），
 * 然后跑 导出Excel → 生成 src/data/*.json → 关联知识库 整条链路。
 *
 * 运行：node scripts/apply-new-recipes.mjs
 */
import fs from 'node:fs'
import path from 'node:path'
import { NEW_RECIPES } from './new-recipes.mjs'
import { NEW_RECIPES_B } from './new-recipes-b.mjs'
import { NEW_RECIPES_C } from './new-recipes-c.mjs'
import { NEW_RECIPES_D } from './new-recipes-d.mjs'
import { NEW_RECIPES_E } from './new-recipes-e.mjs'

const ROOT = path.resolve(import.meta.dirname, '..')
const SRC = path.join(ROOT, 'authoring/source')

/** 富格式 → 扁平格式（与 authoring-sync --import 完全一致） */
function toFlat(r) {
  return {
    id: r.id,
    name: r.name,
    category: r.category,
    phaseTags: r.phaseTags,
    serves: r.serves,
    ingredients: r.ingredients.map((i) => `${i.name}::${i.amount}`).join('; '),
    steps: r.steps.map((s) => `${s.text}::${s.time ?? ''}::${s.tip ?? ''}`).join('; '),
    nutrition_kcal: r.nutrition.kcal,
    nutrition_protein: r.nutrition.protein,
    substitutes: r.substitutes,
    substituteStaples: r.substituteStaples,
    tabooFlags: r.tabooFlags,
    tips: r.tips,
    difficulty: r.difficulty,
    duration: r.duration,
  }
}

const incoming = [...NEW_RECIPES, ...NEW_RECIPES_B, ...NEW_RECIPES_C, ...NEW_RECIPES_D, ...NEW_RECIPES_E].map(toFlat)

// 按类别合并
const byCat = new Map()
for (const r of incoming) {
  if (!byCat.has(r.category)) byCat.set(r.category, [])
  byCat.get(r.category).push(r)
}

let added = 0
for (const [cat, rows] of byCat) {
  const file = path.join(SRC, `recipes-${cat}.json`)
  const existing = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf-8')) : []
  const ids = new Set(existing.map((r) => r.id))
  const fresh = rows.filter((r) => {
    if (ids.has(r.id)) return false
    ids.add(r.id)
    return true
  })
  if (!fresh.length) continue
  existing.push(...fresh)
  fs.writeFileSync(file, JSON.stringify(existing, null, 2), 'utf-8')
  added += fresh.length
  console.log(`  ✓ recipes-${cat}.json  +${fresh.length}（共 ${existing.length}）`)
}

/* 顺带调整老菜谱的阶段标签：温牛奶在 P1 排气后（D5 起）也可以喝 */
const snackFile = path.join(SRC, 'recipes-snack.json')
const snacks = JSON.parse(fs.readFileSync(snackFile, 'utf-8'))
for (const s of snacks) {
  if (s.id === 'r-warm-milk' && !s.phaseTags.includes('P1')) {
    s.phaseTags = ['P1', ...s.phaseTags]
    console.log('  · r-warm-milk 增加阶段 P1（排气后可喝）')
  }
  // 豆制品：术后 D1–D3 排气前禁豆，D4 起可少量吃，所以 P1 阶段从第 4 天开始可用
  const pFile = path.join(SRC, 'recipes-protein.json')
  const prots = JSON.parse(fs.readFileSync(pFile, 'utf-8'))
  for (const pr of prots) {
    if (['r-tofu-steamed-egg', 'r-tofu-pork-mince'].includes(pr.id) && !pr.phaseTags.includes('P1')) {
      pr.phaseTags = ['P1', ...pr.phaseTags]
      console.log('  · ' + pr.id + ' 增加阶段 P1（排气后 D4 起少量吃豆制品）')
    }
  }
  const p1Ok = ['r-tofu-steamed-egg', 'r-tofu-pork-mince', 'r-pumpkin-steamed-egg', 'r-shrimp-skin-egg-custard', 'r-egg-milk-custard']
  for (const pr of prots) {
    if (p1Ok.includes(pr.id) && !pr.phaseTags.includes('P1')) {
      pr.phaseTags = ['P1', ...pr.phaseTags]
      console.log('  · ' + pr.id + ' 增加阶段 P1（排气后 D4 起可吃）')
    }
  }
  fs.writeFileSync(pFile, JSON.stringify(prots, null, 2), 'utf-8')
}
fs.writeFileSync(snackFile, JSON.stringify(snacks, null, 2), 'utf-8')

console.log(`\n共新增 ${added} 道菜谱`)