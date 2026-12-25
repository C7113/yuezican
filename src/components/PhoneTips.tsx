import { useEffect, useMemo, useState } from 'react'
import Icon from './Icon'

/**
 * 「手机怎么用」卡片
 * - 显示当前访问地址（可一键复制）
 * - 识别临时地址（localhost / 局域网 IP）并提醒「电脑关了就打不开」
 * - 引导 iPhone 添加到主屏幕
 */
export default function PhoneTips() {
  const [url, setUrl] = useState('')
  const [copied, setCopied] = useState(false)
  const [standalone, setStandalone] = useState(false)

  useEffect(() => {
    setUrl(window.location.href.split('#')[0])
    const nav = window.navigator as Navigator & { standalone?: boolean }
    setStandalone(Boolean(nav.standalone))
  }, [])

  const kind = useMemo(() => {
    if (!url) return 'ok'
    if (/^(https?:\/\/)?(localhost|127\.0\.0\.1)/i.test(url)) return 'local'
    if (/^https?:\/\/(\d{1,3}\.){3}\d{1,3}/.test(url)) return 'lan'
    return 'ok'
  }, [url])

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      setTimeout(() => setCopied(false), 1600)
    } catch {
      setCopied(false)
    }
  }

  return (
    <section className="card p-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-[0.92rem] font-semibold text-ink">手机怎么用</h2>
        {standalone ? (
          <span className="chip bg-sage-soft text-sage-deep">已在主屏模式</span>
        ) : (
          <span className="chip bg-canvas2 text-ink2">浏览器中</span>
        )}
      </div>

      {/* 当前地址 */}
      <div className="mt-3 rounded-2xl bg-canvas2 px-3.5 py-2.5">
        <p className="text-[0.72rem] text-ink3">当前访问地址</p>
        <p className="mt-1 break-all font-mono text-[0.76rem] leading-relaxed text-ink">
          {url || '—'}
        </p>
        <button type="button" onClick={copy} className="btn-ghost mt-2 px-2.5 py-1.5 text-[0.75rem]">
          <Icon name={copied ? 'check' : 'link'} size={13} />
          {copied ? '已复制' : '复制地址'}
        </button>
      </div>

      {/* 临时地址警告 */}
      {kind === 'local' && (
        <div className="mt-3 rounded-2xl bg-amber/10 px-3.5 py-2.5">
          <p className="flex items-start gap-1.5 text-[0.78rem] leading-relaxed text-amber">
            <Icon name="info" size={14} className="mt-0.5 shrink-0" />
            这是电脑本机的临时地址，电脑关机就打不开了。建议改用 GitHub Pages 的固定网址。
          </p>
        </div>
      )}
      {kind === 'lan' && (
        <div className="mt-3 rounded-2xl bg-amber/10 px-3.5 py-2.5">
          <p className="flex items-start gap-1.5 text-[0.78rem] leading-relaxed text-amber">
            <Icon name="info" size={14} className="mt-0.5 shrink-0" />
            这是同一 Wi-Fi 下的电脑地址，电脑关机或换网络就打不开了。建议改用 GitHub Pages 的固定网址。
          </p>
        </div>
      )}

      {/* 添加到主屏幕 */}
      <ol className="mt-3.5 space-y-2">
        {(
          [
            ['用 Safari 打开上面的网址', '必须是 Safari，微信里打开请点右上角「···」→「在 Safari 中打开」'],
            ['点底部「分享」按钮', '方框加向上箭头那个图标'],
            ['往下滑，点「添加到主屏幕」', '它不在第一屏，要往下滑才看得到'],
          ] as [string, string][]
        ).map(([title, desc], i) => (
          <li key={title} className="flex gap-2.5">
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-accent-mist text-[0.7rem] font-bold text-accent-deep">
              {i + 1}
            </span>
            <span>
              <span className="block text-[0.82rem] font-medium text-ink">{title}</span>
              <span className="mt-0.5 block text-[0.74rem] leading-relaxed text-ink2">{desc}</span>
            </span>
          </li>
        ))}
      </ol>

      <p className="mt-3 rounded-2xl bg-canvas2 px-3.5 py-2.5 text-[0.74rem] leading-relaxed text-ink2">
        添加到主屏幕后：<span className="font-medium text-ink">断网也能看菜谱</span>，桌面图标点开就是全屏，
        跟 App 一样。喂奶记录也存在手机里；换手机前记得在「数据备份与同步」里导出备份。
      </p>
    </section>
  )
}
