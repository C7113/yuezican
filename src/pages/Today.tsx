import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useSettings } from '@/hooks/useSettings'
import { useDayPlan, useRecipeMap } from '@/hooks/useData'
import { useFeeding, humanMinutes } from '@/hooks/useFeeding'
import { phaseOfDay } from '@/data/phases'
import Icon from '@/components/Icon'
import CalendarPanel from '@/components/CalendarPanel'
import NutritionCard from '@/components/NutritionCard'
import { cookTasks, daySummary } from '@/lib/cookMode'

/**
 * 今日 = 一页概览
 * 只放三件事：现在处于第几天、今天要做什么、下一步去哪。
 */
export default function Today() {
  const { settings, currentDay, setDay, autoDay } = useSettings()
  const day = currentDay
  const plan = useDayPlan(day)
  const recipeMap = useRecipeMap()
  const { stats } = useFeeding()
  const phase = useMemo(() => phaseOfDay(day), [day])
  const summary = useMemo(() => daySummary(cookTasks(plan, recipeMap)), [plan, recipeMap])

  return (
    <div className="pb-32">
      {/* ============ Hero ============ */}
      <header className="px-4 pt-6">
        <div className="relative overflow-hidden rounded-4xl bg-gradient-to-br from-[#FBE6D3] via-[#F9EFE4] to-[#EEF2EA] p-5 shadow-lift">
          <div
            className="pointer-events-none absolute -right-10 -top-12 h-40 w-40 rounded-full bg-white/40 blur-2xl"
            aria-hidden
          />
          <div className="relative">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[0.74rem] font-medium tracking-[0.12em] text-ink3">剖宫产恢复</p>
                <p className="mt-1.5 flex items-baseline gap-1">
                  <span className="text-[3.1rem] font-semibold leading-none tracking-tightest text-accent-deep">
                    {day}
                  </span>
                  <span className="text-[0.95rem] font-medium text-accent-deep/70">天</span>
                </p>
              </div>
              {phase && (
                <span className="chip bg-white/70 text-accent-deep ring-1 ring-white/80">
                  {phase.id} · {phase.name}
                </span>
              )}
            </div>

            <h1 className="mt-4 text-[1.12rem] font-semibold leading-snug text-ink">
              {plan?.theme ?? phase?.theme ?? '恢复中'}
            </h1>
            {plan?.focus?.length ? (
              <ul className="mt-2 space-y-1">
                {plan.focus.map((f, i) => (
                  <li key={i} className="flex gap-2 text-[0.83rem] leading-relaxed text-ink2">
                    <span className="mt-[0.55rem] h-1 w-1 shrink-0 rounded-full bg-accent/60" />
                    {f}
                  </li>
                ))}
              </ul>
            ) : null}

            {settings.dayMode === 'auto' && settings.surgeryDate && (
              <p className="mt-3 text-[0.74rem] text-ink3">
                手术日 {settings.surgeryDate}
                {autoDay && autoDay > 42 ? ' · 已超过 42 天，仍可回看前 42 天' : ''}
              </p>
            )}

            <div className="mt-4 flex items-center gap-2">
              <button
                type="button"
                onClick={() => setDay(day - 1)}
                disabled={day <= 1}
                className="btn flex-1 bg-white/70 text-ink2 ring-1 ring-white/80 disabled:opacity-40"
              >
                <Icon name="chevron-left" size={16} />
                前一天
              </button>
              <input
                type="number"
                min={1}
                max={42}
                value={day}
                onChange={(e) => {
                  const v = Number(e.target.value)
                  if (v >= 1 && v <= 42) setDay(v)
                }}
                className="w-14 shrink-0 rounded-2xl bg-white/80 px-2 py-3 text-center text-[0.95rem] font-semibold text-accent-deep ring-1 ring-white/80 outline-none"
                aria-label="产后天数"
              />
              <button
                type="button"
                onClick={() => setDay(day + 1)}
                disabled={day >= 42}
                className="btn flex-1 bg-white/70 text-ink2 ring-1 ring-white/80 disabled:opacity-40"
              >
                后一天
                <Icon name="chevron-right" size={16} />
              </button>
            </div>
          </div>
        </div>
      </header>

      <main className="space-y-4 px-4 pt-4">
        {/* ============ 今日营养搭配 ============ */}
        <NutritionCard day={day} />

        {/* ============ 今天要做的菜 ============ */}
        <Link
          to="/recipes"
          className="card flex items-center gap-4 p-4 transition active:scale-[0.99]"
        >
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-accent-soft text-accent-deep">
            <Icon name="utensils" size={24} />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[0.95rem] font-semibold text-ink">今天要做的菜</p>
            <p className="mt-1 text-[0.8rem] text-ink2">
              {summary.dishCount} 道菜 · 约 {Math.round((summary.minutes / 60) * 10) / 10} 小时 · 含提前准备
            </p>
          </div>
          <Icon name="chevron-right" size={18} className="shrink-0 text-ink3" />
        </Link>

        {/* ============ 快捷入口 ============ */}
        <div className="grid grid-cols-2 gap-3">
          <Link to="/feeding" className="card p-4 transition active:scale-[0.99]">
            <div className="flex items-center justify-between">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-soft text-rose">
                <Icon name="bottle" size={19} />
              </span>
              {stats.sinceLast !== null && (
                <span className="text-[0.68rem] text-ink3">今日 {stats.count} 次</span>
              )}
            </div>
            <p className="mt-3 text-[0.88rem] font-semibold text-ink">喂奶记录</p>
            <p className="mt-1 text-[0.76rem] leading-snug text-ink2">
              {stats.sinceLast !== null ? (
                <>
                  距上次{' '}
                  <span className="font-semibold text-accent-deep">{humanMinutes(stats.sinceLast)}</span>
                </>
              ) : (
                '还没有记录'
              )}
            </p>
          </Link>

          <Link to="/journal" className="card p-4 transition active:scale-[0.99]">
            <div className="flex items-center justify-between">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-sage-soft text-sage-deep">
                <Icon name="note" size={19} />
              </span>
              <span className="text-[0.68rem] text-ink3">本地保存</span>
            </div>
            <p className="mt-3 text-[0.88rem] font-semibold text-ink">身体记录</p>
            <p className="mt-1 text-[0.76rem] leading-snug text-ink2">恶露 · 体重 · 体温 · 情绪</p>
          </Link>

          <Link to="/chat" className="card p-4 transition active:scale-[0.99]">
            <div className="flex items-center justify-between">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-soft text-amber">
                <Icon name="sparkles" size={19} />
              </span>
              <span className="text-[0.68rem] text-ink3">92 条知识</span>
            </div>
            <p className="mt-3 text-[0.88rem] font-semibold text-ink">营养问答</p>
            <p className="mt-1 text-[0.76rem] leading-snug text-ink2">能不能吃、怎么吃、替代</p>
          </Link>

          <Link to="/recipes" className="card p-4 transition active:scale-[0.99]">
            <div className="flex items-center justify-between">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-canvas2 text-ink2">
                <Icon name="basket" size={19} />
              </span>
              <Icon name="chevron-right" size={15} className="text-ink3" />
            </div>
            <p className="mt-3 text-[0.88rem] font-semibold text-ink">采购清单</p>
            <p className="mt-1 text-[0.76rem] leading-snug text-ink2">在菜谱页展开，自动汇总</p>
          </Link>
        </div>

        {/* ============ 日历（折叠） ============ */}
        <CalendarPanel />
      </main>
    </div>
  )
}


