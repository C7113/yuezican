import type { ChatProvider, CompletionRequest, ProviderConfig } from './index.ts'

/**
 * OpenAI 兼容协议适配器。
 * 覆盖：OpenAI / DeepSeek / 通义千问 / 智谱 / Moonshot / 本地 vLLM、Ollama 等。
 * 只需改 AGENT_API_BASE 与 AGENT_MODEL 即可切换，无需改代码。
 */
export function openaiProvider(cfg: ProviderConfig): ChatProvider {
  return {
    name: `openai-compatible:${cfg.model}`,
    async complete(req: CompletionRequest): Promise<string> {
      const res = await fetch(`${cfg.apiBase}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${cfg.apiKey}`,
        },
        body: JSON.stringify({
          model: cfg.model,
          temperature: req.temperature ?? cfg.temperature,
          max_tokens: req.maxTokens ?? cfg.maxTokens,
          messages: [{ role: 'system', content: req.system }, ...req.messages],
        }),
      })
      if (!res.ok) {
        const body = await res.text().catch(() => '')
        throw new Error(`模型服务返回 ${res.status}: ${body.slice(0, 400)}`)
      }
      const json: any = await res.json()
      const content = json?.choices?.[0]?.message?.content
      if (typeof content !== 'string') throw new Error('模型返回格式异常')
      return content
    },
  }
}

