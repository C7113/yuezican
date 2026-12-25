import type { KbEntry, RetrievedEntry, UserContext } from '../types/index.ts'
import { extractKeywords, tokenize } from './tokenize.ts'

/* ---------------- 字段权重 ---------------- */
const W = {
  title: 10,
  alias: 9,
  keyword: 6,
  verdict: 3,
  point: 2,
  risk: 2,
  howTo: 1.5,
  alt: 1.5,
  reference: 0.5,
}

/** 分类加权：安全相关优先召回 */
const CATEGORY_BOOST: Record<string, number> = {
  redline: 8,
  taboo: 4,
  ingredient: 3,
  symptom: 2,
  phase: 1,
  metric: 1,
  technique: 0.5,
  faq: 0.5,
}

export interface RetrieveOptions {
  topK?: number
  context?: UserContext
}

/**
 * 关键词 + 权重打分检索。
 * 不依赖向量库：第一版知识库规模小（数百条），词法召回足够且完全离线可跑。
 */
export function retrieve(query: string, kb: KbEntry[], opts: RetrieveOptions = {}): RetrievedEntry[] {
  const { topK = 8, context } = opts
  const qTokens = new Set(tokenize(query))
  const qKeywords = extractKeywords(query)

  const scored: RetrievedEntry[] = []

  for (const entry of kb) {
    let score = 0
    const matched = new Set<string>()

    // 1) 标题 / 别名 / 关键词：精确子串命中
    const title = entry.title.toLowerCase()
    for (const kw of qKeywords) {
      if (title.includes(kw)) {
        score += W.title
        matched.add(entry.title)
        break
      }
    }
    for (const alias of entry.aliases ?? []) {
      const a = alias.toLowerCase()
      if (qKeywords.some((kw) => a.includes(kw) || kw.includes(a))) {
        score += W.alias
        matched.add(alias)
        break
      }
    }
    for (const kw of entry.keywords ?? []) {
      const k = kw.toLowerCase()
      if (qKeywords.some((q) => k.includes(q) || q.includes(k))) {
        score += W.keyword
        matched.add(kw)
        break
      }
    }

    // 2) 正文字段分词命中
    const bodyText = [
      entry.verdict,
      ...(entry.points ?? []),
      ...(entry.risks ?? []),
      ...(entry.howTo ?? []),
      ...(entry.alternatives ?? []),
      entry.reference ?? '',
    ]
      .join(' ')
      .toLowerCase()
    const bodyTokens = new Set(tokenize(bodyText))
    let bodyHits = 0
    for (const t of qTokens) {
      if (t.length >= 2 && bodyTokens.has(t)) bodyHits++
    }
    score += Math.min(bodyHits, 8) * W.point

    if (score <= 0) continue

    // 3) 分类加权
    score += CATEGORY_BOOST[entry.category] ?? 0

    // 4) 阶段匹配：条目适用当前阶段则加权，不适用则轻微降权但仍保留（安全信息不隐藏）
    if (context?.phase) {
      const phases = entry.phases ?? []
      if (phases.length === 0) {
        score += 1.5 // 通用条目
      } else if (phases.includes(context.phase)) {
        score += 5
      } else {
        score -= 1.5
      }
    }

    // 5) 条件匹配（用户症状 / 慢病）
    const condText = [...(entry.conditions ?? []), ...(entry.keywords ?? [])].join(' ').toLowerCase()
    if (condText) {
      const userConds = [...(context?.symptoms ?? []), ...(context?.conditions ?? [])]
      if (userConds.some((c) => condText.includes(c.toLowerCase()))) score += 4
    }

    // 6) 个人忌口命中
    const personal = (context?.personalTaboos ?? []).map((s) => s.toLowerCase())
    if (personal.some((p) => bodyText.includes(p) || title.includes(p))) score += 5

    scored.push({ entry, score, matchedTerms: [...matched] })
  }

  scored.sort((a, b) => b.score - a.score)

  // 强匹配 = 标题/别名/关键词命中；仅正文命中属于弱匹配。
  // 有强匹配时只保留强匹配，避免"火星上有几种矿物"这类问题被正文里的
  // 单字命中（如"有"）拽出一条不相干的条目。
  const strong = scored.filter((s) => s.matchedTerms.length > 0)
  const result = strong.length ? strong : scored.filter((s) => s.score >= WEAK_FLOOR)
  return result.slice(0, topK)
}

/** 弱匹配的最低分：低于此分视为未命中知识库 */
const WEAK_FLOOR = 20

/**
 * 精确食材/症状直查：用户问"香蕉能不能吃"这类问题时，
 * 先尝试确定性地命中单条知识，避免依赖大模型的召回。
 */
export function findExact(
  query: string,
  kb: KbEntry[],
  categories: KbEntry['category'][] = ['ingredient'],
): KbEntry | null {
  const q = query.toLowerCase()
  const candidates = kb.filter((e) => categories.includes(e.category))
  for (const e of candidates) {
    if (q.includes(e.title.toLowerCase())) return e
    for (const a of e.aliases ?? []) {
      if (a.length >= 2 && q.includes(a.toLowerCase())) return e
    }
  }
  return null
}




/**
 * 只保留与首条相关度足够高的引用，避免把弱相关条目当成依据。
 * 模型路径与离线路径共用同一套标准，保证引用一致。
 */
export function topCitations(retrieved: RetrievedEntry[], limit = 4): string[] {
  if (!retrieved.length) return []
  const top = retrieved[0].score
  const threshold = Math.max(top * 0.45, 8)
  return retrieved
    .filter((r) => r.score >= threshold)
    .slice(0, limit)
    .map((r) => r.entry.id)
}

