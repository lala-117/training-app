import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo, useState } from 'react'
import { db } from '../../db/db'
import { useComplexes, useExercises } from '../../db/hooks'
import { newBase } from '../../db/repo'
import { exerciseSlug, nameKey, SEED_EXERCISES } from '../../db/seed'
import type { Complex, ComplexComponent, Exercise, ExerciseCategory } from '../../db/types'
import { Button, Chip, Empty, Sheet, Stepper, TextInput } from '../../ui/components'

export type Pick = { kind: 'exercise'; id: string } | { kind: 'complex'; id: string }

const CATEGORY_LABEL: Record<ExerciseCategory, string> = {
  olympic: 'Olimpiche', pull: 'Tirate', squat: 'Squat', press: 'Press', hinge: 'Stacchi e hinge',
  accessory: 'Accessori', gymnastics: 'Ginnastica', monostructural: 'Cardio', other: 'Altri',
}
const CATEGORY_ORDER: ExerciseCategory[] = ['olympic', 'pull', 'squat', 'press', 'hinge', 'accessory', 'gymnastics', 'monostructural', 'other']

const ALIAS_INDEX = new Map(SEED_EXERCISES.map((s) => [exerciseSlug(s.name), (s.aliases ?? []).map(nameKey).join(' ')]))

export function exerciseMatches(e: Exercise, q: string) {
  const k = nameKey(q)
  return !k || nameKey(e.name).includes(k) || (ALIAS_INDEX.get(e.id) ?? '').includes(k)
}

/** Esercizi usati più di recente (dalle ultime sedute). */
function useRecentExerciseIds(limit = 8): string[] {
  return useLiveQuery(async () => {
    const sets = await db.setEntries.orderBy('updatedAt').reverse().limit(300).toArray()
    const ids: string[] = []
    for (const s of sets) {
      const id = s.exerciseId ?? (s.complexId ? `c:${s.complexId}` : null)
      if (id && !s.deletedAt && !ids.includes(id)) ids.push(id)
      if (ids.length >= limit) break
    }
    return ids
  }, []) ?? []
}

