import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { askAgent } from '@/lib/api'
import { useSettings } from '@/hooks/useSettings'
import { phaseOfDay } from '@/data/phases'
import type { ChatMessage } from '@/types'
import Icon from '@/components/Icon'

const QUICK = ['香蕉能不能吃？', '今天吃什么比较好？', '涨奶哪些汤不能喝？', '恶露有异味正常吗？', '产后便秘怎么吃？']

export default function Chat() {
  const { settings } = useSettings()
  const navigate = useNavigate()
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: 'assistant',
      content:
        '你好，我是你的月子营养顾问 🤍\n可以问我任何关于吃的问题，比如「香蕉能不能吃」「猪蹄汤能多喝吗」「涨奶了怎么办」。\n我会结合你当前的产后天数和阶段回答。',
      ts: Date.now(),
    },
  ])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const listRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' })
  }, [messages, loading])

  const send = async (text: string) => {
    const q = text.trim()
    if (!q || loading) return
    setInput('')
    setMessages((m) => [...m, { role: 'user', content: q, ts: Date.now() }])
    setLoading(true)
    try {
      const phase = phaseOfDay(settings.day)?.id
      const res = await askAgent(
        q,
        {
          day: settings.day,
          phase,
          breastfeeding: true,
          personalTaboos: settings.personalTaboos,
          symptoms: settings.symptoms,
        },
        messages.slice(-6),
      )
      setMessages((m) => [
        ...m,
        {
          role: 'assistant',
          content: res.answer,
          citations: res.citations,
          urgent: res.urgent,
          offline: res.offline,
          ts: Date.now(),
          related: res.relatedRecipes,
        },
      ])
    } catch (e) {
      setMessages((m) => [
        ...m,
        {
          role: 'assistant',
          content:
            '接口没连上，请确认本地已启动 `npm run api:dev`（或线上 API 已部署）。\n你也可以先翻翻「今日」页。',
          ts: Date.now(),
        },
      ])
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex h-[100dvh] flex-col pb-20">
      <header className="border-b border-line/70 bg-canvas/80 px-4 py-4 backdrop-blur">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-[0.72rem] font-medium tracking-[0.12em] text-ink3">ASK</p>
            <h1 className="mt-1 text-[1.3rem] font-bold tracking-tightest text-ink">营养问答</h1>
          </div>
          <span className="chip bg-accent-soft text-accent-deep">产后第 {settings.day} 天</span>
        </div>
      </header>

      <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
        {messages.map((m, i) => (
          <div key={i} className={m.role === 'user' ? 'flex justify-end' : ''}>
            <div
              className={`max-w-[88%] whitespace-pre-wrap rounded-3xl px-4 py-3 text-[0.9rem] leading-relaxed ${
                m.role === 'user'
                  ? 'rounded-br-lg bg-accent text-white shadow-card'
                  : m.urgent
                    ? 'rounded-bl-lg bg-rose-soft text-ink ring-1 ring-rose/30'
                    : 'rounded-bl-lg bg-surface text-ink shadow-card ring-1 ring-line/60'
              }`}
            >
              {m.urgent && (
                <p className="mb-2 flex items-center gap-1.5 rounded-xl bg-rose px-2.5 py-1.5 text-[0.76rem] font-semibold text-white">
                  <Icon name="flame" size={13} />
                  检测到需要就医的情况，请优先处理
                </p>
              )}
              {m.content}

              {m.related && m.related.length > 0 && (
                <div className="mt-3 border-t border-line/70 pt-2.5">
                  <p className="mb-1.5 text-[0.72rem] text-ink3">可以做这些</p>
                  <div className="flex flex-wrap gap-1.5">
                    {m.related.map((r) => (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => navigate('/recipes?q=' + encodeURIComponent(r.name))}
                        className="chip bg-accent-soft text-accent-deep transition active:bg-accent-mist"
                      >
                        {r.name}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {m.citations && m.citations.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1">
                  {m.citations.map((c) => (
                    <span key={c} className="chip bg-canvas2 text-[0.64rem] text-ink3">
                      {c}
                    </span>
                  ))}
                </div>
              )}

              {m.offline && (
                <p className="mt-2 text-[0.68rem] text-ink3">离线知识库模式</p>
              )}
            </div>
          </div>
        ))}

        {loading && (
          <div className="flex justify-start">
            <div className="rounded-3xl rounded-bl-lg bg-surface px-4 py-3 text-[0.9rem] text-ink3 shadow-card ring-1 ring-line/60">
              正在查阅知识库…
            </div>
          </div>
        )}

        <div className="flex flex-wrap gap-1.5 pt-1">
          {QUICK.map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => send(q)}
              className="chip bg-surface text-ink2 ring-1 ring-line transition active:bg-canvas2"
            >
              {q}
            </button>
          ))}
        </div>
      </div>

      <form
        className="safe-bottom flex items-end gap-2 border-t border-line/70 bg-canvas/90 px-3 pt-2 backdrop-blur"
        onSubmit={(e) => {
          e.preventDefault()
          send(input)
        }}
      >
        <textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          rows={1}
          placeholder="想问什么？比如：香蕉能吃吗"
          className="field max-h-32 flex-1 resize-none"
        />
        <button
          type="submit"
          disabled={loading || !input.trim()}
          className="btn-primary shrink-0 px-4 disabled:opacity-40"
        >
          发送
        </button>
      </form>
    </div>
  )
}

