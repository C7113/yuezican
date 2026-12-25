#!/usr/bin/env node
/**
 * 知识库 ↔ 菜谱库 自动关联
 *
 * 食材类知识条目（香蕉、鲫鱼…）按食材名匹配菜谱用料，
 * 生成 src/data/kb-links.json，让 Agent 回答时能直接指向具体菜谱。
 */
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

const ROOT = path.resolve(import.meta.dirname, '..')
const recipes = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/recipes.json'), 'utf-8'))
const { KB_ENTRIES } = await import(pathToFileURL(path.join(ROOT, 'src/data/kb.ts')).href)

/** 归一化：去掉量词与常见后缀，便于匹配 */
const norm = (s) =>
  s
    .replace(/[（(].*?[)）]/g, '')
    .replace(/[0-9０-９]+/g, '')
    .replace(/[gGkKmLl毫ml克个只条片块根瓣把勺杯碗份头].*$/g, '')
    .replace(/[\s·、,，/]/g, '')
    .trim()

/** 为每个食材条目生成一组匹配关键词 */
function keywordsOf(entry) {
  const set = new Set()
  const push = (t) => {
    const n = norm(t)
    if (n.length >= 2) set.add(n)
  }
  push(entry.title)
  for (const a of entry.aliases ?? []) {
    if (/^[a-zA-Z]+$/.test(a)) continue // 英文别名不参与匹配
    push(a)
  }
  // 去掉别名里的疑问句式
  for (const k of [...set]) {
    if (/能不能吃|能吃吗|可以吗|正常吗|多少|怎么|为什么/.test(k)) set.delete(k)
  }
  return [...set]
}

const links = {}
let linked = 0
for (const entry of KB_ENTRIES) {
  if (entry.category !== 'ingredient' && entry.category !== 'symptom') continue
  const kws = keywordsOf(entry)
  if (!kws.length) continue
  const hits = []
  for (const r of recipes) {
    const names = r.ingredients.map((i) => norm(i.name))
    if (kws.some((k) => names.some((n) => n.includes(k) || k.includes(n)))) {
      hits.push(r.id)
    }
  }
  if (hits.length) {
    links[entry.id] = hits.slice(0, 8)
    linked++
  }
}

fs.writeFileSync(path.join(ROOT, 'src/data/kb-links.json'), JSON.stringify(links, null, 2), 'utf-8')
console.log(`已生成 src/data/kb-links.json：${linked} 条知识条目关联到菜谱（共 ${Object.values(links).reduce((s, a) => s + a.length, 0)} 条引用）`)

