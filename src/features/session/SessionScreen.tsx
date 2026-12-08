import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useMemo, useState } from 'react'
import { db } from '../../db/db'
import { useComplexes, useCurrentMaxes, useExerciseMap, useSettings } from '../../db/hooks'
import type { Complex, Exercise, KgMore, SetEntry } from '../../db/types'
import { KG_MORE_OPTIONS } from '../../domain/e1rm'
import type { CurrentMax } from '../../domain/maxes'
import { kgFromPercent, percentFromKg } from '../../domain/percent'
import { formatKg } from '../../lib/dates'
import { Button, Chip, Label, NumberInput, Stepper } from '../../ui/components'
import { addSet, deleteSet, type NewSet } from './actions'
import { ExercisePicker, type Pick } from './ExercisePicker'
import { FinishSheet } from './FinishSheet'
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
    async () => (sets.length ? db.attempts.where('setId').anyOf(sets.map((s) => s.id)).toArray() : []),
    [sets],
  ) ?? []
  const exMap = useExerciseMap()
  const complexes = useComplexes()
  const [pending, setPending] = useState<string | null>(null)
  const [active, setActive] = useState<number | null>(null) // null = ultimo blocco
  const [picking, setPicking] = useState(false)
  const [finishing, setFinishing] = useState(false)
  const elapsed = useElapsed(session?.startedAt, session?.endedAt)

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

  return (
    <div className="mx-auto flex h-full max-w-md flex-col">
      <header className="flex items-center gap-2 border-b border-zinc-800 px-2 pb-2 pt-[max(0.75rem,env(safe-area-inset-top))]">
        <Button variant="ghost" className="px-3" onClick={onClose} aria-label="Indietro">‹</Button>
        <div className="flex-1">
          <div className="font-semibold">{TYPE_LABEL[session.type]}</div>
          <div className="text-xs text-zinc-400">{isEditing ? 'Modifica seduta' : `In corso · ${elapsed}`}</div>
        </div>
        <Button variant="primary" onClick={() => setFinishing(true)}>{isEditing ? 'Salva' : 'Termina'}</Button>
      </header>

      <main className="flex-1 space-y-3 overflow-y-auto px-4 py-3">
        {session.type === 'crossfit' && (
          <p className="rounded-xl bg-zinc-900 p-3 text-sm text-zinc-300">
            La registrazione del WOD arriva nella prossima fase. Per ora puoi salvare la parte di forza, la durata, l'sRPE e le note.
          </p>
        )}
        {blocks.length === 0 && (
          <p className="py-6 text-center text-sm text-zinc-400">Aggiungi il primo esercizio per iniziare.</p>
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
          />
        ))}
        <Button className="w-full" onClick={() => setPicking(true)}>+ Esercizio</Button>
      </main>

      <ExercisePicker
        open={picking}
        allowComplex
        onClose={() => setPicking(false)}
        onPick={(p) => {
          setPending(pickKey(p))
          setActive(null)
        }}
      />
      {finishing && (
        <FinishSheet session={session} sets={sets} okBySet={okBySet} onClose={() => setFinishing(false)} onSaved={onClose} />
      )}
    </div>
  )
}

