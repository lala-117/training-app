import type { Implement, SetEntry } from '../../db/types'
import { formatKg } from '../../lib/dates'

export type ImplementChoice = { implement: Implement; count: 1 | 2 }

export const IMPLEMENT_CHOICES: (ImplementChoice & { label: string })[] = [
  { implement: 'barbell', count: 1, label: 'BB' },
  { implement: 'dumbbell', count: 1, label: '1 DB' },
  { implement: 'dumbbell', count: 2, label: '2 DB' },
  { implement: 'kettlebell', count: 1, label: '1 KB' },
  { implement: 'kettlebell', count: 2, label: '2 KB' },
]

type SetLike = Pick<SetEntry, 'kg' | 'implement' | 'implementCount'>

export const isBarbell = (s: Pick<SetEntry, 'implement'>) => !s.implement || s.implement === 'barbell'

/** Etichetta dell'attrezzo: '' per il bilanciere, altrimenti '1 DB', '2 KB'… */
export function implementLabel(s: Pick<SetEntry, 'implement' | 'implementCount'>): string {
  if (isBarbell(s)) return ''
  return `${s.implementCount ?? 1} ${s.implement === 'dumbbell' ? 'DB' : 'KB'}`
}

/** Peso leggibile: "60 kg" col bilanciere, "2 × 22,5 kg" con due manubri, "1 × 16 kg" con un kettlebell. */
export function formatSetKg(s: SetLike): string {
  return isBarbell(s) ? formatKg(s.kg) : `${s.implementCount ?? 1} × ${formatKg(s.kg)}`
}

const num = (n: number) => String(n).replace('.', ',')

type SummarySet = Pick<SetEntry, 'kg' | 'reps' | 'implement' | 'implementCount' | 'kgMore' | 'rpe'>

/**
 * Riepilogo compatto di una seduta per un esercizio, es. "5×2 @ 52,5 · 1×1 @ 57,5 (+2) · ✗ 60".
 * Serie consecutive identiche e tutte riuscite sono raggruppate. `ok` = ripetizioni riuscite.
 */
export function summarizeSets(sets: (SummarySet & { ok: number })[]): string {
  const parts: { text: string; key: string; count: number; reps: number; load: string; extra: string }[] = []
  for (const s of sets) {
    const impl = implementLabel(s)
    const load = `${num(s.kg)}${impl ? ` ${impl}` : ''}`
    const extra = [s.kgMore !== undefined ? `(+${s.kgMore})` : '', s.rpe !== undefined ? `RPE ${num(s.rpe)}` : ''].filter(Boolean).join(' ')
    if (s.ok < s.reps) {
      const text = s.reps === 1 ? `✗ ${load}` : `${s.reps} @ ${load} (✗ ${s.ok}/${s.reps})`
      parts.push({ text, key: '', count: 1, reps: s.reps, load, extra })
      continue
    }
    const key = `${s.reps}|${load}|${extra}`
    const last = parts[parts.length - 1]
    if (last && last.key === key) last.count++
    else parts.push({ text: '', key, count: 1, reps: s.reps, load, extra })
  }
  return parts
    .map((p) => (p.key ? `${p.count}×${p.reps} @ ${p.load}` : p.text) + (p.extra ? ` ${p.extra}` : ''))
    .join(' · ')
}
