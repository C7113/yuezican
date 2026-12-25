import { useCallback, useEffect, useMemo, useState } from 'react'
import { schedulePush } from '@/lib/gistSync'
import { onDataReplaced } from '@/lib/storage'

/** 喂养方式：亲喂（直接哺乳）/ 瓶喂母乳（冷冻或瓶装）/ 奶粉 */
export type FeedType = 'direct' | 'bottle' | 'formula'
/** 亲喂侧别 */
export type FeedSide = 'left' | 'right' | 'both'

export interface FeedRecord {
  id: string
  /** 本地时间，格式 YYYY-MM-DDTHH:mm */
  time: string
  type: FeedType
  /** direct=亲喂分钟数；bottle/formula=毫升 */
  amount: number
  /** 仅亲喂：左 / 右 / 双侧 */
  side?: FeedSide
  note?: string
}

export interface FeedMeta {
  label: string
  unit: string
  tone: 'rose' | 'amber' | 'sage'
  step: number
  presets: number[]
  hint: string
}

export const FEED_META: Record<FeedType, FeedMeta> = {
  direct: {
    label: '亲喂',
    unit: '分钟',
    tone: 'rose',
    step: 1,
    presets: [5, 10, 15, 20, 25, 30],
    hint: '直接哺乳，记录时长',
  },
  bottle: {
    label: '瓶喂母乳',
    unit: 'ml',
    tone: 'amber',
    step: 10,
    presets: [60, 80, 100, 120, 150, 180],
    hint: '瓶装或冷冻母乳，记录奶量',
  },
  formula: {
    label: '奶粉',
    unit: 'ml',
    tone: 'sage',
    step: 10,
    presets: [60, 80, 100, 120, 150, 180],
    hint: '冲好的奶粉量',
  },
}

const KEY = 'yuezican.feeding.v1'