function Block({
  sessionId, pick, sets, okBySet, exMap, complexes, active, onActivate,
}: {
  sessionId: string
  pick: Pick
  sets: SetEntry[]
  okBySet: Map<string, { ok: number; total: number }>
  exMap: Map<string, Exercise>
  complexes: Complex[]
  active: boolean
  onActivate: () => void
}) {
  const current = useCurrentMaxes()
  const complex = pick.kind === 'complex' ? complexes.find((c) => c.id === pick.id) : undefined
  const refId = complex ? complex.referenceExerciseId : pick.id
  const ref = exMap.get(refId)
  const name = complex ? complex.name : ref?.name ?? '…'
  const max = current(refId)
  const isOlympic = complex ? complex.components.some((c) => exMap.get(c.exerciseId)?.isOlympic) : Boolean(ref?.isOlympic)

  return (
    <section className={`rounded-2xl p-3 ${active ? 'bg-zinc-900 ring-1 ring-accent-500/50' : 'bg-zinc-900/60'}`}>
      <button type="button" className="flex w-full items-baseline justify-between text-left" onClick={onActivate}>
        <span className="font-semibold">{name}</span>
        <span className="text-xs text-zinc-400">
          {max ? `${complex ? `${ref?.name} ` : ''}max ${max.estimated ? '≈' : ''}${formatKg(max.kg)}` : 'nessun massimale'}
        </span>
      </button>
      {sets.length > 0 && (
        <ol className="mt-2 space-y-1">
          {sets.map((s, i) => (
            <SetRow key={s.id} n={i + 1} set={s} ok={okBySet.get(s.id)} max={max} sessionId={sessionId} />
          ))}
        </ol>
      )}
      {active && (
        <SetEditor
          key={`${pick.kind}:${pick.id}`}
          sessionId={sessionId}
          pick={pick}
          refId={refId}
          isOlympic={isOlympic}
          max={max}
          lastInBlock={sets[sets.length - 1]}
        />
      )}
    </section>
  )
}

function SetRow({ n, set, ok, max, sessionId }: {
  n: number; set: SetEntry; ok?: { ok: number; total: number }; max: CurrentMax | null; sessionId: string
}) {
  const pct = max ? percentFromKg(set.kg, max.kg) : null
  const success = ok?.ok ?? set.reps
  const failed = success < set.reps
  async function repeat() {
    await addSet(sessionId, {
      ...(set.exerciseId ? { exerciseId: set.exerciseId } : {}),
      ...(set.complexId ? { complexId: set.complexId } : {}),
      kg: set.kg, reps: set.reps, successfulReps: set.reps,
      ...(set.percentInput !== undefined ? { percentInput: set.percentInput } : {}),
    })
  }
  return (
    <li className="flex items-center gap-2 text-sm">
      <span className="w-5 text-zinc-500">{n}</span>
      <span className="flex-1 tabular-nums">
        <b>{formatKg(set.kg)}</b>
        {pct !== null && <span className="text-zinc-400"> · {String(pct).replace('.', ',')}%</span>}
        <span> · {set.reps} rip</span>
        {set.rpe !== undefined && <span className="text-zinc-400"> · RPE {String(set.rpe).replace('.', ',')}</span>}
        {set.kgMore !== undefined && <span className="text-zinc-400"> · +{set.kgMore}</span>}
      </span>
      <span className={failed ? 'text-accent2-400' : 'text-accent-400'} aria-label={failed ? `${success} su ${set.reps} riuscite` : 'riuscita'}>
        {failed ? `✗ ${success}/${set.reps}` : '✓'}
      </span>
      <Button variant="ghost" className="min-h-9 px-2 text-zinc-400" aria-label="Ripeti serie" onClick={repeat}>⟳</Button>
      <Button variant="ghost" className="min-h-9 px-2 text-zinc-500" aria-label="Elimina serie" onClick={() => deleteSet(set.id)}>✕</Button>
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
  sessionId: string; pick: Pick; refId: string; isOlympic: boolean; max: CurrentMax | null; lastInBlock?: SetEntry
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

  // Precompila: ultima serie del blocco, altrimenti ultima serie di sempre per questo esercizio.
  useEffect(() => {
    if (initialized || lastEver === undefined) return
    const src = lastInBlock ?? lastEver
    if (src) {
      setKg(src.kg)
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
    setPct(v !== null && max ? percentFromKg(v, max.kg) : null)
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
      ...(pctTyped && pct !== null ? { percentInput: pct } : {}),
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
      <div className="flex items-end gap-2">
        <div className="flex-1">
          <Label>Kg</Label>
          <NumberInput value={kg} onChange={setKg} className="text-lg font-semibold" aria-label="Kg" />
        </div>
        <div className="w-20">
          <Label>%</Label>
          <NumberInput value={pct} onChange={onPct} placeholder={max ? '%' : '—'} aria-label="Percentuale del massimale" />
        </div>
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

      {isOlympic && (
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
