#!/usr/bin/env node
/**
 * GitHub 助手（可视化流程）
 *
 * 1. 弹出一个 Chrome 窗口（headed，能看见、能打字），停在 GitHub Token 创建页
 * 2. 你只需要在窗口里完成「登录」（输入账号密码 / 二次验证）
 * 3. 脚本自动：填 Note → 设 90 天有效期 → 勾选 repo 权限 → 点 Generate token
 * 4. 自动把生成的 ghp_... 抓下来存到 .tmp/gh-token.txt
 *
 * 用法：node scripts/gh-assist.mjs
 */
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
const PORT = 9334
const PROFILE = path.join(process.cwd(), '.chrome-gh')
const OUT = path.join(process.cwd(), '.tmp', 'gh-token.txt')
const TOKEN_URL = 'https://github.com/settings/tokens/new'

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const log = (...a) => console.log('[gh]', ...a)

fs.mkdirSync(path.dirname(OUT), { recursive: true })

const chrome = spawn(
  CHROME,
  [
    `--remote-debugging-port=${PORT}`,
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-features=Translate,MediaRouter',
    `--user-data-dir=${PROFILE}`,
    '--window-position=0,0',
    '--window-size=1180,900',
    TOKEN_URL,
  ],
  { stdio: 'ignore' },
)
process.on('exit', () => { try { chrome.kill() } catch {} })

async function getWsUrl() {
  for (let i = 0; i < 60; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${PORT}/json/version`)
      const j = await res.json()
      if (j.webSocketDebuggerUrl) return j.webSocketDebuggerUrl
    } catch {}
    await sleep(300)
  }
  throw new Error('Chrome 未能启动')
}

const ws = new WebSocket(await getWsUrl())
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
const send = (method, params = {}, sessionId) => {
  const msgId = ++id
  return new Promise((resolve) => {
    pending.set(msgId, resolve)
    ws.send(JSON.stringify({ id: msgId, method, params, sessionId }))
  })
}

async function attachPage(urlPattern) {
  const { result } = await send('Target.getTargets')
  const page = result.targetInfos.find((t) => t.type === 'page' && (!urlPattern || t.url.includes(urlPattern)))
  if (!page) return null
  const { result: a } = await send('Target.attachToTarget', { targetId: page.targetId, flatten: true })
  return a.sessionId
}

const sessionId = await attachPage('github.com')
if (!sessionId) {
  log('✗ 找不到浏览器页面')
  process.exit(1)
}
await send('Page.enable', {}, sessionId)
await send('Runtime.enable', {}, sessionId)

const evaluate = async (expression) => {
  const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }, sessionId)
  if (r?.result?.exceptionDetails) return { error: r.result.exceptionDetails.text }
  return { value: r?.result?.result?.value }
}

const where = async () => (await evaluate('location.href')).value || ''

log('Chrome 已打开，停在 GitHub Token 创建页')
log('👉 请在弹出的 Chrome 窗口里完成登录（输入账号密码 / 二次验证）')
log('   登录后脚本会自动继续：填 Note → 90 天 → 勾 repo → 生成 Token')
log('')

/* ---------- 1. 等登录 ---------- */
let loggedIn = false
for (let i = 0; i < 180; i++) {
  const url = await where()
  if (/github\.com\/settings\/tokens/.test(url) && !/login/.test(url)) {
    loggedIn = true
    break
  }
  if (i % 10 === 0) log(`   等待登录中…（当前：${url.slice(0, 70)}）`)
  await sleep(2000)
}
if (!loggedIn) {
  log('✗ 等待超时，没有等到登录成功')
  process.exit(2)
}
log('✓ 已登录，开始自动填写 Token 表单…')
await sleep(1200)

/* ---------- 2. 填表 ---------- */
const fill = `
(() => {
  const setNative = (el, value) => {
    const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype
    Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, value)
    el.dispatchEvent(new Event('input', { bubbles: true }))
    el.dispatchEvent(new Event('change', { bubbles: true }))
  }
  const results = {}

  // Note
  const note = document.querySelector('input#token_note, input[name="note"], input[placeholder*="e.g."]')
  if (note) { setNative(note, 'yuezican-deploy'); results.note = note.value }

  // 有效期
  const sel = document.querySelector('select#expiration, select[name="expiration"]')
  if (sel) {
    const want = [...sel.options].find(o => /90 days/i.test(o.textContent))
    if (want) { sel.value = want.value; sel.dispatchEvent(new Event('change', { bubbles: true })); results.expiration = want.value }
  }

  // 权限：repo
  const boxes = [...document.querySelectorAll('input[type="checkbox"][name="scopes[]"]')]
  results.scopeCount = boxes.length
  const repoBox = boxes.find(b => b.value === 'repo')
  if (repoBox) {
    if (!repoBox.checked) { repoBox.click() }
    results.repo = repoBox.checked
    results.repoLabel = (repoBox.closest('label')?.textContent || '').trim().slice(0, 40)
  }
  return JSON.stringify(results)
})()
`
log('  表单：' + JSON.stringify((await evaluate(fill)).value))

await sleep(600)

/* ---------- 3. 点生成 ---------- */
const clickGen = `
(() => {
  const btn = [...document.querySelectorAll('button, input[type="submit"]')]
    .find(b => /generate token|生成令牌|generate new token/i.test(b.textContent || b.value || ''))
  if (!btn) return 'not-found'
  btn.click()
  return 'clicked'
})()
`
log('  点击生成：' + (await evaluate(clickGen)).value)

/* ---------- 4. 抓 token ---------- */
let token = ''
for (let i = 0; i < 60; i++) {
  await sleep(1500)
  const grab = `
  (() => {
    const cands = [
      ...document.querySelectorAll('input'),
      ...document.querySelectorAll('code, pre, .highlight, [data-testid]'),
    ]
    for (const el of cands) {
      const v = (el.value || el.textContent || '').trim()
      if (/^gh[pousr]_[A-Za-z0-9]{20,}$/.test(v)) return v
    }
    const m = document.body.innerText.match(/gh[pousr]_[A-Za-z0-9]{20,}/)
    return m ? m[0] : ''
  })()
  `
  const r = await evaluate(grab)
  if (r.value) { token = r.value; break }
  if (i % 5 === 0) log('  等待 Token 生成…')
}

if (!token) {
  log('✗ 没抓到 Token，可能表单结构变了。页面已保留，请手动复制。')
  log('  当前地址：' + (await where()))
  process.exit(3)
}

fs.writeFileSync(OUT, token, 'utf-8')
log('')
log('✓ Token 已获取并保存到 .tmp/gh-token.txt')
log('  前缀：' + token.slice(0, 8) + '…' + token.slice(-4) + '（长度 ' + token.length + '）')
log('')
log(' 接下来我会用它自动完成：建仓库 → 推代码 → 开 Pages → 给你永久网址')
log('')
log('（按 Ctrl+C 关闭这个 Chrome 窗口）')
process.exit(0)
