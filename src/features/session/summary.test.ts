import { describe, expect, it } from 'vitest'
import type { Attempt, Complex, SetEntry } from '../../db/types'
import { totalVolume, volumeByExercise } from '../../domain/volume'
import { toVolumeEntries } from './summary'

const base = { ownerId: 'local', createdAt: '', updatedAt: '', deletedAt: null }
const set = (id: string, x: Partial<SetEntry>): SetEntry => ({ ...base, id, sessionId: 's1', order: 0, kg: 50, reps: 1, ...x })
const att = (setId: string, index: number, success: boolean): Attempt => ({ ...base, id: `${setId}-${index}`, setId, index, success })
const complex: Complex = {
  ...base, id: 'c1', name: '1 snatch pull + 1 snatch + 1 overhead squat', referenceExerciseId: 'snatch',
  components: [{ exerciseId: 'snatch-pull', reps: 1 }, { exerciseId: 'snatch', reps: 1 }, { exerciseId: 'overhead-squat', reps: 1 }],
}

describe('serie → volume', () => {
  it('scompone i complessi per esercizio', () => {
    const entries = toVolumeEntries([set('a', { complexId: 'c1', reps: 2 })], [], new Map([['c1', complex]]), () => '2026-12-07')
    const v = volumeByExercise(entries)
    expect(v.get('snatch')).toEqual({ volumeKg: 100, lifts: 2 })
    expect(v.get('overhead-squat')).toEqual({ volumeKg: 100, lifts: 2 })
  })
  it('conta solo le ripetizioni riuscite', () => {
    const entries = toVolumeEntries(
      [set('a', { exerciseId: 'snatch', kg: 60, reps: 1 }), set('b', { exerciseId: 'snatch', kg: 62, reps: 1 })],
      [att('a', 0, true), att('b', 0, false)],
      new Map(), () => '2026-12-07',
    )
    expect(totalVolume(entries)).toEqual({ volumeKg: 60, lifts: 1 })
  })
})

describe('attrezzi', () => {
  it('con 2 manubri il carico conta doppio', () => {
    const entries = toVolumeEntries([set('d', { exerciseId: 'lunge', kg: 20, reps: 10, implement: 'dumbbell', implementCount: 2 })], [], new Map(), () => '2026-12-07')
    expect(totalVolume(entries)).toEqual({ volumeKg: 400, lifts: 10 })
  })
})
