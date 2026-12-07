import { describe, expect, it } from 'vitest'
import { lastWeeks, weeklyLoadSeries, weeklyVolumeSeries } from './chartData'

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
