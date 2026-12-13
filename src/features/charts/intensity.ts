/**
 * Alzate per fascia di intensità (% del massimale) e nel tempo.
 *
 * - Ogni ripetizione registrata è un'alzata, riuscita o fallita (dai tentativi).
 *   Nei complessi ogni componente conta: 2 × (1 power snatch + 1 snatch) = 2 power snatch e 2 snatch.
 * - Solo bilanciere (manubri e kettlebell esclusi).
 * - % = kg / massimale valido a quella data. Massimale: quello del "genitore" per le varianti
 *   olimpiche (power snatch → snatch, vedi percentBaseOf), con ripiego sul proprio; il massimale
 *   è l'1RM più recente registrato fino a quel giorno (se non ce n'è ancora uno, il primo registrato).
 * - Fasce: < 70, 70–75, 75–80, 80–85, 85–90, 90–95, ≥ 95 (estremo inferiore incluso).
 */
import type { Attempt, Complex, SetEntry } from '../../db/types'
import { percentBaseOf } from '../../db/seed'
import { currentMax, type MaxLike } from '../../domain/maxes'
import { approxToDate } from '../../lib/dates'

export interface Lift {
  exerciseId: string
  date: string // yyyy-mm-dd
  kg: number
  success: boolean
}

export interface Zone { id: string; label: string; min: number; max: number }

export const ZONES: readonly Zone[] = [
  { id: 'lt70', label: '< 70%', min: 0, max: 70 },
  { id: '70', label: '70–75%', min: 70, max: 75 },
  { id: '75', label: '75–80%', min: 75, max: 80 },
  { id: '80', label: '80–85%', min: 80, max: 85 },
  { id: '85', label: '85–90%', min: 85, max: 90 },
  { id: '90', label: '90–95%', min: 90, max: 95 },
  { id: '95', label: '≥ 95%', min: 95, max: Infinity },
]

export function zoneOf(pct: number): Zone {
  return ZONES.find((z) => pct >= z.min && pct < z.max) ?? ZONES[0]!
}

/** Dalle serie salvate alle singole alzate (complessi esplosi, solo bilanciere). */
export function liftsFromSets(
  sets: readonly SetEntry[],
  attempts: readonly Attempt[],
  complexes: ReadonlyMap<string, Complex>,
  dateOf: (sessionId: string) => string | undefined,
): Lift[] {
  const bySet = new Map<string, Attempt[]>()
  for (const a of attempts) if (!a.deletedAt) bySet.set(a.setId, [...(bySet.get(a.setId) ?? []), a])
  const out: Lift[] = []
  for (const s of sets) {
    if (s.deletedAt || (s.implement && s.implement !== 'barbell')) continue
    const date = dateOf(s.sessionId)
    if (!date) continue
    const tries = bySet.get(s.id)
    const outcomes = tries?.length ? [...tries].sort((a, b) => a.index - b.index).map((a) => a.success) : Array.from({ length: s.reps }, () => true)
    const parts = s.exerciseId ? [{ exerciseId: s.exerciseId, reps: 1 }] : complexes.get(s.complexId ?? '')?.components ?? []
    for (const ok of outcomes) for (const p of parts) for (let i = 0; i < p.reps; i++) out.push({ exerciseId: p.exerciseId, date, kg: s.kg, success: ok })
  }
  return out
}

/** % del massimale per un'alzata (null se non c'è nessun massimale utilizzabile). */
export function liftPercent(lift: Lift, maxes: readonly MaxLike[]): number | null {
  const tryEx = (id: string) => {
    const mine = maxes.filter((m) => m.exerciseId === id && !m.deletedAt)
    const before = mine.filter((m) => approxToDate(m.date) <= lift.date)
    return currentMax(before.length ? before : mine, id)
  }
  const base = percentBaseOf(lift.exerciseId)
  const max = tryEx(base) ?? (base !== lift.exerciseId ? tryEx(lift.exerciseId) : null)
  return max && max.kg > 0 ? (lift.kg / max.kg) * 100 : null
}

export interface ZoneCount { zone: Zone; ok: number; failed: number }

export interface ZoneLift extends Lift { pct: number }

export function withPercent(lifts: readonly Lift[], maxes: readonly MaxLike[]): { lifts: ZoneLift[]; withoutMax: number } {
  const out: ZoneLift[] = []
  let withoutMax = 0
  for (const l of lifts) {
    const pct = liftPercent(l, maxes)
    if (pct === null) withoutMax++
    else out.push({ ...l, pct })
  }
  return { lifts: out, withoutMax }
}

/** Conteggio per fascia (tutte le fasce, anche vuote). */
export function zoneSummary(lifts: readonly ZoneLift[]): ZoneCount[] {
  const counts = new Map(ZONES.map((z) => [z.id, { zone: z, ok: 0, failed: 0 }]))
  for (const l of lifts) {
    const c = counts.get(zoneOf(l.pct).id)!
    if (l.success) c.ok++
    else c.failed++
  }
  return [...counts.values()]
}

export interface Bucket { key: string; label: string; from: string; to: string } // date incluse

/** Riuscite e fallite di una fascia per periodo (settimana o mese). */
export function zoneTimeline(lifts: readonly ZoneLift[], zoneId: string, buckets: readonly Bucket[]) {
  const ok = buckets.map(() => 0)
  const failed = buckets.map(() => 0)
  for (const l of lifts) {
    if (zoneOf(l.pct).id !== zoneId) continue
    const i = buckets.findIndex((b) => l.date >= b.from && l.date <= b.to)
    if (i < 0) continue
    if (l.success) ok[i]!++
    else failed[i]!++
  }
  return { ok, failed }
}

const MONTHS = ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic']
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

/** Ultimi `count` mesi fino a quello di `today` incluso, dal più vecchio. */
export function lastMonths(today: Date, count: number): Bucket[] {
  const out: Bucket[] = []
  for (let i = count - 1; i >= 0; i--) {
    const start = new Date(today.getFullYear(), today.getMonth() - i, 1)
    const end = new Date(start.getFullYear(), start.getMonth() + 1, 0)
    out.push({ key: iso(start).slice(0, 7), label: `${MONTHS[start.getMonth()]}${start.getMonth() === 0 || i === count - 1 ? ` ${String(start.getFullYear()).slice(2)}` : ''}`, from: iso(start), to: iso(end) })
  }
  return out
}
