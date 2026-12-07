import { describe, expect, it } from 'vitest'
import { entryVolume, totalVolume, volumeByExercise, weeklyVolumeByExercise } from './volume'

describe('volume load', () => {
  it('serie × ripetizioni × kg', () => {
    expect(entryVolume({ exerciseId: 'back-squat', date: '2026-12-07', kg: 100, reps: 5, sets: 3 }))
      .toEqual({ volumeKg: 1500, lifts: 15 })
  })
  it('conta solo le ripetizioni riuscite se indicate', () => {
    expect(entryVolume({ exerciseId: 'snatch', date: '2026-12-07', kg: 60, reps: 1, successfulReps: 0 }))
      .toEqual({ volumeKg: 0, lifts: 0 })
  })
  it('somma per esercizio e in totale', () => {
    const entries = [
      { exerciseId: 'snatch', date: '2026-12-07', kg: 50, reps: 2, sets: 3 },
      { exerciseId: 'snatch', date: '2026-12-07', kg: 60, reps: 1, sets: 2 },
      { exerciseId: 'clean', date: '2026-12-07', kg: 80, reps: 1 },
    ]
    expect(volumeByExercise(entries).get('snatch')).toEqual({ volumeKg: 420, lifts: 8 })
    expect(totalVolume(entries)).toEqual({ volumeKg: 500, lifts: 9 })
  })
  it('raggruppa per settimana', () => {
    const weekly = weeklyVolumeByExercise([
      { exerciseId: 'clean', date: '2026-12-07', kg: 80, reps: 1 },
      { exerciseId: 'clean', date: '2026-12-14', kg: 80, reps: 2 },
    ])
    expect(weekly.get('2026-W50')?.get('clean')).toEqual({ volumeKg: 80, lifts: 1 })
    expect(weekly.get('2026-W51')?.get('clean')).toEqual({ volumeKg: 160, lifts: 2 })
  })
})
