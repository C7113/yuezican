#!/usr/bin/env node
/**
 * Agent 回归评测集
 *
 *   node scripts/agent-eval.mjs            # 离线知识库模式评测
 *   AGENT_API_KEY=xxx node scripts/agent-eval.mjs   # 带模型评测
 *
 * 每次改提示词、知识库或检索逻辑后跑一遍，防止"改好一个坏三个"。
 */
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

const ROOT = path.resolve(import.meta.dirname, '..')
const cases = JSON.parse(fs.readFileSync(path.join(ROOT, 'docs/agent-eval.json'), 'utf-8'))
const { handleChat } = await import(pathToFileURL(path.join(ROOT, 'src/agent/index.ts')).href)

const hasKey = Boolean(process.env.AGENT_API_KEY || process.env.ANTHROPIC_API_KEY)
let pass = 0
let fail = 0
const failures = []

for (const c of cases) {
  const res = await handleChat({ message: c.message, context: c.context }, { env: process.env })
  const e = c.expect ?? {}
  const problems = []

  if (e.citationsInclude) {
    for (const id of e.citationsInclude) {
      if (!(res.citations ?? []).includes(id)) {
        problems.push(`缺少引用 ${id}（实际：${(res.citations ?? []).join(',') || '无'}）`)
      }
    }
  }
  if (e.urgent !== undefined && res.urgent !== e.urgent) {
    problems.push(`urgent 期望 ${e.urgent}，实际 ${res.urgent}`)
  }
  if (e.fallback !== undefined && Boolean(res.fallback) !== e.fallback) {
    problems.push(`fallback 期望 ${e.fallback}，实际 ${Boolean(res.fallback)}`)
  }
  if (e.answerContains) {
    for (const t of e.answerContains) {
      if (!res.answer.includes(t)) problems.push(`回答未包含「${t}」`)
    }
  }

  if (problems.length === 0) {
    pass++
    console.log(`  ✓ ${c.name}`)
  } else {
    fail++
    failures.push({ name: c.name, problems, answer: res.answer.slice(0, 160) })
    console.log(`  ✗ ${c.name}`)
    for (const p of problems) console.log(`      · ${p}`)
  }
}

console.log('')
console.log(`模式：${hasKey ? '模型 + 知识库' : '离线知识库'}`)
console.log(`结果：${pass} 通过 / ${fail} 失败 / 共 ${cases.length} 条`)
if (failures.length) {
  console.log('')
  console.log('失败详情：')
  for (const f of failures) {
    console.log(`\n[${f.name}]`)
    console.log(`  ${f.problems.join('\n  ')}`)
    console.log(`  回答片段：${f.answer.replace(/\n/g, ' ')}`)
  }
}
process.exit(fail ? 1 : 0)
