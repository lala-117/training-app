/**
 * Stima del massimale (e1RM, "estimated 1 repetition maximum").
 *
 * Tre metodi:
 *
 * 1. RTS (Reactive Training Systems, M. Tuchscherer) — METODO PREDEFINITO.
 *    La tabella RTS dà la % del massimale per ripetizioni × RPE. Ha una struttura
 *    "diagonale": la % dipende solo dalle *ripetizioni effettive*
 *        e = ripetizioni + RIR,   con RIR = 10 − RPE (ripetizioni in riserva)
 *    Es. 3 rip @ RPE 8 → e = 3 + 2 = 5 → 86,3%.
 *    Quindi la tabella si memorizza come una sola sequenza indicizzata da e,
 *    a passi di 0,5 (RPE a mezzi punti). Valori intermedi: interpolazione lineare.
 *        e1RM = kg / (% / 100)
 *    Copertura: e da 1 a 15,5 (es. 12 rip @ RPE 6,5). Fuori → null.
 *
 * 2. Epley con RIR:
 *        e1RM = kg × (1 + e / 30),   e = ripetizioni + RIR
 *    Convenzione: se e = 1 (singola a RPE 10) l'e1RM è il carico stesso.
 *
 * 3. "Kg in più" (alzate olimpiche: snatch, clean, jerk e varianti).
 *    Nelle olimpiche non si cede per fatica ma per tecnica, quindi si chiede
 *    "quanti kg in più potevo fare oggi?" (0 / +2 / +5 / +10):
 *        e1RM = kg + kgInPiù
 *    Valido solo per alzate riuscite.
 *
 * Esempi della specifica (RTS):
 *   100 kg × 1 @ RPE 9 → 100 / 0,955 ≈ 104,7 kg
 *   100 kg × 1 @ RPE 8 → 100 / 0,922 ≈ 108,5 kg
 */

export type E1rmMethod = 'rts' | 'epley'

/** % del massimale per ripetizioni effettive e = 1, 1.5, 2, … 15.5 (tabella RTS). */
export const RTS_PERCENT_BY_EFFECTIVE_REPS: readonly number[] = [
  100, 97.8, 95.5, 93.9, 92.2, 90.7, 89.2, 87.8, 86.3, 85.0, // e = 1 … 5.5
  83.7, 82.4, 81.1, 79.9, 78.6, 77.4, 76.2, 75.1, 73.9, 72.3, // e = 6 … 10.5
  70.7, 69.4, 68.0, 66.7, 65.3, 64.0, 62.6, 61.3, 59.9, 58.6, // e = 11 … 15.5
]

const MIN_EFFECTIVE = 1
const MAX_EFFECTIVE = MIN_EFFECTIVE + (RTS_PERCENT_BY_EFFECTIVE_REPS.length - 1) * 0.5

function isValidInput(kg: number, reps: number, rpe: number): boolean {
  return (
    Number.isFinite(kg) && kg > 0 &&
    Number.isInteger(reps) && reps >= 1 &&
    Number.isFinite(rpe) && rpe >= 0 && rpe <= 10
  )
}

/** Ripetizioni effettive: ripetizioni fatte + ripetizioni in riserva (10 − RPE). */
export function effectiveReps(reps: number, rpe: number): number {
  return reps + (10 - rpe)
}

/** % del massimale secondo la tabella RTS, o null se fuori tabella. */
export function rtsPercent(reps: number, rpe: number): number | null {
  if (!Number.isInteger(reps) || reps < 1 || !(rpe >= 0 && rpe <= 10)) return null
  const e = effectiveReps(reps, rpe)
  if (e < MIN_EFFECTIVE || e > MAX_EFFECTIVE) return null
  const pos = (e - MIN_EFFECTIVE) / 0.5
  const lo = Math.floor(pos)
  const hi = Math.ceil(pos)
  const a = RTS_PERCENT_BY_EFFECTIVE_REPS[lo]!
  const b = RTS_PERCENT_BY_EFFECTIVE_REPS[hi]!
  return a + (b - a) * (pos - lo)
}

export function e1rmRts(kg: number, reps: number, rpe: number): number | null {
  if (!isValidInput(kg, reps, rpe)) return null
  const pct = rtsPercent(reps, rpe)
  return pct === null ? null : kg / (pct / 100)
}

export function e1rmEpley(kg: number, reps: number, rpe: number): number | null {
  if (!isValidInput(kg, reps, rpe)) return null
  const e = effectiveReps(reps, rpe)
  if (e <= 1) return kg
  return kg * (1 + e / 30)
}

/** Valori ammessi per la scala "kg in più" delle alzate olimpiche. */
export const KG_MORE_OPTIONS = [0, 2, 5, 10] as const

export function e1rmKgMore(kg: number, kgMore: number, success = true): number | null {
  if (!success || !(kg > 0) || !(kgMore >= 0) || !Number.isFinite(kgMore)) return null
  return kg + kgMore
}

/** e1RM da carico, ripetizioni e RPE con il metodo scelto nelle impostazioni. */
export function estimateE1rm(
  method: E1rmMethod,
  kg: number,
  reps: number,
  rpe: number,
): number | null {
  return method === 'rts' ? e1rmRts(kg, reps, rpe) : e1rmEpley(kg, reps, rpe)
}
