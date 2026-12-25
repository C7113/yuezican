import { useEffect, useState } from 'react'
import { applySetup, clearSetupFromUrl, readSetupFromUrl } from '@/lib/setupLink'
import Icon from '@/components/Icon'

type State = { kind: 'loading' | 'ok' | 'err'; text: string }

/**
 * 处理「扫码一键配置」链接。
 * 手机打开带 ?setup= 的网址时，自动完成 GitHub 同步配置并给出提示。
 */
export default function SetupBanner() {
  const [state, setState] = useState<State | null>(null)

  useEffect(() => {
    const info = readSetupFromUrl()
    if (!info) return
    // 先把地址栏清干净，凭据不要留在历史记录里
    clearSetupFromUrl()
    setState({ kind: 'loading', text: '正在配置云端同步…' })
    void applySetup(info).then((r) => {
      setState({ kind: r.ok ? 'ok' : 'err', text: r.message })
      if (r.ok) {
        window.setTimeout(() => setState(null), 6000)
      }
    })
  }, [])

  if (!state) return null

  const tone =
    state.kind === 'ok'
      ? 'bg-sage-soft text-sage-deep ring-sage/30'
      : state.kind === 'err'
        ? 'bg-rose/10 text-rose ring-rose/25'
        : 'bg-canvas2 text-ink2 ring-line'

  return (
    <div className={`sticky top-0 z-50 px-4 py-3 ring-1 ${tone}`}>
      <div className="flex items-start gap-2.5">
        <span className="mt-0.5 shrink-0">
          {state.kind === 'ok' ? (
            <Icon name="check" size={16} strokeWidth={3} />
          ) : (
            <Icon name="info" size={16} />
          )}
        </span>
        <p className="min-w-0 flex-1 text-[0.82rem] font-medium leading-relaxed">{state.text}</p>
        <button
          type="button"
          onClick={() => setState(null)}
          className="shrink-0 rounded-lg px-2 py-0.5 text-[0.75rem] opacity-70"
        >
          知道了
        </button>
      </div>
    </div>
  )
}