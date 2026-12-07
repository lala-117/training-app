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
