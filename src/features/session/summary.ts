/**
 * Dalle serie salvate alle voci per i calcoli di volume.
 * - Ripetizioni riuscite: dai tentativi registrati (se presenti), altrimenti tutte.
 * - Complessi: ogni componente conta per il proprio esercizio,
 *   con ripetizioni = volte del complesso × ripetizioni del componente.
 *   Es. 2 × (1 snatch pull + 1 snatch + 1 OHS) a 50 kg →
 *   snatch pull 2 rip, snatch 2 rip, OHS 2 rip, tutti a 50 kg.
 *   Se una ripetizione del complesso fallisce, non conta per nessun componente.
 * - Manubri/kettlebell: i kg sono per attrezzo, quindi con 2 attrezzi si contano doppi.
 */
import type { Attempt, Complex, SetEntry } from '../../db/types'
import type { VolumeEntry } from '../../domain/volume'

/** Kg sollevati in totale: kg per attrezzo × numero di attrezzi (bilanciere = 1). */
export function totalKg(s: Pick<SetEntry, 'kg' | 'implement' | 'implementCount'>): number {
  return s.kg * (s.implement && s.implement !== 'barbell' ? s.implementCount ?? 1 : 1)
}

export function successfulRepsBySet(attempts: readonly Attempt[]): Map<string, { ok: number; total: number }> {
  const out = new Map<string, { ok: number; total: number }>()
  for (const a of attempts) {
    if (a.deletedAt) continue
    const v = out.get(a.setId) ?? { ok: 0, total: 0 }
    v.total++
    if (a.success) v.ok++
    out.set(a.setId, v)
  }
  return out
}

export function toVolumeEntries(
  sets: readonly SetEntry[],
  attempts: readonly Attempt[],
  complexes: ReadonlyMap<string, Complex>,
  dateOf: (sessionId: string) => string | undefined,
): VolumeEntry[] {
  const ok = successfulRepsBySet(attempts)
  const out: VolumeEntry[] = []
  for (const s of sets) {
    if (s.deletedAt) continue
    const date = dateOf(s.sessionId)
    if (!date) continue
    const successful = ok.get(s.id)?.ok ?? s.reps
    const kg = totalKg(s) // 2 manubri da 20 = 40 kg sollevati
    if (s.exerciseId) {
      out.push({ exerciseId: s.exerciseId, date, kg, reps: s.reps, successfulReps: successful })
    } else if (s.complexId) {
      const c = complexes.get(s.complexId)
      for (const p of c?.components ?? []) {
        out.push({ exerciseId: p.exerciseId, date, kg, reps: s.reps * p.reps, successfulReps: successful * p.reps })
      }
    }
  }
  return out
}
