#!/usr/bin/env node
/** 附加到 gh-assist 开的 Chrome，读取当前 GitHub 页面结构。用法：node scripts/gh-eval.mjs <表达式文件> */
import fs from 'node:fs'
const PORT = 9334
const exprFile = process.argv[2]
const expression = exprFile ? fs.readFileSync(exprFile, 'utf8') : 'location.href'

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json()
const page = list.find((t) => t.type === 'page')
if (!page) { console.log('no page'); process.exit(1) }

const ws = new WebSocket(page.webSocketDebuggerUrl)
await new Promise((r) => (ws.onopen = r))
let id = 0
const pending = new Map()
ws.onmessage = (ev) => {
  const m = JSON.parse(ev.data)
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id) }
}
const send = (method, params = {}) => {
  const i = ++id
  return new Promise((res) => { pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })) })
}
await send('Runtime.enable')
await send('Page.enable')
if (process.argv[3] === '--nav') { await send('Page.navigate', { url: process.argv[4] }); await new Promise(r => setTimeout(r, 3500)); console.log('navigated -> ' + process.argv[4]); process.exit(0) }
const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })
if (r?.result?.exceptionDetails) console.log('ERROR:', JSON.stringify(r.result.exceptionDetails).slice(0, 600))
else console.log(r?.result?.result?.value)
process.exit(0)
