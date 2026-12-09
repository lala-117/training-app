/**
 * Obiettivi: avanzamento e raggiungimento.
 *
 * - Obiettivo in kg su un esercizio: avanzamento = massimale attuale / target.
 *   Raggiunto quando il massimale attuale ≥ target; la data salvata è quella
 *   del massimale che lo ha fatto raggiungere.
 * - Obiettivo su un WOD (workoutId), di tempo ("Fran sotto 5:00") o di
 *   ripetizioni/round ("Cindy 20 round"): conta solo i risultati RX.
 *   Tempo: raggiunto con un tempo ≤ target senza cap; avanzamento = target / miglior tempo.
 *   Ripetizioni: target confrontato con `value`, oppure con i round per gli AMRAP;
 *   avanzamento = miglior valore / target. La data è quella della prima seduta che lo raggiunge.
 * - Obiettivi di skill: avanzamento manuale per ora.
 * L'avanzamento è limitato a [0, 1].
 */
import type { CurrentMax } from './maxes'
import type { ScoredResult } from './wod'

export interface GoalLike {
  kind: 'kg' | 'time' | 'reps'
  exerciseId?: string
  workoutId?: string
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

/** Valore del risultato rispetto all'obiettivo (null se non confrontabile). */
function goalValue(goal: GoalLike, r: ScoredResult): number | null {
  if (!r.rx) return null
  if (goal.kind === 'time') return r.scoreType === 'time' && !r.cappedOut && r.timeSec ? r.timeSec : null
  if (goal.kind === 'reps') {
    if (r.scoreType === 'rounds_reps') return r.rounds ?? null
    if (r.scoreType === 'time') return null
    return r.value ?? null
  }
  return null
}

const meets = (goal: GoalLike, v: number) => (goal.kind === 'time' ? v <= goal.target : v >= goal.target)

/** Obiettivo su un WOD: data della prima seduta RX che lo raggiunge, o null. */
export function wodGoalAchievedOn(goal: GoalLike, results: readonly ScoredResult[]): string | null {
  if (goal.achievedAt || !goal.workoutId || goal.kind === 'kg' || !(goal.target > 0)) return null
  const hit = [...results].sort((a, b) => a.date.localeCompare(b.date)).find((r) => {
    const v = goalValue(goal, r)
    return v !== null && meets(goal, v)
  })
  return hit?.date ?? null
}

/** Avanzamento [0, 1] di un obiettivo su un WOD (null se non applicabile). */
export function wodGoalProgress(goal: GoalLike, results: readonly ScoredResult[]): number | null {
  if (goal.achievedAt) return 1
  if (!goal.workoutId || goal.kind === 'kg' || !(goal.target > 0)) return null
  const values = results.map((r) => goalValue(goal, r)).filter((v): v is number => v !== null && v > 0)
  if (!values.length) return 0
  const p = goal.kind === 'time' ? goal.target / Math.min(...values) : Math.max(...values) / goal.target
  return Math.max(0, Math.min(1, p))
}