export function nowLocal(d: Date = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`
}

export function todayStr(d: Date = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

/** 在基准时间上增减分钟 */
export function shiftTime(base: string, minutes: number): string {
  const d = new Date(base.length === 16 ? base : base.replace(' ', 'T'))
  if (Number.isNaN(d.getTime())) return base
  d.setMinutes(d.getMinutes() + minutes)
  return nowLocal(d)
}

export function minutesBetween(a: string, b: string): number {
  return Math.round((new Date(b).getTime() - new Date(a).getTime()) / 60000)
}

/** 把分钟数说成人话：1小时20分 / 45分钟 */
export function humanMinutes(min: number): string {
  const m = Math.abs(Math.round(min))
  if (m < 60) return `${m} 分钟`
  const h = Math.floor(m / 60)
  const rest = m % 60
  return rest ? `${h} 小时 ${rest} 分` : `${h} 小时`
}

/** 紧凑版时长：2时50分 / 45分（空间小的地方用） */
export function humanCompact(min: number): string {
  const m = Math.abs(Math.round(min))
  if (m < 60) return m + '分'
  const h = Math.floor(m / 60)
  const rest = m % 60
  return h + '时' + (rest ? rest + '分' : '')
}

export function formatClock(time: string): string {
  return time.length >= 16 ? time.slice(11, 16) : time
}

/** 兼容旧数据：老的 'breast' 归一化为 'direct' */
function normalize(raw: unknown): FeedRecord[] {
  if (!Array.isArray(raw)) return []
  return raw
    .map((r) => {
      const o = (r ?? {}) as Record<string, unknown>
      const t = o.type
      const type: FeedType = t === 'formula' ? 'formula' : t === 'bottle' ? 'bottle' : 'direct'
      return {
        id: String(o.id ?? ''),
        time: String(o.time ?? ''),
        type,
        amount: Number(o.amount) || 0,
        side: (o.side as FeedSide | undefined) ?? undefined,
        note: typeof o.note === 'string' && o.note ? o.note : undefined,
      }
    })
    .filter((r) => r.id && r.time && r.amount > 0)
}

export interface FeedStats {
  count: number
  directCount: number
  bottleCount: number
  formulaCount: number
  directMinutes: number
  bottleMl: number
  formulaMl: number
  /** 今日总奶量（瓶喂母乳 + 奶粉，ml） */
  totalMl: number
  /** 平均间隔（分钟） */
  avgGap: number
  /** 距上次喂奶多少分钟 */
  sinceLast: number | null
  /** 今天的记录（按时间倒序，带与上一条的间隔） */
  today: (FeedRecord & { gap: number | null })[]
}

export function useFeeding() {
  const [records, setRecords] = useState<FeedRecord[]>([])
  // 每 30 秒刷新一次"距上次喂奶"，让计时看起来是活的
  const [tick, setTick] = useState(0)

  useEffect(() => {
    const load = () => {
      try {
        const raw = localStorage.getItem(KEY)
        setRecords(raw ? normalize(JSON.parse(raw)) : [])
      } catch {
        setRecords([])
      }
    }
    load()
    const off = onDataReplaced(load)
    const t = setInterval(() => setTick((n) => n + 1), 30000)
    return () => {
      clearInterval(t)
      off()
    }
  }, [])

  const persist = useCallback((next: FeedRecord[]) => {
    setRecords(next)
    try {
      localStorage.setItem(KEY, JSON.stringify(next))
    } catch {
      /* 隐私模式忽略 */
    }
    schedulePush()
  }, [])

  const add = useCallback(
    (rec: Omit<FeedRecord, 'id'>) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
      const next = [...records, { ...rec, id }].sort((a, b) => a.time.localeCompare(b.time))
      persist(next)
      return id
    },
    [records, persist],
  )

  const update = useCallback(
    (id: string, patch: Partial<Omit<FeedRecord, 'id'>>) => {
      const next = records
        .map((r) => (r.id === id ? { ...r, ...patch } : r))
        .sort((a, b) => a.time.localeCompare(b.time))
      persist(next)
    },
    [records, persist],
  )

  const remove = useCallback(
    (id: string) => {
      persist(records.filter((r) => r.id !== id))
    },
    [records, persist],
  )

  /** 某种方式上一次用的量（按时间倒序找最近一条），用于预填默认值 */
  const lastOf = useCallback(
    (type: FeedType) => {
      const same = records.filter((r) => r.type === type).sort((a, b) => b.time.localeCompare(a.time))
      return same.length ? same[0] : null
    },
    [records],
  )

  const stats: FeedStats = useMemo(() => {
    void tick
    const t = todayStr()
    const todayAsc = records.filter((r) => r.time.startsWith(t)).sort((a, b) => a.time.localeCompare(b.time))
    const gaps: number[] = []
    for (let i = 1; i < todayAsc.length; i++) gaps.push(minutesBetween(todayAsc[i - 1].time, todayAsc[i].time))
    const last = todayAsc[todayAsc.length - 1]
    const bottleMl = todayAsc.filter((r) => r.type === 'bottle').reduce((s, r) => s + (r.amount || 0), 0)
    const formulaMl = todayAsc.filter((r) => r.type === 'formula').reduce((s, r) => s + (r.amount || 0), 0)
    return {
      count: todayAsc.length,
      directCount: todayAsc.filter((r) => r.type === 'direct').length,
      bottleCount: todayAsc.filter((r) => r.type === 'bottle').length,
      formulaCount: todayAsc.filter((r) => r.type === 'formula').length,
      directMinutes: todayAsc.filter((r) => r.type === 'direct').reduce((s, r) => s + (r.amount || 0), 0),
      bottleMl,
      formulaMl,
      totalMl: bottleMl + formulaMl,
      avgGap: gaps.length ? Math.round(gaps.reduce((a, b) => a + b, 0) / gaps.length) : 0,
      sinceLast: last ? minutesBetween(last.time, nowLocal()) : null,
      today: [...todayAsc].reverse().map((r, idx, arr) => {
        // 倒序数组里，间隔 = 与时间上上一条的差
        const prev = arr[idx + 1]
        return { ...r, gap: prev ? minutesBetween(prev.time, r.time) : null }
      }),
    }
  }, [records, tick])

  return { records, stats, add, update, remove, lastOf }
}
