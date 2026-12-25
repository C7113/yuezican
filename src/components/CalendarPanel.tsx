import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useSettings } from '@/hooks/useSettings'
import { DAYS } from '@/hooks/useData'
import { PHASES, phaseOfDay } from '@/data/phases'
import Icon from './Icon'

const WEEKDAYS = ['一', '二', '三', '四', '五', '六', '日']

const PHASE_TONE: Record<string, string> = {
  P1: 'bg-sky-100/80 text-sky-700',
  P2: 'bg-sage-soft text-sage-deep',
  P3: 'bg-accent-soft text-accent-deep',
  P4: 'bg-orange-100/80 text-orange-700',
  P5: 'bg-rose-soft text-rose',
  P6: 'bg-stone-100/80 text-stone-500',
}

/** 42 天日历，收在今日页底部；点任意一天切到那天的食谱 */
export default function CalendarPanel() {
  const { currentDay, setDay, settings } = useSettings()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)

  const planMap = useMemo(() => new Map(DAYS.map((d) => [d.day, d])), [])

  const offset = useMemo(() => {
    if (!settings.surgeryDate) return 0
    const [y, m, d] = settings.surgeryDate.split('-').map(Number)
    if (!y || !m || !d) return 0
    return (new Date(y, m - 1, d).getDay() + 6) % 7
  }, [settings.surgeryDate])

  const cells = useMemo(() => {
    const arr: (number | null)[] = Array(offset).fill(null)
    for (let i = 1; i <= 42; i++) arr.push(i)
    while (arr.length % 7 !== 0) arr.push(null)
    return arr
  }, [offset])

  return (
    <section className="card overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center gap-3 px-4 py-3.5 text-left"
        aria-expanded={open}
      >
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-canvas2 text-ink2">
          <Icon name="calendar" size={18} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[0.9rem] font-semibold text-ink">42 天日历</span>
          <span className="mt-0.5 block text-[0.75rem] text-ink2">
            {planMap.get(currentDay)?.theme ?? '点开选择任意一天'}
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
          <div className="px-4 pb-4">
            <div className="mb-1.5 grid grid-cols-7 text-center text-[0.68rem] text-ink3">
              {WEEKDAYS.map((w) => (
                <span key={w}>{w}</span>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-1">
              {cells.map((day, i) => {
                if (day === null) return <div key={`x${i}`} />
                const phase = phaseOfDay(day)
                const isToday = day === currentDay
                return (
                  <button
                    key={day}
                    type="button"
                    onClick={() => {
                      setDay(day)
                      navigate('/recipes')
                    }}
                    className={`flex aspect-square items-center justify-center rounded-xl text-[0.78rem] font-medium transition ${
                      isToday
                        ? 'bg-accent text-white shadow-card'
                        : `${PHASE_TONE[phase?.id ?? 'P6']} active:scale-95`
                    }`}
                    aria-label={`第 ${day} 天`}
                  >
                    {day}
                  </button>
                )
              })}
            </div>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {PHASES.map((p) => (
                <span key={p.id} className={`chip ${PHASE_TONE[p.id]}`}>
                  {p.name}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
