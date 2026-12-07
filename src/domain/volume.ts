/**
 * Volume load e numero di alzate.
 *
 *   volume load = serie × ripetizioni × kg
 *   numero di alzate = serie × ripetizioni
 *
 * Contano solo le ripetizioni *riuscite* quando l'esito è registrato
 * (`successfulReps`); altrimenti tutte le ripetizioni dichiarate.
 *
 * Complessi (es. 1 snatch pull + 1 snatch + 1 overhead squat): ogni componente
 * contribuisce al volume del proprio esercizio con le sue ripetizioni allo
 * stesso carico. Per questo il chiamante "esplode" il complesso in voci
 * per esercizio prima di passarle a queste funzioni.
 */
import { isoWeekKey } from './week'

export interface VolumeEntry {
  exerciseId: string
  date: string // ISO (yyyy-mm-dd o completa)
  kg: number
  reps: number
  sets?: number // default 1
  successfulReps?: number // se presente, sostituisce `reps` (per serie)
}

export interface VolumeTotals {
  volumeKg: number
  lifts: number
}

function repsCounted(e: VolumeEntry): number {
  const reps = e.successfulReps ?? e.reps
  return Math.max(0, reps) * Math.max(0, e.sets ?? 1)
}

export function entryVolume(e: VolumeEntry): VolumeTotals {
  const lifts = repsCounted(e)
  return { volumeKg: lifts * Math.max(0, e.kg), lifts }
}

export function totalVolume(entries: readonly VolumeEntry[]): VolumeTotals {
  return entries.reduce<VolumeTotals>(
    (acc, e) => {
      const v = entryVolume(e)
      return { volumeKg: acc.volumeKg + v.volumeKg, lifts: acc.lifts + v.lifts }
    },
    { volumeKg: 0, lifts: 0 },
  )
}

export function volumeByExercise(entries: readonly VolumeEntry[]): Map<string, VolumeTotals> {
  const out = new Map<string, VolumeTotals>()
  for (const e of entries) {
    const prev = out.get(e.exerciseId) ?? { volumeKg: 0, lifts: 0 }
    const v = entryVolume(e)
    out.set(e.exerciseId, { volumeKg: prev.volumeKg + v.volumeKg, lifts: prev.lifts + v.lifts })
  }
  return out
}

/** Volume per settimana ISO ("2026-W49") e per esercizio. */
export function weeklyVolumeByExercise(
  entries: readonly VolumeEntry[],
): Map<string, Map<string, VolumeTotals>> {
  const byWeek = new Map<string, VolumeEntry[]>()
  for (const e of entries) {
    const key = isoWeekKey(e.date)
    const list = byWeek.get(key) ?? []
    list.push(e)
    byWeek.set(key, list)
  }
  const out = new Map<string, Map<string, VolumeTotals>>()
  for (const [week, list] of byWeek) out.set(week, volumeByExercise(list))
  return out
}
