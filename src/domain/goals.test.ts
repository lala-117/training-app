import { describe, expect, it } from 'vitest'
import { goalAchievedOn, goalProgress, wodGoalAchievedOn, wodGoalProgress } from './goals'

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

describe('obiettivi sui WOD', () => {
  const t = (date: string, timeSec: number, rx = true, cappedOut = false) => ({ scoreType: 'time' as const, timeSec, rx, date, cappedOut })
  const fran = { kind: 'time' as const, workoutId: 'w', target: 300, achievedAt: null }
  it('tempo: prima seduta RX sotto il target, ignora scalati e cap', () => {
    expect(wodGoalAchievedOn(fran, [t('2026-03-01', 290), t('2026-01-01', 250, false), t('2026-02-01', 280, true, true), t('2026-02-15', 299)])).toBe('2026-02-15')
    expect(wodGoalAchievedOn(fran, [t('2026-01-01', 310)])).toBeNull()
  })
  it('tempo: avanzamento = target / miglior tempo RX', () => {
    expect(wodGoalProgress(fran, [t('2026-01-01', 400), t('2026-02-01', 375), t('2026-02-02', 200, false)])).toBeCloseTo(0.8)
    expect(wodGoalProgress(fran, [])).toBe(0)
  })
  it('round negli AMRAP', () => {
    const cindy = { kind: 'reps' as const, workoutId: 'c', target: 20, achievedAt: null }
    const r = (date: string, rounds: number) => ({ scoreType: 'rounds_reps' as const, rounds, reps: 3, rx: true, date })
    expect(wodGoalAchievedOn(cindy, [r('2026-01-01', 18), r('2026-02-01', 20)])).toBe('2026-02-01')
    expect(wodGoalProgress(cindy, [r('2026-01-01', 18)])).toBeCloseTo(0.9)
  })
})
