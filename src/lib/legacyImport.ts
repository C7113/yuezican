import type { FeedRecord, FeedType } from '@/hooks/useFeeding'

/**
 * 旧记录迁移：把"复制来的文字"变成喂奶记录。
 *
 * 支持的写法（每行一条，顺序随意）：
 *   2025-12-20 08:30 奶粉 120
 *   12-20 12:00 母乳 15分钟
 *   12月20日 早8点半 奶粉150ml
 *   12/20 20:00 瓶喂母乳 100
 *   08:30 亲喂 20分钟
 * 没有日期就按今天算；只有"母乳"没写单位时，按"毫升=瓶喂、分钟=亲喂"判断。
 */

export interface LegacyIssue {
  line: string
  reason: string
}

export interface LegacyParseResult {
  records: FeedRecord[]
  issues: LegacyIssue[]
}

const CN_NUM: Record<string, number> = {
  零: 0, 一: 1, 二: 2, 两: 2, 三: 3, 四: 4, 五: 5, 六: 6,
  七: 7, 八: 8, 九: 9, 十: 10, 十一: 11, 十二: 12,
}

const TYPE_KEYWORDS: { type: FeedType; kw: string[] }[] = [
  { type: 'formula', kw: ['奶粉', '配方奶', '配方奶粉', 'formula'] },
  { type: 'bottle', kw: ['瓶喂', '瓶装', '母乳瓶', '冷冻母乳', '解冻母乳', 'bottle'] },
  { type: 'direct', kw: ['亲喂', '直接喂', '亲喂母乳', 'direct'] },
]

const p2 = (n: number) => String(n).padStart(2, '0')

