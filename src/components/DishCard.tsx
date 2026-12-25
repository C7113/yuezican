import { useState } from 'react'
import type { Recipe } from '@/types'
import StepList from './StepList'
import { kcalOf, proteinOf } from '@/lib/format'
import Icon from './Icon'

const CATEGORY_LABEL: Record<string, string> = {
  staple: '主食',
  protein: '荤菜',
  veggie: '素菜',
  soup: '汤羹',
  snack: '加餐',
  tonic: '调理',
}

export default function DishCard({ recipe }: { recipe: Recipe }) {
  const [open, setOpen] = useState(false)

  return (
    <article className="card overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-start gap-3 px-4 py-3.5 text-left"
        aria-expanded={open}
      >
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-2">
            <span className="text-[0.98rem] font-semibold text-ink">{recipe.name}</span>
            <span className="chip bg-canvas2 text-ink2">
              {CATEGORY_LABEL[recipe.category] ?? recipe.category}
            </span>
          </span>
          <span className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[0.74rem] text-ink3">
            <span className="inline-flex items-center gap-1">
              <Icon name="clock" size={12} />
              {recipe.duration}
            </span>
            <span>约 {kcalOf(recipe)} kcal</span>
            <span>蛋白 {proteinOf(recipe)}g</span>
            <span>{recipe.steps.length} 步</span>
          </span>
        </span>
        <Icon
          name="chevron-down"
          size={17}
          className={`mt-1 shrink-0 text-ink3 transition-transform duration-300 ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {open && (
        <div className="border-t border-line/70 bg-surface2/70 px-4 pb-4 pt-3.5">
          <ul className="mb-4 flex flex-wrap gap-1.5">
            {recipe.ingredients.map((ing, i) => (
              <li key={i} className="chip bg-white text-ink2 ring-1 ring-line/70">
                {ing.name} {ing.amount}
              </li>
            ))}
          </ul>

          <StepList steps={recipe.steps} />

          {recipe.substitutes.length > 0 && (
            <div className="mt-4 rounded-2xl bg-sage-soft/70 px-3.5 py-3">
              <p className="flex items-center gap-1.5 text-[0.8rem] font-semibold text-sage-deep">
                <Icon name="refresh" size={14} />
                没有它就换成
              </p>
              <p className="mt-1 text-[0.82rem] leading-relaxed text-ink2">
                {recipe.substitutes.join(' · ')}
              </p>
            </div>
          )}

          {recipe.substituteStaples.length > 0 && (
            <div className="mt-2.5 rounded-2xl bg-accent-mist px-3.5 py-3">
              <p className="flex items-center gap-1.5 text-[0.8rem] font-semibold text-accent-deep">
                <Icon name="utensils" size={14} />
                配套主食
              </p>
              <p className="mt-1 text-[0.82rem] leading-relaxed text-ink2">
                {recipe.substituteStaples.join(' · ')}
              </p>
            </div>
          )}

          {recipe.tips.length > 0 && (
            <ul className="mt-3 space-y-1">
              {recipe.tips.map((tip, i) => (
                <li key={i} className="flex gap-2 text-[0.8rem] leading-relaxed text-ink2">
                  <span className="mt-[0.5rem] h-1 w-1 shrink-0 rounded-full bg-ink3/50" />
                  {tip}
                </li>
              ))}
            </ul>
          )}

          {recipe.tabooFlags.length > 0 && (
            <p className="mt-3 flex items-start gap-1.5 text-[0.76rem] leading-relaxed text-rose">
              <Icon name="info" size={13} className="mt-0.5 shrink-0" />
              {recipe.tabooFlags.join('、')}
            </p>
          )}
        </div>
      )}
    </article>
  )
}
