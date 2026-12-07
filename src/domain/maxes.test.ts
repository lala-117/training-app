import { describe, expect, it } from 'vitest'
import { currentMax, newMaxCandidates } from './maxes'

const m = (exerciseId: string, kg: number, date: string, reps = 1) => ({ exerciseId, kg, reps, date, deletedAt: null })

describe('massimale attuale', () => {
  it('usa la singola più recente, anche se più bassa di un vecchio record', () => {
    expect(currentMax([m('snatch', 80, '2021'), m('snatch', 75, '2026-10-02')], 'snatch'))
      .toEqual({ kg: 75, date: '2026-10-02', estimated: false })
  })
  it('a parità di data sceglie il più alto', () => {
    expect(currentMax([m('clean', 95, '2026-10'), m('clean', 100, '2026-10')], 'clean')?.kg).toBe(100)
  })
  it('stima da un massimale su più ripetizioni', () => {
    const r = currentMax([m('back-squat', 100, '2026-09', 5)], 'back-squat')
    expect(r?.estimated).toBe(true)
    expect(r?.kg).toBe(116) // 100 / 0,863 ≈ 115,9 → 116
  })
  it('ignora i cancellati e restituisce null senza dati', () => {
    expect(currentMax([{ ...m('jerk', 90, '2026'), deletedAt: 'x' }], 'jerk')).toBeNull()
  })
})

describe('nuovi massimali dalla seduta', () => {
  it('propone solo le alzate riuscite oltre il record', () => {
    const maxes = [m('snatch', 70, '2026-06')]
    const lifts = [
      { exerciseId: 'snatch', kg: 72, reps: 1, successfulReps: 1 },
      { exerciseId: 'snatch', kg: 74, reps: 1, successfulReps: 0 }, // fallita
      { exerciseId: 'clean', kg: 90, reps: 1, successfulReps: 1 }, // nessun massimale precedente
    ]
    expect(newMaxCandidates(lifts, maxes)).toEqual([
      { exerciseId: 'snatch', kg: 72, previousKg: 70 },
      { exerciseId: 'clean', kg: 90, previousKg: null },
    ])
  })
  it('non propone se non si supera il miglior record di sempre', () => {
    expect(newMaxCandidates([{ exerciseId: 'snatch', kg: 76, reps: 1, successfulReps: 1 }],
      [m('snatch', 80, '2021'), m('snatch', 75, '2026-10')])).toEqual([])
  })
})
