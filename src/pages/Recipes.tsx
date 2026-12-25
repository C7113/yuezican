import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { RECIPES, RECIPE_MAP, useDayPlan } from '@/hooks/useData'
import { useSettings } from '@/hooks/useSettings'
import DishCard from '@/components/DishCard'
import TodayMenu from '@/components/TodayMenu'
import ShoppingPanel from '@/components/ShoppingPanel'
import Icon, { type IconName } from '@/components/Icon'
import type { RecipeCategory } from '@/types'

const FILTERS: { key: RecipeCategory | 'all'; label: string; icon: IconName }[] = [
  { key: 'all', label: '全部', icon: 'grid' },
  { key: 'staple', label: '主食', icon: 'list' },
  { key: 'protein', label: '荤菜', icon: 'utensils' },
  { key: 'veggie', label: '素菜', icon: 'sparkles' },
  { key: 'soup', label: '汤羹', icon: 'droplet' },
  { key: 'snack', label: '加餐', icon: 'bottle' },
]

export default function Recipes() {
  const [params] = useSearchParams()
  const { currentDay } = useSettings()
  const [tab, setTab] = useState<'today' | 'all'>(params.get('tab') === 'all' ? 'all' : 'today')
  const [cat, setCat] = useState<RecipeCategory | 'all'>('all')
  const [q, setQ] = useState(params.get('q') ?? '')
  const plan = useDayPlan(currentDay)

  useEffect(() => {
    const next = params.get('q') ?? ''
    setQ(next)
    if (next) {
      setTab('all')
      window.scrollTo({ top: 0 })
    }
  }, [params])

  const list = useMemo(() => {
    return RECIPES.filter((r) => {
      if (cat !== 'all' && r.category !== cat) return false
      if (!q.trim()) return true
      const s = q.trim().toLowerCase()
      return (
        r.name.toLowerCase().includes(s) ||
        r.ingredients.some((i) => i.name.toLowerCase().includes(s))
      )
    })
  }, [cat, q])

  return (
    <div className="pb-32">
      <header className="px-4 pt-6">
        <p className="text-[0.74rem] font-medium tracking-[0.12em] text-ink3">RECIPES</p>
        <h1 className="mt-1.5 text-[1.45rem] font-bold tracking-tightest text-ink">菜谱</h1>
        <p className="mt-1.5 text-[0.82rem] text-ink2">今天要做的菜在这里，一步步照着做</p>
      </header>

      <main className="space-y-4 px-4 pt-4">
        {/* 采购清单（折叠） */}
        <ShoppingPanel />

        {/* 今天 / 全部 */}
        <div className="flex rounded-2xl bg-canvas2 p-1">
          {(
            [
              ['today', `今天 · 第 ${currentDay} 天`],
              ['all', '全部菜谱'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`btn flex-1 ${
                tab === key ? 'bg-surface text-accent-deep shadow-card' : 'bg-transparent text-ink2'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {tab === 'today' ? (
          <TodayMenu plan={plan} recipeMap={RECIPE_MAP} />
        ) : (
          <>
            <div className="card p-3">
              <div className="flex items-center gap-2.5">
                <Icon name="list" size={17} className="shrink-0 text-ink3" />
                <input
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="搜索菜名或食材"
                  className="w-full bg-transparent text-[0.92rem] text-ink outline-none placeholder:text-ink3"
                />
                {q && (
                  <button
                    type="button"
                    onClick={() => setQ('')}
                    className="shrink-0 rounded-lg px-2 py-1 text-[0.75rem] text-ink3"
                  >
                    清除
                  </button>
                )}
              </div>
              <div className="mt-2.5 flex gap-1.5 overflow-x-auto pb-0.5">
                {FILTERS.map((f) => (
                  <button
                    key={f.key}
                    type="button"
                    onClick={() => setCat(f.key)}
                    className={`chip shrink-0 transition ${
                      cat === f.key ? 'bg-accent text-white' : 'bg-canvas2 text-ink2'
                    }`}
                  >
                    <Icon name={f.icon} size={12} />
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2.5">
              {list.length === 0 && (
                <p className="card px-4 py-8 text-center text-[0.85rem] text-ink3">
                  没有匹配的菜谱，换个菜名或食材试试。
                </p>
              )}
              {list.map((r) => (
                <DishCard key={r.id} recipe={r} />
              ))}
            </div>
          </>
        )}
      </main>
    </div>
  )
}
