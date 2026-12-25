import type { ChatProvider, CompletionRequest, ProviderConfig } from './index.ts'

/** Anthropic 原生协议适配器（可选） */
export function anthropicProvider(cfg: ProviderConfig): ChatProvider {
  return {
    name: `anthropic:${cfg.model}`,
    async complete(req: CompletionRequest): Promise<string> {
      const system = req.system
      const messages = req.messages.map((m) => ({ role: m.role, content: m.content }))
      const res = await fetch(`${cfg.apiBase}/messages`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': cfg.apiKey,
          'anthropic-version': '2023-06-01',
        },
        body: JSON.stringify({
          model: cfg.model,
          system,
          max_tokens: req.maxTokens ?? cfg.maxTokens,
          temperature: req.temperature ?? cfg.temperature,
          messages,
        }),
      })
      if (!res.ok) {
        const body = await res.text().catch(() => '')
        throw new Error(`模型服务返回 ${res.status}: ${body.slice(0, 400)}`)
      }
      const json: any = await res.json()
      const text = (json?.content ?? [])
        .filter((c: any) => c.type === 'text')
        .map((c: any) => c.text)
        .join('')
      if (!text) throw new Error('模型返回格式异常')
      return text
    },
  }
}

