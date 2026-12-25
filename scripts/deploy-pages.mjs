#!/usr/bin/env node
/**
 * 一键发布到 GitHub Pages（纯静态托管，不需要任何服务器，电脑关了照样能用）
 *
 * 用法（PowerShell）：
 *   $env:GITHUB_TOKEN="ghp_xxxxx"      # GitHub Token，需 repo 权限
 *   $env:GITHUB_REPO="用户名/yuezican" # 可省略，默认用 token 对应用户名 + yuezican
 *   npm run deploy:pages
 *
 * 全程走 GitHub API（不调 git 子进程，避免 Windows 上的 git 崩溃）：
 *   1. 检查 / 创建公开仓库
 *   2. 构建静态站点
 *   3. 用 Data API（blob → tree → ref）一次提交全部文件
 *   4. 开启 Pages（Deploy from a branch → main / root）
 *   5. 输出手机访问地址
 */
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

const root = process.cwd()
const token = (process.env.GITHUB_TOKEN || '').trim()
const repoEnv = (process.env.GITHUB_REPO || '').trim()

if (!token) {
  console.error('缺少 GITHUB_TOKEN。生成地址：https://github.com/settings/tokens/new（勾选 repo）')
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
    'User-Agent': 'yuezican-deploy',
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
    if (!res.ok) {
      const err = new Error(`${method} ${url.replace(API, '')} → ${res.status} ${json?.message || text}`)
      err.status = res.status
      throw err
    }
    return json
  }

  /* ---------- 1. 账号 & 仓库 ---------- */
  const me = await api('GET', `${API}/user`)
  const owner = me.login
  const name = repoEnv.includes('/') ? repoEnv.split('/')[1] : repoEnv || 'yuezican'
  const repo = `${owner}/${name}`
  console.log(`▸ 账号：${owner}   仓库：${repo}`)

  let repoInfo = null
  try {
    repoInfo = await api('GET', `${API}/repos/${repo}`)
  } catch (e) {
    if (e.status !== 404) throw e
  }
  if (!repoInfo) {
    console.log('▸ 创建仓库…')
    repoInfo = await api('POST', `${API}/user/repos`, {
      name,
      description: '剖宫产坐月子每日营养食谱 · 手机端 PWA',
      private: false,
      auto_init: true,
    })
    console.log('  ✓ 已创建')
  } else {
    console.log('▸ 仓库已存在')
  }

  /* ---------- 2. 构建 ---------- */
  console.log('▸ 构建…')
  const build = spawnSync(
    process.execPath,
    [path.join(root, 'node_modules', 'vite', 'bin', 'vite.js'), 'build'],
    { cwd: root, stdio: 'inherit' },
  )
  if (build.status !== 0) {
    console.error('✗ 构建失败 status=' + build.status + ' signal=' + build.signal)
    process.exitCode = 1
    return
  }

  /* ---------- 3. 收集文件 ---------- */
  const distDir = path.join(root, 'dist')
  const files = []
  const walk = (dir, base = '') => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const abs = path.join(dir, entry.name)
      const rel = base ? `${base}/${entry.name}` : entry.name
      if (entry.isDirectory()) walk(abs, rel)
      else files.push({ path: rel, abs })
    }
  }
  walk(distDir)
  files.push({ path: '.nojekyll', abs: null })
  console.log(`▸ 待上传 ${files.length} 个文件`)

  /* ---------- 4. 上传 blob ---------- */
  const entries = []
  for (const f of files) {
    const content = f.abs ? fs.readFileSync(f.abs).toString('base64') : ''
    const blob = await api('POST', `${API}/repos/${repo}/git/blobs`, { content, encoding: 'base64' })
    entries.push({ path: f.path, mode: '100755', type: 'blob', sha: blob.sha })
  }
  console.log('  ✓ blob 上传完成')

  /* ---------- 5. 建 tree ---------- */
  const baseTree = repoInfo.default_branch ? (await api('GET', `${API}/repos/${repo}/git/ref/heads/${repoInfo.default_branch}`)).object.sha : undefined
  const tree = await api('POST', `${API}/repos/${repo}/git/trees`, {
    ...(baseTree ? { base_tree: baseTree } : {}),
    tree: entries,
  })
  console.log('  ✓ tree 创建完成')

  /* ---------- 5.5 建 commit（ref 必须指向 commit） ---------- */
  const parentSha = baseTree
  const commit = await api('POST', `${API}/repos/${repo}/git/commits`, {
    message: 'deploy: 月子餐静态站点',
    tree: tree.sha,
    ...(parentSha ? { parents: [parentSha] } : {}),
  })
  console.log('  ✓ commit 创建完成 ' + commit.sha.slice(0, 8))

  /* ---------- 6. 更新 main 引用 ---------- */
  const branch = repoInfo.default_branch || 'main'
  try {
    await api('PATCH', `${API}/repos/${repo}/git/refs/heads/${branch}`, { sha: commit.sha, force: true })
  } catch (e) {
    if (e.status === 422 || e.status === 404) {
      await api('POST', `${API}/repos/${repo}/git/refs`, { ref: `refs/heads/${branch}`, sha: commit.sha })
    } else throw e
  }
  console.log(`  ✓ 已推送到 ${branch}`)

  /* ---------- 7. 开 Pages ---------- */
  try {
    const pages = await api('GET', `${API}/repos/${repo}/pages`)
    if (pages?.source?.branch !== branch) {
      await api('PUT', `${API}/repos/${repo}/pages`, { source: { branch, path: '/' } })
      console.log(`  ✓ Pages 已设置为 ${branch} / root`)
    } else {
      console.log('  ✓ Pages 已是 ' + branch + ' / root')
    }
  } catch (e) {
    if (e.status === 404) {
      await api('POST', `${API}/repos/${repo}/pages`, { source: { branch, path: '/' } })
      console.log('  ✓ Pages 已开启')
    } else {
      console.warn('  ⚠ 自动开启 Pages 失败：' + e.message)
      console.warn('    请手动：仓库 Settings → Pages → Source 选 "Deploy from a branch" → ' + branch + ' / (root) → Save')
    }
  }

  console.log('')
  console.log('✅ 全部完成！等 1～2 分钟后用手机 Safari 打开：')
  console.log(`   https://${owner}.github.io/${name}/`)
  console.log('')
  console.log('   iPhone：Safari 打开 → 底部「分享」→「添加到主屏幕」→ 断网也能用')
}
