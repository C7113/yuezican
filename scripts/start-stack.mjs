#!/usr/bin/env node
/**
 * 一键启动整栈（API + 生产预览 + 公网隧道），并各自守护重启
 *
 *   node scripts/start-stack.mjs
 *
 * 双击 启动.bat 即可（不需要懂命令行）。
 * 关掉这个窗口就停服；要后台常驻可以用"启动后台.bat"。
 */
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import net from 'node:net'
import QRCode from 'qrcode'

const ROOT = path.resolve(import.meta.dirname, '..')
const LOG = path.join(ROOT, 'logs')
fs.mkdirSync(LOG, { recursive: true })

const API_PORT = 8787
const WEB_PORT = 4173
const children = []
let stopping = false

const log = (...a) => console.log('[stack]', ...a)

function portOpen(port) {
  return new Promise((resolve) => {
    const s = net.connect({ port, host: '127.0.0.1' }, () => {
      s.destroy()
      resolve(true)
    })
    s.on('error', () => resolve(false))
    s.setTimeout(1000, () => {
      s.destroy()
      resolve(false)
    })
  })
}

function spawnChild(name, cmd, args, onLine) {
  const logFile = path.join(LOG, `${name}.log`)
  const child = spawn(cmd, args, { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'], shell: false })
  const tee = (d) => {
    const text = String(d)
    try {
      fs.appendFileSync(logFile, text)
    } catch {
      /* ignore */
    }
    text.split('\n').forEach((l) => {
      if (l.trim()) onLine?.(l)
    })
  }
  child.stdout?.on('data', tee)
  child.stderr?.on('data', tee)
  child.on('exit', (code) => {
    if (stopping) return
    log(`${name} 退出 (code=${code})，3 秒后重启…`)
    setTimeout(() => spawnChild(name, cmd, args, onLine), 3000)
  })
  children.push(child)
  return child
}

function writeQr(url) {
  const dir = path.join(ROOT, 'dist/qr')
  fs.mkdirSync(dir, { recursive: true })
  QRCode.toFile(path.join(dir, 'qr-public.png'), url, {
    width: 800,
    margin: 2,
    color: { dark: '#2E2925', light: '#ffffff' },
  }).catch(() => {})
}

/* ---------- 1. 问答 API ---------- */
spawnChild('api', process.execPath, ['server/dev.ts'])
log('问答 API 启动中…（8787）')

/* ---------- 2. 生产预览 ---------- */
async function startPreview() {
  if (await portOpen(WEB_PORT)) {
    log(`本地预览已在跑（${WEB_PORT}）`)
    return
  }
  spawnChild('preview', process.execPath, [
    'node_modules/vite/bin/vite.js',
    'preview',
    '--host',
    '--port',
    String(WEB_PORT),
  ])
}
await startPreview()

/* ---------- 3. 公网隧道 ---------- */
let currentUrl = ''
spawnChild(
  'tunnel',
  'ssh',
  [
    '-o', 'StrictHostKeyChecking=no',
    '-o', 'UserKnownHostsFile=NUL',
    '-o', 'ServerAliveInterval=30',
    '-o', 'ServerAliveCountMax=3',
    '-o', 'ExitOnForwardFailure=yes',
    '-R', `80:127.0.0.1:${WEB_PORT}`,
    'serveo.net',
  ],
  (line) => {
    const m =
      line.match(/Forwarding HTTP traffic from (https:\/\/\S+)/) ||
      line.match(/(https:\/\/[a-z0-9.-]*\.serveousercontent\.com)/i)
    if (m && m[1] !== currentUrl) {
      currentUrl = m[1]
      // 写到 logs/ 而不是 dist/，避免 vite build 清空 dist 时把地址弄丢
      fs.writeFileSync(path.join(ROOT, 'logs/tunnel-url.txt'), currentUrl, 'utf-8')
      fs.writeFileSync(path.join(ROOT, 'dist/tunnel-url.txt'), currentUrl, 'utf-8')
      writeQr(currentUrl)
      log('公网地址：' + currentUrl)
      log('二维码：dist/qr/qr-public.png')
    }
  },
)

log('全部启动完成，本地地址：http://127.0.0.1:' + WEB_PORT)

process.on('SIGINT', () => {
  stopping = true
  for (const c of children) c.kill()
  process.exit(0)
})
process.on('exit', () => {
  if (!stopping) for (const c of children) c.kill()
})

