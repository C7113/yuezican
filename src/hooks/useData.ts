import { useMemo } from 'react'
import recipesJson from '@/data/recipes.json'
import daysJson from '@/data/days.json'
import aversionsJson from '@/data/aversions.json'
import remindersJson from '@/data/reminders.json'
import dayNutritionJson from '@/data/day-nutrition.json'
import type { Aversion, DayPlan, PhaseId, Recipe, Reminder } from '@/types'
import { phaseOfDay } from '@/data/phases'

export const RECIPES = recipesJson as Recipe[]
export const DAYS = daysJson as DayPlan[]
export const AVERSIONS = aversionsJson as Aversion[]
export const REMINDERS = remindersJson as Reminder[]

/** 每天的营养小结（由 scripts/plan-days.mjs 生成，和排餐同源） */
export interface DayNutrition {
  day: number
  phase: string
  kcal: number
  protein: number
  kcalTarget: [number, number]
  proteinTarget: [number, number]
  vegG: number
  proteinSources: string[]
  calcium: string[]
  iron: string[]
  has: {
    soup: boolean
    fruit: boolean
    darkVeg: boolean
    coarse: boolean
    dairy: boolean
    nut: boolean
  }
  tips: string[]
}

export const DAY_NUTRITION = dayNutritionJson as DayNutrition[]

export function useDayNutrition(day: number) {
  return useMemo(() => DAY_NUTRITION.find((d) => d.day === day), [day])
}

/** id → 实体 索引，供展示层把 id 换成名称 */
export const RECIPE_MAP = new Map(RECIPES.map((r) => [r.id, r]))

export function useRecipeMap() {
  return useMemo(() => new Map(RECIPES.map((r) => [r.id, r])), [])
}

export function useDayPlan(day: number) {
  return useMemo(() => DAYS.find((d) => d.day === day), [day])
}

/** 当天生效的提醒：每日 + 第 N 天起 + 当天一次性 */
export function useActiveReminders(day: number) {
  return useMemo(() => {
    return REMINDERS.filter((r) => {
      if (r.frequency === 'daily') return true
      if (r.frequency === 'fromDay') {
        if ((r.fromDay ?? 99) > day) return false
        return r.endDay === undefined || day <= r.endDay
      }
      if (r.frequency === 'once') return r.day === day
      return false
    }).sort((a, b) => b.priority - a.priority)
  }, [day])
}

/** 当天生效的忌口：全程 + 阶段 + 当天特别标注 */
export function useActiveTaboos(day: number, phaseId?: string) {
  return useMemo(() => {
    const phase = (phaseId ?? phaseOfDay(day)?.id) as PhaseId | undefined
    return AVERSIONS.filter(
      (a) =>
        a.scope === 'all' ||
        (a.scope === 'phase' && phase !== undefined && a.phases.includes(phase)) ||
        (a.scope === 'condition' && a.conditions.length === 0),
    )
  }, [day, phaseId])
}



