import { applyBackup, buildBackup, mergeFeedings } from './storage'
import { createGist, fetchGist, pushGist, saveGistConfig } from './gistSync'
import { publicSiteUrl } from './site'

/**
 * 「扫码一键配置」——手机上完全不用手敲 40 位 Token。
 *
 * 电脑上配好同步后，App 会生成一条带凭据的链接：
 *   https://<站点>/?setup=<token>&gist=<gistId>
 * 手机扫这个二维码打开链接 → 自动写入配置 → 立刻和 GitHub 上的记录合并 → 开始自动同步。
 * 参数用完立刻从地址栏清掉，不留痕迹。
 */

export interface SetupInfo {
  token: string
  gistId?: string
}

const QUERY_TOKEN = 'setup'
const QUERY_GIST = 'gist'

/** 从当前网址里读出配置参数（没有就返回 null） */
export function readSetupFromUrl(): SetupInfo | null {
  try {
    const q = new URLSearchParams(window.location.search)
    const token = (q.get(QUERY_TOKEN) ?? '').trim()
    if (!token) return null
    const gistId = (q.get(QUERY_GIST) ?? '').trim() || undefined
    return { token, gistId }
  } catch {
    return null
  }
}

/** 把地址栏里的凭据抹掉（只保留原路径和路由 hash） */
export function clearSetupFromUrl(): void {
  try {
    const u = new URL(window.location.href)
    u.searchParams.delete(QUERY_TOKEN)
    u.searchParams.delete(QUERY_GIST)
    window.history.replaceState({}, '', u.pathname + u.search + u.hash)
  } catch {
    /* ignore */
  }
}

/** 生成给手机扫的配置链接（本地开发时用线上地址，手机才打得开） */
export function buildSetupUrl(token: string, gistId?: string): string {
  const u = new URL(publicSiteUrl())
  u.searchParams.set(QUERY_TOKEN, token.trim())
  if (gistId) u.searchParams.set(QUERY_GIST, gistId.trim())
  return u.toString()
}

/**
 * 应用配置：校验 token → 确保有 Gist → 把本机和云端的记录合并 → 写回配置并上传。
 * 合并而不是覆盖，避免新手机第一次连上时把云端已有记录冲掉。
 */
export async function applySetup(info: SetupInfo): Promise<{ ok: boolean; message: string }> {
  const token = info.token.trim()
  if (!token) return { ok: false, message: '链接里没有 Token' }

  try {
    let gistId = info.gistId
    if (!gistId) {
      gistId = await createGist(token)
    }

    const cfg = { token, gistId }
    const remote = await fetchGist(cfg).catch(() => null)
    const local = buildBackup()
    const merged = mergeFeedings(local.feeding, remote?.feeding ?? [])

    saveGistConfig(cfg)
    if (merged.length !== local.feeding.length) {
      applyBackup({ ...local, feeding: merged })
    }
    await pushGist(cfg, { ...local, feeding: merged })
    return {
      ok: true,
      message: merged.length
        ? `同步已开启，已恢复 ${merged.length} 条喂奶记录`
        : '同步已开启，之后的记录会自动备份',
    }
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : '配置失败' }
  }
}
/**
 * 解析一段"复制来的文字"，看能不能变成配置信息。
 * 支持三种写法：
 *   1) 完整链接：https://…/?setup=ghp_xxx&gist=yyy
 *   2) 两行文字：ghp_xxx  \n  yyy（token + Gist ID）
 *   3) 单独一串：ghp_xxx（只有 token，会新建一个 Gist）
 */
export function parseSetupText(text: string): SetupInfo | null {
  const raw = (text ?? '').trim()
  if (!raw) return null

  // 1) 完整链接
  if (raw.includes('setup=')) {
    try {
      const u = new URL(raw)
      const token = (u.searchParams.get('setup') ?? '').trim()
      const gistId = (u.searchParams.get('gist') ?? '').trim()
      if (token) return { token, gistId: gistId || undefined }
    } catch {
      /* 不是标准链接就按文本处理 */
    }
  }

  // 2) token + Gist ID（空格 / 换行分隔）
  const parts = raw.split(/[\s,，]+/).filter(Boolean)
  const token = parts.find((p) => /^gh[pousr]_[A-Za-z0-9_]+$/.test(p))
  if (!token) return null
  const gistId = parts.find((p) => p !== token && /^[0-9a-f]{16,64}$/i.test(p))
  return { token, gistId }
}