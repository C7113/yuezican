/**
 * 本地 API 开发服务器（npm run api:dev）
 * 与 api/chat.ts 共用同一套 handler 逻辑，保证"本地能跑 = 线上能跑"。
 */
import 'dotenv/config'
import http from 'node:http'
import { handleChat } from '../src/agent/index.ts'
import type { ChatRequest } from '../src/types/index.ts'

const PORT = Number(process.env.API_PORT ?? 8787)

const server = http.createServer(async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type')
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS')

  if (req.method === 'OPTIONS') {
    res.writeHead(204)
    return res.end()
  }

  if (req.method === 'GET' && req.url === '/api/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' })
    return res.end(
      JSON.stringify({
        ok: true,
        modelConfigured: Boolean(process.env.AGENT_API_KEY || process.env.ANTHROPIC_API_KEY),
        provider: process.env.AGENT_PROVIDER || 'openai',
        model: process.env.AGENT_MODEL || '(default)',
      }),
    )
  }

  if (req.method === 'POST' && req.url === '/api/chat') {
    let raw = ''
    req.on('data', (c) => {
      raw += c
      if (raw.length > 1_000_000) req.destroy()
    })
    req.on('end', async () => {
      try {
        const body = JSON.parse(raw || '{}') as ChatRequest
        const message = String(body.message ?? '').trim()
        if (!message) {
          res.writeHead(400, { 'Content-Type': 'application/json' })
          return res.end(JSON.stringify({ error: 'message 不能为空' }))
        }
        const result = await handleChat({ message, context: body.context, history: body.history })
        res.writeHead(200, { 'Content-Type': 'application/json' })
        return res.end(JSON.stringify(result))
      } catch (err) {
        res.writeHead(500, { 'Content-Type': 'application/json' })
        return res.end(
          JSON.stringify({ error: '服务异常', detail: err instanceof Error ? err.message : String(err) }),
        )
      }
    })
    return
  }

  res.writeHead(404, { 'Content-Type': 'application/json' })
  res.end(JSON.stringify({ error: 'Not Found' }))
})

server.listen(PORT, () => {
  const configured = Boolean(process.env.AGENT_API_KEY || process.env.ANTHROPIC_API_KEY)
  console.log(`[api] http://127.0.0.1:${PORT}/api/chat`)
  console.log(
    `[api] 模型服务：${configured ? `已配置 (${process.env.AGENT_PROVIDER || 'openai'})` : '未配置 → 使用离线知识库模式'}`,
  )
})

