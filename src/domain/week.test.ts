import { describe, expect, it } from 'vitest'
import { isoWeekKey, lastWeekKeys } from './week'

describe('settimane ISO', () => {
  it('lunedì e domenica stanno nella stessa settimana', () => {
    expect(isoWeekKey('2026-12-07')).toBe('2026-W50') // lunedì
    expect(isoWeekKey('2026-12-13')).toBe('2026-W50') // domenica
    expect(isoWeekKey('2026-12-14')).toBe('2026-W51')
  })
  it('gestisce il cambio d\'anno', () => {
    expect(isoWeekKey('2026-01-01')).toBe('2026-W01') // giovedì
    expect(isoWeekKey('2027-01-01')).toBe('2026-W53') // venerdì
  })
  it('elenca le ultime settimane in ordine', () => {
    expect(lastWeekKeys('2026-12-09', 3)).toEqual(['2026-W48', '2026-W49', '2026-W50'])
  })
})
