import { describe, expect, it } from 'vitest'
import { formatSetKg, implementLabel, summarizeSets } from './setFormat'

describe('attrezzo', () => {
  it('etichette', () => {
    expect(implementLabel({})).toBe('')
    expect(implementLabel({ implement: 'dumbbell', implementCount: 2 })).toBe('2 DB')
    expect(implementLabel({ implement: 'kettlebell' })).toBe('1 KB')
  })
  it('peso leggibile', () => {
    expect(formatSetKg({ kg: 60 })).toBe('60 kg')
    expect(formatSetKg({ kg: 22.5, implement: 'dumbbell', implementCount: 2 })).toBe('2 × 22,5 kg')
  })
})

describe('summarizeSets', () => {
  it('raggruppa serie uguali, separa fallite e "kg in più"', () => {
    const s = summarizeSets([
      { kg: 52.5, reps: 2, ok: 2 },
      { kg: 52.5, reps: 2, ok: 2 },
      { kg: 52.5, reps: 2, ok: 2 },
      { kg: 57.5, reps: 1, ok: 1, kgMore: 2 },
      { kg: 60, reps: 1, ok: 0 },
    ])
    expect(s).toBe('3×2 @ 52,5 · 1×1 @ 57,5 (+2) · ✗ 60')
  })
  it('fallita con più ripetizioni, RPE e manubri', () => {
    expect(summarizeSets([{ kg: 80, reps: 3, ok: 2, rpe: 9 }])).toBe('3 @ 80 (✗ 2/3) RPE 9')
    expect(summarizeSets([
      { kg: 20, reps: 10, ok: 10, implement: 'dumbbell', implementCount: 2 },
      { kg: 20, reps: 10, ok: 10, implement: 'dumbbell', implementCount: 2 },
    ])).toBe('2×10 @ 20 2 DB')
  })
})
