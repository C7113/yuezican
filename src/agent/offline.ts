import type { KbEntry, RetrievedEntry, UserContext } from '../types/index.ts'
import { FALLBACK_ANSWER } from './guardrails.ts'
import { topCitations } from './retrieve.ts'

/**
 * 离线规则引擎：没有配置 API Key 时的兜底。
 * 它不"聊天"，只做确定性的知识条目拼装 + 引用。
 * 好处：没有 key 也能验证整条链路，且永远不产生幻觉。
 */
export function offlineAnswer(
  retrieved: RetrievedEntry[],
  ctx?: UserContext,
): { answer: string; citations: string[]; fallback: boolean } {
  if (!retrieved.length) {
    return { answer: FALLBACK_ANSWER, citations: [], fallback: true }
  }

  const top = retrieved[0]
  const e: KbEntry = top.entry
  const citations = topCitations(retrieved, 3)
  const cited = retrieved.filter((r) => citations.includes(r.entry.id))

  const lines: string[] = []
  lines.push(`**${e.title}：${e.verdict || '见下方要点'}**`)
  lines.push('')

  if (e.phases?.length) {
    const day = ctx?.day ? `（你现在是产后第 ${ctx.day} 天）` : ''
    lines.push(`适用范围：${e.phases.join(' / ')}${day}`)
    lines.push('')
  }
  if (e.points?.length) {
    lines.push('要点：')
    e.points.forEach((p) => lines.push(`- ${p}`))
    lines.push('')
  }
  if (e.howTo?.length) {
    lines.push('建议做法：')
    e.howTo.forEach((p) => lines.push(`- ${p}`))
    lines.push('')
  }
  if (e.risks?.length) {
    lines.push('注意：')
    e.risks.forEach((p) => lines.push(`- ${p}`))
    lines.push('')
  }
  if (e.alternatives?.length) {
    lines.push(`替代方案：${e.alternatives.join('、')}`)
    lines.push('')
  }
  lines.push(`【依据：${cited.map((r) => `${r.entry.id} ${r.entry.title}`).join(' / ')}】`)
  lines.push('')
  lines.push('（当前为离线知识库模式，只引用条目原文。配置模型 API Key 后可获得更自然的追问与个性化建议。）')

  return { answer: lines.join('\n'), citations, fallback: false }
}
