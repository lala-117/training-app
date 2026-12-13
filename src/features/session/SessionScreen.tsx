import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useMemo, useState } from 'react'
import { db } from '../../db/db'
import { useComplexes, useExerciseMap, useReferenceMaxes, useSettings } from '../../db/hooks'
import type { Complex, Exercise, KgMore, Session, SetEntry } from '../../db/types'
import { nowIso } from '../../db/repo'
import { KG_MORE_OPTIONS } from '../../domain/e1rm'
import type { CurrentMax } from '../../domain/maxes'
import { kgFromPercent, percentFromKg } from '../../domain/percent'
import { formatKg } from '../../lib/dates'
import { Button, Chip, Label, NumberInput, Stepper, TextArea } from '../../ui/components'
import { ExerciseHistorySheet } from '../history/ExerciseHistory'
import { TimerButton } from '../timer/TimerScreen'
import { WodCard } from '../wod/WodCard'
import { addSet, deleteSet, restoreSet, swapSets, type NewSet } from './actions'
import { ExercisePicker, type Pick } from './ExercisePicker'
import { FinishSheet } from './FinishSheet'
import { formatSetKg, IMPLEMENT_CHOICES, isBarbell, type ImplementChoice } from './setFormat'
import { successfulRepsBySet } from './summary'

const TYPE_LABEL = { weightlifting: 'Weightlifting', crossfit: 'CrossFit', other: 'Altro' } as const
const RPE_OPTIONS = [6, 7, 7.5, 8, 8.5, 9, 9.5, 10]

const pickKey = (p: Pick) => `${p.kind}:${p.id}`
const setKey = (s: SetEntry) => (s.complexId ? `complex:${s.complexId}` : `exercise:${s.exerciseId}`)
const keyToPick = (k: string): Pick => {
  const [kind, ...rest] = k.split(':')
  return { kind: kind as Pick['kind'], id: rest.join(':') }
}

function useElapsed(startedAt: string | undefined, endedAt: string | null | undefined) {
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    if (endedAt) return
    const t = setInterval(() => setNow(Date.now()), 15_000)
    return () => clearInterval(t)
  }, [endedAt])
  if (!startedAt) return ''
  const end = endedAt ? new Date(endedAt).getTime() : now
  const min = Math.max(0, Math.round((end - new Date(startedAt).getTime()) / 60_000))
  return min >= 60 ? `${Math.floor(min / 60)} h ${min % 60} min` : `${min} min`
}

