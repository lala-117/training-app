import { describe, expect, it } from 'vitest'
import { exerciseSlug, SEED_EXERCISES } from '../db/seed'
import { BENCHMARKS, findBenchmark, rxDivisionFor, rxKgLabel } from './benchmarks'

describe('benchmark', () => {
  it('usano solo esercizi del catalogo', () => {
    const ids = new Set(SEED_EXERCISES.map((e) => exerciseSlug(e.name)))
    for (const b of BENCHMARKS) for (const m of b.movements) expect(ids.has(exerciseSlug(m.exercise)), `${b.name}: ${m.exercise}`).toBe(true)
  })
  it('nomi unici e ricerca senza maiuscole', () => {
    expect(new Set(BENCHMARKS.map((b) => b.name)).size).toBe(BENCHMARKS.length)
    expect(findBenchmark(' fran ')?.movements[0]?.kg).toEqual({ women: 29, men: 43 })
  })
  it('AMRAP ed EMOM hanno la durata, i For Time il punteggio a tempo', () => {
    for (const b of BENCHMARKS) {
      if (b.format === 'for_time') expect(b.scoreType).toBe('time')
      else expect(b.durationSec).toBeGreaterThan(0)
    }
  })
  it('carichi RX secondo il sesso indicato', () => {
    expect(rxDivisionFor('female')).toBe('women')
    expect(rxDivisionFor('unspecified')).toBeUndefined()
    expect(rxKgLabel({ women: 29, men: 43 }, 'men')).toBe('43 kg')
    expect(rxKgLabel({ women: 29, men: 43 }, undefined)).toBe('29 / 43 kg')
  })
})
