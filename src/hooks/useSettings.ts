import { useCallback, useEffect, useMemo, useState } from 'react'
import { onDataReplaced } from '@/lib/storage'

export type FontScale = 'md' | 'lg' | 'xl'
export type DayMode = 'auto' | 'manual'

interface Settings {
  /** 手动模式下的产后天数 */
  day: number
  /** auto：按手术日期自动推算；manual：手动指定 */
  dayMode: DayMode
  /** 剖宫产手术日期 YYYY-MM-DD（术后第 1 天 = 手术当天） */
  surgeryDate: string
  fontScale: FontScale
  /** 照着做模式：面向丈夫/月嫂等执行者，默认开启 */
  cookMode: boolean
  /** 个人忌口（过敏、不吃牛肉等） */
  personalTaboos: string[]
  /** 已记录的不适症状 */
  symptoms: string[]
}

const KEY = 'yuezican.settings.v2'
const DEFAULT: Settings = {
  day: 1,
  dayMode: 'manual',
  surgeryDate: '',
  fontScale: 'md',
  cookMode: true,
  personalTaboos: [],
  symptoms: [],
}

export const FONT_SIZE: Record<FontScale, string> = {
  md: '16px',
  lg: '18px',
  xl: '20px',
}

export const TOTAL_DAYS = 42

function load(): Settings {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return DEFAULT
    const parsed = JSON.parse(raw) as Partial<Settings>
    return { ...DEFAULT, ...parsed }
  } catch {
    return DEFAULT
  }
}

/** 手术日期 → 今天是术后第几天（手术当天记为第 1 天） */
export function dayFromSurgeryDate(surgeryDate: string, now = new Date()): number | null {
  if (!surgeryDate) return null
  const [y, m, d] = surgeryDate.split('-').map(Number)
  if (!y || !m || !d) return null
  const surgery = new Date(y, m - 1, d)
  if (Number.isNaN(surgery.getTime())) return null
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const diff = Math.round((today.getTime() - surgery.getTime()) / 86400000) + 1
  return diff
}

export function useSettings() {
  const [settings, setSettings] = useState<Settings>(DEFAULT)

  useEffect(() => {
    const apply = () => {
      const s = load()
      setSettings(s)
      document.documentElement.style.setProperty('--fs-adjust', FONT_SIZE[s.fontScale])
    }
    apply()
    return onDataReplaced(apply)
  }, [])

  const persist = useCallback((next: Settings) => {
    setSettings(next)
    try {
      localStorage.setItem(KEY, JSON.stringify(next))
    } catch {
      /* 隐私模式下忽略 */
    }
  }, [])

  const update = useCallback(
    (patch: Partial<Settings>) => {
      const next = { ...settings, ...patch }
      if (patch.fontScale) {
        document.documentElement.style.setProperty('--fs-adjust', FONT_SIZE[patch.fontScale])
      }
      persist(next)
    },
    [settings, persist],
  )

  const toggleTaboo = useCallback(
    (name: string) => {
      const has = settings.personalTaboos.includes(name)
      update({
        personalTaboos: has
          ? settings.personalTaboos.filter((t) => t !== name)
          : [...settings.personalTaboos, name],
      })
    },
    [settings.personalTaboos, update],
  )

  /** 当前生效的产后天数：自动模式下按手术日期推算 */
  const currentDay = useMemo(() => {
    if (settings.dayMode === 'auto' && settings.surgeryDate) {
      const d = dayFromSurgeryDate(settings.surgeryDate)
      if (d && d >= 1) return Math.min(d, TOTAL_DAYS)
    }
    return Math.min(Math.max(settings.day, 1), TOTAL_DAYS)
  }, [settings.dayMode, settings.surgeryDate, settings.day])

  /** 自动模式下算出来的真实天数（可能超过 42 天） */
  const autoDay = useMemo(
    () => (settings.surgeryDate ? dayFromSurgeryDate(settings.surgeryDate) : null),
    [settings.surgeryDate],
  )

  const setDay = useCallback(
    (day: number) => {
      update({ day: Math.min(Math.max(day, 1), TOTAL_DAYS), dayMode: 'manual' })
    },
    [update],
  )

  const setSurgeryDate = useCallback(
    (date: string) => {
      const patch: Partial<Settings> = { surgeryDate: date }
      if (date) {
        patch.dayMode = 'auto'
        const d = dayFromSurgeryDate(date)
        if (d && d >= 1) patch.day = Math.min(d, TOTAL_DAYS)
      }
      update(patch)
    },
    [update],
  )

  return { settings, update, toggleTaboo, currentDay, autoDay, setDay, setSurgeryDate }
}

