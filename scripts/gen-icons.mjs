#!/usr/bin/env node
/**
 * 生成 PWA 图标（192 / 512 PNG），零依赖：手写 PNG 编码 + zlib。
 * 图案：暖橙底 + 白色碗形，风格与 App 主题一致。
 */
import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'

const OUT = path.resolve(import.meta.dirname, '..', 'public/icons')

function crc32(buf) {
  let c
  const table = []
  for (let n = 0; n < 256; n++) {
    c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    table[n] = c >>> 0
  }
  let crc = 0xffffffff
  for (const b of buf) crc = table[(crc ^ b) & 0xff] ^ (crc >>> 8)
  return (crc ^ 0xffffffff) >>> 0
}

function chunk(type, data) {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length)
  const typeBuf = Buffer.from(type, 'ascii')
  const crcBuf = Buffer.alloc(4)
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])))
  return Buffer.concat([len, typeBuf, data, crcBuf])
}

function png(size) {
  const raw = Buffer.alloc((size * 3 + 1) * size)
  const bg = [244, 162, 97]
  const fg = [255, 248, 240]
  const cx = size / 2
  const cy = size / 2

  for (let y = 0; y < size; y++) {
    const rowStart = y * (size * 3 + 1)
    raw[rowStart] = 0
    for (let x = 0; x < size; x++) {
      const i = rowStart + 1 + x * 3
      // 圆角底
      const r = size * 0.18
      const inX = Math.min(x, size - 1 - x)
      const inY = Math.min(y, size - 1 - y)
      let inside = true
      if (inX < r && inY < r) {
        const dx = r - inX
        const dy = r - inY
        inside = dx * dx + dy * dy <= r * r
      }
      let color = inside ? bg : [253, 248, 243]

      // 碗：半圆 + 碗沿
      const dx = x - cx
      const dy = y - cy * 0.9
      const bowlR = size * 0.3
      if (dy > 0 && dx * dx + dy * dy <= bowlR * bowlR) color = fg
      if (Math.abs(y - (cy * 0.9)) < size * 0.035 && Math.abs(dx) < bowlR * 1.15) color = fg

      raw[i] = color[0]
      raw[i + 1] = color[1]
      raw[i + 2] = color[2]
    }
  }

  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(size, 0)
  ihdr.writeUInt32BE(size, 4)
  ihdr[8] = 8 // bit depth
  ihdr[9] = 2 // color type RGB
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

fs.mkdirSync(OUT, { recursive: true })
for (const size of [192, 512]) {
  const p = path.join(OUT, `icon-${size}.png`)
  fs.writeFileSync(p, png(size))
  console.log(`  ✓ public/icons/icon-${size}.png`)
}
