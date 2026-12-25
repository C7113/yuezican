import type { Recipe } from '@/types'

export function kcalOf(r?: Recipe): number {
  if (!r) return 0
  const n = Number(String(r.nutrition?.kcal ?? '').replace(/[^\d.]/g, ''))
  return Number.isNaN(n) ? 0 : n
}

export function proteinOf(r?: Recipe): number {
  if (!r) return 0
  const n = Number(String(r.nutrition?.protein ?? '').replace(/[^\d.]/g, ''))
  return Number.isNaN(n) ? 0 : n
}

export function plural(n: number, unit = '个'): string {
  return `${n}${unit}`
}
