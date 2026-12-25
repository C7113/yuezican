import { useMemo } from 'react'
import Icon from '@/components/Icon'
import { useDayNutrition, type DayNutrition } from '@/hooks/useData'

/** 覆盖项的展示配置：齐了是绿的，缺了是淡的 */
const COVERAGE: { key: keyof DayNutrition['has']; label: string }[] = [
  { key: 'soup', label: '汤' },
  { key: 'darkVeg', label: '深色蔬菜' },
  { key: 'fruit', label: '水果' },
  { key: 'coarse', label: '粗粮薯类' },
  { key: 'dairy', label: '奶制品' },
  { key: 'nut', label: '坚果' },
]

function RangeBar({
  value,
  range,
  unit,
  tone,
}: {
  value: number
  range: [number, number]
  unit: string
  tone: 'accent' | 'sage'
}) {
  const [lo, hi] = range
  const span = Math.max(hi, value) - Math.min(lo, value, 0) || 1
  const base = Math.min(lo, hi)
  const leftPct = ((Math.min(value, lo) - base) / span) * 100
  const widthPct = ((Math.abs(value - lo) / span) * 100) || 2
  const inRange = value >= lo && value <= hi
  const bar = tone === 'sage' ? 'bg-sage' : 'bg-accent'
  const text = tone === 'sage' ? 'text-sage-deep' : 'text-accent-deep'
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-[0.78rem] text-ink3">今日{unit}</span>
        <span className="text-[0.86rem] font-semibold text-ink">
          {value}
          <span className="ml-0.5 text-[0.7rem] font-normal text-ink3">
            / {lo}–{hi} {unit}
          </span>
        </span>
      </div>
      <div className="relative mt-2 h-2 overflow-hidden rounded-full bg-canvas2">
        <div
          className="absolute inset-y-0 rounded-full bg-line/80"
          style={{ left: `${(lo / span) * 100}%`, width: `${((hi - lo) / span) * 100}%` }}
        />
        <div
          className={`absolute inset-y-0 rounded-full ${bar} ${inRange ? '' : 'opacity-55'}`}
          style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
        />
      </div>
      <p className={`mt-1.5 text-[0.72rem] ${inRange ? text : 'text-amber'}`}>
        {inRange ? '在目标区间内' : value > hi ? '略高于目标，少吃半碗主食就好' : '低于目标，可以再加一份加餐'}
      </p>
    </div>
  )
}

/**
 * 今日营养搭配小结。
 * 数据来自 scripts/plan-days.mjs 生成的 day-nutrition.json，
 * 和 App 里显示的菜谱是同一份排餐，不会出现"说的和做的不一样"。
 */
export default function NutritionCard({ day }: { day: number }) {
  const nutrition = useDayNutrition(day)
  if (!nutrition) return null

  const tips = useMemo(() => nutrition.tips.slice(0, 4), [nutrition])

  return (
    <section className="card overflow-hidden">
      {/* 头部 */}
      <div className="flex items-center justify-between gap-3 border-b border-line/70 bg-gradient-to-r from-accent-mist via-surface2 to-sage-soft/60 px-4 py-3">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/80 text-accent-deep ring-1 ring-white">
            <Icon name="sparkles" size={15} />
          </span>
          <div>
            <p className="text-[0.88rem] font-semibold leading-tight text-ink">今日营养搭配</p>
            <p className="text-[0.7rem] text-ink3">照着这天的菜吃，营养是算过的</p>
          </div>
        </div>
        <span className="chip bg-white/80 text-ink2 ring-1 ring-white">
          第 {day} 天
        </span>
      </div>

      <div className="space-y-4 px-4 py-4">
        {/* 热量 / 蛋白 */}
        <div className="grid gap-3.5 sm:grid-cols-2">
          <RangeBar value={nutrition.kcal} range={nutrition.kcalTarget} unit="kcal" tone="accent" />
          <RangeBar value={nutrition.protein} range={nutrition.proteinTarget} unit="g" tone="sage" />
        </div>

        {/* 覆盖情况 */}
        <div>
          <p className="section-label">今天覆盖到</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {COVERAGE.map((c) => {
              const ok = nutrition.has[c.key]
              return (
                <span
                  key={c.key}
                  className={`chip ${
                    ok ? 'bg-sage-soft text-sage-deep' : 'bg-canvas2 text-ink3'
                  }`}
                >
                  {ok ? <Icon name="check" size={12} /> : <span className="text-[0.7rem]">—</span>}
                  {c.label}
                </span>
              )
            })}
            {nutrition.vegG > 0 && (
              <span className="chip bg-canvas2 text-ink2">蔬菜约 {nutrition.vegG}g</span>
            )}
          </div>
        </div>

        {/* 钙 / 铁来源 */}
        {(nutrition.calcium.length > 0 || nutrition.iron.length > 0) && (
          <div className="grid gap-3 sm:grid-cols-2">
            {nutrition.calcium.length > 0 && (
              <div className="rounded-2xl bg-surface2 px-3.5 py-3 ring-1 ring-line/70">
                <p className="text-[0.72rem] font-medium text-ink3">补钙来源</p>
                <p className="mt-1 text-[0.86rem] font-medium leading-snug text-ink">
                  {nutrition.calcium.join(' · ')}
                </p>
              </div>
            )}
            {nutrition.iron.length > 0 && (
              <div className="rounded-2xl bg-surface2 px-3.5 py-3 ring-1 ring-line/70">
                <p className="text-[0.72rem] font-medium text-ink3">补铁来源</p>
                <p className="mt-1 text-[0.86rem] font-medium leading-snug text-ink">
                  {nutrition.iron.join(' · ')}
                </p>
              </div>
            )}
          </div>
        )}

        {/* 搭配要点 */}
        {tips.length > 0 && (
          <div>
            <p className="section-label">搭配要点</p>
            <ul className="mt-2 space-y-1.5">
              {tips.map((t, i) => (
                <li key={i} className="flex gap-2 text-[0.82rem] leading-relaxed text-ink2">
                  <span className="mt-[0.5rem] h-1 w-1 shrink-0 rounded-full bg-accent/70" />
                  {t}
                </li>
              ))}
            </ul>
          </div>
        )}

        {nutrition.proteinSources.length > 0 && (
          <p className="text-[0.76rem] leading-relaxed text-ink3">
            今天的蛋白质来源：
            {nutrition.proteinSources.join(' / ')}
            {nutrition.proteinSources.length >= 4 ? '（轮换得不错，别集中在一两样）' : '（可以再补一份蛋或奶）'}
          </p>
        )}
      </div>
    </section>
  )
}