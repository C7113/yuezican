import fs from 'node:fs'
import path from 'node:path'
import { groupsOfIngredient } from './nutrition-rules.mjs'

/**
 * 把月子餐里偏大的蔬菜份量调到"妈妈一个人吃"的量：
 * 蔬菜 ≥200g 的降到 150–190g，"1 个（150g）"折半。
 * 目的：每天蔬菜总量落在 400–600g，符合哺乳期膳食指南，别一餐吃撑。
 */
const SRC = path.resolve('authoring/source')
const files = fs.readdirSync(SRC).filter((f) => f.startsWith('recipes-'))
let changedFiles = 0
let changedItems = 0
const RE = /^(.*?)(\d+(?:\.\d+)?)\s*(g|ml|个|根|颗|朵|片|碗|勺)(（.*）)?$/

for (const f of files) {
  const p = path.join(SRC, f)
  const rows = JSON.parse(fs.readFileSync(p, 'utf-8'))
  let dirty = false
  for (const r of rows) {
    if (!r.ingredients) continue
    const isArray = Array.isArray(r.ingredients)
    const list = isArray ? r.ingredients : String(r.ingredients).split('; ')
    let touched = false
    const next = list.map((line) => {
      const raw0 = String(line)
      // 兼容 "西兰花 250g" 和 "西兰花 250g::适量" 两种写法
      const sep = raw0.indexOf('::')
      const s = sep >= 0 ? raw0.slice(0, sep) : raw0
      const suffix = sep >= 0 ? raw0.slice(sep) : ''
      const m = s.match(RE)
      if (!m) return s
      const name = m[1].trim()
      const gs = groupsOfIngredient(name)
      if (!gs.includes('darkVeg') && !gs.includes('lightVeg')) return s
      const v = Number(m[2])
      const unit = m[3]
      const paren = m[4] || ''
      if (paren) {
        const gm = paren.match(/(\d+)g/)
        if (gm && Number(gm[1]) >= 120) {
          touched = true
          const g = Math.max(60, Math.round(Number(gm[1]) / 2 / 5) * 5)
          return name + ' ' + (v <= 1 ? '半' : String(Math.max(1, Math.round(v / 2)))) + unit + paren.replace(/\d+g/, g + 'g') + suffix
        }
        return s
      }
      if ((unit === 'g' || unit === 'ml') && v >= 200) {
        touched = true
        const nv = Math.max(120, Math.round((v * 0.75) / 10) * 10)
        return name + ' ' + nv + unit + suffix
      }
      return s
    })
    if (touched) {
      r.ingredients = isArray ? next : next.join('; ')
      dirty = true
      changedItems++
    }
  }
  if (dirty) {
    fs.writeFileSync(p, JSON.stringify(rows, null, 2), 'utf-8')
    changedFiles++
  }
}
console.log('共调整 ' + changedItems + ' 道菜的蔬菜份量（' + changedFiles + ' 个文件）')