export function SessionScreen({ sessionId, onClose }: { sessionId: string; onClose: () => void }) {
  const session = useLiveQuery(() => db.sessions.get(sessionId), [sessionId])
  const sets = useLiveQuery(
    async () => (await db.setEntries.where('sessionId').equals(sessionId).toArray()).filter((s) => !s.deletedAt).sort((a, b) => a.order - b.order),
    [sessionId],
  ) ?? []
  const attempts = useLiveQuery(
    async () => (sets.length ? (await db.attempts.where('setId').anyOf(sets.map((s) => s.id)).toArray()).filter((a) => !a.deletedAt) : []),
    [sets],
  ) ?? []
  const exMap = useExerciseMap()
  const complexes = useComplexes()
  const [pending, setPending] = useState<string | null>(null)
  const [active, setActive] = useState<number | null>(null) // null = ultimo blocco
  const [picking, setPicking] = useState(false)
  const wods = useLiveQuery(
    async () => (await db.wodResults.where('sessionId').equals(sessionId).toArray()).filter((r) => !r.deletedAt).sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
    [sessionId],
  ) ?? []
  const [finishing, setFinishing] = useState(false)
  const [undo, setUndo] = useState<{ setId: string; text: string } | null>(null)
  const [historyFor, setHistoryFor] = useState<string | null>(null)
  const elapsed = useElapsed(session?.startedAt, session?.endedAt)

  useEffect(() => {
    if (!undo) return
    const t = setTimeout(() => setUndo(null), 7000)
    return () => clearTimeout(t)
  }, [undo])

  // Blocchi = serie consecutive dello stesso esercizio/complesso, più un eventuale
  // blocco appena scelto e ancora vuoto. Lo stesso esercizio ripreso più tardi forma un blocco nuovo.
  const blocks = useMemo(() => {
    const out: { key: string; sets: SetEntry[] }[] = []
    for (const st of sets) {
      const last = out[out.length - 1]
      if (last?.key === setKey(st)) last.sets.push(st)
      else out.push({ key: setKey(st), sets: [st] })
    }
    if (pending && out[out.length - 1]?.key !== pending) out.push({ key: pending, sets: [] })
    return out
  }, [sets, pending])

  const activeIndex = active !== null && active < blocks.length ? active : blocks.length - 1
  const okBySet = successfulRepsBySet(attempts)

  if (!session) return null
  const isEditing = Boolean(session.endedAt)

  async function onDelete(set: SetEntry) {
    await deleteSet(set.id)
    setUndo({ setId: set.id, text: `Serie eliminata (${formatSetKg(set)} × ${set.reps})` })
  }

  return (
    <div className="mx-auto flex h-full max-w-md flex-col">
      <header className="flex items-center gap-2 border-b border-zinc-800 px-2 pb-2 pt-[max(0.75rem,env(safe-area-inset-top))]">
        <Button variant="ghost" className="px-3" onClick={onClose} aria-label="Indietro">‹</Button>
        <div className="flex-1">
          <div className="font-semibold">{TYPE_LABEL[session.type]}</div>
          <div className="text-xs text-zinc-400">{isEditing ? 'Modifica seduta' : `In corso · ${elapsed}`}</div>
        </div>
        {!isEditing && <TimerButton />}
        <Button variant="primary" onClick={() => setFinishing(true)}>{isEditing ? 'Salva' : 'Termina'}</Button>
      </header>

      <main className="flex-1 space-y-3 overflow-y-auto px-4 pb-24 pt-3">
        {blocks.length === 0 && wods.length === 0 && (
          <p className="py-6 text-center text-sm text-zinc-400">
            Aggiungi il primo esercizio per iniziare.
          </p>
        )}
        {blocks.map((b, i) => (
          <Block
            key={`${b.key}-${i}`}
            sessionId={sessionId}
            pick={keyToPick(b.key)}
            sets={b.sets}
            okBySet={okBySet}
            exMap={exMap}
            complexes={complexes}
            active={i === activeIndex}
            onActivate={() => setActive(i)}
            onDelete={onDelete}
            onHistory={setHistoryFor}
          />
        ))}
        {wods.map((r) => <WodCard key={r.id} result={r} />)}
        <Button className="w-full" onClick={() => setPicking(true)}>+ Esercizio</Button>
        <WodNote session={session} />
      </main>

      {undo && (
        <div role="status" className="fixed inset-x-0 bottom-[max(1rem,env(safe-area-inset-bottom))] z-40 mx-auto flex max-w-md items-center gap-3 px-4">
          <div className="flex flex-1 items-center gap-3 rounded-xl bg-zinc-800 p-3 text-sm shadow-lg">
            <span className="flex-1">{undo.text}</span>
            <Button variant="ghost" className="min-h-9 px-3 font-semibold text-accent-300" onClick={() => { restoreSet(undo.setId); setUndo(null) }}>
              Annulla
            </Button>
          </div>
        </div>
      )}

      <ExercisePicker
        open={picking}
        allowComplex
        onClose={() => setPicking(false)}
        onPick={(p) => {
          setPending(pickKey(p))
          setActive(null)
        }}
      />
      <ExerciseHistorySheet exerciseId={historyFor} onClose={() => setHistoryFor(null)} />
      {finishing && (
        <FinishSheet session={session} sets={sets} okBySet={okBySet} onClose={() => setFinishing(false)} onSaved={onClose} />
      )}
    </div>
  )
}

