import { describe, expect, it } from 'vitest'
import { bestResults, compareScores, formatScore, isCompleteScore, repsPerRound, scoreNumber, type ScoredResult } from './wod'

describe('formatScore', () => {
  it('formatta ogni tipo', () => {
    expect(formatScore({ scoreType: 'time', timeSec: 272 })).toBe('4:32')
    expect(formatScore({ scoreType: 'time', cappedOut: true, reps: 180 })).toBe('cap · 180 rip')
    expect(formatScore({ scoreType: 'rounds_reps', rounds: 12, reps: 5 })).toBe('12 round + 5')
    expect(formatScore({ scoreType: 'rounds_reps', rounds: 12, reps: 0 })).toBe('12 round')
    expect(formatScore({ scoreType: 'load', kg: 82.5 })).toBe('82,5 kg')
    expect(formatScore({ scoreType: 'calories', value: 60 })).toBe('60 cal')
  })
})

describe('compareScores', () => {
  it('tempo: più basso è meglio, chi finisce batte il cap, tra i cap più ripetizioni', () => {
    expect(compareScores({ scoreType: 'time', timeSec: 250 }, { scoreType: 'time', timeSec: 300 })).toBeLessThan(0)
    expect(compareScores({ scoreType: 'time', timeSec: 900 }, { scoreType: 'time', cappedOut: true, reps: 200 })).toBeLessThan(0)
    expect(compareScores({ scoreType: 'time', cappedOut: true, reps: 150 }, { scoreType: 'time', cappedOut: true, reps: 120 })).toBeLessThan(0)
  })
  it('AMRAP: round, poi ripetizioni', () => {
    expect(compareScores({ scoreType: 'rounds_reps', rounds: 12, reps: 3 }, { scoreType: 'rounds_reps', rounds: 11, reps: 29 })).toBeLessThan(0)
    expect(compareScores({ scoreType: 'rounds_reps', rounds: 12, reps: 3 }, { scoreType: 'rounds_reps', rounds: 12, reps: 8 })).toBeGreaterThan(0)
  })
  it('carico: più alto è meglio', () => {
    expect(compareScores({ scoreType: 'load', kg: 90 }, { scoreType: 'load', kg: 85 })).toBeLessThan(0)
  })
})

describe('bestResults', () => {
  const r = (date: string, timeSec: number, rx: boolean): ScoredResult => ({ scoreType: 'time', timeSec, rx, date })
  it('separa miglior RX e miglior assoluto; a parità vince il più vecchio', () => {
    const b = bestResults([r('2026-01-01', 400, true), r('2026-02-01', 300, false), r('2026-03-01', 380, true), r('2026-04-01', 380, true)])
    expect(b.rx?.date).toBe('2026-03-01')
    expect(b.any?.date).toBe('2026-02-01')
  })
  it('ignora punteggi incompleti; nessun RX → null', () => {
    const b = bestResults([{ scoreType: 'time', rx: false, date: '2026-01-01' }, r('2026-01-02', 500, false)])
    expect(b.rx).toBeNull()
    expect(b.any?.timeSec).toBe(500)
    expect(isCompleteScore({ scoreType: 'time', cappedOut: true })).toBe(true)
  })
})

describe('scoreNumber', () => {
  it('per i grafici', () => {
    expect(scoreNumber({ scoreType: 'time', timeSec: 272 })).toBe(272)
    expect(scoreNumber({ scoreType: 'time', cappedOut: true, reps: 10 })).toBeNull()
    expect(scoreNumber({ scoreType: 'rounds_reps', rounds: 12, reps: 5 }, 30)).toBe(365)
    expect(scoreNumber({ scoreType: 'rounds_reps', rounds: 12, reps: 5 })).toBe(12.05)
  })
  it('ripetizioni per round', () => {
    expect(repsPerRound([{ reps: 5 }, { reps: 10 }, { reps: 15 }])).toBe(30)
    expect(repsPerRound([{}])).toBeUndefined()
  })
})
