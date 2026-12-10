import { describe, expect, it } from 'vitest'
import { defaultScoreType, describeWorkout, timerConfigFor } from './wodFormat'

describe('tipi di WOD', () => {
  it('descrizioni', () => {
    expect(describeWorkout({ format: 'amrap', durationSec: 720 })).toBe('AMRAP 12′')
    expect(describeWorkout({ format: 'for_time', rounds: 3, timeCapSec: 900 })).toBe('3 round For Time · cap 15′')
    expect(describeWorkout({ format: 'emom', rounds: 10 })).toBe('EMOM 10′')
    expect(describeWorkout({ format: 'emom', intervalSec: 120, rounds: 5 })).toBe('E2MOM × 5')
    expect(describeWorkout({ format: 'emom', intervalSec: 90, rounds: 8 })).toBe('Ogni 1:30 × 8')
    expect(describeWorkout({ format: 'intervals', intervalSec: 40, restSec: 20, rounds: 5 })).toBe('Intervalli 0:40 / 0:20 × 5')
  })
  it('punteggio proposto', () => {
    expect(defaultScoreType('for_time')).toBe('time')
    expect(defaultScoreType('amrap')).toBe('rounds_reps')
    expect(defaultScoreType('emom')).toBeNull()
  })
  it('timer corrispondente', () => {
    expect(timerConfigFor({ format: 'amrap', durationSec: 720 })).toEqual({ kind: 'countdown', totalSec: 720 })
    expect(timerConfigFor({ format: 'emom', intervalSec: 90, rounds: 8 })).toEqual({ kind: 'intervals', workSec: 90, restSec: 0, rounds: 8 })
    expect(timerConfigFor({ format: 'for_time', timeCapSec: 600 })).toEqual({ kind: 'stopwatch', capSec: 600 })
    expect(timerConfigFor({ format: 'emom' })).toBeNull()
  })
})
