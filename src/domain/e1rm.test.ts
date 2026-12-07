import { describe, expect, it } from 'vitest'
import { e1rmEpley, e1rmKgMore, e1rmRts, estimateE1rm, rtsPercent } from './e1rm'

describe('tabella RTS', () => {
  it('riproduce valori noti della tabella', () => {
    expect(rtsPercent(1, 10)).toBe(100)
    expect(rtsPercent(1, 9)).toBeCloseTo(95.5)
    expect(rtsPercent(1, 8)).toBeCloseTo(92.2)
    expect(rtsPercent(3, 8)).toBeCloseTo(86.3)
    expect(rtsPercent(5, 10)).toBeCloseTo(86.3)
    expect(rtsPercent(12, 6.5)).toBeCloseTo(58.6)
  })
  it('interpola tra mezzi punti', () => {
    expect(rtsPercent(1, 9.75)).toBeCloseTo((100 + 97.8) / 2)
  })
  it('restituisce null fuori tabella', () => {
    expect(rtsPercent(12, 6)).toBeNull()
    expect(rtsPercent(0, 8)).toBeNull()
    expect(rtsPercent(1.5, 8)).toBeNull()
  })
})

describe('e1RM — esempi della specifica', () => {
  it('100 kg × 1 @ RPE 9 ≈ 105 kg', () => {
    expect(e1rmRts(100, 1, 9)).toBeCloseTo(104.7, 1)
  })
  it('100 kg × 1 @ RPE 8 ≈ 108 kg (indica un miglioramento)', () => {
    const rpe8 = e1rmRts(100, 1, 8)!
    expect(rpe8).toBeCloseTo(108.5, 1)
    expect(rpe8).toBeGreaterThan(e1rmRts(100, 1, 9)!)
  })
  it('singola a RPE 10 = carico alzato', () => {
    expect(e1rmRts(120, 1, 10)).toBe(120)
    expect(e1rmEpley(120, 1, 10)).toBe(120)
  })
})

describe('Epley con RIR', () => {
  it('100 × 3 @ RPE 8 → 100 × (1 + 5/30)', () => {
    expect(e1rmEpley(100, 3, 8)).toBeCloseTo(116.67, 2)
  })
  it('è vicino a RTS sulle ripetizioni basse', () => {
    expect(Math.abs(e1rmEpley(100, 3, 8)! - e1rmRts(100, 3, 8)!)).toBeLessThan(2)
  })
})

describe('scala "kg in più" (olimpiche)', () => {
  it('somma i kg dichiarati', () => {
    expect(e1rmKgMore(80, 5)).toBe(85)
    expect(e1rmKgMore(80, 0)).toBe(80)
  })
  it('non stima nulla da un\'alzata fallita', () => {
    expect(e1rmKgMore(80, 5, false)).toBeNull()
  })
})

describe('input non validi', () => {
  it('restituisce null', () => {
    expect(e1rmRts(0, 1, 9)).toBeNull()
    expect(e1rmRts(100, 1, 11)).toBeNull()
    expect(e1rmEpley(Number.NaN, 1, 9)).toBeNull()
    expect(e1rmKgMore(-5, 2)).toBeNull()
  })
  it('estimateE1rm sceglie il metodo', () => {
    expect(estimateE1rm('rts', 100, 1, 9)).toBe(e1rmRts(100, 1, 9))
    expect(estimateE1rm('epley', 100, 1, 9)).toBe(e1rmEpley(100, 1, 9))
  })
})
