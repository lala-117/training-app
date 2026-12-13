import { describe, expect, it } from 'vitest'
import { boundaries, cuesBetween, describeTimer, formatClock, timerAt, totalDurationMs, type TimerConfig } from './timer'

const emom: TimerConfig = { kind: 'intervals', workSec: 60, restSec: 0, rounds: 10 }
const tabata: TimerConfig = { kind: 'intervals', workSec: 20, restSec: 10, rounds: 8 }
const every90: TimerConfig = { kind: 'intervals', workSec: 90, restSec: 0, rounds: 6 }

describe('timerAt', () => {
  it('preparazione, poi round dell\'EMOM', () => {
    expect(timerAt(emom, 4_000, 10)).toMatchObject({ phase: 'lead', round: 0, phaseRemainingMs: 6_000 })
    expect(timerAt(emom, 10_000, 10)).toMatchObject({ phase: 'work', round: 1, phaseRemainingMs: 60_000 })
    expect(timerAt(emom, 10_000 + 61_500, 10)).toMatchObject({ phase: 'work', round: 2, phaseRemainingMs: 58_500 })
    expect(timerAt(emom, 10_000 + 600_000, 10)).toMatchObject({ phase: 'done', round: 10 })
  })
  it('ogni 90 secondi', () => {
    expect(timerAt(every90, 95_000, 0)).toMatchObject({ phase: 'work', round: 2, phaseRemainingMs: 85_000 })
    expect(totalDurationMs(every90)).toBe(540_000)
  })
  it('Tabata: lavoro, recupero, niente recupero finale', () => {
    expect(timerAt(tabata, 21_000, 0)).toMatchObject({ phase: 'rest', round: 1, phaseRemainingMs: 9_000 })
    expect(timerAt(tabata, 30_000, 0)).toMatchObject({ phase: 'work', round: 2 })
    expect(totalDurationMs(tabata)).toBe(230_000)
    expect(timerAt(tabata, 230_000, 0).phase).toBe('done')
  })
  it('cronometro senza cap non finisce; AMRAP conta alla rovescia', () => {
    expect(timerAt({ kind: 'stopwatch' }, 3_600_000, 0)).toMatchObject({ phase: 'work', phaseRemainingMs: null, totalElapsedMs: 3_600_000 })
    expect(timerAt({ kind: 'stopwatch', capSec: 600 }, 600_000, 0).phase).toBe('done')
    expect(timerAt({ kind: 'countdown', totalSec: 720 }, 120_000, 0)).toMatchObject({ phase: 'work', phaseRemainingMs: 600_000 })
  })
})

describe('segnali', () => {
  it('cambi di fase del Tabata', () => {
    const b = boundaries({ kind: 'intervals', workSec: 20, restSec: 10, rounds: 2 }, 5)
    expect(b).toEqual([{ at: 5_000, cue: 'go' }, { at: 25_000, cue: 'rest' }, { at: 35_000, cue: 'go' }, { at: 55_000, cue: 'end' }])
  })
  it('3-2-1 e via, senza ripetere segnali già emessi', () => {
    expect(cuesBetween(emom, 10, 0, 10_000)).toEqual(['tick', 'tick', 'tick', 'go'])
    expect(cuesBetween(emom, 10, 10_000, 68_500)).toEqual(['tick', 'tick'])
    expect(cuesBetween(emom, 10, 68_500, 70_000)).toEqual(['tick', 'go'])
    expect(cuesBetween(emom, 10, 70_000, 70_000)).toEqual([])
  })
  it('fase corta: niente 3-2-1 sovrapposti', () => {
    const c: TimerConfig = { kind: 'intervals', workSec: 2, restSec: 0, rounds: 2 }
    expect(cuesBetween(c, 0, -1, 10_000)).toEqual(['go', 'tick', 'go', 'tick', 'end'])
  })
})

describe('testi', () => {
  it('orologio e descrizioni', () => {
    expect(formatClock(59_001)).toBe('1:00')
    expect(formatClock(90_000)).toBe('1:30')
    expect(formatClock(3_725_000)).toBe('1:02:05')
    expect(describeTimer(emom)).toBe('EMOM 10′')
    expect(describeTimer({ kind: 'intervals', workSec: 120, restSec: 0, rounds: 5 })).toBe('E2MOM × 5 (10′)')
    expect(describeTimer(every90)).toBe('Ogni 1:30 × 6')
    expect(describeTimer(tabata)).toBe('Tabata 20/10 × 8')
    expect(describeTimer({ kind: 'countdown', totalSec: 720 })).toBe('AMRAP 12′')
  })
})
