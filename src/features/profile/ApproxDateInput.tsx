import { useState } from 'react'
import { Chip, TextInput } from '../../ui/components'

type Precision = 'day' | 'month' | 'year'

export function precisionOf(value: string): Precision {
  return value.length === 4 ? 'year' : value.length === 7 ? 'month' : 'day'
}

/** Data anche approssimativa: giorno preciso, solo mese o solo anno. */
export function ApproxDateInput({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [precision, setPrecisionState] = useState<Precision>(precisionOf(value))
  const setPrecision = (p: Precision) => {
    setPrecisionState(p)
    const y = value.slice(0, 4).padEnd(4, '0')
    const m = value.slice(5, 7) || '01'
    const d = value.slice(8, 10) || '01'
    onChange(p === 'year' ? y : p === 'month' ? `${y}-${m}` : `${y}-${m}-${d}`)
  }
  return (
    <div className="space-y-2">
      <div className="flex gap-2">
        <Chip selected={precision === 'day'} onClick={() => setPrecision('day')}>Giorno</Chip>
        <Chip selected={precision === 'month'} onClick={() => setPrecision('month')}>Mese</Chip>
        <Chip selected={precision === 'year'} onClick={() => setPrecision('year')}>Anno</Chip>
      </div>
      {precision === 'day' && <TextInput type="date" value={value} onChange={(e) => e.target.value && onChange(e.target.value)} aria-label="Data" />}
      {precision === 'month' && <TextInput type="month" value={value} onChange={(e) => e.target.value && onChange(e.target.value)} aria-label="Mese" />}
      {precision === 'year' && (
        <TextInput
          inputMode="numeric"
          value={value}
          maxLength={4}
          aria-label="Anno"
          onChange={(e) => /^\d{0,4}$/.test(e.target.value) && onChange(e.target.value)}
        />
      )}
    </div>
  )
}
