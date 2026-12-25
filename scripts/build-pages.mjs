#!/usr/bin/env node
/**
 * 构建 GitHub Pages 版本，并打成 dist-pages.zip（可直接拖到 GitHub 网页上传）。
 *
 * 用法：node scripts/build-pages.mjs
 * 产物：dist/（静态文件）、dist-pages.zip（zip 根目录就是站点文件）
 */
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'

const root = process.cwd()
const dist = path.join(root, 'dist')

console.log('▸ 构建静态站点（base = ./ ，兼容 github.io/<repo>/ 子路径）…')
const build = spawnSync('npx', ['vite', 'build'], { cwd: root, stdio: 'inherit', shell: true })
if (build.status !== 0) process.exit(build.status ?? 1)

// ---- 打 zip（不依赖第三方库）----
function crc32(buf) {
  let c
  const table = crc32.table || (crc32.table = (() => {
    const t = new Int32Array(256)
    for (let n = 0; n < 256; n++) {
      c = n
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
      t[n] = c
    }
    return t
  })())
  let crc = -1
  for (let i = 0; i < buf.length; i++) crc = (crc >>> 8) ^ table[(crc ^ buf[i]) & 0xff]
  return (crc ^ -1) >>> 0
}

function walk(dir, base = '') {
  const out = []
  for (const name of fs.readdirSync(dir)) {
    const full = path.join(dir, name)
    const rel = base ? base + '/' + name : name
    if (fs.statSync(full).isDirectory()) out.push(...walk(full, rel))
    else out.push({ full, rel })
  }
  return out
}

const files = walk(dist)
const chunks = []
const central = []
let offset = 0

for (const f of files) {
  const name = Buffer.from(f.rel, 'utf8')
  const data = fs.readFileSync(f.full)
  const comp = zlib.deflateRawSync(data, { level: 9 })
  const crc = crc32(data)
  const local = Buffer.alloc(30)
  local.writeUInt32LE(0x04034b50, 0)
  local.writeUInt16LE(20, 4)
  local.writeUInt16LE(0, 6)
  local.writeUInt16LE(8, 8)
  local.writeUInt16LE(0, 10)
  local.writeUInt16LE(0, 12)
  local.writeUInt32LE(crc, 14)
  local.writeUInt32LE(comp.length, 18)
  local.writeUInt32LE(data.length, 22)
  local.writeUInt16LE(name.length, 26)
  local.writeUInt16LE(0, 28)
  chunks.push(local, name, comp)

  const cen = Buffer.alloc(46)
  cen.writeUInt32LE(0x02014b50, 0)
  cen.writeUInt16LE(20, 4)
  cen.writeUInt16LE(20, 6)
  cen.writeUInt16LE(0, 8)
  cen.writeUInt16LE(8, 10)
  cen.writeUInt16LE(0, 12)
  cen.writeUInt16LE(0, 14)
  cen.writeUInt32LE(crc, 16)
  cen.writeUInt32LE(comp.length, 20)
  cen.writeUInt32LE(data.length, 24)
  cen.writeUInt16LE(name.length, 28)
  cen.writeUInt16LE(0, 30)
  cen.writeUInt16LE(0, 32)
  cen.writeUInt16LE(0, 34)
  cen.writeUInt16LE(0, 36)
  cen.writeUInt32LE(0, 38)
  cen.writeUInt32LE(offset, 42)
  central.push(cen, name)
  offset += local.length + name.length + comp.length
}

const centralBuf = Buffer.concat(central)
const end = Buffer.alloc(22)
end.writeUInt32LE(0x06054b50, 0)
end.writeUInt16LE(files.length, 8)
end.writeUInt16LE(files.length, 10)
end.writeUInt32LE(centralBuf.length, 12)
end.writeUInt32LE(offset, 16)

const zipPath = path.join(root, 'dist-pages.zip')
fs.writeFileSync(zipPath, Buffer.concat([...chunks, centralBuf, end]))
console.log('▸ 已生成 dist-pages.zip（' + files.length + ' 个文件）')
console.log('▸ 打开 https://github.com/new 上传这个 zip 即可')
