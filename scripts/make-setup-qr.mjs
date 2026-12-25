/**
 * 生成「手机扫码一键配置」用的二维码。
 * 用法：node scripts/make-setup-qr.mjs
 * 会在 传到手机/ 下生成两张图：
 *   扫码配置.png —— 手机扫一下就自动开好 GitHub 同步，不用手敲 Token
 *   打开App.png   —— 手机扫一下直接打开网页
 */
import fs from 'node:fs'
import path from 'node:path'
import QRCode from 'qrcode'

const ROOT = path.resolve(import.meta.dirname, '..')
const OUT = path.join(ROOT, '传到手机')
const SITE = 'https://c7113.github.io/yuezican/'
const TOKEN_FILE = path.join(ROOT, '.tmp/gh-gist-token.txt')
const ID_FILE = path.join(ROOT, '.tmp/gh-gist-id.txt')

const token = fs.existsSync(TOKEN_FILE) ? fs.readFileSync(TOKEN_FILE, 'utf-8').trim() : ''
if (!token) {
  console.error('✗ 没找到 Gist Token（.tmp/gh-gist-token.txt）')
  process.exit(1)
}

const headers = {
  Accept: 'application/vnd.github+json',
  'X-GitHub-Api-Version': '2022-11-28',
  Authorization: `Bearer ${token}`,
  'User-Agent': 'yuezican',
}

async function ensureGist() {
  if (fs.existsSync(ID_FILE)) {
    const id = fs.readFileSync(ID_FILE, 'utf-8').trim()
    if (id) {
      const res = await fetch(`https://api.github.com/gists/${id}`, { headers })
      if (res.ok) return id
      console.log('· 旧 Gist 已失效，重新创建')
    }
  }
  const res = await fetch('https://api.github.com/gists', {
    method: 'POST',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      description: '月子餐 · 喂奶记录备份（自动同步）',
      public: false,
      files: {
        'yuezican.json': {
          content: JSON.stringify(
            {
              app: 'yuezican',
              version: 1,
              exportedAt: new Date().toISOString(),
              feeding: [],
              settings: null,
              journal: null,
              feedDefaults: null,
              shoppingChecked: null,
            },
            null,
            2,
          ),
        },
      },
    }),
  })
  if (!res.ok) {
    console.error('✗ 创建 Gist 失败', res.status, await res.text())
    process.exit(1)
  }
  const data = await res.json()
  fs.writeFileSync(ID_FILE, data.id, 'utf-8')
  console.log(`✓ 已创建 Gist：${data.id}`)
  return data.id
}

const gistId = await ensureGist()
const setupUrl = `${SITE}?setup=${encodeURIComponent(token)}&gist=${encodeURIComponent(gistId)}`

fs.mkdirSync(OUT, { recursive: true })

await QRCode.toFile(path.join(OUT, '扫码配置.png'), setupUrl, {
  width: 900,
  margin: 2,
  color: { dark: '#3f3f46', light: '#ffffff' },
})
await QRCode.toFile(path.join(OUT, '打开App.png'), SITE, {
  width: 900,
  margin: 2,
  color: { dark: '#3f3f46', light: '#ffffff' },
})

const buf = await QRCode.toBuffer(setupUrl, { width: 900, margin: 2 })
fs.writeFileSync(
  path.join(OUT, '扫码配置.html'),
  `<html><body style="margin:0;background:#fff;display:grid;place-items:center;height:100vh;font-family:system-ui">
<img src="data:image/png;base64,${buf.toString('base64')}" style="width:min(80vw,420px)">
<p style="color:#57534e">手机扫码自动配置同步</p></body></html>`,
  'utf-8',
)

fs.writeFileSync(path.join(OUT, '配置链接.txt'), setupUrl, 'utf-8')

// 纯文字版：iPhone 相机扫到纯文字 QR 会显示"拷贝"，
// 复制后在「我的 → 数据备份与同步 → 从剪贴板配置」里点一下就能开通同步
// （主屏 App 和 Safari 是两套存储，必须分别配一次）
const textVersion = `${token}\n${gistId}`
await QRCode.toFile(path.join(OUT, '扫码配置-文字版.png'), textVersion, {
  width: 900,
  margin: 2,
  color: { dark: '#3f3f46', light: '#ffffff' },
})
fs.writeFileSync(path.join(OUT, 'Token-文字版.txt'), textVersion, 'utf-8')

console.log('✓ 传到手机/扫码配置.png  ← 手机扫这个，自动开好同步')
console.log('✓ 传到手机/打开App.png  ← 手机扫这个直接打开网页')
console.log('  Gist ID:', gistId)