export function ExercisePicker({
  open, onClose, onPick, allowComplex = false, title = 'Scegli esercizio',
}: { open: boolean; onClose: () => void; onPick: (p: Pick) => void; allowComplex?: boolean; title?: string }) {
  const exercises = useExercises()
  const complexes = useComplexes()
  const recent = useRecentExerciseIds()
  const [q, setQ] = useState('')
  const [building, setBuilding] = useState(false)

  const byCategory = useMemo(() => {
    const filtered = exercises.filter((e) => exerciseMatches(e, q)).sort((a, b) => a.name.localeCompare(b.name))
    return CATEGORY_ORDER.map((c) => [c, filtered.filter((e) => e.category === c)] as const).filter(([, l]) => l.length)
  }, [exercises, q])

  const pick = (p: Pick) => {
    onPick(p)
    setQ('')
    onClose()
  }

  async function createExercise() {
    const name = q.trim().toLowerCase()
    if (!name) return
    const id = `x-${exerciseSlug(name)}`
    if (!(await db.exercises.get(id))) {
      await db.exercises.add({ ...newBase(id), name, category: 'other', isOlympic: false, units: ['kg', 'reps'], global: false })
    }
    pick({ kind: 'exercise', id })
  }

  const recentItems = recent
    .map((id) => (id.startsWith('c:') ? complexes.find((c) => c.id === id.slice(2)) : exercises.find((e) => e.id === id)))
    .filter(Boolean) as (Exercise | Complex)[]

  return (
    <Sheet open={open} onClose={onClose} title={building ? 'Nuovo complesso' : title}>
      {building ? (
        <ComplexBuilder
          exercises={exercises}
          onCancel={() => setBuilding(false)}
          onCreated={(id) => {
            setBuilding(false)
            pick({ kind: 'complex', id })
          }}
        />
      ) : (
        <div className="space-y-4">
          <TextInput placeholder="Cerca (es. snatch, squat…)" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Cerca esercizio" />

          {!q && recentItems.length > 0 && (
            <div>
              <h3 className="mb-2 text-xs font-semibold uppercase text-zinc-400">Recenti</h3>
              <div className="flex flex-wrap gap-2">
                {recentItems.map((it) =>
                  'components' in it ? (
                    allowComplex && <Chip key={it.id} onClick={() => pick({ kind: 'complex', id: it.id })}>{it.name}</Chip>
                  ) : (
                    <Chip key={it.id} onClick={() => pick({ kind: 'exercise', id: it.id })}>{it.name}</Chip>
                  ),
                )}
              </div>
            </div>
          )}

          {allowComplex && !q && (
            <div>
              <h3 className="mb-2 text-xs font-semibold uppercase text-zinc-400">Complessi</h3>
              <div className="flex flex-wrap gap-2">
                {complexes.map((c) => (
                  <Chip key={c.id} onClick={() => pick({ kind: 'complex', id: c.id })}>{c.name}</Chip>
                ))}
                <Chip onClick={() => setBuilding(true)}>+ Nuovo complesso</Chip>
              </div>
            </div>
          )}

          {byCategory.map(([cat, list]) => (
            <div key={cat}>
              <h3 className="mb-1 text-xs font-semibold uppercase text-zinc-400">{CATEGORY_LABEL[cat]}</h3>
              <ul className="divide-y divide-zinc-800">
                {list.map((e) => (
                  <li key={e.id}>
                    <button type="button" className="min-h-11 w-full py-2 text-left" onClick={() => pick({ kind: 'exercise', id: e.id })}>
                      {e.name}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))}

          {q && !exercises.some((e) => nameKey(e.name) === nameKey(q)) && (
            <Button className="w-full" onClick={createExercise}>+ Crea “{q.trim().toLowerCase()}”</Button>
          )}
          {q && byCategory.length === 0 && <Empty>Nessun esercizio trovato.</Empty>}
        </div>
      )}
    </Sheet>
  )
}

function ComplexBuilder({
  exercises, onCancel, onCreated,
}: { exercises: Exercise[]; onCancel: () => void; onCreated: (id: string) => void }) {
  const [parts, setParts] = useState<ComplexComponent[]>([])
  const [q, setQ] = useState('')
  const [reference, setReference] = useState<string | null>(null)
  const exById = new Map(exercises.map((e) => [e.id, e]))
  const ref = reference ?? parts.find((p) => exById.get(p.exerciseId)?.isOlympic)?.exerciseId ?? parts[0]?.exerciseId ?? null
  const filtered = exercises
    .filter((e) => ['olympic', 'pull', 'squat', 'press', 'hinge'].includes(e.category) && exerciseMatches(e, q))
    .sort((a, b) => a.name.localeCompare(b.name))

  async function save() {
    if (parts.length < 2 || !ref) return
    const name = parts.map((p) => `${p.reps} ${exById.get(p.exerciseId)?.name ?? '?'}`).join(' + ')
    const c: Complex = { ...newBase(), name, components: parts, referenceExerciseId: ref }
    await db.complexes.add(c)
    onCreated(c.id)
  }

  return (
    <div className="space-y-3">
      <p className="text-sm text-zinc-400">Aggiungi gli esercizi nell'ordine in cui li esegui.</p>
      <ol className="space-y-2">
        {parts.map((p, i) => (
          <li key={i} className="flex items-center justify-between gap-2 rounded-xl bg-zinc-900 p-2">
            <span className="flex-1">{exById.get(p.exerciseId)?.name}</span>
            <Stepper label="Ripetizioni" min={1} max={10} value={p.reps}
              onChange={(v) => setParts(parts.map((x, j) => (j === i ? { ...x, reps: v } : x)))} />
            <Button variant="ghost" className="px-2" aria-label="Rimuovi" onClick={() => setParts(parts.filter((_, j) => j !== i))}>✕</Button>
          </li>
        ))}
      </ol>
      {parts.length >= 2 && (
        <div>
          <span className="mb-1 block text-xs text-zinc-400">La % si calcola sul massimale di:</span>
          <div className="flex flex-wrap gap-2">
            {[...new Set(parts.map((p) => p.exerciseId))].map((id) => (
              <Chip key={id} selected={ref === id} onClick={() => setReference(id)}>{exById.get(id)?.name}</Chip>
            ))}
          </div>
        </div>
      )}
      <div className="space-y-2">
          <TextInput placeholder="Cerca esercizio" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Cerca esercizio del complesso" />
          <div className="flex max-h-56 flex-wrap gap-2 overflow-y-auto">
            {filtered.map((e) => (
              <Chip key={e.id} onClick={() => { setParts([...parts, { exerciseId: e.id, reps: 1 }]); setQ('') }}>{e.name}</Chip>
            ))}
          </div>
        </div>
      <div className="flex gap-2 pt-2">
        <Button variant="ghost" className="flex-1" onClick={onCancel}>Annulla</Button>
        <Button variant="primary" className="flex-1" disabled={parts.length < 2} onClick={save}>Crea complesso</Button>
      </div>
    </div>
  )
}
