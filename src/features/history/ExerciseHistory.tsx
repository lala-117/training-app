import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo, useState } from 'react'
import { db } from '../../db/db'
import { useComplexes, useExerciseMap, useExercises, useReferenceMaxes } from '../../db/hooks'
import { formatApproxDate, formatKg } from '../../lib/dates'
import { exerciseMatches } from '../session/ExercisePicker'
import { summarizeSets } from '../session/setFormat'
import { successfulRepsBySet } from '../session/summary'
import { Card, Empty, Sheet, TextInput } from '../../ui/components'

interface Row { sessionId: string; date: string; label: string; summary: string }

/** Sedute passate in cui compare l'esercizio (da solo o come riferimento di un complesso). */
function useExerciseRows(exerciseId: string | null): Row[] | undefined {
  const complexes = useComplexes()
  return useLiveQuery(async () => {
    if (!exerciseId) return []
    const cxIds = complexes.filter((c) => c.components.some((x) => x.exerciseId === exerciseId)).map((c) => c.id)
    const sets = [
      ...(await db.setEntries.where('exerciseId').equals(exerciseId).toArray()),
      ...(cxIds.length ? await db.setEntries.where('complexId').anyOf(cxIds).toArray() : []),
    ].filter((s) => !s.deletedAt)
    if (!sets.length) return []
    const attempts = (await db.attempts.where('setId').anyOf(sets.map((s) => s.id)).toArray()).filter((a) => !a.deletedAt)
    const ok = successfulRepsBySet(attempts)
    const sessions = new Map((await db.sessions.bulkGet([...new Set(sets.map((s) => s.sessionId))])).filter((s) => s && !s.deletedAt).map((s) => [s!.id, s!]))
    const groups = new Map<string, typeof sets>()
    for (const s of sets.sort((a, b) => a.order - b.order)) {
      if (!sessions.has(s.sessionId)) continue
      const k = `${s.sessionId}|${s.complexId ?? ''}`
      groups.set(k, [...(groups.get(k) ?? []), s])
    }
    return [...groups.entries()]
      .map(([k, g]) => {
        const sess = sessions.get(g[0]!.sessionId)!
        const cx = complexes.find((c) => c.id === k.split('|')[1])
        return {
          sessionId: sess.id,
          date: sess.startedAt,
          label: cx?.name ?? '',
          summary: summarizeSets(g.map((s) => ({ ...s, ok: ok.get(s.id)?.ok ?? s.reps }))),
        }
      })
      .sort((a, b) => b.date.localeCompare(a.date))
  }, [exerciseId, complexes])
}

export function ExerciseHistorySheet({ exerciseId, onClose }: { exerciseId: string | null; onClose: () => void }) {
  const exMap = useExerciseMap()
  const refMax = useReferenceMaxes()
  const rows = useExerciseRows(exerciseId)
  const ex = exerciseId ? exMap.get(exerciseId) : undefined
  const max = exerciseId ? refMax(exerciseId) : null
  return (
    <Sheet open={Boolean(exerciseId)} onClose={onClose} title={ex?.name ?? 'Esercizio'}>
      <p className="mb-3 text-sm text-zinc-300">
        {max
          ? `Massimale ${max.estimated ? '≈ ' : ''}${formatKg(max.kg)}${max.fromExerciseId !== exerciseId ? ` (rif. ${exMap.get(max.fromExerciseId)?.name})` : ''} · ${formatApproxDate(max.date)}`
          : 'Nessun massimale registrato'}
      </p>
      {rows === undefined ? null : rows.length === 0 ? (
        <Empty>Nessuna serie registrata per questo esercizio.</Empty>
      ) : (
        <ul className="space-y-2">
          {rows.map((r) => (
            <li key={`${r.sessionId}-${r.label}`} className="rounded-xl bg-zinc-800/60 p-2 text-sm">
              <div className="text-xs text-zinc-400">
                {new Date(r.date).toLocaleDateString('it-IT', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}
                {r.label && ` · ${r.label}`}
              </div>
              <div className="tabular-nums">{r.summary}</div>
            </li>
          ))}
        </ul>
      )}
    </Sheet>
  )
}

/** Ricerca di un esercizio nello Storico. */
export function ExerciseSearch() {
  const exercises = useExercises()
  const used = useLiveQuery(async () => new Set((await db.setEntries.toArray()).filter((s) => !s.deletedAt).map((s) => s.exerciseId)), [])
  const [q, setQ] = useState('')
  const [open, setOpen] = useState<string | null>(null)
  const results = useMemo(
    () => (q.trim() ? exercises.filter((e) => exerciseMatches(e, q)).sort((a, b) => Number(used?.has(b.id) ?? 0) - Number(used?.has(a.id) ?? 0)).slice(0, 8) : []),
    [q, exercises, used],
  )
  return (
    <Card className="mb-3 space-y-2">
      <TextInput value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cerca un esercizio (carichi, serie×rip)" aria-label="Cerca esercizio" />
      {results.length > 0 && (
        <ul className="space-y-1">
          {results.map((e) => (
            <li key={e.id}>
              <button type="button" className="w-full rounded-lg px-2 py-2 text-left text-sm active:bg-zinc-800" onClick={() => setOpen(e.id)}>
                {e.name}
                {!used?.has(e.id) && <span className="text-zinc-500"> · mai fatto</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
      <ExerciseHistorySheet exerciseId={open} onClose={() => setOpen(null)} />
    </Card>
  )
}
