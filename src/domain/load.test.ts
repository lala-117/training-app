import { describe, expect, it } from 'vitest'
import { acuteChronic, durationMinutes, sessionLoad, weeklyLoads } from './load'

describe('carico interno', () => {
  it('session-RPE × minuti', () => {
    expect(sessionLoad(7, 60)).toBe(420)
    expect(sessionLoad(11, 60)).toBeNull()
  })
  it('durata da inizio e fine', () => {
    expect(durationMinutes('2026-12-07T18:00:00Z', '2026-12-07T19:25:00Z')).toBe(85)
    expect(durationMinutes('2026-12-07T19:00:00Z', '2026-12-07T18:00:00Z')).toBeNull()
  })
  it('somma per settimana', () => {
    const w = weeklyLoads([
      { date: '2026-12-07', sessionRpe: 7, durationMin: 60 },
      { date: '2026-12-09', sessionRpe: 5, durationMin: 60 },
    ])
    expect(w.get('2026-W50')).toBe(720)
  })
})

describe('carico acuto e cronico', () => {
  it('confronta la settimana corrente con la media delle 4 precedenti', () => {
    const sessions = [
      { date: '2026-11-09', sessionRpe: 5, durationMin: 80 }, // W46: 400
      { date: '2026-11-16', sessionRpe: 5, durationMin: 80 }, // W47: 400
      // W48 vuota: conta 0
      { date: '2026-11-30', sessionRpe: 5, durationMin: 80 }, // W49: 400
      { date: '2026-12-07', sessionRpe: 6, durationMin: 100 }, // W50 (corrente): 600
    ]
    const r = acuteChronic(sessions, '2026-12-09')
    expect(r.acute).toBe(600)
    expect(r.chronic).toBe(300)
    expect(r.ratio).toBe(2)
  })
  it('rapporto null senza storico', () => {
    expect(acuteChronic([{ date: '2026-12-07', sessionRpe: 6, durationMin: 60 }], '2026-12-07').ratio).toBeNull()
  })
})
