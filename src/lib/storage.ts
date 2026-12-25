import type { FeedRecord } from '@/hooks/useFeeding'

/**
 * 本地备份 / 恢复 / 跨设备迁移。
 * 不依赖任何服务器：导出一个 JSON 文件即可，用户自己保存到手机"文件"或发到微信。
 */
export const BACKUP_VERSION = 1

export interface BackupPayload {
  app: 'yuezican'
  version: number
  exportedAt: string
  feeding: FeedRecord[]
  settings: unknown
  journal: unknown
  feedDefaults: unknown
  shoppingChecked: unknown
}

const KEYS = {
  feeding: 'yuezican.feeding.v1',
  settings: 'yuezican.settings.v2',
  journal: 'yuezican.journal.v1',
  feedDefaults: 'yuezican.feeddefaults.v1',
  shopping: 'yuezican.shopping.checked.v1',
} as const

function read(key: string): unknown {
  try {
    const raw = localStorage.getItem(key)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

export function buildBackup(): BackupPayload {
  return {
    app: 'yuezican',
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    feeding: (read(KEYS.feeding) as FeedRecord[]) ?? [],
    settings: read(KEYS.settings),
    journal: read(KEYS.journal),
    feedDefaults: read(KEYS.feedDefaults),
    shoppingChecked: read(KEYS.shopping),
  }
}

export function serializeBackup(payload: BackupPayload): string {
  return JSON.stringify(payload, null, 2)
}

export function parseBackup(text: string): BackupPayload {
  const data = JSON.parse(text) as Partial<BackupPayload>
  if (!data || typeof data !== 'object') throw new Error('备份文件格式不对')
  if (!Array.isArray(data.feeding)) throw new Error('备份文件里没有喂奶记录')
  return {
    app: 'yuezican',
    version: Number(data.version) || BACKUP_VERSION,
    exportedAt: data.exportedAt || new Date().toISOString(),
    feeding: data.feeding,
    settings: data.settings ?? null,
    journal: data.journal ?? null,
    feedDefaults: data.feedDefaults ?? null,
    shoppingChecked: data.shoppingChecked ?? null,
  }
}

/** 合并两份记录：按 id 去重，同 id 以本地为准 */
export function mergeFeedings(local: FeedRecord[], remote: FeedRecord[]): FeedRecord[] {
  const map = new Map<string, FeedRecord>()
  for (const r of remote) map.set(r.id, r)
  for (const r of local) map.set(r.id, r)
  return [...map.values()].sort((a, b) => a.time.localeCompare(b.time))
}

/** 写入备份到本机，并通知各页面刷新 */
export function applyBackup(payload: BackupPayload): { ok: boolean; message: string } {
  try {
    if (payload.feeding?.length) {
      localStorage.setItem(KEYS.feeding, JSON.stringify(payload.feeding))
    }
    if (payload.settings) localStorage.setItem(KEYS.settings, JSON.stringify(payload.settings))
    if (payload.journal) localStorage.setItem(KEYS.journal, JSON.stringify(payload.journal))
    if (payload.feedDefaults) localStorage.setItem(KEYS.feedDefaults, JSON.stringify(payload.feedDefaults))
    if (payload.shoppingChecked) {
      localStorage.setItem(KEYS.shopping, JSON.stringify(payload.shoppingChecked))
    }
    notifyDataReplaced()
    return { ok: true, message: '已恢复到本机' }
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : '恢复失败' }
  }
}

/** 直接写入喂奶记录（批量导入旧记录用） */
export function writeFeedings(records: FeedRecord[]): void {
  try {
    localStorage.setItem(KEYS.feeding, JSON.stringify(records))
    notifyDataReplaced()
  } catch {
    /* ignore */
  }
}

/** 读取本机喂奶记录 */
export function readFeedings(): FeedRecord[] {
  return (read(KEYS.feeding) as FeedRecord[]) ?? []
}

/** 只把喂奶记录合并进本机（同步时用，保留本机的个性化设置） */
export function mergeFeedingIntoLocal(records: FeedRecord[]): void {
  try {
    localStorage.setItem(KEYS.feeding, JSON.stringify(records))
    notifyDataReplaced()
  } catch {
    /* ignore */
  }
}

export function notifyDataReplaced(): void {
  window.dispatchEvent(new CustomEvent('yuezican:data-replaced'))
}

export function onDataReplaced(cb: () => void): () => void {
  const handler = () => cb()
  window.addEventListener('yuezican:data-replaced', handler)
  return () => window.removeEventListener('yuezican:data-replaced', handler)
}

function fileName(): string {
  const d = new Date()
  const p = (n: number) => String(n).padStart(2, '0')
  return `月子餐备份-${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}.json`
}

/** 直接下载备份文件（电脑端最方便） */
export function downloadBackup(payload: BackupPayload = buildBackup()): void {
  const blob = new Blob([serializeBackup(payload)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = fileName()
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/**
 * iPhone 上更省事：用系统分享面板存到"文件"或发到微信文件传输助手。
 * 不支持时退回下载。
 */
export async function shareBackup(payload: BackupPayload = buildBackup()): Promise<'shared' | 'downloaded' | 'failed'> {
  const text = serializeBackup(payload)
  try {
    const file = new File([text], fileName(), { type: 'application/json' })
    const nav = navigator as Navigator & {
      canShare?: (d: ShareData) => boolean
      share?: (d: ShareData) => Promise<void>
    }
    if (nav.share && nav.canShare?.({ files: [file] })) {
      await nav.share({ files: [file], title: '月子餐数据备份' })
      return 'shared'
    }
  } catch {
    /* 用户取消或不支持 */
  }
  try {
    downloadBackup(payload)
    return 'downloaded'
  } catch {
    return 'failed'
  }
}

/** 读取用户选择的备份文件 */
export function readBackupFile(file: File): Promise<BackupPayload> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      try {
        resolve(parseBackup(String(reader.result ?? '')))
      } catch (e) {
        reject(e instanceof Error ? e : new Error('读不出这个文件'))
      }
    }
    reader.onerror = () => reject(new Error('读不出这个文件'))
    reader.readAsText(file)
  })
}
