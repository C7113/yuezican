import { buildBackup, parseBackup, type BackupPayload } from './storage'

/**
 * GitHub Gist 同步 —— 不需要任何服务器。
 *
 * 原理：Gist 就是 GitHub 上的一个私有文件仓库，官方 API 支持跨域调用，
 * 所以纯静态网页（GitHub Pages）也能直接读写它。
 * 只要一个 Personal Access Token（勾选 gist 权限）就能把喂奶记录存到自己的 GitHub 上，
 * 换手机、清理缓存都不用怕丢数据。
 */
export interface GistConfig {
  token: string
  gistId: string
}

const KEY = 'yuezican.gist.v1'
const KEY_TIME = 'yuezican.gist.lastSync'
const API = 'https://api.github.com'
const FILE = 'yuezican.json'

export function loadGistConfig(): GistConfig | null {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return null
    const c = JSON.parse(raw) as Partial<GistConfig>
    if (!c.token || !c.gistId) return null
    return { token: c.token, gistId: c.gistId }
  } catch {
    return null
  }
}

export function saveGistConfig(cfg: GistConfig): void {
  localStorage.setItem(KEY, JSON.stringify(cfg))
}

export function clearGistConfig(): void {
  localStorage.removeItem(KEY)
  localStorage.removeItem(KEY_TIME)
}

export function isSyncConfigured(): boolean {
  return loadGistConfig() !== null
}

/** 上次成功同步的时间（毫秒时间戳），没有则 null */
export function getLastSyncTime(): number | null {
  try {
    const raw = localStorage.getItem(KEY_TIME)
    return raw ? Number(raw) || null : null
  } catch {
    return null
  }
}

function markSynced(): void {
  try {
    localStorage.setItem(KEY_TIME, String(Date.now()))
  } catch {
    /* ignore */
  }
}

async function gh(path: string, token: string, init: RequestInit = {}): Promise<Response> {
  return fetch(`${API}${path}`, {
    ...init,
    headers: {
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      Authorization: `Bearer ${token}`,
      ...(init.headers ?? {}),
    },
  })
}

async function ghError(res: Response): Promise<Error> {
  let detail = ''
  try {
    const j = (await res.json()) as { message?: string }
    detail = j.message ?? ''
  } catch {
    /* ignore */
  }
  const map: Record<number, string> = {
    401: 'Token 无效或已过期',
    403: '没有权限（Token 需要勾选 gist 权限）或请求过于频繁',
    404: '找不到这个 Gist，检查 Gist ID 是否填对',
    422: '内容格式有问题',
  }
  return new Error(map[res.status] ?? `GitHub 返回 ${res.status}${detail ? `：${detail}` : ''}`)
}

/** 新建一个私有 Gist，返回它的 ID */
export async function createGist(token: string, payload?: BackupPayload): Promise<string> {
  const body = JSON.stringify({
    description: '月子餐 · 喂奶记录备份（自动同步）',
    public: false,
    files: { [FILE]: { content: JSON.stringify(payload ?? buildBackup(), null, 2) } },
  })
  const res = await gh('/gists', token, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body,
  })
  if (!res.ok) throw await ghError(res)
  const data = (await res.json()) as { id: string }
  markSynced()
  return data.id
}

/** 读取 Gist 里的备份 */
export async function fetchGist(cfg: GistConfig): Promise<BackupPayload | null> {
  const res = await gh(`/gists/${encodeURIComponent(cfg.gistId)}`, cfg.token)
  if (!res.ok) throw await ghError(res)
  const data = (await res.json()) as { files?: Record<string, { content?: string }> }
  markSynced()
  const content = data.files?.[FILE]?.content
  if (!content) return null
  try {
    return parseBackup(content)
  } catch {
    return null
  }
}

/** 把本机数据写回 Gist */
export async function pushGist(cfg: GistConfig, payload?: BackupPayload): Promise<void> {
  const body = JSON.stringify({
    files: { [FILE]: { content: JSON.stringify(payload ?? buildBackup(), null, 2) } },
  })
  const res = await gh(`/gists/${encodeURIComponent(cfg.gistId)}`, cfg.token, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body,
  })
  if (!res.ok) throw await ghError(res)
  markSynced()
}

/** 只测连通性，不动数据 */
export async function testGist(cfg: GistConfig): Promise<void> {
  const res = await gh(`/gists/${encodeURIComponent(cfg.gistId)}`, cfg.token)
  if (!res.ok) throw await ghError(res)
}

let timer: number | undefined
let pending = false

/** 数据变化后延迟自动上传（去抖），避免每写一条就打一次网络 */
export function schedulePush(delay = 4000): void {
  if (!isSyncConfigured()) return
  pending = true
  if (timer) window.clearTimeout(timer)
  timer = window.setTimeout(() => {
    timer = undefined
    if (!pending) return
    pending = false
    void pushGist(loadGistConfig()!).catch(() => {
      /* 离线时忽略，失败不打扰用户 */
    })
  }, delay)
}