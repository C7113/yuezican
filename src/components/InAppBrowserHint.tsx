import { useEffect, useState } from 'react'
import { detectInAppBrowser } from '@/lib/env'

const KEY = 'yuezican.iabhint.dismissed'

/**
 * 在 App 内置浏览器（微信/QQ 等）里显示提示，
 * 因为这些浏览器没有「添加到主屏幕」，用户会以为功能缺失。
 */
export default function InAppBrowserHint() {
  const [show, setShow] = useState(false)
  const [info, setInfo] = useState<{ name: string; tip: string } | null>(null)

  useEffect(() => {
    const detected = detectInAppBrowser()
    if (!detected) return
    setInfo(detected)
    try {
      if (localStorage.getItem(KEY) === detected.name) return
    } catch {
      /* ignore */
    }
    setShow(true)
  }, [])

  if (!show || !info) return null

  return (
    <div className="sticky top-0 z-50 bg-amber-50 px-4 py-3 ring-1 ring-amber-200">
      <div className="flex items-start gap-2.5">
        <span className="mt-0.5 text-[1.05rem]" aria-hidden>
          💡
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[0.85rem] font-semibold text-amber-900">
            当前在{info.name}里打开，无法添加到桌面
          </p>
          <p className="mt-1 text-[0.78rem] leading-relaxed text-amber-800">{info.tip}</p>
        </div>
        <button
          type="button"
          onClick={() => {
            setShow(false)
            try {
              localStorage.setItem(KEY, info.name)
            } catch {
              /* ignore */
            }
          }}
          className="shrink-0 rounded-lg px-2 py-1 text-[0.75rem] text-amber-700"
        >
          知道了
        </button>
      </div>
    </div>
  )
}
