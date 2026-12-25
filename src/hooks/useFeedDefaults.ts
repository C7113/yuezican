import { useCallback, useEffect, useState } from 'react'
import type { FeedType } from './useFeeding'

/** 喂奶默认值：点"记一次"时面板里预填的用量 */
export interface FeedDefaults {
  /** 亲喂默认时长（分钟） */
  direct: number
  /** 瓶喂母乳默认奶量（ml） */
  bottle: number
  /** 奶粉默认奶量（ml） */
  formula: number
  /** 用"上一次实际用量"覆盖默认值 */
  useLast: boolean
}

export const FEED_DEFAULTS_KEY = 'yuezican.feeddefaults.v1'

export const DEFAULT_FEED_AMOUNTS: Record<FeedType, number> = {
  direct: 15,
  bottle: 120,
  formula: 120,
}

const DEFAULT: FeedDefaults = {
  direct: 15,
  bottle: 120,
  formula: 120,
  useLast: true,
}

export function loadFeedDefaults(): FeedDefaults {
  try {
    const raw = localStorage.getItem(FEED_DEFAULTS_KEY)
    if (!raw) return DEFAULT
    return { ...DEFAULT, ...(JSON.parse(raw) as Partial<FeedDefaults>) }
  } catch {
    return DEFAULT
  }
}

export function saveFeedDefaults(d: FeedDefaults): void {
  try {
    localStorage.setItem(FEED_DEFAULTS_KEY, JSON.stringify(d))
  } catch {
    /* 隐私模式忽略 */
  }
}

export function useFeedDefaults() {
  const [defaults, setDefaults] = useState<FeedDefaults>(DEFAULT)

  useEffect(() => {
    setDefaults(loadFeedDefaults())
  }, [])

  const update = useCallback((patch: Partial<FeedDefaults>) => {
    setDefaults((prev) => {
      const next = { ...prev, ...patch }
      saveFeedDefaults(next)
      return next
    })
  }, [])

  return { defaults, update }
}
