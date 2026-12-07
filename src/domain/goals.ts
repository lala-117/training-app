/**
 * Obiettivi: avanzamento e raggiungimento.
 *
 * - Obiettivo in kg su un esercizio: avanzamento = massimale attuale / target.
 *   Raggiunto quando il massimale attuale ≥ target; la data salvata è quella
 *   del massimale che lo ha fatto raggiungere.
 * - Obiettivi di tempo o ripetizioni (benchmark, skill): avanzamento manuale
 *   per ora; il calcolo automatico arriva con i WOD (Fase 2).
 * L'avanzamento è limitato a [0, 1].
 */
import type { CurrentMax } from './maxes'

export interface GoalLike {
  kind: 'kg' | 'time' | 'reps'
  exerciseId?: string
  target: number
  achievedAt: string | null
}

export function goalProgress(goal: GoalLike, max: CurrentMax | null): number | null {
  if (goal.achievedAt) return 1
  if (goal.kind !== 'kg' || !goal.exerciseId || !(goal.target > 0)) return null
  if (!max) return 0
  return Math.max(0, Math.min(1, max.kg / goal.target))
}

/** Data di raggiungimento se l'obiettivo è appena stato raggiunto, altrimenti null. */
export function goalAchievedOn(goal: GoalLike, max: CurrentMax | null): string | null {
  if (goal.achievedAt || goal.kind !== 'kg' || !goal.exerciseId || !max) return null
  return max.kg >= goal.target ? max.date : null
}
