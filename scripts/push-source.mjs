#!/usr/bin/env node
/**
 * 把项目源码备份到 GitHub 的 source 分支（Pages 的 main 分支放的是构建产物）。
 *
 * 用法（PowerShell）：
 *   $env:GITHUB_TOKEN="ghp_xxxxx"
 *   npm run push:source
 *
 * 为什么需要：
 *   main 分支 = 线上站点（dist 构建产物）
 *   source 分支 = 完整源码（菜谱母版、排餐脚本、Agent、前端）
 *   电脑坏了也不怕，克隆 source 分支就能继续改、继续发。
 */
import fs from 'node:fs'
import path from 'node:path'

const root = process.cwd()
const token = (process.env.GITHUB_TOKEN || '').trim()
const repoEnv = (process.env.GITHUB_REPO || '').trim()
const BRANCH = (process.env.GITHUB_SOURCE_BRANCH || 'source').trim()

const IGNORE_DIRS = new Set([
  'node_modules', 'dist', '.git', '.tmp', '.pages-deploy', '.chrome-profile',
  '.chrome-shot', '.chrome-p2', '.chrome-p3', '.chrome-p4', '.chrome-p5', '.chrome-gh',
  '.github', 'dist-single', '传到手机', 'logs', '.npm-cache', '.vercel', 'shots', '.shots',
])
const IGNORE_FILES = new Set(['dist-pages.zip', '.env', '.env.local', '启动.bat'])

if (!token) {
  console.error('缺少 GITHUB_TOKEN')
  process.exitCode = 1
} else {
  await main()
}

async function main() {
  const API = 'https://api.github.com'
  const headers = {
    Authorization: `Bearer ${token}`,
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
    'User-Agent': 'yuezican-source-backup',
  }
  async function api(method, url, body) {
    const res = await fetch(url, {
      method,
      headers: body ? { ...headers, 'Content-Type': 'application/json' } : headers,
      body: body ? JSON.stringify(body) : undefined,
    })
    const text = await res.text()
    let json = null
    try { json = text ? JSON.parse(text) : null } catch { /* ignore */ }
    if (!res.ok) throw new Error(`${method} ${url.replace(API, '')} → ${res.status} ${json?.message || text}`)
    return json
  }

  const me = await api('GET', `${API}/user`)
  const owner = me.login
  const name = repoEnv.includes('/') ? repoEnv.split('/')[1] : repoEnv || 'yuezican'
  const repo = `${owner}/${name}`
  console.log(`▸ 仓库：${repo}   分支：${BRANCH}`)

  /* 收集文件 */
  const files = []
  const walk = (dir, base = '') => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.isDirectory()) {
        if (base === '' && IGNORE_DIRS.has(entry.name)) continue
        if (IGNORE_DIRS.has(entry.name)) continue
        walk(path.join(dir, entry.name), base ? `${base}/${entry.name}` : entry.name)
      } else {
        if (IGNORE_FILES.has(entry.name)) continue
        if (/\.log$/.test(entry.name)) continue
        const abs = path.join(dir, entry.name)
        const rel = base ? `${base}/${entry.name}` : entry.name
        files.push({ path: rel, abs })
      }
    }
  }
  walk(root)
  console.log(`▸ 待上传 ${files.length} 个文件`)

  /* blob */
  const entries = []
  for (const f of files) {
    const content = fs.readFileSync(f.abs).toString('base64')
    const blob = await api('POST', `${API}/repos/${repo}/git/blobs`, { content, encoding: 'base64' })
    entries.push({ path: f.path, mode: '100644', type: 'blob', sha: blob.sha })
  }
  console.log('  ✓ blob 上传完成')

  /* 找 base tree */
  let baseTree
  try {
    const ref = await api('GET', `${API}/repos/${repo}/git/ref/heads/${BRANCH}`)
    baseTree = ref.object.sha
  } catch { /* 分支还不存在 */ }

  const tree = await api('POST', `${API}/repos/${repo}/git/trees`, {
    ...(baseTree ? { base_tree: baseTree } : {}),
    tree: entries,
  })
  const commit = await api('POST', `${API}/repos/${repo}/git/commits`, {
    message: 'backup: 月子餐项目源码',
    tree: tree.sha,
    ...(baseTree ? { parents: [baseTree] } : {}),
  })
  console.log('  ✓ commit ' + commit.sha.slice(0, 8))

  try {
    await api('PATCH', `${API}/repos/${repo}/git/refs/heads/${BRANCH}`, { sha: commit.sha, force: true })
  } catch {
    await api('POST', `${API}/repos/${repo}/git/refs`, { ref: `refs/heads/${BRANCH}`, sha: commit.sha })
  }
  console.log(`✅ 源码已备份到 https://github.com/${repo}/tree/${BRANCH}`)
}
