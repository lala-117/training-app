import { describe, expect, it } from 'vitest'
import { kgFromPercent, percentFromKg, roundToStep } from './percent'

describe('% ↔ kg', () => {
  it('calcola i kg dalla % arrotondando a 0,5', () => {
    expect(kgFromPercent(80, 90)).toBe(72)
    expect(kgFromPercent(75, 87)).toBe(65.5) // 65,25 → 65,5
  })
  it('accetta un passo diverso', () => {
    expect(kgFromPercent(75, 87, 1)).toBe(65)
    expect(roundToStep(72.26, 2.5)).toBe(72.5)
  })
  it('calcola la % dai kg con un decimale', () => {
    expect(percentFromKg(72, 90)).toBe(80)
    expect(percentFromKg(65, 87)).toBe(74.7)
  })
  it('restituisce null senza massimale valido', () => {
    expect(kgFromPercent(80, 0)).toBeNull()
    expect(percentFromKg(50, -1)).toBeNull()
  })
})
