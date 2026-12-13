import { describe, expect, it } from 'vitest'
import { e1rmSeries, lastWeeks, movingAverage, weeklyLoadSeries, weeklyVolumeSeries } from './chartData'

describe('settimane per i grafici', () => {
  it('elenca le settimane con l\'etichetta del lunedì', () => {
    expect(lastWeeks('2026-12-09', 2)).toEqual([
      { key: '2026-W49', label: '30 nov' },
      { key: '2026-W50', label: '7 dic' },
    ])
  })
})

describe('grafico 3 — volume settimanale', () => {
  const entries = [
    { exerciseId: 'snatch', date: '2026-12-01', kg: 50, reps: 2, successfulReps: 2 },
    { exerciseId: 'clean', date: '2026-12-08', kg: 80, reps: 1, successfulReps: 1 },
    { exerciseId: 'snatch', date: '2026-12-08', kg: 60, reps: 1, successfulReps: 1 },
  ]
  const weeks = lastWeeks('2026-12-09', 3)
  it('filtra per esercizio e mette 0 nelle settimane vuote', () => {
    expect(weeklyVolumeSeries(entries, weeks, 'snatch')).toEqual({ volume: [0, 100, 60], lifts: [0, 2, 1] })
  })
  it('somma tutti gli esercizi', () => {
    expect(weeklyVolumeSeries(entries, weeks, null)).toEqual({ volume: [0, 100, 140], lifts: [0, 2, 2] })
  })
})

describe('grafico 13 — carico settimanale', () => {
  it('sovrappone la media delle 4 settimane precedenti', () => {
    const sessions = [
      { date: '2026-11-02', sessionRpe: 5, durationMin: 80 }, // W45: 400
      { date: '2026-11-09', sessionRpe: 5, durationMin: 80 }, // W46: 400
      { date: '2026-12-07', sessionRpe: 6, durationMin: 100 }, // W50: 600
    ]
    const r = weeklyLoadSeries(sessions, '2026-12-09', 2)
    expect(r.weeks.map((w) => w.key)).toEqual(['2026-W49', '2026-W50'])
    expect(r.load).toEqual([0, 600])
    expect(r.chronic).toEqual([200, 100]) // (400+400+0+0)/4, (400+0+0+0)/4
  })
  it('media assente senza storico', () => {
    expect(weeklyLoadSeries([{ date: '2026-12-07', sessionRpe: 6, durationMin: 60 }], '2026-12-09', 1).chronic).toEqual([null])
  })
})

describe('e1rmSeries', () => {
  const dateOf = (id: string) => ({ a: '2026-01-05', b: '2026-01-12' } as Record<string, string>)[id]
  it('prende il migliore per seduta, ignora fallite, manubri e serie senza RPE', () => {
    const pts = e1rmSeries([
      { exerciseId: 'back-squat', sessionId: 'a', kg: 100, reps: 1, ok: 1, rpe: 9 },
      { exerciseId: 'back-squat', sessionId: 'a', kg: 100, reps: 1, ok: 1, rpe: 8 },
      { exerciseId: 'back-squat', sessionId: 'a', kg: 120, reps: 1, ok: 0, rpe: 10 },
      { exerciseId: 'back-squat', sessionId: 'a', kg: 130, reps: 1, ok: 1 },
      { exerciseId: 'back-squat', sessionId: 'b', kg: 40, reps: 5, ok: 5, rpe: 8, implement: 'dumbbell' },
      { exerciseId: 'snatch', sessionId: 'b', kg: 60, reps: 1, ok: 1, kgMore: 5 },
    ], 'back-squat', 'rts', dateOf)
    expect(pts).toHaveLength(1)
    expect(pts[0]).toMatchObject({ date: '2026-01-05', e1rm: 108.5, kg: 100, rpe: 8 })
  })
  it('kg in più per le olimpiche, ordinato per data', () => {
    const pts = e1rmSeries([
      { exerciseId: 'snatch', sessionId: 'b', kg: 62, reps: 1, ok: 1, kgMore: 2 },
      { exerciseId: 'snatch', sessionId: 'a', kg: 60, reps: 1, ok: 1, kgMore: 5 },
    ], 'snatch', 'rts', dateOf)
    expect(pts.map((p) => [p.date, p.e1rm])).toEqual([['2026-01-05', 65], ['2026-01-12', 64]])
  })
  it('media mobile', () => {
    expect(movingAverage([100, 110, 120, 130], 3)).toEqual([100, 105, 110, 120])
  })
})
