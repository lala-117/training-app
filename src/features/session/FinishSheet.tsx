import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo, useState } from 'react'
import { db } from '../../db/db'
import { useExerciseMap, useMaxes } from '../../db/hooks'
import { DEFAULT_TAGS } from '../../db/seed'
import type { Session, SetEntry } from '../../db/types'
import { durationMinutes, sessionLoad } from '../../domain/load'
import { newMaxCandidates } from '../../domain/maxes'
import { formatKg, isoFromLocal, localDate, localTime } from '../../lib/dates'
import { Button, Chip, Label, Sheet, TextArea, TextInput } from '../../ui/components'
import { deleteSession, finishSession } from './actions'
import { isBarbell } from './setFormat'

/** Scala CR-10 di Foster per il session-RPE. */
const SRPE_LABEL: Record<number, string> = {
  0: 'Riposo', 1: 'Molto, molto facile', 2: 'Facile', 3: 'Moderato', 4: 'Abbastanza duro', 5: 'Duro',
  6: 'Duro +', 7: 'Molto duro', 8: 'Molto duro +', 9: 'Quasi massimale', 10: 'Massimale',
}

export function FinishSheet({
  session, sets, okBySet, onClose, onSaved,
}: {
  session: Session
  sets: SetEntry[]
  okBySet: Map<string, { ok: number; total: number }>
  onClose: () => void
  onSaved: () => void
}) {
  const exMap = useExerciseMap()
  const maxes = useMaxes()
  const usedTags = useLiveQuery(async () => {
    const all = (await db.sessions.toArray()).filter((s) => !s.deletedAt).flatMap((s) => s.tags)
    return [...new Set(all)]
  }, []) ?? []

  const [date, setDate] = useState(localDate(session.startedAt))
  const [start, setStart] = useState(localTime(session.startedAt))
  const [end, setEnd] = useState(localTime(session.endedAt ?? new Date()))
  const [srpe, setSrpe] = useState<number | null>(session.sessionRpe)
  const [tags, setTags] = useState<string[]>(session.tags)
  const [newTag, setNewTag] = useState('')
  const [notes, setNotes] = useState(session.notes)

  const candidates = useMemo(() => newMaxCandidates(
    sets.filter((s) => s.exerciseId && isBarbell(s)).map((s) => ({
      exerciseId: s.exerciseId!, kg: s.kg, reps: s.reps, successfulReps: okBySet.get(s.id)?.ok ?? s.reps,
    })),
    maxes,
  ), [sets, okBySet, maxes])
  const [acceptMax, setAcceptMax] = useState<Record<string, boolean>>({})
  const accepted = (id: string) => acceptMax[id] ?? true

  const startedAt = isoFromLocal(date, start)
  let endedAt = isoFromLocal(date, end)
  if (endedAt < startedAt) endedAt = new Date(new Date(endedAt).getTime() + 86_400_000).toISOString() // finita dopo mezzanotte
  const minutes = durationMinutes(startedAt, endedAt) ?? 0
  const load = srpe !== null ? sessionLoad(srpe, minutes) : null

  const allTags = [...new Set([...DEFAULT_TAGS, ...usedTags, ...tags])]
  const toggleTag = (t: string) => setTags(tags.includes(t) ? tags.filter((x) => x !== t) : [...tags, t])

  async function save() {
    await finishSession(session.id, {
      startedAt, endedAt, sessionRpe: srpe, notes: notes.trim(), tags,
      newMaxes: candidates.filter((c) => accepted(c.exerciseId)).map((c) => ({ exerciseId: c.exerciseId, kg: c.kg, date })),
    })
    onSaved()
  }

  async function remove() {
    if (!confirm('Eliminare questa seduta?')) return
    await deleteSession(session.id)
    onSaved()
  }

  return (
    <Sheet open onClose={onClose} title={session.endedAt ? 'Salva modifiche' : 'Fine seduta'}>
      <div className="space-y-5">
        <div>
          <Label>Quanto è stata dura la seduta? (session-RPE)</Label>
          <div className="grid grid-cols-6 gap-1.5">
            {Array.from({ length: 11 }, (_, i) => (
              <Chip key={i} selected={srpe === i} onClick={() => setSrpe(i)} className="px-0">{i}</Chip>
            ))}
          </div>
          <p className="mt-1 h-5 text-sm text-zinc-300">{srpe !== null ? SRPE_LABEL[srpe] : ''}</p>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <div className="col-span-3">
            <Label>Data</Label>
            <TextInput type="date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} aria-label="Data della seduta" />
          </div>
          <div>
            <Label>Inizio</Label>
            <TextInput type="time" value={start} onChange={(e) => e.target.value && setStart(e.target.value)} aria-label="Ora di inizio" />
          </div>
          <div>
            <Label>Fine</Label>
            <TextInput type="time" value={end} onChange={(e) => e.target.value && setEnd(e.target.value)} aria-label="Ora di fine" />
          </div>
          <div className="flex flex-col justify-end pb-2 text-sm text-zinc-300">
            {minutes} min{load !== null && <span className="text-xs text-zinc-400">carico {load}</span>}
          </div>
        </div>

        <div>
          <Label>Come stavi?</Label>
          <div className="flex flex-wrap gap-2">
            {allTags.map((t) => <Chip key={t} selected={tags.includes(t)} onClick={() => toggleTag(t)}>{t}</Chip>)}
          </div>
          <div className="mt-2 flex gap-2">
            <TextInput value={newTag} maxLength={40} placeholder="Nuova etichetta" onChange={(e) => setNewTag(e.target.value)} aria-label="Nuova etichetta" />
            <Button disabled={!newTag.trim()} onClick={() => { const t = newTag.trim().toLowerCase(); if (!tags.includes(t)) setTags([...tags, t]); setNewTag('') }}>+</Button>
          </div>
        </div>

        <div>
          <Label>Note</Label>
          <TextArea value={notes} maxLength={2000} onChange={(e) => setNotes(e.target.value)} aria-label="Note" />
        </div>

        {candidates.length > 0 && (
          <div className="rounded-xl bg-accent-500/15 p-3">
            <p className="mb-2 font-medium text-accent-300">Nuovi massimali! Salvarli?</p>
            {candidates.map((c) => (
              <label key={c.exerciseId} className="flex min-h-10 items-center gap-3 text-sm">
                <input type="checkbox" className="size-5 accent-accent-500" checked={accepted(c.exerciseId)}
                  onChange={(e) => setAcceptMax({ ...acceptMax, [c.exerciseId]: e.target.checked })} />
                {exMap.get(c.exerciseId)?.name}: {formatKg(c.kg)}
                {c.previousKg !== null && <span className="text-zinc-400">(prima {formatKg(c.previousKg)})</span>}
              </label>
            ))}
          </div>
        )}

        <Button variant="primary" className="w-full" onClick={save}>Salva seduta</Button>
        <Button variant="ghost" className="w-full text-accent2-300" onClick={remove}>Elimina seduta</Button>
      </div>
    </Sheet>
  )
}
