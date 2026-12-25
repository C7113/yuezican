#!/usr/bin/env node
/**
 * 打一个「单文件离线版」：所有 JS/CSS/数据都内联进一个 HTML。
 * 用法：node scripts/build-single.mjs
 * 产物：dist-single/index.html
 *
 * 用途：手机完全离线也能看食谱、翻菜谱、用问答（本地知识库引擎）。
 */
import { build } from 'vite'
import fs from 'node:fs'
import path from 'node:path'

const ROOT = path.resolve(import.meta.dirname, '..')
process.env.SINGLE_FILE = '1'

await build({
  root: ROOT,
  logLevel: 'info',
  build: { outDir: 'dist-single', emptyOutDir: true },
})

const html = path.join(ROOT, 'dist-single/index.html')
if (fs.existsSync(html)) {
  const size = fs.statSync(html).size
  console.log(`\n✓ 单文件离线版：dist-single/index.html（${(size / 1024 / 1024).toFixed(2)} MB）`)
  console.log('  把它传到手机（微信文件传输助手 / AirDrop / 邮件），用 Safari 打开即可完全离线使用。')
}
