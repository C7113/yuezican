import { useEffect, useMemo, useState } from 'react'
import {
  FEED_META,
  formatClock,
} from '@/hooks/useFeeding'
import { LEGACY_EXAMPLE, mergeImported, parseLegacyText } from '@/lib/legacyImport'
import { readFeedings, writeFeedings } from '@/lib/storage'
import { schedulePush } from '@/lib/gistSync'
import Icon from '@/components/Icon'

interface Props {
  open: boolean
  onClose: () => void
  onDone?: (added: number) => void
}

const PLACEHOLDER =
  '把旧记录粘贴到这里，例如：\n2025-12-20 08:30 奶粉 120\n12-20 12:00 母乳 15分钟'

/**
 * 导入旧记录：把"复制来的文字"一键变成喂奶记录。
 * 纯本地解析，不用云端服务器；导入后如果开了 GitHub 同步，会一起备份上去。
 */
export default function ImportSheet({ open, onClose, onDone }: Props) {
  const [text, setText] = useState('')

  useEffect(() => {
    if (open) setText('')
  }, [open])

  useEffect(() => {
    if (!open) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = prev
    }
  }, [open])

  const parsed = useMemo(() => parseLegacyText(text), [text])
  const existing = useMemo(() => (open ? readFeedings() : []), [open, text])
  const preview = useMemo(
    () => mergeImported(existing, parsed.records),
    [existing, parsed.records],
  )

  if (!open) return null

  const doImport = () => {
    if (!preview.merged.length) return
    writeFeedings(preview.merged)
    schedulePush()
    onDone?.(preview.added)
    onClose()
  }

  return (
    <>
      <div className="sheet-backdrop" onClick={onClose} aria-hidden />
      <div
        className="sheet-panel"
        role="dialog"
        aria-modal="true"
        aria-label="导入旧记录"
      >
        <div className="sheet-grabber" />

        <div className="flex items-start justify-between gap-3 pb-1 pt-2">
          <div>
            <h2 className="text-[1.05rem] font-bold tracking-tightest text-ink">导入旧记录</h2>
            <p className="mt-0.5 text-[0.76rem] leading-relaxed text-ink3">
              把以前记的（微信聊天 / 手写 / 备忘录）复制过来，一行一条
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="-mr-1 shrink-0 rounded-xl p-2 text-ink3 transition active:bg-canvas2"
            aria-label="关闭"
          >
            <Icon name="plus" size={17} className="rotate-45" />
          </button>
        </div>

        <div className="mt-3 rounded-2xl bg-canvas2/70 p-3.5">
          <p className="section-label">怎么写（一行一条）</p>
          <ul className="mt-2 space-y-1">
            {LEGACY_EXAMPLE.map((l) => (
              <li key={l} className="text-[0.78rem] text-ink2">
                <span className="text-ink3">·</span> {l}
              </li>
            ))}
          </ul>
          <p className="mt-2 text-[0.72rem] leading-relaxed text-ink3">
            没写日期就按今天算；只写「母乳」时，毫升算瓶喂、分钟算亲喂。
          </p>
        </div>

        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={6}
          placeholder={PLACEHOLDER}
          className="field mt-3 resize-y text-[0.86rem] leading-relaxed"
          aria-label="旧记录内容"
        />

        {text.trim().length > 0 && (
          <div className="mt-3 rounded-2xl bg-surface2 p-3.5 ring-1 ring-line/70">
            {preview.added > 0 ? (
              <p className="text-[0.84rem] font-medium text-ink">
                识别到 <span className="text-accent-deep">{preview.added}</span> 条新记录
                {preview.duplicated > 0 && (
                  <span className="ml-1 text-[0.76rem] font-normal text-ink3">
                    （{preview.duplicated} 条已经有了，会自动跳过）
                  </span>
                )}
              </p>
            ) : (
              <p className="text-[0.84rem] text-ink2">还没识别到记录</p>
            )}
            {preview.merged.slice(-4).map((r) => (
              <p key={r.id} className="mt-1 text-[0.76rem] text-ink3">
                {formatClock(r.time)} · {FEED_META[r.type].label} · {r.amount}
                {FEED_META[r.type].unit === 'ml' ? 'ml' : '分钟'}
              </p>
            ))}
            {parsed.issues.length > 0 && (
              <p className="mt-2 text-[0.74rem] leading-relaxed text-amber">
                有 {parsed.issues.length} 行没看懂：
                {parsed.issues
                  .slice(0, 2)
                  .map((i) => '「' + i.line + '」（' + i.reason + '）')
                  .join('、')}
              </p>
            )}
          </div>
        )}

        <div className="mt-4 flex gap-2.5 pb-1">
          <button type="button" onClick={onClose} className="btn-ghost flex-1">
            取消
          </button>
          <button
            type="button"
            onClick={doImport}
            disabled={!preview.added}
            className="btn-primary flex-1 disabled:opacity-40"
          >
            <Icon name="upload" size={16} />
            导入 {preview.added || ''} 条
          </button>
        </div>

        <p className="pb-2 text-center text-[0.7rem] leading-relaxed text-ink3">
          导入后记录会立刻出现在「今天的记录」里；如果开了 GitHub 同步，也会一起备份到云端
        </p>
      </div>
    </>
  )
}
