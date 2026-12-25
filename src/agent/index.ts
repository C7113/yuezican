import type { ChatRequest, ChatResponse, KbEntry, RetrievedEntry, UserContext } from '../types/index.ts'
import { KB_ENTRIES } from '../data/kb.ts'
import { findExact, retrieve, topCitations } from './retrieve.ts'
import { detectUrgent, postprocess } from './guardrails.ts'
import { offlineAnswer } from './offline.ts'
import { AGENT_SYSTEM_PROMPT, renderKnowledge, renderUserContext } from './prompt.ts'
import { createProvider, loadConfig } from './providers/index.ts'
import { relatedRecipes } from './recipes.ts'

export function loadKb(): KbEntry[] {
  return KB_ENTRIES
}

export interface HandleOptions {
  env?: NodeJS.ProcessEnv
  topK?: number
  maxContextChars?: number
}

/**
 * Agent 主入口：检索 → 护栏 → 模型 / 离线引擎 → 返回
 * 无论模型是否可用，护栏（就医红线）始终生效。
 */
export async function handleChat(req: ChatRequest, opts: HandleOptions = {}): Promise<ChatResponse> {
  const env = opts.env ?? process.env
  const cfg = loadConfig(env)
  const topK = opts.topK ?? Number(env.AGENT_TOP_K ?? 8)
  const kb = loadKb()
  const ctx: UserContext | undefined = req.context

  // 1) 检索：确定性直查 + 关键词召回
  const exact = findExact(req.message, kb, ['ingredient', 'symptom', 'taboo'])
  const retrieved = retrieve(req.message, kb, { topK, context: ctx })
  if (exact) {
    const idx = retrieved.findIndex((r) => r.entry.id === exact.id)
    if (idx >= 0) retrieved[idx].score += 50
    else retrieved.unshift({ entry: exact, score: 50, matchedTerms: [exact.title] })
  }

  // 2) 护栏
  const guard = detectUrgent(req.message, retrieved)

  // 3) 生成
  const provider = createProvider(cfg)
  if (!provider) {
    const off = offlineAnswer(retrieved, ctx)
    const answer = guard.urgent ? `【需要立即就医】\n${off.answer}` : off.answer
    return {
      answer,
      citations: topCitations(retrieved),
      urgent: guard.urgent,
      offline: true,
      fallback: off.fallback,
      suggestions: suggestFollowUps(retrieved, ctx),
      relatedRecipes: pickRelated(retrieved),
    }
  }

  const system = AGENT_SYSTEM_PROMPT.replace('{{USER_CONTEXT}}', renderUserContext(ctx)).replace(
    '{{KNOWLEDGE}}',
    renderKnowledge(retrieved),
  )

  const messages = [
    ...(req.history ?? []).slice(-6).map((m) => ({ role: m.role, content: m.content })),
    { role: 'user' as const, content: req.message },
  ]

  try {
    const raw = await provider.complete({ system, messages, temperature: cfg.temperature })
    return {
      answer: postprocess(raw, guard.urgent),
      citations: topCitations(retrieved),
      urgent: guard.urgent,
      offline: false,
      suggestions: suggestFollowUps(retrieved, ctx),
      relatedRecipes: pickRelated(retrieved),
    }
  } catch (err) {
    // 模型不可用时绝不返回空白，退回离线引擎
    const off = offlineAnswer(retrieved, ctx)
    const answer = guard.urgent
      ? `【需要立即就医】\n${off.answer}\n\n（模型服务暂时不可用，以上为知识库直出内容。）`
      : `${off.answer}\n\n（模型服务暂时不可用，以上为知识库直出内容。）`
    return {
      answer,
      citations: topCitations(retrieved),
      urgent: guard.urgent,
      offline: true,
      fallback: off.fallback,
      suggestions: suggestFollowUps(retrieved, ctx),
      relatedRecipes: pickRelated(retrieved),
    }
  }
}

/** 根据命中的知识条目生成追问建议 */
function suggestFollowUps(retrieved: { entry: KbEntry }[], ctx?: UserContext): string[] {
  const out: string[] = []
  for (const r of retrieved.slice(0, 3)) {
    const e = r.entry
    if (e.category === 'ingredient' && e.alternatives?.length) {
      out.push(`${e.title}的替代方案怎么选？`)
    }
    if (e.category === 'symptom') {
      out.push(`${e.title}还能做哪些缓解？`)
    }
  }
  if (ctx?.day && out.length < 3) out.push(`产后第 ${ctx.day} 天今天吃什么比较好？`)
  if (!ctx?.day && out.length < 3) out.push('我现在产后第几天，算什么阶段？')
  return [...new Set(out)].slice(0, 3)
}










/** 取检索条目关联的菜谱，供回答直接指向可执行的食谱 */
function pickRelated(retrieved: RetrievedEntry[], limit = 4) {
  const ids = retrieved.slice(0, 3).map((r) => r.entry.id)
  return relatedRecipes(ids, limit).map((r) => ({ id: r.id, name: r.name, duration: r.duration }))
}