function todayStamp(d = new Date()): string {
  return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`
}

/** 从整行里抠出日期，并返回去掉日期后的剩余文本 */
function takeDate(line: string, now: Date): { date: string; rest: string } | null {
  const full = line.match(/(\d{4})\s*[-/.年]\s*(\d{1,2})\s*[-/.月]\s*(\d{1,2})\s*日?/)
  if (full && full.index !== undefined) {
    const y = Number(full[1])
    const mo = Number(full[2])
    const d = Number(full[3])
    if (mo >= 1 && mo <= 12 && d >= 1 && d <= 31) {
      return {
        date: `${y}-${p2(mo)}-${p2(d)}`,
        rest: (line.slice(0, full.index) + ' ' + line.slice(full.index + full[0].length)).trim(),
      }
    }
  }
  const short = line.match(/(?:^|[^\d])(\d{1,2})\s*[-/.月]\s*(\d{1,2})\s*日?/)
  if (short && short.index !== undefined) {
    const mo = Number(short[1])
    const d = Number(short[2])
    if (mo >= 1 && mo <= 12 && d >= 1 && d <= 31) {
      let year = now.getFullYear()
      const candidate = new Date(year, mo - 1, d)
      const diff = (candidate.getTime() - now.getTime()) / 86400000
      if (diff > 2) year -= 1
      const at = short.index + (short[0].startsWith('^') || /^\D/.test(short[0]) ? 1 : 0)
      return {
        date: `${year}-${p2(mo)}-${p2(d)}`,
        rest: (line.slice(0, at) + ' ' + line.slice(at + short[0].length - (at - short.index))).trim(),
      }
    }
  }
  return null
}

/** 从文本里抠出时间（支持 08:30 / 8点30 / 八点半） */
/** 按"早上/中午/晚上"修正 12 小时制 */
function applyPeriod(hh: number, line: string): number {
  if (/上午|早上|早晨|清晨|凌晨|一早/.test(line)) return hh
  if (/中午/.test(line)) return hh === 12 ? 12 : hh < 11 ? hh + 12 : hh
  if (/下午|傍晚|晚上|夜里|半夜|今晚|明晚/.test(line)) return hh < 12 ? hh + 12 : hh
  return hh
}

function takeTime(line: string): { hh: number; mm: number; rest: string } | null {
  const colon = line.match(/(\d{1,2})\s*[:：]\s*(\d{1,2})/)
  if (colon && colon.index !== undefined) {
    const hh = Number(colon[1])
    const mm = Number(colon[2])
    if (hh <= 23 && mm <= 59) {
      return {
        hh: applyPeriod(hh, line),
        mm,
        rest: (line.slice(0, colon.index) + ' ' + line.slice(colon.index + colon[0].length)).trim(),
      }
    }
  }
  const cn = line.match(/([零一二两三四五六七八九十]{1,3})\s*[点时]\s*(半|[零一二两三四五六七八九十]{1,3}\s*分?)?/)
  if (cn && cn.index !== undefined) {
    const hh = CN_NUM[cn[1]]
    if (typeof hh === 'number') {
      let mm = 0
      if (cn[2]) {
        if (cn[2].includes('半')) mm = 30
        else {
          const v = CN_NUM[cn[2].replace('分', '')]
          if (typeof v === 'number') mm = v
        }
      }
      return {
        hh: applyPeriod(hh, line),
        mm,
        rest: (line.slice(0, cn.index) + ' ' + line.slice(cn.index + cn[0].length)).trim(),
      }
    }
  }
  const digit = line.match(/(\d{1,2})\s*[点时]\s*(半|\d{1,2}\s*分?)?/)
  if (digit && digit.index !== undefined) {
    const hh = Number(digit[1])
    if (hh <= 23) {
      let mm = 0
      if (digit[2]) {
        if (digit[2].includes('半')) mm = 30
        else mm = Number(digit[2].replace(/\D/g, '')) || 0
      }
      return {
        hh: applyPeriod(hh, line),
        mm,
        rest: (line.slice(0, digit.index) + ' ' + line.slice(digit.index + digit[0].length)).trim(),
      }
    }
  }
  return null
}

function detectType(text: string, unit: 'ml' | 'min' | null): FeedType | null {
  for (const t of TYPE_KEYWORDS) {
    if (t.kw.some((k) => text.includes(k))) return t.type
  }
  if (text.includes('母乳')) {
    if (unit === 'min') return 'direct'
    if (unit === 'ml') return 'bottle'
    return 'direct'
  }
  return null
}

function takeAmount(text: string): number | null {
  const nums = [...text.matchAll(/\d+(?:\.\d+)?/g)].map((m) => Number(m[0]))
  if (!nums.length) return null
  return nums[nums.length - 1]
}

/** 解析一段文字。也可以直接粘备份 JSON（会自动识别） */
export function parseLegacyText(text: string, now = new Date()): LegacyParseResult {
  const raw = (text ?? '').trim()
  const records: FeedRecord[] = []
  const issues: LegacyIssue[] = []
  if (!raw) return { records, issues }

  // 备份 JSON？
  if (raw.startsWith('{') || raw.startsWith('[')) {
    try {
      const data = JSON.parse(raw)
      const list: unknown[] = Array.isArray(data) ? data : ((data?.feeding ?? []) as unknown[])
      for (const item of list) {
        const o = (item ?? {}) as Record<string, unknown>
        const t = o.type
        const type: FeedType = t === 'formula' ? 'formula' : t === 'bottle' ? 'bottle' : 'direct'
        const amount = Number(o.amount) || 0
        const time = String(o.time ?? '')
        if (!time || !(amount > 0)) continue
        records.push({
          id: String(o.id ?? `legacy-${records.length}-${time}`),
          time,
          type,
          amount,
          side: (o.side as FeedRecord['side']) ?? undefined,
          note: typeof o.note === 'string' && o.note ? o.note : undefined,
        })
      }
      if (records.length) return { records, issues }
    } catch {
      // 不是 JSON，继续按文本解析
    }
  }

  const lines = raw.split(/\r?\n/)
  for (const lineRaw of lines) {
    const line = lineRaw.trim()
    if (!line || line.startsWith('#')) continue

    const datePart = takeDate(line, now)
    let rest = datePart ? datePart.rest : line
    const date = datePart ? datePart.date : todayStamp(now)

    const timePart = takeTime(rest)
    let hh = 0
    let mm = 0
    if (timePart) {
      hh = timePart.hh
      mm = timePart.mm
      rest = timePart.rest
    }

    const unit: 'ml' | 'min' | null = /分钟|分|min/i.test(rest) ? 'min' : /ml|毫升/i.test(rest) ? 'ml' : null
    const type = detectType(rest, unit)
    const amount = takeAmount(rest)

    if (!type) {
      issues.push({ line, reason: '看不出是母乳还是奶粉' })
      continue
    }
    if (!amount || !(amount > 0)) {
      issues.push({ line, reason: '没读到用量' })
      continue
    }
    if (!timePart) {
      issues.push({ line, reason: '没读到时间，已按现在的时间记' })
    }

    const stamp = `${date}T${p2(hh)}:${p2(mm)}`
    records.push({
      id: `legacy-${stamp}-${type}-${amount}-${records.length}`,
      time: stamp,
      type,
      amount,
      side: type === 'direct' ? 'both' : undefined,
      note: undefined,
    })
  }

  records.sort((a, b) => a.time.localeCompare(b.time))
  return { records, issues }
}

/** 合并导入：同一条（同时间 + 同方式 + 同用量）只留一条 */
export function mergeImported(existing: FeedRecord[], incoming: FeedRecord[]): {
  merged: FeedRecord[]
  added: number
  duplicated: number
} {
  const key = (r: FeedRecord) => `${r.time}|${r.type}|${r.amount}`
  const seen = new Set(existing.map(key))
  const merged = [...existing]
  let added = 0
  let duplicated = 0
  for (const r of incoming) {
    if (seen.has(key(r))) {
      duplicated++
      continue
    }
    seen.add(key(r))
    merged.push(r)
    added++
  }
  merged.sort((a, b) => a.time.localeCompare(b.time))
  return { merged, added, duplicated }
}

/** 示例文本，给用户看格式 */
export const LEGACY_EXAMPLE = [
  '2025-12-20 08:30 奶粉 120',
  '12-20 12:00 母乳 15分钟',
  '12月20日 早8点半 奶粉150ml',
  '12/20 20:00 瓶喂母乳 100',
]
