import type { ChatMessage, ChatRequest, ChatResponse, UserContext } from '@/types'

/**
 * 调用问答接口。
 * 优先级：
 *  1) 服务端 /api/chat（有模型时更自然）
 *  2) 服务端不可用（纯静态部署 / 单文件离线版）→ 直接在前端跑离线知识库引擎
 * 这样即使没有任何后端，问答功能也不会挂。
 */
export async function askAgent(
  message: string,
  context?: UserContext,
  history?: ChatMessage[],
): Promise<ChatResponse> {
  const payload: ChatRequest = { message, context, history }
  try {
    const res = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
    if (res.ok) {
      return (await res.json()) as ChatResponse
    }
  } catch {
    /* 服务端不可用，走本地引擎 */
  }
  return localAgent(message, context, history)
}

/** 浏览器内运行离线知识库引擎（无模型，纯知识库直出） */
async function localAgent(
  message: string,
  context?: UserContext,
  history?: ChatMessage[],
): Promise<ChatResponse> {
  const { handleChat } = await import('@/agent/index.ts')
  return handleChat({ message, context, history }, { env: {} })
}

export async function agentHealth(): Promise<{
  ok: boolean
  modelConfigured: boolean
  provider: string
}> {
  try {
    const res = await fetch('/api/health')
    if (res.ok) return await res.json()
  } catch {
    /* 忽略 */
  }
  return { ok: false, modelConfigured: false, provider: '本地知识库' }
}
