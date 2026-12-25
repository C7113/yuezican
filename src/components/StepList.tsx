import type { RecipeStep } from '@/types'
import Icon from './Icon'

export default function StepList({ steps }: { steps: RecipeStep[] }) {
  if (!steps?.length) return null
  return (
    <ol className="space-y-3.5">
      {steps.map((s, i) => (
        <li key={i} className="flex gap-3">
          <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-accent-soft text-[0.72rem] font-semibold text-accent-deep">
            {i + 1}
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[0.9rem] leading-relaxed text-ink">{s.text}</p>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              {s.time && (
                <span className="inline-flex items-center gap-1 text-[0.72rem] text-ink3">
                  <Icon name="clock" size={11} />
                  {s.time}
                </span>
              )}
              {s.tip && (
                <span className="rounded-lg bg-amber-soft px-2 py-0.5 text-[0.72rem] leading-snug text-amber">
                  {s.tip}
                </span>
              )}
            </div>
          </div>
        </li>
      ))}
    </ol>
  )
}
