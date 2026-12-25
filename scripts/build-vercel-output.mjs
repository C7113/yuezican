#!/usr/bin/env node
/**
 * 生成 Vercel Build Output（Build Output API v3）
 *
 * 为什么要自己造：
 *   这台机器上 `vercel deploy` 的本地构建步骤会报 [ENOENT] spawn cmd.exe，
 *   所以我们绕过它——自己把产物拼成 .vercel/output，再用 `vercel deploy --prebuilt` 上传。
 *
 * 结构：
 *   .vercel/output/
 *   ├── config.json                  路由规则
 *   ├── static/                      前端 dist/ 全量
 *   └── functions/api/chat.func/
 *       ├── index.js                 esbuild 打包的 Serverless 函数
 *       └── .vc-config.json          函数运行配置
 */
import { build } from 'vite'
import { build as esbuild } from 'esbuild'
import fs from 'node:fs'
import path from 'node:path'

const ROOT = path.resolve(import.meta.dirname, '..')
const OUT = path.join(ROOT, '.vercel/output')

function rmrf(p) {
  fs.rmSync(p, { recursive: true, force: true })
}
function copyDir(src, dest) {
  fs.mkdirSync(dest, { recursive: true })
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, entry.name)
    const d = path.join(dest, entry.name)
    if (entry.isDirectory()) copyDir(s, d)
    else fs.copyFileSync(s, d)
  }
}

// 1) 前端
console.log('① 构建前端…')
await build({ root: ROOT, logLevel: 'warn' })
const dist = path.join(ROOT, 'dist')
if (!fs.existsSync(dist)) throw new Error('dist 不存在，前端构建失败')
console.log(`   dist: ${fs.readdirSync(dist).length} 个顶层条目`)

// 2) Serverless 函数
console.log('② 打包 api/chat.ts…')
const funcDir = path.join(OUT, 'functions/api/chat.func')
fs.mkdirSync(funcDir, { recursive: true })
await esbuild({
  entryPoints: [path.join(ROOT, 'api/chat.ts')],
  bundle: true,
  platform: 'node',
  target: 'node22',
  format: 'esm',
  outfile: path.join(funcDir, 'index.js'),
  minify: false,
  legalComments: 'none',
  logLevel: 'warning',
})
fs.writeFileSync(
  path.join(funcDir, '.vc-config.json'),
  JSON.stringify(
    {
      runtime: 'nodejs22.x',
      handler: 'index.js',
      launcherType: 'Nodejs',
      shouldAddHelpers: true,
      shouldAddSourcemapSupport: false,
    },
    null,
    2,
  ),
)
console.log(`   index.js: ${(fs.statSync(path.join(funcDir, 'index.js')).size / 1024).toFixed(0)} KB`)

// 3) 静态资源
console.log('③ 拷贝静态资源…')
rmrf(path.join(OUT, 'static'))
copyDir(dist, path.join(OUT, 'static'))

// 4) 路由配置
fs.writeFileSync(
  path.join(OUT, 'config.json'),
  JSON.stringify(
    {
      version: 3,
      routes: [
        { handle: 'filesystem' },
        { src: '/api/(.*)', dest: '/api/chat' },
        { src: '/(.*)', dest: '/index.html' },
      ],
    },
    null,
    2,
  ),
)

console.log('\n✓ .vercel/output 已生成：')
console.log('  static/            前端')
console.log('  functions/api/chat.func/   问答接口')
console.log('\n下一步：vercel deploy --prebuilt --prod --yes')
