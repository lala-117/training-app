import { describe, expect, it } from 'vitest'
import { approxToDate, formatApproxDate, isApproxDate, parseDecimal, parseDuration, formatDuration } from './dates'

describe('date approssimative', () => {
  it('accetta anno, mese o giorno', () => {
    expect(isApproxDate('2025')).toBe(true)
    expect(isApproxDate('2025-03')).toBe(true)
    expect(isApproxDate('2025-02-29')).toBe(false)
    expect(isApproxDate('2024-02-29')).toBe(true)
    expect(isApproxDate('2025-13')).toBe(false)
    expect(isApproxDate('marzo 2025')).toBe(false)
  })
  it('converte e formatta', () => {
    expect(approxToDate('2025')).toBe('2025-01-01')
    expect(approxToDate('2025-03')).toBe('2025-03-01')
    expect(formatApproxDate('2025-03-14')).toBe('14 mar 2025')
    expect(formatApproxDate('2025-03')).toBe('mar 2025')
  })
})

describe('numeri e durate', () => {
  it('accetta la virgola decimale', () => {
    expect(parseDecimal('62,5')).toBe(62.5)
    expect(parseDecimal('')).toBeNull()
    expect(parseDecimal('abc')).toBeNull()
  })
  it('legge e scrive le durate', () => {
    expect(parseDuration('4:35')).toBe(275)
    expect(parseDuration('1:02:03')).toBe(3723)
    expect(parseDuration('4m')).toBeNull()
    expect(formatDuration(275)).toBe('4:35')
  })
})
