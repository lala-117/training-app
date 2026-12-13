/**
 * Massimale attuale di un esercizio.
 *
 * Regola: si usa il massimale su 1 ripetizione con la DATA PIÙ RECENTE
 * (a parità di data, il più alto). Il più recente rappresenta meglio la forza
 * di oggi di un record vecchio di anni. Se esistono solo massimali su più
 * ripetizioni, si stima l'1RM con la tabella RTS a RPE 10 (es. 5 rip = 86,3%)
 * e il risultato è marcato come stimato.
 *
 * Le date possono essere approssimative ("2025", "2025-03"): per ordinarle si
 * usa l'inizio del periodo.
 */
import { approxToDate } from '../lib/dates'
import { e1rmRts } from './e1rm'

export interface MaxLike {
  exerciseId: string
  kg: number
  reps: number
  date: string
  deletedAt?: string | null
}

export interface CurrentMax {
  kg: number
  date: string
  estimated: boolean
}

export function currentMax(maxes: readonly MaxLike[], exerciseId: string): CurrentMax | null {
  const mine = maxes.filter((m) => m.exerciseId === exerciseId && !m.deletedAt && m.kg > 0)
  if (mine.length === 0) return null
  const byRecency = (a: MaxLike, b: MaxLike) => {
    const da = approxToDate(a.date)
    const dbb = approxToDate(b.date)
    return da === dbb ? b.kg - a.kg : da < dbb ? 1 : -1
  }
  const singles = mine.filter((m) => m.reps === 1).sort(byRecency)
  if (singles[0]) return { kg: singles[0].kg, date: singles[0].date, estimated: false }
  for (const m of [...mine].sort(byRecency)) {
    const est = e1rmRts(m.kg, m.reps, 10)
    if (est !== null) return { kg: Math.round(est * 2) / 2, date: m.date, estimated: true }
  }
  return null
}

/**
 * Massimale di riferimento per calcolare % e kg: quello dell'esercizio stesso o,
 * se manca, quello dell'esercizio "genitore" (es. squat snatch → snatch).
 */
export function referenceMax(
  maxes: readonly MaxLike[],
  exerciseId: string,
  fallback: Readonly<Record<string, string>>,
): (CurrentMax & { fromExerciseId: string }) | null {
  const own = currentMax(maxes, exerciseId)
  if (own) return { ...own, fromExerciseId: exerciseId }
  const parent = fallback[exerciseId]
  const inherited = parent ? currentMax(maxes, parent) : null
  return inherited && parent ? { ...inherited, fromExerciseId: parent } : null
}

export interface LiftForPr {
  exerciseId: string
  kg: number
  reps: number
  successfulReps: number
}

/**
 * Alzate che superano il massimale attuale: singole riuscite (o serie con
 * almeno 1 ripetizione riuscita) con carico maggiore del massimale.
 * Restituisce il carico più alto per esercizio.
 */
export function newMaxCandidates(
  lifts: readonly LiftForPr[],
  maxes: readonly MaxLike[],
): { exerciseId: string; kg: number; previousKg: number | null }[] {
  const best = new Map<string, number>()
  for (const l of lifts) {
    if (l.successfulReps < 1 || !(l.kg > 0)) continue
    best.set(l.exerciseId, Math.max(best.get(l.exerciseId) ?? 0, l.kg))
  }
  const out: { exerciseId: string; kg: number; previousKg: number | null }[] = []
  for (const [exerciseId, kg] of best) {
    const cur = currentMax(maxes, exerciseId)
    const prevSingles = maxes.filter((m) => m.exerciseId === exerciseId && m.reps === 1 && !m.deletedAt)
    const bestEver = Math.max(0, ...prevSingles.map((m) => m.kg))
    if (kg > bestEver && (cur === null || kg > cur.kg)) {
      out.push({ exerciseId, kg, previousKg: cur?.kg ?? null })
    }
  }
  return out
}
