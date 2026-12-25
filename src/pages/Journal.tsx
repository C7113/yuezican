import { useEffect, useMemo, useState } from 'react'
import { useSettings } from '@/hooks/useSettings'
import { onDataReplaced } from '@/lib/storage'
import Icon from '@/components/Icon'

interface JournalEntry {
  weight?: string
  temp?: string
  lochiaAmount?: string
  lochiaColor?: string
  lochiaClot?: string
  odor?: string
  feedCount?: string
  nightFeed?: string
  bowel?: string
  meds?: boolean
  mood?: string
  note?: string
}

const KEY = 'yuezican.journal.v1'

const LOCHIA_AMOUNT = ['无', '少', '中', '多']
const LOCHIA_COLOR = ['鲜红', '暗红', '褐色', '淡红', '白']
const ODOR = ['无', '轻微', '明显']
const MOOD = ['好', '一般', '低落']

function todayKey(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

function loadAll(): Record<string, JournalEntry> {
  try {
    return JSON.parse(localStorage.getItem(KEY) || '{}')
  } catch {
    return {}
  }
}

export default function Journal() {
  const { currentDay } = useSettings()
  const [all, setAll] = useState<Record<string, JournalEntry>>({})
  const [key, setKey] = useState(todayKey())
  const entry = all[key] ?? {}

  useEffect(() => {
    const apply = () => setAll(loadAll())
    apply()
    return onDataReplaced(apply)
  }, [])

  const update = (patch: Partial<JournalEntry>) => {
    const next = { ...all, [key]: { ...(all[key] ?? {}), ...patch } }
    setAll(next)
    try {
      localStorage.setItem(KEY, JSON.stringify(next))
    } catch {
      /* ignore */
    }
  }

  const alerts = useMemo(() => {
    const out: string[] = []
    const t = Number(entry.temp)
    if (entry.temp && !Number.isNaN(t) && t >= 38) {
      out.push(
        t >= 38.5
          ? '体温 ≥38.5℃，请立即联系医生（产后发热是感染信号）。'
          : '体温 ≥38℃，请密切观察并多喝水，24 小时内未退要就医。',
      )
    }
    if (entry.lochiaAmount === '多' && entry.odor === '明显') {
      out.push('恶露量大且有异味，需警惕产褥期感染，建议今天就联系医生。')
    }
    if (entry.lochiaAmount === '多' && entry.lochiaClot === '有') {
      out.push('恶露量大并有血块，注意出血量：1 小时湿透一片产褥垫要立即就医。')
    }
    if (entry.lochiaColor === '鲜红' && currentDay > 21) {
      out.push('产后第 3 周后恶露仍鲜红并增多，建议咨询医生。')
    }
    if (entry.mood === '低落') {
      out.push('情绪低落请和家人说说话；如果持续两周以上或出现自伤念头，请尽快寻求专业帮助。')
    }
    if (entry.bowel === '无' && currentDay <= 14) {
      out.push('产后几天未排便容易腹胀，可以多喝水、吃西梅/火龙果、下床活动。')
    }
    return out
  }, [entry, currentDay])

  const history = useMemo(
    () =>
      Object.entries(all)
        .filter(([, v]) => Object.keys(v).length > 0)
        .sort((a, b) => (a[0] < b[0] ? 1 : -1))
        .slice(0, 12),
    [all],
  )

  const weightTrend = useMemo(() => {
    return Object.entries(all)
      .filter(([, v]) => v.weight && Number(v.weight) > 0)
      .sort((a, b) => (a[0] < b[0] ? -1 : 1))
      .slice(-12)
      .map(([d, v]) => ({ date: d, weight: Number(v.weight) }))
  }, [all])

  const chip = (active: boolean) =>
    `chip transition ${active ? 'bg-accent text-white' : 'bg-canvas2 text-ink2'}`

  return (
    <div className="pb-32">
      <header className="px-4 pt-6">
        <p className="text-[0.74rem] font-medium tracking-[0.12em] text-ink3">HEALTH LOG</p>
        <h1 className="mt-1.5 text-[1.45rem] font-bold tracking-tightest text-ink">身体记录</h1>
        <p className="mt-1.5 text-[0.82rem] text-ink2">每天记一点，复查时给医生看</p>
      </header>

      <main className="space-y-4 px-4 pt-4">
        <div className="card p-4">
          <label className="text-[0.78rem] text-ink2">记录日期</label>
          <input
            type="date"
            value={key}
            onChange={(e) => setKey(e.target.value || todayKey())}
            className="field mt-1"
          />
        </div>

        {alerts.length > 0 && (
          <div className="space-y-2">
            {alerts.map((a, i) => (
              <p
                key={i}
                className="flex items-start gap-2 rounded-2xl bg-rose-soft px-3.5 py-3 text-[0.82rem] leading-relaxed text-rose ring-1 ring-rose/25"
              >
                <Icon name="flame" size={15} className="mt-0.5 shrink-0" />
                {a}
              </p>
            ))}
          </div>
        )}

        <section className="card p-4">
          <h2 className="text-[0.92rem] font-semibold text-ink">基本指标</h2>
          <div className="mt-3 grid grid-cols-2 gap-3">
            <div>
              <label className="text-[0.78rem] text-ink2">体重 (kg)</label>
              <input
                type="number"
                inputMode="decimal"
                step="0.1"
                value={entry.weight ?? ''}
                onChange={(e) => update({ weight: e.target.value })}
                className="field mt-1"
                placeholder="如 62.5"
              />
            </div>
            <div>
              <label className="text-[0.78rem] text-ink2">体温 (℃)</label>
              <input
                type="number"
                inputMode="decimal"
                step="0.1"
                value={entry.temp ?? ''}
                onChange={(e) => update({ temp: e.target.value })}
                className="field mt-1"
                placeholder="如 36.8"
              />
            </div>
          </div>
        </section>

        <section className="card p-4">
          <h2 className="text-[0.92rem] font-semibold text-ink">恶露</h2>
          <Field label="量">
            {LOCHIA_AMOUNT.map((v) => (
              <button key={v} type="button" onClick={() => update({ lochiaAmount: v })} className={chip(entry.lochiaAmount === v)}>
                {v}
              </button>
            ))}
          </Field>
          <Field label="颜色">
            {LOCHIA_COLOR.map((v) => (
              <button key={v} type="button" onClick={() => update({ lochiaColor: v })} className={chip(entry.lochiaColor === v)}>
                {v}
              </button>
            ))}
          </Field>
          <Field label="血块">
            {['无', '有'].map((v) => (
              <button key={v} type="button" onClick={() => update({ lochiaClot: v })} className={chip(entry.lochiaClot === v)}>
                {v}
              </button>
            ))}
          </Field>
          <Field label="气味">
            {ODOR.map((v) => (
              <button key={v} type="button" onClick={() => update({ odor: v })} className={chip(entry.odor === v)}>
                {v}
              </button>
            ))}
          </Field>
        </section>

        <section className="card p-4">
          <h2 className="text-[0.92rem] font-semibold text-ink">哺乳与排泄</h2>
          <div className="mt-3 grid grid-cols-2 gap-3">
            <div>
              <label className="text-[0.78rem] text-ink2">白天喂奶次数</label>
              <input
                type="number"
                inputMode="numeric"
                value={entry.feedCount ?? ''}
                onChange={(e) => update({ feedCount: e.target.value })}
                className="field mt-1"
                placeholder="如 8"
              />
            </div>
            <div>
              <label className="text-[0.78rem] text-ink2">夜间喂奶次数</label>
              <input
                type="number"
                inputMode="numeric"
                value={entry.nightFeed ?? ''}
                onChange={(e) => update({ nightFeed: e.target.value })}
                className="field mt-1"
                placeholder="如 3"
              />
            </div>
          </div>
          <Field label="排便">
            {['有', '无'].map((v) => (
              <button key={v} type="button" onClick={() => update({ bowel: v })} className={chip(entry.bowel === v)}>
                {v}
              </button>
            ))}
          </Field>
          <Field label="今天按时服药">
            {['是', '否'].map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => update({ meds: v === '是' })}
                className={chip((entry.meds ? '是' : '否') === v)}
              >
                {v}
              </button>
            ))}
          </Field>
          <Field label="情绪">
            {MOOD.map((v) => (
              <button key={v} type="button" onClick={() => update({ mood: v })} className={chip(entry.mood === v)}>
                {v}
              </button>
            ))}
          </Field>
        </section>

        <section className="card p-4">
          <h2 className="text-[0.92rem] font-semibold text-ink">备注</h2>
          <textarea
            value={entry.note ?? ''}
            onChange={(e) => update({ note: e.target.value })}
            rows={3}
            placeholder="今天的身体感受、宝宝的情况、想问的问题…"
            className="field mt-2 resize-none"
          />
        </section>

        {weightTrend.length >= 2 && (
          <section className="card p-4">
            <h2 className="text-[0.92rem] font-semibold text-ink">体重趋势</h2>
            <WeightChart points={weightTrend} />
            <p className="mt-1 text-[0.74rem] text-ink3">
              哺乳期每周减重不超过 0.5kg 是安全节奏，掉太快会影响奶量。
            </p>
          </section>
        )}

        {history.length > 0 && (
          <section>
            <p className="section-label mb-2">最近记录</p>
            <div className="card divide-y divide-line/60">
              {history.map(([d, v]) => (
                <div key={d} className="px-4 py-3">
                  <div className="flex items-baseline justify-between">
                    <span className="text-[0.88rem] font-semibold text-ink">{d}</span>
                    <span className="text-[0.76rem] text-ink3">
                      {v.weight ? `${v.weight}kg` : ''} {v.temp ? `${v.temp}℃` : ''}
                    </span>
                  </div>
                  <p className="mt-1 text-[0.78rem] text-ink2">
                    {[
                      v.lochiaAmount ? `恶露${v.lochiaAmount}` : '',
                      v.lochiaColor ?? '',
                      v.feedCount ? `喂奶${v.feedCount}次` : '',
                      v.mood ? `情绪${v.mood}` : '',
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                  {v.note && <p className="mt-1 text-[0.78rem] text-ink2">{v.note}</p>}
                </div>
              ))}
            </div>
          </section>
        )}

        <p className="px-1 text-[0.74rem] leading-relaxed text-ink3">
          所有记录只保存在本机浏览器里，不会上传。复查时把这一页截图给医生看即可。
        </p>
      </main>
    </div>
  )
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="mt-3.5">
      <p className="text-[0.78rem] text-ink2">{label}</p>
      <div className="mt-1.5 flex flex-wrap gap-1.5">{children}</div>
    </div>
  )
}

