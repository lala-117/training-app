import { describe, expect, it } from 'vitest'
import type { Attempt, Complex, SetEntry } from '../../db/types'
import { membersOf, percentBaseOf } from '../../db/seed'
import { lastMonths, liftPercent, liftsFromSets, withPercent, zoneOf, zoneSummary, zoneTimeline, type Lift } from './intensity'

const base = { ownerId: 'local', createdAt: '', updatedAt: '', deletedAt: null }
const set = (id: string, x: Partial<SetEntry>): SetEntry => ({ ...base, id, sessionId: 's1', order: 0, kg: 60, reps: 1, ...x })
const att = (setId: string, index: number, success: boolean): Attempt => ({ ...base, id: `${setId}-${index}`, setId, index, success })
const max = (exerciseId: string, kg: number, date: string) => ({ exerciseId, kg, reps: 1, date })

describe('famiglie', () => {
  it('snatch generico comprende le varianti; % sul genitore', () => {
    expect(membersOf('family:snatch')).toContain('power-snatch')
    expect(membersOf('back-squat')).toEqual(['back-squat'])
    expect(membersOf('squat-snatch')).toEqual(['squat-snatch', 'snatch'])
    expect(membersOf('squat-clean')).toEqual(['squat-clean', 'clean'])
    expect(membersOf('jerk')).toEqual(['jerk'])
    expect(percentBaseOf('hang-power-snatch')).toBe('snatch')
    expect(percentBaseOf('back-squat')).toBe('back-squat')
  })
})

describe('alzate dalle serie', () => {
  it('una per ripetizione, esiti dai tentativi, complessi esplosi, niente manubri', () => {
    const cx: Complex = { ...base, id: 'c', name: 'PS+S', referenceExerciseId: 'snatch', components: [{ exerciseId: 'power-snatch', reps: 1 }, { exerciseId: 'snatch', reps: 1 }] }
    const lifts = liftsFromSets(
      [set('a', { exerciseId: 'snatch', reps: 2 }), set('b', { complexId: 'c', reps: 1, kg: 50 }), set('d', { exerciseId: 'snatch', implement: 'dumbbell', implementCount: 1 })],
      [att('a', 0, true), att('a', 1, false), att('b', 0, true)],
      new Map([['c', cx]]),
      () => '2026-03-01',
    )
    expect(lifts.map((l) => [l.exerciseId, l.kg, l.success])).toEqual([['snatch', 60, true], ['snatch', 60, false], ['power-snatch', 50, true], ['snatch', 50, true]])
  })
})

describe('percentuali e fasce', () => {
  const maxes = [max('snatch', 70, '2026-01-01'), max('snatch', 80, '2026-06-01'), max('back-squat', 100, '2026-02-01')]
  const lift = (exerciseId: string, kg: number, date: string, success = true): Lift => ({ exerciseId, kg, date, success })
  it('massimale valido a quella data; varianti sul genitore; prima del primo massimale usa il primo', () => {
    expect(liftPercent(lift('snatch', 56, '2026-03-01'), maxes)).toBeCloseTo(80)
    expect(liftPercent(lift('snatch', 56, '2026-07-01'), maxes)).toBeCloseTo(70)
    expect(liftPercent(lift('power-snatch', 56, '2026-03-01'), maxes)).toBeCloseTo(80)
    expect(liftPercent(lift('back-squat', 85, '2026-01-10'), maxes)).toBeCloseTo(85)
    expect(liftPercent(lift('front-squat', 85, '2026-01-10'), maxes)).toBeNull()
  })
  it('fasce: estremo inferiore incluso', () => {
    expect(zoneOf(80).id).toBe('80')
    expect(zoneOf(84.99).id).toBe('80')
    expect(zoneOf(69.9).id).toBe('lt70')
    expect(zoneOf(103).id).toBe('95')
  })
  it('riepilogo e andamento per mese', () => {
    const { lifts, withoutMax } = withPercent([
      lift('snatch', 57, '2026-03-02'), lift('snatch', 58, '2026-03-20', false), lift('snatch', 59, '2026-04-05'),
      lift('snatch', 50, '2026-04-06'), lift('front-squat', 80, '2026-04-06'),
    ], maxes)
    expect(withoutMax).toBe(1)
    const z80 = zoneSummary(lifts).find((z) => z.zone.id === '80')!
    expect([z80.ok, z80.failed]).toEqual([2, 1])
    const months = lastMonths(new Date(2026, 3, 15), 3)
    expect(months.map((m) => m.key)).toEqual(['2026-02', '2026-03', '2026-04'])
    expect(months[2]).toMatchObject({ from: '2026-04-01', to: '2026-04-30' })
    expect(zoneTimeline(lifts, '80', months)).toEqual({ ok: [0, 1, 1], failed: [0, 1, 0] })
  })
})
