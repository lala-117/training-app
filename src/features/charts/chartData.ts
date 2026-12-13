/**
 * Serie settimanali per i grafici (funzioni pure, testate).
 *
 * Grafico 3 — volume settimanale per esercizio: volume load (kg) e numero di
 *   alzate riuscite per settimana ISO. Le settimane senza dati valgono 0.
 * Grafico 13 — carico settimanale: somma di sRPE × minuti per settimana, con
 *   sovrapposta la media delle 4 settimane PRECEDENTI (stesso "cronico" usato
 *   per il rapporto acuto/cronico, vedi domain/load.ts). La media è null finché
 *   non c'è almeno una seduta nelle 4 settimane precedenti.
 */
import { e1rmKgMore, estimateE1rm, type E1rmMethod } from '../../domain/e1rm'
import { weeklyLoads, type LoadSession } from '../../domain/load'
import { weeklyVolumeByExercise, type VolumeEntry } from '../../domain/volume'
import { isoWeekKey, weekStart } from '../../domain/week'

const MONTHS = ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic']

export interface Week {
  key: string
  label: string // lunedì della settimana, es. "7 dic"
}

/** Le ultime `count` settimane fino a quella di `today` inclusa, dalla più vecchia. */
export function lastWeeks(today: Date | string, count: number): Week[] {
  const monday = weekStart(today)
  const out: Week[] = []
  for (let i = count - 1; i >= 0; i--) {
    const d = new Date(monday)
    d.setUTCDate(monday.getUTCDate() - 7 * i)
    const local = new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())
    out.push({ key: isoWeekKey(local), label: `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}` })
  }
  return out
}

export function weeklyVolumeSeries(entries: readonly VolumeEntry[], weeks: readonly Week[], exerciseId: string | null) {
  const byWeek = weeklyVolumeByExercise(entries)
  const volume: number[] = []
  const lifts: number[] = []
  for (const w of weeks) {
    const m = byWeek.get(w.key)
    let v = 0
    let l = 0
    for (const [id, t] of m ?? []) {
      if (exerciseId !== null && id !== exerciseId) continue
      v += t.volumeKg
      l += t.lifts
    }
    volume.push(Math.round(v))
    lifts.push(l)
  }
  return { volume, lifts }
}

export function weeklyLoadSeries(sessions: readonly LoadSession[], today: Date | string, count: number) {
  const all = lastWeeks(today, count + 4)
  const loads = weeklyLoads(sessions)
  const values = all.map((w) => Math.round(loads.get(w.key) ?? 0))
  const weeks = all.slice(4)
  const load = values.slice(4)
  const chronic = weeks.map((_, i) => {
    const prev = values.slice(i, i + 4)
    return prev.some((v) => v > 0) ? Math.round(prev.reduce((a, b) => a + b, 0) / 4) : null
  })
  return { weeks, load, chronic }
}

/**
 * Grafico e1RM — massimale stimato nel tempo per un esercizio.
 * Per ogni seduta il valore più alto tra le serie che:
 *   - sono dell'esercizio (non complessi) e col bilanciere;
 *   - sono riuscite per intero;
 *   - hanno "kg in più" (olimpiche) oppure un RPE (metodo scelto nel Profilo).
 * Arrotondato a 0,5 kg.
 */
export interface E1rmSet {
  exerciseId?: string
  sessionId: string
  kg: number
  reps: number
  ok: number
  rpe?: number
  kgMore?: number
  implement?: string
}

export interface E1rmPoint {
  date: string // yyyy-mm-dd
  e1rm: number
  kg: number
  reps: number
  rpe?: number
  kgMore?: number
}

export function e1rmSeries(
  sets: readonly E1rmSet[],
  exerciseId: string | readonly string[],
  method: E1rmMethod,
  dateOf: (sessionId: string) => string | undefined,
): E1rmPoint[] {
  const best = new Map<string, E1rmPoint>()
  const ids = new Set(typeof exerciseId === 'string' ? [exerciseId] : exerciseId)
  for (const s of sets) {
    if (!ids.has(s.exerciseId ?? '') || (s.implement && s.implement !== 'barbell') || s.ok < s.reps) continue
    const date = dateOf(s.sessionId)
    if (!date) continue
    const value = s.kgMore !== undefined
      ? e1rmKgMore(s.kg, s.kgMore)
      : s.rpe !== undefined ? estimateE1rm(method, s.kg, s.reps, s.rpe) : null
    if (value === null || !Number.isFinite(value)) continue
    const e1rm = Math.round(value * 2) / 2
    const prev = best.get(date)
    if (!prev || e1rm > prev.e1rm) {
      best.set(date, {
        date, e1rm, kg: s.kg, reps: s.reps,
        ...(s.rpe !== undefined ? { rpe: s.rpe } : {}),
        ...(s.kgMore !== undefined ? { kgMore: s.kgMore } : {}),
      })
    }
  }
  return [...best.values()].sort((a, b) => a.date.localeCompare(b.date))
}

/** Media mobile sugli ultimi `n` punti (incluso il corrente), arrotondata a 0,5 kg. */
export function movingAverage(values: readonly number[], n = 3): number[] {
  return values.map((_, i) => {
    const w = values.slice(Math.max(0, i - n + 1), i + 1)
    return Math.round((w.reduce((a, b) => a + b, 0) / w.length) * 2) / 2
  })
}
