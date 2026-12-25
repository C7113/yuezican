import { useMemo, useState } from 'react'
import type { DayPlan, Recipe } from '@/types'
import { cookTasks, daySummary, prepTasks } from '@/lib/cookMode'
import Icon from './Icon'

/**
 * 今天要做的菜：提前准备 + 按时间轴做菜。
 * 放在「菜谱」页的"今天"标签下。
 */
export default function TodayMenu({
  plan,
  recipeMap,
}: {
  plan?: DayPlan
  recipeMap: Map<string, Recipe>
}) {
  const [open, setOpen] = useState<Record<string, boolean>>({})
  const tasks = useMemo(() => cookTasks(plan, recipeMap), [plan, recipeMap])
  const preps = useMemo(() => prepTasks(plan, recipeMap), [plan, recipeMap])
  const summary = useMemo(() => daySummary(tasks), [tasks])

  if (!plan) {
    return (
      <p className="card px-4 py-8 text-center text-[0.85rem] text-ink3">这一天还没有排餐。</p>
    )
  }

  return (
    <div className="space-y-4">
      {/* 概览 */}
      <div className="card flex items-center gap-4 p-4">
        <div className="text-center">
          <p className="stat-num text-accent-deep">{summary.dishCount}</p>
          <p className="mt-1 text-[0.68rem] text-ink3">道菜</p>
        </div>
        <div className="h-9 w-px bg-line" />
        <div className="text-center">
          <p className="stat-num text-accent-deep">{Math.round((summary.minutes / 60) * 10) / 10}</p>
          <p className="mt-1 text-[0.68rem] text-ink3">小时</p>
        </div>
        <div className="h-9 w-px bg-line" />
        <div className="min-w-0 flex-1">
          <p className="text-[0.88rem] font-semibold text-ink">{plan.theme}</p>
          <p className="mt-0.5 text-[0.75rem] text-ink2">{tasks.length} 个餐次，按时间做就行</p>
        </div>
      </div>

      {/* 提前准备 */}
      {preps.length > 0 && (
        <section>
          <div className="mb-2 flex items-center gap-2">
            <Icon name="clock" size={15} className="text-amber" />
            <p className="section-label">提前准备</p>
          </div>
          <div className="space-y-2">
            {preps.map((p) => (
              <div key={p.title} className="card p-3.5 ring-1 ring-amber/25">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-[0.9rem] font-semibold text-ink">{p.title}</p>
                  <span className="chip shrink-0 bg-amber-soft text-amber">{p.when}</span>
                </div>
                <p className="mt-1.5 text-[0.82rem] leading-relaxed text-ink2">{p.detail}</p>
                <p className="mt-1.5 text-[0.73rem] text-ink3">用到：{p.dishes.join('、')}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 今日任务 */}
      <section>
        <div className="mb-2 flex items-center gap-2">
          <Icon name="list" size={15} className="text-accent" />
          <p className="section-label">今日任务</p>
        </div>
        <div className="space-y-3">
          {tasks.map((t) => (
            <div key={t.label} className="card overflow-hidden">
              <div className="flex items-center justify-between bg-accent-mist px-4 py-2.5">
                <div className="flex items-baseline gap-2">
                  <span className="text-[0.92rem] font-semibold text-accent-deep">{t.label}</span>
                  <span className="text-[0.76rem] text-ink2">{t.time}</span>
                </div>
                {t.stapleOptions.length > 0 && (
                  <span className="truncate text-[0.71rem] text-ink3">
                    主食 {t.stapleOptions.join(' / ')}
                  </span>
                )}
              </div>
              <div className="divide-y divide-line/60">
                {t.dishes.map((d) => {
                  const recipe = recipeMap.get(d.id)
                  const key = `${t.label}-${d.id}`
                  const isOpen = open[key]
                  return (
                    <div key={d.id}>
                      <button
                        type="button"
                        onClick={() => setOpen((o) => ({ ...o, [key]: !o[key] }))}
                        className="flex w-full items-center gap-3 px-4 py-3 text-left"
                      >
                        <span className="min-w-0 flex-1">
                          <span className="block text-[0.94rem] font-medium text-ink">{d.name}</span>
                          <span className="mt-0.5 block text-[0.73rem] text-ink3">
                            约 {d.minutes} 分钟 · {d.steps} 步
                          </span>
                        </span>
                        <span
                          className={`shrink-0 rounded-full px-2.5 py-1 text-[0.74rem] transition ${
                            isOpen ? 'bg-accent-soft text-accent-deep' : 'bg-canvas2 text-ink2'
                          }`}
                        >
                          {isOpen ? '收起' : '做法'}
                        </span>
                      </button>
                      {isOpen && recipe && (
                        <div className="border-t border-line/60 bg-surface2/70 px-4 pb-4 pt-3.5">
                          <ul className="mb-3.5 flex flex-wrap gap-1.5">
                            {recipe.ingredients.map((ing, i) => (
                              <li key={i} className="chip bg-white text-ink2 ring-1 ring-line/70">
                                {ing.name} {ing.amount}
                              </li>
                            ))}
                          </ul>
                          <ol className="space-y-3">
                            {recipe.steps.map((s, i) => (
                              <li key={i} className="flex gap-2.5">
                                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-accent-soft text-[0.65rem] font-semibold text-accent-deep">
                                  {i + 1}
                                </span>
                                <div className="min-w-0 flex-1">
                                  <p className="text-[0.87rem] leading-relaxed text-ink">{s.text}</p>
                                  <div className="mt-0.5 flex flex-wrap items-center gap-2">
                                    {s.time && (
                                      <span className="text-[0.71rem] text-ink3">⏱ {s.time}</span>
                                    )}
                                    {s.tip && (
                                      <span className="rounded-lg bg-amber-soft px-1.5 py-0.5 text-[0.71rem] text-amber">
                                        {s.tip}
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </li>
                            ))}
                          </ol>
                          {recipe.substitutes.length > 0 && (
                            <p className="mt-3 rounded-xl bg-sage-soft/70 px-3 py-2 text-[0.79rem] leading-relaxed text-sage-deep">
                              🔁 没有{recipe.name}就换：
                              {recipe.substitutes.map((id) => recipeMap.get(id)?.name ?? id).join('、')}
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
              {t.note && (
                <p className="bg-accent-mist px-4 py-2 text-[0.79rem] text-accent-deep">{t.note}</p>
              )}
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}
