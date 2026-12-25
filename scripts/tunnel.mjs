#!/usr/bin/env node
/**
 * 一条命令拉起公网访问：
 *   1. 确保本地生产预览（4173）在跑，没有就自动起
 *   2. 建 SSH 反向隧道，拿一个公网 https 网址（serveo.net，免注册）
 *   3. 把网址写进 dist/tunnel-url.txt，并生成二维码
 *   4. 断线自动重连
 *
 *   node scripts/tunnel.mjs
 *
 * 注意：电脑必须开机、这个进程必须活着；重连后网址会变。
 */
import { spawn } from 'node:child_process'
import net from 'node:net'
import fs from 'node:fs'
import path from 'node:path'
import QRCode from 'qrcode'

const ROOT = path.resolve(import.meta.dirname, '..')
const PORT = Number(process.env.TUNNEL_PORT || 4173)
const OUT_FILE = path.join(ROOT, 'dist/tunnel-url.txt')

let child = null
let currentUrl = ''

const log = (...args) => console.log('[tunnel]', ...args)

function portOpen(port) {
  return new Promise((resolve) => {
    const s = net.connect({ port, host: '127.0.0.1' }, () => {
      s.destroy()
      resolve(true)
    })
    s.on('error', () => resolve(false))
    s.setTimeout(1200, () => {
      s.destroy()
      resolve(false)
    })
  })
}

async function ensurePreview() {
  if (await portOpen(PORT)) {
    log(`本地预览已在跑（${PORT}）`)
    return
  }
  log(`启动本地预览（${PORT}）…`)
  spawn('npm', ['run', 'preview'], {
    cwd: ROOT,
    stdio: 'ignore',
    detached: true,
    shell: true,
  }).unref()
  for (let i = 0; i < 20; i++) {
    await new Promise((r) => setTimeout(r, 500))
    if (await portOpen(PORT)) {
      log('本地预览已就绪')
      return
    }
  }
  log('⚠ 本地预览启动失败，隧道可能拿不到内容')
}

function writeQr(url) {
  const dir = path.join(ROOT, 'dist/qr')
  fs.mkdirSync(dir, { recursive: true })
  QRCode.toFile(path.join(dir, 'qr-public.png'), url, {
    width: 800,
    margin: 2,
    color: { dark: '#2E2925', light: '#ffffff' },
  })
    .then(() => log('二维码已更新：dist/qr/qr-public.png'))
    .catch(() => {})
}

function handleLine(line) {
  const m =
    line.match(/Forwarding HTTP traffic from (https:\/\/\S+)/) ||
    line.match(/(https:\/\/[a-z0-9.-]*\.(?:serveousercontent\.com|app\.lhr\.life))/i)
  if (m && m[1] !== currentUrl) {
    currentUrl = m[1]
    fs.mkdirSync(path.dirname(OUT_FILE), { recursive: true })
    fs.writeFileSync(OUT_FILE, currentUrl, 'utf-8')
    log('公网地址：' + currentUrl)
    log('已保存：dist/tunnel-url.txt')
    writeQr(currentUrl)
  }
}

function startTunnel() {
  log('启动隧道 → serveo.net')
  child = spawn(
    'ssh',
    [
      '-o', 'StrictHostKeyChecking=no',
      '-o', 'UserKnownHostsFile=NUL',
      '-o', 'ServerAliveInterval=30',
      '-o', 'ServerAliveCountMax=3',
      '-o', 'ExitOnForwardFailure=yes',
      '-R', `80:127.0.0.1:${PORT}`,
      'serveo.net',
    ],
    { stdio: ['ignore', 'pipe', 'pipe'] },
  )
  child.stdout.on('data', (d) => String(d).split('\n').forEach(handleLine))
  child.stderr.on('data', (d) => {
    const s = String(d).trim()
    if (s && !/Warning: Permanently added/.test(s)) log('stderr:', s)
  })
  child.on('exit', (code) => {
    log(`连接断开 (code=${code})，3 秒后重连…`)
    child = null
    setTimeout(startTunnel, 3000)
  })
}

process.on('SIGINT', () => {
  log('停止')
  child?.kill()
  process.exit(0)
})
process.on('exit', () => child?.kill())

await ensurePreview()
startTunnel()
