#!/usr/bin/env node
/**
 * 真机视口截图工具（开发用）：用 CDP 精确模拟 iPhone 尺寸截图。
 * 用法：node scripts/shoot.mjs <url> <输出文件> [宽] [高] [等待ms] [脚本]
 */
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
const PORT = 9333

const url = process.argv[2] || 'http://127.0.0.1:4173/'
const out = process.argv[3] || 'shot.png'
const width = Number(process.argv[4] || 390)
const height = Number(process.argv[5] || 844)
const wait = Number(process.argv[6] || 1500)
let evalScript = process.argv[7] || ''
const userAgent = process.argv[8] || ''

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const chrome = spawn(CHROME, [
  '--headless=new',
  `--remote-debugging-port=${PORT}`,
  '--no-first-run',
  '--no-default-browser-check',
  '--disable-gpu',
  '--hide-scrollbars',
  '--user-data-dir=' + path.join(process.cwd(), '.chrome-profile'),
  'about:blank',
], { stdio: 'ignore' })

process.on('exit', () => chrome.kill())

async function getWsUrl() {
  for (let i = 0; i < 40; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${PORT}/json/version`)
      const j = await res.json()
      if (j.webSocketDebuggerUrl) return j.webSocketDebuggerUrl
    } catch {}
    await sleep(250)
  }
  throw new Error('Chrome 未能启动')
}

const wsUrl = await getWsUrl()
const ws = new WebSocket(wsUrl)
await new Promise((r) => (ws.onopen = r))

let id = 0
const pending = new Map()
ws.onmessage = (ev) => {
  const msg = JSON.parse(ev.data)
  if (msg.id && pending.has(msg.id)) {
    pending.get(msg.id)(msg)
    pending.delete(msg.id)
  }
}
function send(method, params = {}, sessionId) {
  const msgId = ++id
  return new Promise((resolve) => {
    pending.set(msgId, resolve)
    ws.send(JSON.stringify({ id: msgId, method, params, sessionId }))
  })
}

// 建一个 target
const { result: target } = await send('Target.createTarget', { url: 'about:blank' })
const { result: attach } = await send('Target.attachToTarget', { targetId: target.targetId, flatten: true })
const sessionId = attach.sessionId

await send('Page.enable', {}, sessionId)
if (userAgent) {
  await send('Emulation.setUserAgentOverride', { userAgent, platform: 'iPhone', acceptLanguage: 'zh-CN' }, sessionId)
}
await send('Runtime.enable', {}, sessionId)
await send('Emulation.setDeviceMetricsOverride', {
  width, height, deviceScaleFactor: 2, mobile: true,
}, sessionId)
await send('Emulation.setTouchEmulationEnabled', { enabled: true }, sessionId)
await send('Page.navigate', { url }, sessionId)
await sleep(wait)

if (evalScript && fs.existsSync(evalScript)) evalScript = fs.readFileSync(evalScript, 'utf-8')
if (evalScript) {
  const ev = await send('Runtime.evaluate', { expression: evalScript, awaitPromise: true, returnByValue: true }, sessionId)
  if (ev?.result?.result?.value !== undefined) console.log('eval:', ev.result.result.value)
  if (ev?.exceptionDetails) console.log('eval-error:', JSON.stringify(ev.exceptionDetails).slice(0, 300))
  await sleep(1200)
}

const metrics = await send('Runtime.evaluate', {
  expression: 'JSON.stringify({w: innerWidth, h: innerHeight, sw: document.documentElement.scrollWidth, sh: document.documentElement.scrollHeight})',
  returnByValue: true,
}, sessionId)

const { result: shot } = await send('Page.captureScreenshot', {
  format: 'png', captureBeyondViewport: false,
}, sessionId)
fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true })
fs.writeFileSync(path.resolve(out), Buffer.from(shot.data, 'base64'))
console.log('viewport:', metrics.result?.result?.value)
console.log('saved:', out)
ws.close()
chrome.kill()
process.exit(0)






