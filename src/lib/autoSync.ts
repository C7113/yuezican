import { buildBackup, mergeFeedings, mergeFeedingIntoLocal } from './storage'
import { fetchGist, loadGistConfig } from './gistSync'

/**
 * 打开 App 时静默从 GitHub Gist 拉一次，换手机 / 清缓存后自动恢复。
 * 没配置同步、或网络不通时静默跳过，不打扰用户。
 */
export async function pullFromCloud(): Promise<number | null> {
  const cfg = loadGistConfig()
  if (!cfg) return null
  try {
    const remote = await fetchGist(cfg)
    if (!remote) return null
    const local = buildBackup()
    const merged = mergeFeedings(local.feeding, remote.feeding)
    if (merged.length !== local.feeding.length) {
      mergeFeedingIntoLocal(merged)
    }
    return merged.length
  } catch {
    return null
  }
}
