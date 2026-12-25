import { useEffect, useState } from 'react'
import {
  FEED_META,
  nowLocal,
  shiftTime,
  type FeedRecord,
  type FeedSide,
  type FeedType,
} from '@/hooks/useFeeding'
import Icon from '@/components/Icon'

export interface FeedDraft {
  time: string
  type: FeedType
  amount: number
  side?: FeedSide
  note?: string
}

interface Props {
  open: boolean
  type: FeedType
  /** 编辑已有记录时传入 */
  record?: FeedRecord | null
  /** 新建时的默认用量（可来自设置或上一次） */
  defaultAmount: number
  onClose: () => void
  onSave: (draft: FeedDraft) => void
  onDelete?: () => void
}

const SIDE_LABEL: Record<FeedSide, string> = { left: '左侧', right: '右侧', both: '双侧' }

/** 记录面板：点"记一次"后弹出，预填用量与时间，用户改完再保存 */
export default function FeedSheet({
  open,
  type,
  record,
  defaultAmount,
  onClose,
  onSave,
  onDelete,
}: Props) {
  const meta = FEED_META[type]
  const [amount, setAmount] = useState(defaultAmount)
  const [time, setTime] = useState(nowLocal())
  const [side, setSide] = useState<FeedSide>('both')
  const [note, setNote] = useState('')

  // 打开时重置为默认值 / 已有记录
  useEffect(() => {
    if (!open) return
    if (record) {
      setAmount(record.amount)
      setTime(record.time)
      setSide(record.side ?? 'both')
      setNote(record.note ?? '')
    } else {
      setAmount(defaultAmount)
      setTime(nowLocal())
      setSide('both')
      setNote('')
    }
  }, [open, record, defaultAmount])

  // 抽屉打开时锁住背景滚动
  useEffect(() => {
    if (!open) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = prev
    }
  }, [open])

  if (!open) return null

  const step = meta.step
  const bump = (delta: number) => setAmount((v) => Math.max(step, Math.round((v + delta) * 10) / 10))

  const save = () => {
    if (!(amount > 0)) return
    onSave({
      time,
      type,
      amount,
      side: type === 'direct' ? side : undefined,
      note: note.trim() || undefined,
    })
  }

  return (
    <>
      <div className="sheet-backdrop" onClick={onClose} aria-hidden />
      <div className="sheet-panel" role="dialog" aria-modal="true" aria-label={`记录${meta.label}`}>
        <div className="sheet-grabber" />

        <div className="flex items-start justify-between gap-3 pb-1 pt-2">
          <div>
            <h2 className="text-[1.05rem] font-bold tracking-tightest text-ink">
              {record ? '修改记录' : `记一次${meta.label}`}
            </h2>
            <p className="mt-0.5 text-[0.76rem] text-ink3">{meta.hint}</p>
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

        {/* 用量 */}
        <div className="mt-3 rounded-3xl bg-canvas2/70 p-4">
          <p className="section-label">用量</p>
          <div className="mt-2.5 flex items-center justify-center gap-5">
            <button
              type="button"
              className="step-btn"
              onClick={() => bump(-step)}
              disabled={amount <= step}
              aria-label="减少"
            >
              −
            </button>
            <div className="text-center">
              <p className="text-[2.4rem] font-semibold leading-none tracking-tightest text-accent-deep">
                {amount}
              </p>
              <p className="mt-1 text-[0.78rem] text-ink3">{meta.unit}</p>
            </div>
            <button type="button" className="step-btn" onClick={() => bump(step)} aria-label="增加">
              +
            </button>
          </div>
          <div className="mt-3.5 flex flex-wrap justify-center gap-1.5">
            {meta.presets.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setAmount(p)}
                className={`chip transition ${
                  amount === p ? 'bg-accent text-white' : 'bg-surface text-ink2 ring-1 ring-line'
                }`}
              >
                {p}
                {meta.unit === 'ml' ? ' ml' : ' 分'}
              </button>
            ))}
          </div>
        </div>

        {/* 亲喂侧别 */}
        {type === 'direct' && (
          <div className="mt-3">
            <p className="section-label mb-2">哪一侧</p>
            <div className="flex gap-1.5">
              {(['left', 'right', 'both'] as FeedSide[]).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setSide(s)}
                  className={`chip transition ${
                    side === s ? 'bg-accent text-white' : 'bg-canvas2 text-ink2'
                  }`}
                >
                  {SIDE_LABEL[s]}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* 时间 */}
        <div className="mt-3">
          <div className="flex items-center justify-between">
            <p className="section-label">喂养时间</p>
            <button
              type="button"
              onClick={() => setTime(nowLocal())}
              className="chip bg-accent-soft text-accent-deep"
            >
              设为现在
            </button>
          </div>
          <input
            type="datetime-local"
            value={time}
            onChange={(e) => setTime(e.target.value)}
            className="field mt-1.5"
          />
          <div className="mt-2 flex flex-wrap gap-1.5">
            {[-5, -10, -20, -30].map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setTime((t) => shiftTime(t, m))}
                className="chip bg-canvas2 text-ink2 transition active:bg-line"
              >
                {m} 分钟前
              </button>
            ))}
          </div>
        </div>

        {/* 备注 */}
        <div className="mt-3">
          <p className="section-label mb-1.5">备注（可不填）</p>
          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className="field"
            placeholder="吃得很香 / 中途睡着 / 有点吐奶"
          />
        </div>

        <div className="mt-5 flex gap-2.5">
          {record && onDelete && (
            <button
              type="button"
              onClick={onDelete}
              className="btn-ghost shrink-0 px-3.5 text-rose"
              aria-label="删除这条记录"
            >
              <Icon name="trash" size={16} />
            </button>
          )}
          <button type="button" onClick={save} className="btn-primary flex-1">
            保存这条记录
          </button>
        </div>
      </div>
    </>
  )
}
