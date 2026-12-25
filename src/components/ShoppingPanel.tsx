import { useMemo, useState } from 'react'
import { DAYS, RECIPE_MAP } from '@/hooks/useData'
import { useSettings } from '@/hooks/useSettings'
import { buildShoppingList, shoppingListToText, SHOPPING_CATEGORY_ORDER } from '@/lib/shopping'
import Icon from './Icon'

type Scope = 'today' | 'week' | 'all'

const SCOPES: { key: Scope; label: string }[] = [
  { key: 'today', label: '今天' },
  { key: 'week', label: '未来 7 天' },
  { key: 'all', label: '全部 42 天' },
]

const CHECK_KEY = 'yuezican.shopping.checked.v1'

/** 采购清单：折叠在菜谱页顶部 */
export default function ShoppingPanel() {
  const { currentDay } = useSettings()
  const [open, setOpen] = useState(false)
  const [scope, setScope] = useState<Scope>('week')
  const [checked, setChecked] = useState<Set<string>>(() => {
    try {
      return new Set(JSON.parse(localStorage.getItem(CHECK_KEY) || '[]'))
    } catch {
      return new Set()
    }
  })
  const [msg, setMsg] = useState('')

  const days = useMemo(() => {
    if (scope === 'today') return DAYS.filter((d) => d.day === currentDay)
    if (scope === 'week') return DAYS.filter((d) => d.day >= currentDay && d.day <= currentDay + 6)
    return DAYS
  }, [scope, currentDay])

  const items = useMemo(() => buildShoppingList(days, RECIPE_MAP), [days])

  const grouped = useMemo(() => {
    const g = new Map<string, typeof items>()
    for (const it of items) {
      if (!g.has(it.category)) g.set(it.category, [])
      g.get(it.category)!.push(it)
    }
    const order = [...SHOPPING_CATEGORY_ORDER, ...[...g.keys()].filter((k) => !SHOPPING_CATEGORY_ORDER.includes(k))]
    return order.filter((c) => g.has(c)).map((c) => [c, g.get(c)!] as const)
  }, [items])

  const toggle = (name: string) => {
    const next = new Set(checked)
    if (next.has(name)) next.delete(name)
    else next.add(name)
    setChecked(next)
    try {
      localStorage.setItem(CHECK_KEY, JSON.stringify([...next]))
    } catch {
      /* ignore */
    }
  }

  const title =
    scope === 'today'
      ? `产后第 ${currentDay} 天采购清单`
      : scope === 'week'
        ? `产后第 ${currentDay}–${currentDay + 6} 天采购清单`
        : '42 天月子期采购清单'

  const copyText = async () => {
    const text = shoppingListToText(
      items.map((i) => ({ ...i, amounts: checked.has(i.name) ? [] : i.amounts })),
      title,
    )
    try {
      await navigator.clipboard.writeText(text)
      setMsg('已复制，可直接发微信')
    } catch {
      setMsg('复制失败，请截图分享')
    }
    setTimeout(() => setMsg(''), 2600)
  }

  const share = async () => {
    const text = shoppingListToText(items, title)
    try {
      const nav = navigator as Navigator & { share?: (d: ShareData) => Promise<void> }
      if (nav.share) {
        await nav.share({ title, text })
        return
      }
      await navigator.clipboard.writeText(text)
      setMsg('已复制到剪贴板')
      setTimeout(() => setMsg(''), 2600)
    } catch {
      /* 取消 */
    }
  }

  const done = items.filter((i) => checked.has(i.name)).length

  return (
    <section className="card overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center gap-3 px-4 py-3.5 text-left"
        aria-expanded={open}
      >
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent-soft text-accent-deep">
          <Icon name="basket" size={18} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[0.9rem] font-semibold text-ink">采购清单</span>
          <span className="mt-0.5 block text-[0.75rem] text-ink2">
            {items.length} 种食材{done > 0 ? ` · 已买 ${done} 种` : ''} · 点开自动汇总
          </span>
        </span>
        <Icon
          name="chevron-down"
          size={17}
          className={`shrink-0 text-ink3 transition-transform duration-300 ${open ? 'rotate-180' : ''}`}
        />
      </button>

      <div className="collapse-grid" data-open={open}>
        <div className="collapse-inner">
          <div className="border-t border-line/70 px-4 pb-4 pt-3">
            <div className="flex gap-1.5">
              {SCOPES.map((s) => (
                <button
                  key={s.key}
                  type="button"
                  onClick={() => setScope(s.key)}
                  className={`chip ${
                    scope === s.key ? 'bg-accent text-white' : 'bg-canvas2 text-ink2'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>

            <div className="mt-3 flex gap-2">
              <button type="button" onClick={copyText} className="btn-soft flex-1">
                <Icon name="note" size={16} />
                复制清单
              </button>
              <button type="button" onClick={share} className="btn-ghost flex-1">
                <Icon name="share" size={16} />
                分享
              </button>
            </div>
            {msg && <p className="mt-2 text-[0.78rem] text-leaf">{msg}</p>}

            <div className="mt-4 space-y-4">
              {grouped.map(([cat, list]) => (
                <div key={cat}>
                  <p className="section-label mb-1.5">{cat}</p>
                  <div className="overflow-hidden rounded-2xl bg-surface2 ring-1 ring-line/60">
                    {list.map((it) => {
                      const isDone = checked.has(it.name)
                      return (
                        <button
                          key={it.name}
                          type="button"
                          onClick={() => toggle(it.name)}
                          className="flex w-full items-start gap-3 border-b border-line/50 px-3.5 py-2.5 text-left last:border-b-0"
                        >
                          <span
                            className={`mt-0.5 flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-[6px] border transition ${
                              isDone ? 'border-accent bg-accent text-white' : 'border-line bg-white'
                            }`}
                          >
                            {isDone && <Icon name="check" size={12} strokeWidth={3} />}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span
                              className={`block text-[0.88rem] ${
                                isDone ? 'text-ink3 line-through' : 'text-ink'
                              }`}
                            >
                              {it.name}
                              {it.amounts.length > 0 && (
                                <span className="ml-1.5 text-[0.74rem] text-ink3">
                                  {it.amounts.slice(0, 2).join(' / ')}
                                  {it.amounts.length > 2 ? ' …' : ''}
                                </span>
                              )}
                            </span>
                            <span className="mt-0.5 block text-[0.72rem] text-ink3">
                              {it.count} 道菜用到
                            </span>
                          </span>
                        </button>
                      )
                    })}
                  </div>
                </div>
              ))}
            </div>

            <p className="mt-4 rounded-2xl bg-accent-mist px-3.5 py-3 text-[0.76rem] leading-relaxed text-accent-deep">
              <b>采购提示</b>
              <br />
              · 术后前两周叶菜只买 2–3 天量，肉蛋奶可冷冻分装
              <br />
              · 干货（香菇、木耳、榛蘑）一次买够一个月的量
              <br />
              · 汤水食材分小份冷冻，吃多少取多少
              <br />
              · 涨奶期避开猪蹄与浓汤食材，回奶期避开韭菜
            </p>
          </div>
        </div>
      </div>
    </section>
  )
}
