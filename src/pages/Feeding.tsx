import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  FEED_META,
  formatClock,
  humanCompact,
  humanMinutes,
  useFeeding,
  type FeedRecord,
  type FeedType,
} from '@/hooks/useFeeding'
import { useFeedDefaults } from '@/hooks/useFeedDefaults'
import FeedSheet, { type FeedDraft } from '@/components/FeedSheet'
import ImportSheet from '@/components/ImportSheet'
import Icon from '@/components/Icon'

const TONE_TEXT: Record<string, string> = {
  rose: 'text-rose',
  amber: 'text-amber',
  sage: 'text-sage-deep',
}

const TONE_SOFT: Record<string, string> = {
  rose: 'bg-rose-soft',
  amber: 'bg-amber-soft',
  sage: 'bg-sage-soft',
}

/** 喂奶记录：点一下选方式 → 选量和时间（有默认值）→ 保存 */
export default function Feeding() {
  const { stats, add, update, remove, lastOf } = useFeeding()
  const { defaults } = useFeedDefaults()
  const [sheet, setSheet] = useState<{ type: FeedType; record: FeedRecord | null } | null>(null)
  const [importOpen, setImportOpen] = useState(false)
  const [importMsg, setImportMsg] = useState<string | null>(null)

  /** 预填用量：优先用上一次的量（可在"我的"里关掉），否则用设置的默认值 */
  const amountFor = (t: FeedType): number => {
    if (defaults.useLast) {
      const last = lastOf(t)
      if (last && last.amount > 0) return last.amount
    }
    return defaults[t]
  }

  const defaultAmount = useMemo(
    () => (sheet ? amountFor(sheet.type) : 0),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sheet, defaults, lastOf],
  )

  const openNew = (t: FeedType) => setSheet({ type: t, record: null })
  const openEdit = (r: FeedRecord) => setSheet({ type: r.type, record: r })

  const handleSave = (draft: FeedDraft) => {
    if (sheet?.record) {
      update(sheet.record.id, {
        time: draft.time,
        type: draft.type,
        amount: draft.amount,
        side: draft.side,
        note: draft.note,
      })
    } else {
      add({
        time: draft.time,
        type: draft.type,
        amount: draft.amount,
        side: draft.side,
        note: draft.note,
      })
    }
    setSheet(null)
  }

  const handleDelete = () => {
    if (sheet?.record) remove(sheet.record.id)
    setSheet(null)
  }

  const handleImported = (added: number) => {
    setImportMsg(`已导入 ${added} 条记录`)
    setTimeout(() => setImportMsg(null), 4000)
  }

  const busy = stats.sinceLast !== null && stats.sinceLast >= 180

  return (
    <div className="pb-32">
      <header className="px-4 pt-6">
        <p className="text-[0.74rem] font-medium tracking-[0.12em] text-ink3">BABY FEEDING</p>
        <h1 className="mt-1.5 text-[1.45rem] font-bold tracking-tightest text-ink">喂奶记录</h1>
        <p className="mt-1.5 text-[0.82rem] text-ink2">点一下方式，改一改量和时间就好</p>
      </header>

      <main className="space-y-4 px-4 pt-4">
        {/* 距上次 */}
        <div className="relative overflow-hidden rounded-4xl bg-gradient-to-br from-[#FBE6D6] via-[#F9EFE6] to-[#F3EDE2] p-5 shadow-lift">
          <div
            className="pointer-events-none absolute -right-8 -top-10 h-36 w-36 rounded-full bg-white/40 blur-2xl"
            aria-hidden
          />
          <div className="relative flex items-end justify-between gap-4">
            <div>
              <p className="text-[0.74rem] font-medium text-ink3">距上次喂奶</p>
              <p className="mt-1.5 text-[2.3rem] font-semibold leading-none tracking-tightest text-accent-deep">
                {stats.sinceLast !== null ? humanMinutes(stats.sinceLast) : '—'}
              </p>
              {busy && <span className="chip mt-2.5 bg-amber-soft text-amber">该看看是不是饿了</span>}
            </div>
            <div className="text-right">
              <p className="text-[0.74rem] font-medium text-ink3">今日</p>
              <p className="stat-num mt-1.5 text-ink">{stats.count} 次</p>
              <p className="mt-1 text-[0.72rem] text-ink3">
                {stats.directCount} 亲喂 · {stats.bottleCount + stats.formulaCount} 瓶
              </p>
            </div>
          </div>
        </div>

        {/* 记录按钮 */}
        <div className="grid grid-cols-3 gap-2.5">
          {(['direct', 'bottle', 'formula'] as FeedType[]).map((t) => {
            const meta = FEED_META[t]
            return (
              <button
                key={t}
                type="button"
                onClick={() => openNew(t)}
                className="card flex flex-col items-center gap-1.5 px-2 py-4 transition active:scale-[0.97]"
              >
                <span
                  className={`flex h-11 w-11 items-center justify-center rounded-2xl ${TONE_SOFT[meta.tone]} ${TONE_TEXT[meta.tone]}`}
                >
                  <Icon name={t === 'direct' ? 'bottle' : 'droplet'} size={22} />
                </span>
                <span className="text-[0.88rem] font-semibold text-ink">{meta.label}</span>
                <span className="text-[0.7rem] text-ink3">
                  默认 {defaults.useLast && lastOf(t) ? lastOf(t)!.amount : defaults[t]}
                  {meta.unit === 'ml' ? 'ml' : '分'}
                </span>
              </button>
            )
          })}
        </div>

        {/* 今日概览 */}
        <div className="grid grid-cols-3 gap-3">
          <Stat label="今日总奶量" value={`${stats.totalMl}`} unit="ml" icon="droplet" tone="sage" />
          <Stat
            label="平均间隔"
            value={stats.count > 1 ? humanCompact(stats.avgGap) : '—'}
            unit=""
            icon="clock"
            tone="amber"
          />
          <Stat label="亲喂时长" value={`${stats.directMinutes}`} unit="分钟" icon="bottle" tone="rose" />
        </div>

        {/* 时间轴 */}
        <section>
          <div className="mb-2 flex items-center justify-between">
            <p className="section-label">今天的记录</p>
            {stats.count > 0 && (
              <span className="text-[0.72rem] text-ink3">点一条可以修改</span>
            )}
          </div>

          {stats.today.length === 0 ? (
            <div className="card flex flex-col items-center gap-2 px-6 py-10 text-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-canvas2 text-ink3">
                <Icon name="bottle" size={22} />
              </span>
              <p className="text-[0.88rem] font-medium text-ink">今天还没有记录</p>
              <p className="text-[0.78rem] leading-relaxed text-ink3">
                上面点一下方式，默认量和时间都给你填好，改一下就行
              </p>
            </div>
          ) : (
            <div className="card divide-y divide-line/60 overflow-hidden">
              {stats.today.map((r) => {
                const meta = FEED_META[r.type]
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => openEdit(r)}
                    className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition active:bg-canvas2/60"
                  >
                    <span className="flex w-[3.4rem] shrink-0 flex-col items-center">
                      <span className="text-[0.95rem] font-semibold leading-none text-ink">
                        {formatClock(r.time)}
                      </span>
                      <span className="mt-1 whitespace-nowrap text-[0.66rem] text-ink3">
                        {r.gap !== null ? `+${humanCompact(r.gap)}` : '首次'}
                      </span>
                    </span>
                    <span
                      className={`chip shrink-0 ${TONE_SOFT[meta.tone]} ${TONE_TEXT[meta.tone]}`}
                    >
                      {meta.label}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[0.92rem] font-medium text-ink">
                        {r.amount} {meta.unit === 'ml' ? 'ml' : '分钟'}
                        {r.type === 'direct' && r.side ? ` · ${SIDE_TEXT[r.side]}` : ''}
                      </span>
                      {r.note && (
                        <span className="mt-0.5 block truncate text-[0.74rem] text-ink3">{r.note}</span>
                      )}
                    </span>
                    <Icon name="chevron-right" size={16} className="shrink-0 text-ink3" />
                  </button>
                )
              })}
            </div>
          )}
        </section>

        {/* 导入旧记录 */}
        <section className="card p-4">
          <div className="flex items-start gap-2.5">
            <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent-deep">
              <Icon name="upload" size={16} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[0.9rem] font-semibold text-ink">以前记过的，能导过来吗？</p>
              <p className="mt-1 text-[0.78rem] leading-relaxed text-ink2">
                能。把这段时间记过的文字（微信聊天、手写、备忘录都行）复制过来，一行一条，粘进去就变成记录。
                已经在同一个手机浏览器里记过的，会自动保留，不用导。
              </p>
              <button
                type="button"
                onClick={() => setImportOpen(true)}
                className="btn-soft mt-3 px-3.5 text-[0.82rem]"
              >
                <Icon name="upload" size={15} />
                导入旧记录
              </button>
              {importMsg && (
                <p className="mt-2 text-[0.76rem] font-medium text-sage-deep">{importMsg}</p>
              )}
            </div>
          </div>
        </section>

        {/* 数据保存 */}
        <section className="card p-4">
          <div className="flex items-start gap-2.5">
            <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-sage-soft text-sage-deep">
              <Icon name="download" size={16} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[0.9rem] font-semibold text-ink">记录存在哪？</p>
              <p className="mt-1 text-[0.78rem] leading-relaxed text-ink2">
                存在这台手机的浏览器里。在「我的 → 数据备份与同步」里可以导出备份文件，或连到 GitHub
                Gist，换手机时打开同一条链接就能把记录拉回来。
              </p>
              <Link to="/settings" className="btn-soft mt-3 px-3.5 text-[0.82rem]">
                去设置备份方式
                <Icon name="chevron-right" size={15} />
              </Link>
            </div>
          </div>
        </section>
      </main>

      {importOpen && (
        <ImportSheet open onClose={() => setImportOpen(false)} onDone={handleImported} />
      )}

      {sheet && (
        <FeedSheet
          open
          type={sheet.type}
          record={sheet.record}
          defaultAmount={defaultAmount}
          onClose={() => setSheet(null)}
          onSave={handleSave}
          onDelete={sheet.record ? handleDelete : undefined}
        />
      )}
    </div>
  )
}

const SIDE_TEXT: Record<string, string> = { left: '左侧', right: '右侧', both: '双侧' }

function Stat({
  label,
  value,
  unit,
  icon,
  tone,
}: {
  label: string
  value: string
  unit: string
  icon: 'bottle' | 'droplet' | 'clock'
  tone: 'rose' | 'sage' | 'amber'
}) {
  const tones = {
    rose: 'bg-rose-soft text-rose',
    sage: 'bg-sage-soft text-sage-deep',
    amber: 'bg-amber-soft text-amber',
  }
  return (
    <div className="card p-3.5">
      <span className={`flex h-8 w-8 items-center justify-center rounded-xl ${tones[tone]}`}>
        <Icon name={icon} size={16} />
      </span>
      <p className="mt-2.5 text-[0.7rem] text-ink3">{label}</p>
      <p className="mt-0.5 text-[1.05rem] font-semibold leading-tight text-ink">
        {value}
        {unit && <span className="ml-0.5 text-[0.72rem] font-normal text-ink3">{unit}</span>}
      </p>
    </div>
  )
}
