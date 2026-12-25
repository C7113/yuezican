/**
 * 生成厨房二维码：扫码直接打开 App（局域网地址）
 * 用法：node scripts/make-qr.mjs [url]
 */
import fs from 'node:fs'
import path from 'node:path'
import QRCode from 'qrcode'
import os from 'node:os'

const ROOT = path.resolve(import.meta.dirname, '..')
const OUT = path.join(ROOT, 'dist/qr')

// 自动找本机局域网 IP
function lanIp() {
  const nets = os.networkInterfaces()
  for (const list of Object.values(nets)) {
    for (const n of list ?? []) {
      if (n.family === 'IPv4' && !n.internal) return n.address
    }
  }
  return '127.0.0.1'
}

const url = process.argv[2] || `http://${lanIp()}:4173`
fs.mkdirSync(OUT, { recursive: true })
await QRCode.toFile(path.join(OUT, 'qr-lan.png'), url, {
  width: 800,
  margin: 2,
  color: { dark: '#3f3f46', light: '#ffffff' },
})
const buf = await QRCode.toBuffer(url, { width: 800, margin: 2 })
fs.writeFileSync(
  path.join(OUT, 'qr.html'),
  `<html><body style="margin:0;background:#fff;display:grid;place-items:center;height:100vh">
<img src="data:image/png;base64,${buf.toString('base64')}" style="width:min(80vw,420px)">
<p style="font-family:sans-serif;color:#57534e">${url}</p></body></html>`,
  'utf-8',
)
console.log(`✓ 厨房二维码已生成：dist/qr/qr-lan.png  →  ${url}`)
