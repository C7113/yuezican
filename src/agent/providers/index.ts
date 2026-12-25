import { openaiProvider } from './openai.ts'
import { anthropicProvider } from './anthropic.ts'

export interface CompletionMessage {
  role: 'system' | 'user' | 'assistant'
  content: string
}

export interface CompletionRequest {
  system: string
  messages: CompletionMessage[]
  temperature?: number
  maxTokens?: number
}

/** 模型服务适配器：任何兼容此接口的服务都能接入 */
export interface ChatProvider {
  name: string
  complete(req: CompletionRequest): Promise<string>
}

/** 浏览器里没有 process，做降级处理 */
function getProcessEnv(): NodeJS.ProcessEnv {
  return typeof process !== 'undefined' && process.env ? process.env : {}
}

export interface ProviderConfig {
  provider: string
  apiBase: string
  apiKey: string
  model: string
  temperature: number
  maxTokens: number
}

/** 读取服务端环境变量（绝不下发到前端） */
export function loadConfig(env: NodeJS.ProcessEnv = getProcessEnv()): ProviderConfig {
  const provider = (env.AGENT_PROVIDER || 'openai').toLowerCase()
  const defaults: Record<string, { base: string; model: string }> = {
    openai: { base: 'https://api.openai.com/v1', model: 'gpt-4o-mini' },
    deepseek: { base: 'https://api.deepseek.com/v1', model: 'deepseek-chat' },
    qwen: { base: 'https://dashscope.aliyuncs.com/compatible-mode/v1', model: 'qwen-plus' },
    zhipu: { base: 'https://open.bigmodel.cn/api/paas/v4', model: 'glm-4-flash' },
    moonshot: { base: 'https://api.moonshot.cn/v1', model: 'moonshot-v1-8k' },
    anthropic: { base: 'https://api.anthropic.com/v1', model: 'claude-3-5-sonnet-latest' },
    custom: { base: '', model: '' },
  }
  const d = defaults[provider] ?? defaults.openai
  return {
    provider,
    apiBase: (env.AGENT_API_BASE || d.base).replace(/\/+$/, ''),
    apiKey: env.AGENT_API_KEY || env.ANTHROPIC_API_KEY || '',
    model: env.AGENT_MODEL || d.model,
    temperature: Number(env.AGENT_TEMPERATURE ?? 0.2),
    maxTokens: Number(env.AGENT_MAX_TOKENS ?? 1200),
  }
}

/** 没有配置 key 时返回 null，调用方自动切到离线引擎 */
export function createProvider(cfg: ProviderConfig): ChatProvider | null {
  if (!cfg.apiKey) return null
  if (cfg.provider === 'anthropic') return anthropicProvider(cfg)
  return openaiProvider(cfg)
}