function Block({
  sessionId, pick, sets, okBySet, exMap, complexes, active, onActivate, onDelete, onHistory,
}: {
  sessionId: string
  pick: Pick
  sets: SetEntry[]
  okBySet: Map<string, { ok: number; total: number }>
  exMap: Map<string, Exercise>
  complexes: Complex[]
  active: boolean
  onActivate: () => void
  onDelete: (s: SetEntry) => void
  onHistory: (exerciseId: string) => void
}) {
  const refMax = useReferenceMaxes()
  const [reordering, setReordering] = useState(false)
  const complex = pick.kind === 'complex' ? complexes.find((c) => c.id === pick.id) : undefined
  const refId = complex ? complex.referenceExerciseId : pick.id
  const ref = exMap.get(refId)
  const name = complex ? complex.name : ref?.name ?? '…'
  const max = refMax(refId)
  const inheritedFrom = max && max.fromExerciseId !== refId ? exMap.get(max.fromExerciseId)?.name : undefined
  const isOlympic = complex ? complex.components.some((c) => exMap.get(c.exerciseId)?.isOlympic) : Boolean(ref?.isOlympic)

  return (
    <section className={`rounded-2xl p-3 ${active ? 'bg-zinc-900 ring-1 ring-accent-500/50' : 'bg-zinc-900/60'}`}>
      <div className="flex items-start gap-1">
        <button type="button" className="flex-1 text-left" onClick={onActivate}>
          <div className="font-semibold">{name}</div>
          <div className="text-xs text-zinc-400">
            {max
              ? `${complex ? `${ref?.name} ` : ''}max ${max.estimated ? '≈' : ''}${formatKg(max.kg)}${inheritedFrom ? ` (rif. ${inheritedFrom})` : ''}`
              : 'nessun massimale'}
          </div>
        </button>
        {sets.length > 1 && (
          <Button variant="ghost" className={`min-h-9 px-2 text-xs ${reordering ? 'text-accent-300' : 'text-zinc-400'}`} onClick={() => setReordering(!reordering)}>
            {reordering ? 'Fatto' : 'Riordina'}
          </Button>
        )}
        <Button variant="ghost" className="min-h-9 px-2 text-xs text-zinc-400" onClick={() => onHistory(refId)}>Storico</Button>
      </div>
      {sets.length > 0 && (
        <ol className="mt-2 space-y-1">
          {sets.map((s, i) => (
            <SetRow
              key={s.id}
              n={i + 1}
              set={s}
              ok={okBySet.get(s.id)}
              max={max}
              sessionId={sessionId}
              reordering={reordering}
              {...(i > 0 ? { prevId: sets[i - 1]!.id } : {})}
              {...(i < sets.length - 1 ? { nextId: sets[i + 1]!.id } : {})}
              onDelete={() => onDelete(s)}
            />
          ))}
        </ol>
      )}
      {active && !reordering && (
        <SetEditor
          key={`${pick.kind}:${pick.id}`}
          sessionId={sessionId}
          pick={pick}
          isOlympic={isOlympic}
          max={max}
          {...(sets.length ? { lastInBlock: sets[sets.length - 1]! } : {})}
        />
      )}
    </section>
  )
}

function SetRow({ n, set, ok, max, sessionId, reordering, prevId, nextId, onDelete }: {
  n: number; set: SetEntry; ok?: { ok: number; total: number }; max: CurrentMax | null; sessionId: string
  reordering: boolean; prevId?: string; nextId?: string; onDelete: () => void
}) {
  const pct = max && isBarbell(set) ? percentFromKg(set.kg, max.kg) : null
  const success = ok?.ok ?? set.reps
  const failed = success < set.reps
  async function repeat() {
    await addSet(sessionId, {
      ...(set.exerciseId ? { exerciseId: set.exerciseId } : {}),
      ...(set.complexId ? { complexId: set.complexId } : {}),
      ...(set.implement ? { implement: set.implement } : {}),
      ...(set.implementCount ? { implementCount: set.implementCount } : {}),
      kg: set.kg, reps: set.reps, successfulReps: set.reps,
      ...(set.percentInput !== undefined ? { percentInput: set.percentInput } : {}),
    })
  }
  return (
    <li className="flex items-center gap-2 text-sm">
      <span className="w-5 text-zinc-500">{n}</span>
      <span className="flex-1 tabular-nums">
        <b>{formatSetKg(set)}</b>
        {pct !== null && <span className="text-zinc-400"> · {String(pct).replace('.', ',')}%</span>}
        <span> · {set.reps} rip</span>
        {set.rpe !== undefined && <span className="text-zinc-400"> · RPE {String(set.rpe).replace('.', ',')}</span>}
        {set.kgMore !== undefined && <span className="text-zinc-400"> · +{set.kgMore}</span>}
      </span>
      <span className={failed ? 'text-accent2-400' : 'text-accent-400'} aria-label={failed ? `${success} su ${set.reps} riuscite` : 'riuscita'}>
        {failed ? `✗ ${success}/${set.reps}` : '✓'}
      </span>
      {reordering ? (
        <>
          <Button variant="ghost" className="min-h-9 px-2 text-zinc-300" aria-label="Sposta su" disabled={!prevId} onClick={() => prevId && swapSets(set.id, prevId)}>↑</Button>
          <Button variant="ghost" className="min-h-9 px-2 text-zinc-300" aria-label="Sposta giù" disabled={!nextId} onClick={() => nextId && swapSets(set.id, nextId)}>↓</Button>
        </>
      ) : (
        <>
          <Button variant="ghost" className="min-h-9 px-2 text-zinc-400" aria-label="Ripeti serie" onClick={repeat}>⟳</Button>
          <Button variant="ghost" className="min-h-9 px-2 text-zinc-500" aria-label="Elimina serie" onClick={onDelete}>✕</Button>
        </>
      )}
    </li>
  )
}