function WeightChart({ points }: { points: { date: string; weight: number }[] }) {
  const w = 320
  const h = 92
  const ws = points.map((p) => p.weight)
  const min = Math.min(...ws) - 0.5
  const max = Math.max(...ws) + 0.5
  const span = Math.max(max - min, 1)
  const px = (i: number) => (i / Math.max(points.length - 1, 1)) * (w - 24) + 12
  const py = (v: number) => h - 14 - ((v - min) / span) * (h - 30)
  const path = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'}${px(i).toFixed(1)},${py(p.weight).toFixed(1)}`)
    .join(' ')
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="mt-2 w-full">
      <path d={path} fill="none" stroke="#C87D4A" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      {points.map((p, i) => (
        <circle key={p.date} cx={px(i)} cy={py(p.weight)} r="3" fill="#A65E30" />
      ))}
      <text x="4" y="12" fontSize="10" fill="#9C8F84">
        {max.toFixed(1)}kg
      </text>
      <text x="4" y={h - 2} fontSize="10" fill="#9C8F84">
        {min.toFixed(1)}kg
      </text>
      <text x={w - 66} y={h - 2} fontSize="10" fill="#9C8F84">
        {points[0].date.slice(5)} → {points[points.length - 1].date.slice(5)}
      </text>
    </svg>
  )
}
