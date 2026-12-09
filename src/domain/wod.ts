/**
 * Punteggi dei WOD (funzioni pure).
 *
 * Tipi di punteggio:
 *   time         For Time: tempo in secondi. Se non finito entro il time cap
 *                (cappedOut) conta il numero di ripetizioni fatte (`reps`).
 *   rounds_reps  AMRAP: round completi + ripetizioni del round incompleto.
 *   load         carico massimo (kg).
 *   reps / calories / distance   un numero (`value`).
 *
 * Confronto ("migliore"):
 *   - time: chi finisce batte sempre chi va in cap; tra chi finisce vince il
 *     tempo più basso; tra chi va in cap vince chi ha fatto più ripetizioni.
 *   - tutti gli altri: vince il numero più alto.
 * RX e scalato si confrontano separatamente: il miglior RX e il miglior risultato in
 * assoluto sono due record diversi (uno scalato non "batte" un RX).
 */
import { formatDuration } from '../lib/dates'

export type ScoreType = 'time' | 'rounds_reps' | 'load' | 'reps' | 'calories' | 'distance'

export interface Score {
  scoreType: ScoreType
  timeSec?: number
  rounds?: number
  reps?: number
  kg?: number
  value?: number
  cappedOut?: boolean
}

export interface ScoredResult extends Score {
  rx: boolean
  date: string
}

const num = (n: number) => (Number.isInteger(n) ? String(n) : String(n).replace('.', ','))

/** Testo del punteggio, es. "4:32", "12 round + 5", "cap · 180 rip", "85 kg". */
export function formatScore(s: Score): string {
  switch (s.scoreType) {
    case 'time':
      if (s.cappedOut) return s.reps !== undefined ? `cap · ${s.reps} rip` : 'cap'
      return s.timeSec !== undefined ? formatDuration(s.timeSec) : '—'
    case 'rounds_reps':
      if (s.rounds === undefined) return '—'
      return s.reps ? `${s.rounds} round + ${s.reps}` : `${s.rounds} round`
    case 'load':
      return s.kg !== undefined ? `${num(s.kg)} kg` : '—'
    case 'reps':
      return s.value !== undefined ? `${num(s.value)} rip` : '—'
    case 'calories':
      return s.value !== undefined ? `${num(s.value)} cal` : '—'
    case 'distance':
      return s.value !== undefined ? `${num(s.value)} m` : '—'
  }
}

/** Il punteggio contiene i dati minimi per il suo tipo? */
export function isCompleteScore(s: Score): boolean {
  switch (s.scoreType) {
    case 'time': return s.cappedOut ? true : s.timeSec !== undefined && s.timeSec > 0
    case 'rounds_reps': return s.rounds !== undefined && s.rounds >= 0
    case 'load': return s.kg !== undefined && s.kg > 0
    default: return s.value !== undefined && s.value >= 0
  }
}

/** < 0 se `a` è migliore di `b`, > 0 se peggiore, 0 se pari. Stesso tipo di punteggio. */
export function compareScores(a: Score, b: Score): number {
  switch (a.scoreType) {
    case 'time': {
      if (Boolean(a.cappedOut) !== Boolean(b.cappedOut)) return a.cappedOut ? 1 : -1
      if (a.cappedOut) return (b.reps ?? 0) - (a.reps ?? 0)
      return (a.timeSec ?? Infinity) - (b.timeSec ?? Infinity)
    }
    case 'rounds_reps':
      return (b.rounds ?? 0) - (a.rounds ?? 0) || (b.reps ?? 0) - (a.reps ?? 0)
    case 'load':
      return (b.kg ?? 0) - (a.kg ?? 0)
    default:
      return (b.value ?? 0) - (a.value ?? 0)
  }
}

export interface Bests<T> {
  rx: T | null // miglior risultato RX
  any: T | null // miglior risultato in assoluto (RX o scalato)
}

/** Migliori risultati; a parità vince il più vecchio (il record è di chi l'ha fatto per primo). */
export function bestResults<T extends ScoredResult>(results: readonly T[]): Bests<T> {
  const valid = results.filter(isCompleteScore)
  const pick = (list: T[]) =>
    list.reduce<T | null>((best, r) => {
      if (!best) return r
      const c = compareScores(r, best)
      return c < 0 || (c === 0 && r.date < best.date) ? r : best
    }, null)
  return { rx: pick(valid.filter((r) => r.rx)), any: pick(valid) }
}

/**
 * Numero da mettere su un grafico (asse "più alto = meglio" tranne il tempo):
 *   time → secondi (null se in cap: si mostra a parte);
 *   rounds_reps → ripetizioni totali se si sa quante ripetizioni ha un round,
 *                 altrimenti round + frazione (reps / 100) solo come ripiego;
 *   load → kg; altri → value.
 */
export function scoreNumber(s: Score, repsPerRound?: number): number | null {
  switch (s.scoreType) {
    case 'time': return s.cappedOut ? null : s.timeSec ?? null
    case 'rounds_reps':
      if (s.rounds === undefined) return null
      return repsPerRound && repsPerRound > 0 ? s.rounds * repsPerRound + (s.reps ?? 0) : s.rounds + (s.reps ?? 0) / 100
    case 'load': return s.kg ?? null
    default: return s.value ?? null
  }
}

/** Ripetizioni di un round (somma dei movimenti a ripetizioni), per gli AMRAP. */
export function repsPerRound(items: readonly { reps?: number }[]): number | undefined {
  const reps = items.map((i) => i.reps).filter((r): r is number => r !== undefined && r > 0)
  return reps.length ? reps.reduce((a, b) => a + b, 0) : undefined
}
