import { describe, expect, it } from 'vitest'
import { goalAchievedOn, goalProgress } from './goals'

const goal = { kind: 'kg' as const, exerciseId: 'snatch', target: 80, achievedAt: null }

describe('obiettivi', () => {
  it('avanzamento = massimale / target', () => {
    expect(goalProgress(goal, { kg: 60, date: '2026-12-01', estimated: false })).toBe(0.75)
    expect(goalProgress(goal, null)).toBe(0)
    expect(goalProgress({ ...goal, kind: 'time' }, null)).toBeNull()
  })
  it('salva la data del massimale che lo raggiunge', () => {
    expect(goalAchievedOn(goal, { kg: 80, date: '2026-12-05', estimated: false })).toBe('2026-12-05')
    expect(goalAchievedOn(goal, { kg: 79.5, date: '2026-12-05', estimated: false })).toBeNull()
    expect(goalAchievedOn({ ...goal, achievedAt: '2026-11-01' }, { kg: 90, date: '2026-12-05', estimated: false })).toBeNull()
  })
})