/** Ultima serie registrata per lo stesso esercizio/complesso (per precompilare). */
function useLastSet(pick: Pick) {
  return useLiveQuery(async () => {
    const rows = pick.kind === 'exercise'
      ? await db.setEntries.where('exerciseId').equals(pick.id).toArray()
      : await db.setEntries.where('complexId').equals(pick.id).toArray()
    return rows.filter((r) => !r.deletedAt).sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0] ?? null
  }, [pick.kind, pick.id])
}

function SetEditor({ sessionId, pick, isOlympic, max, lastInBlock }: {
  sessionId: string; pick: Pick; isOlympic: boolean; max: CurrentMax | null; lastInBlock?: SetEntry
}) {
  const settings = useSettings()
  const lastEver = useLastSet(pick)
  const [kg, setKgState] = useState<number | null>(null)
  const [pct, setPct] = useState<number | null>(null)
  const [pctTyped, setPctTyped] = useState(false)
  const [reps, setReps] = useState(1)
  const [rpe, setRpe] = useState<number | null>(null)
  const [kgMore, setKgMore] = useState<KgMore | null>(null)
  const [failing, setFailing] = useState(false)
  const [more, setMore] = useState(false)
  const [restSec, setRestSec] = useState<number | null>(null)
  const [velocity, setVelocity] = useState<number | null>(null)
  const [initialized, setInitialized] = useState(false)
  const [impl, setImpl] = useState<ImplementChoice>({ implement: 'barbell', count: 1 })
  const barbell = impl.implement === 'barbell'

  // Precompila: ultima serie del blocco, altrimenti ultima serie di sempre per questo esercizio.
  useEffect(() => {
    if (initialized || lastEver === undefined) return
    const src = lastInBlock ?? lastEver
    if (src) {
      // Ricorda l'attrezzo usato l'ultima volta per questo esercizio.
      const choice: ImplementChoice = { implement: src.implement ?? 'barbell', count: src.implementCount ?? 1 }
      setImpl(choice)
      setKgState(src.kg)
      setPct(choice.implement === 'barbell' && max ? percentFromKg(src.kg, max.kg) : null)
      setReps(src.reps)
    }
    setInitialized(true)
  }, [lastEver, lastInBlock, initialized]) // eslint-disable-line react-hooks/exhaustive-deps

  // Se la % è stata scritta prima che il massimale fosse disponibile, calcola i kg appena arriva.
  useEffect(() => {
    if (pctTyped && pct !== null && max) setKgState(kgFromPercent(pct, max.kg, settings.roundingKg))
  }, [max?.kg]) // eslint-disable-line react-hooks/exhaustive-deps

  function setKg(v: number | null) {
    setKgState(v)
    setPctTyped(false)
    setPct(v !== null && max && barbell ? percentFromKg(v, max.kg) : null)
  }
  function chooseImpl(c: ImplementChoice) {
    setImpl(c)
    setPctTyped(false)
    setPct(c.implement === 'barbell' && kg !== null && max ? percentFromKg(kg, max.kg) : null)
  }
  function onPct(v: number | null) {
    setPct(v)
    setPctTyped(true)
    setKgState(v !== null && max ? kgFromPercent(v, max.kg, settings.roundingKg) : kg)
  }

  async function save(successfulReps: number) {
    if (kg === null || kg < 0) return
    const input: NewSet = {
      ...(pick.kind === 'exercise' ? { exerciseId: pick.id } : { complexId: pick.id }),
      kg, reps, successfulReps,
      ...(barbell ? {} : { implement: impl.implement, implementCount: impl.count }),
      ...(barbell && pctTyped && pct !== null ? { percentInput: pct } : {}),
      ...(rpe !== null ? { rpe } : {}),
      ...(kgMore !== null ? { kgMore } : {}),
      ...(restSec !== null ? { restSec } : {}),
      ...(velocity !== null ? { peakVelocity: velocity } : {}),
    }
    await addSet(sessionId, input)
    setRpe(null)
    setKgMore(null)
    setFailing(false)
    setVelocity(null)
  }

  const bump = (d: number) => setKg(Math.max(0, Math.round(((kg ?? 0) + d) * 10) / 10))

  return (
    <div className="mt-3 space-y-3 border-t border-zinc-700/60 pt-3">
      <div className="grid grid-cols-5 gap-1" role="group" aria-label="Attrezzo">
        {IMPLEMENT_CHOICES.map((c) => (
          <Chip
            key={c.label}
            selected={impl.implement === c.implement && (c.implement === 'barbell' || impl.count === c.count)}
            onClick={() => chooseImpl(c)}
            className="px-0 text-xs"
          >
            {c.label}
          </Chip>
        ))}
      </div>
      <div className="flex items-end gap-2">
        <div className="flex-1">
          <Label>{barbell ? 'Kg' : impl.count === 2 ? `Kg per ${impl.implement === 'dumbbell' ? 'manubrio' : 'kettlebell'}` : 'Kg'}</Label>
          <NumberInput value={kg} onChange={setKg} className="text-lg font-semibold" aria-label="Kg" />
        </div>
        {barbell && (
          <div className="w-20">
            <Label>%</Label>
            <NumberInput value={pct} onChange={onPct} placeholder={max ? '%' : '—'} aria-label="Percentuale del massimale" />
          </div>
        )}
        <div>
          <Label>Rip</Label>
          <Stepper label="Ripetizioni" min={1} max={30} value={reps} onChange={setReps} />
        </div>
      </div>
      <div className="grid grid-cols-4 gap-2">
        {[-5, -1, 1, 5].map((d) => (
          <Button key={d} className="min-h-9 px-0 text-sm" onClick={() => bump(d)}>{d > 0 ? `+${d} kg` : `−${-d} kg`}</Button>
        ))}
      </div>

      {isOlympic && barbell && (
        <div>
          <Label>Quanti kg in più potevi fare oggi?</Label>
          <div className="flex gap-2">
            {KG_MORE_OPTIONS.map((k) => (
              <Chip key={k} selected={kgMore === k} onClick={() => setKgMore(kgMore === k ? null : k)} className="flex-1">
                {k === 0 ? '0' : `+${k}`}
              </Chip>
            ))}
          </div>
        </div>
      )}
      <div>
        <Label>RPE {isOlympic && '(facoltativo)'}</Label>
        <div className="grid grid-cols-8 gap-1">
          {RPE_OPTIONS.map((r) => (
            <Chip key={r} selected={rpe === r} onClick={() => setRpe(rpe === r ? null : r)} className="px-0 text-xs">
              {String(r).replace('.', ',')}
            </Chip>
          ))}
        </div>
      </div>

      {more ? (
        <div className="flex gap-2">
          <div className="flex-1">
            <Label>Recupero (secondi)</Label>
            <NumberInput value={restSec} onChange={setRestSec} step="int" aria-label="Recupero in secondi" />
          </div>
          <div className="flex-1">
            <Label>Velocità di picco (m/s)</Label>
            <NumberInput value={velocity} onChange={setVelocity} aria-label="Velocità di picco" />
          </div>
        </div>
      ) : (
        <button type="button" className="text-xs text-zinc-400 underline" onClick={() => setMore(true)}>+ recupero, velocità</button>
      )}

      {failing && reps > 1 ? (
        <div>
          <Label>Quante ripetizioni riuscite?</Label>
          <div className="flex flex-wrap gap-2">
            {Array.from({ length: reps }, (_, i) => (
              <Chip key={i} onClick={() => save(i)}>{i}</Chip>
            ))}
            <Chip onClick={() => setFailing(false)}>annulla</Chip>
          </div>
        </div>
      ) : (
        <div className="flex gap-2">
          <Button variant="danger" className="flex-1" disabled={kg === null} onClick={() => (reps > 1 ? setFailing(true) : save(0))}>✗ Fallita</Button>
          <Button variant="success" className="flex-[2]" disabled={kg === null} onClick={() => save(reps)}>✓ Riuscita</Button>
        </div>
      )}
    </div>
  )
}

/** "WOD": segna che nella seduta c'è stato anche un WOD, con una nota libera su cosa si è fatto. */
function WodNote({ session }: { session: Session }) {
  const [text, setText] = useState(session.wodNote ?? '')
  const on = Boolean(session.didWod)
  const save = (changes: Partial<Session>) => db.sessions.update(session.id, { ...changes, updatedAt: nowIso() })
  return (
    <section className="space-y-2 rounded-2xl bg-zinc-900/60 p-3">
      <Chip selected={on} onClick={() => save({ didWod: !on })} className="w-full">WOD</Chip>
      {on && (
        <TextArea
          value={text}
          onChange={(e) => setText(e.target.value)}
          onBlur={() => text !== (session.wodNote ?? '') && save({ wodNote: text.trim() })}
          placeholder="Cosa hai fatto (facoltativo), es. AMRAP 12′: 10 burpee, 15 cal row…"
          aria-label="Cosa hai fatto nel WOD"
        />
      )}
    </section>
  )
}
