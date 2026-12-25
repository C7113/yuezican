/**
 * Vercel / 通用 Node Serverless 入口
 * 部署到 Vercel 后自动可用：POST /api/chat
 * 本地开发请运行 `npm run api:dev`（默认 8787 端口，Vite 已配置代理）。
 */
import { handleChat } from '../src/agent/index.ts'
import type { ChatRequest } from '../src/types/index.ts'

export default async function handler(req: any, res: any) {
  if (req.method === 'GET') {
    return res.status(200).json({
      ok: true,
      service: 'yuezican-agent',
      // 只暴露"是否已配置模型"，绝不暴露 Key
      modelConfigured: Boolean(process.env.AGENT_API_KEY || process.env.ANTHROPIC_API_KEY),
      provider: process.env.AGENT_PROVIDER || 'openai',
    })
  }

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'GET, POST')
    return res.status(405).json({ error: 'Method Not Allowed' })
  }

  try {
    const body = (req.body ?? {}) as ChatRequest
    const message = String(body.message ?? '').trim()
    if (!message) return res.status(400).json({ error: 'message 不能为空' })
    if (message.length > 500) return res.status(400).json({ error: '问题过长，请精简到 500 字以内' })

    const result = await handleChat({
      message,
      context: body.context,
      history: body.history,
    })

    return res.status(200).json(result)
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    return res.status(500).json({ error: '服务异常', detail: message })
  }
}

