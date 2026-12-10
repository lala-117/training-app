import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo, useState } from 'react'
import { db } from '../../db/db'
import { useExerciseMap, useExercises, useSettings } from '../../db/hooks'
import { exerciseSlug, SEED_EXERCISES } from '../../db/seed'
import type { WodFormat } from '../../db/types'
import { BENCHMARKS, rxDivisionFor, rxKgLabel } from '../../domain/benchmarks'
import { formatClock } from '../../domain/timer'
import { parseDuration } from '../../lib/dates'
import { Button, Label, Sheet, Stepper, TextArea, TextInput } from '../../ui/components'
import { ExercisePicker } from '../session/ExercisePicker'
import { createWorkout, ensureBenchmarkWorkout, ensureExercise, saveWodResult } from './actions'
import { describeMove, makeLookup, parseWodText } from './wodText'

const ALIASES = new Map(SEED_EXERCISES.map((e) => [exerciseSlug(e.name), e.aliases ?? []]))
import { defaultScoreType, describeWorkout } from './wodFormat'

/** Tipo di lavoro scelto per primo. 'every' = EMOM con intervallo a scelta; 'strength' = serie × ripetizioni. */
type Kind = 'for_time' | 'amrap' | 'emom' | 'every' | 'tabata' | 'intervals' | 'chipper'

const KINDS: { id: Kind; label: string; hint: string }[] = [
  { id: 'for_time', label: 'For Time', hint: 'il più veloce possibile' },
  { id: 'amrap', label: 'AMRAP', hint: 'più round possibili nel tempo' },
  { id: 'emom', label: 'EMOM', hint: 'ogni minuto' },
  { id: 'every', label: 'E2MOM / Ogni…', hint: 'ogni 2 minuti, ogni 1:30…' },
  { id: 'tabata', label: 'Tabata', hint: '20″ / 10″' },
  { id: 'intervals', label: 'Intervalli', hint: 'lavoro / recupero' },
  { id: 'chipper', label: 'Chipper', hint: 'lista lunga, una volta' },
]


function ClockField({ label, value, onChange }: { label: string; value: number; onChange: (s: number) => void }) {
  const [text, setText] = useState(value ? formatClock(value * 1000) : '')
  return (
    <div className="flex-1">
      <Label>{label}</Label>
      <TextInput
        inputMode="numeric" value={text} aria-label={label} placeholder="m:ss"
        onChange={(e) => { setText(e.target.value); onChange(parseDuration(e.target.value) ?? 0) }}
      />
    </div>
  )
}

export function WodBuilder({ sessionId, open, onClose, onStrength }: {
  sessionId: string; open: boolean; onClose: () => void; onStrength: () => void
}) {
  const [step, setStep] = useState<'type' | 'details' | 'benchmark' | 'saved'>('type')
  const [kind, setKind] = useState<Kind>('for_time')
  const settings = useSettings()
  const exMap = useExerciseMap()
  const division = rxDivisionFor(settings.sex)
  const exercises = useExercises()
  const lookup = useMemo(() => makeLookup(exercises.map((e) => ({ id: e.id, name: e.name, aliases: ALIASES.get(e.id) ?? [] }))), [exercises])

  // parametri
  const [title, setTitle] = useState('')
  const [rounds, setRounds] = useState(1)
  const [minutes, setMinutes] = useState(12)
  const [capMin, setCapMin] = useState(0)
  const [every, setEvery] = useState(120)
  const [work, setWork] = useState(40)
  const [rest, setRest] = useState(20)
  const [text, setText] = useState('')
  const [picking, setPicking] = useState(false)
  const [saving, setSaving] = useState(false)

  const saved = useLiveQuery(async () => (await db.workouts.toArray())
    .filter((w) => !w.deletedAt && !w.isBenchmark && w.type === 'crossfit')
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 30), [])

  function reset() {
    setStep('type'); setTitle(''); setRounds(1); setMinutes(12); setCapMin(0); setEvery(120); setWork(40); setRest(20); setText('')
  }
  function close() { reset(); onClose() }

  function chooseKind(k: Kind) {
    setKind(k)
    setRounds(k === 'emom' ? 10 : k === 'every' ? 5 : k === 'tabata' ? 8 : k === 'intervals' ? 5 : 1)
    setStep('details')
  }

  const format: WodFormat = kind === 'every' ? 'emom' : kind
  const shape = {
    format,
    ...(kind === 'amrap' ? { durationSec: minutes * 60 } : {}),
    ...((kind === 'for_time' || kind === 'chipper') && capMin > 0 ? { timeCapSec: capMin * 60 } : {}),
    ...(kind === 'every' ? { intervalSec: every } : kind === 'emom' ? { intervalSec: 60 } : {}),
    ...(kind === 'intervals' ? { intervalSec: work, restSec: rest } : {}),
    ...(kind !== 'amrap' && rounds > 0 ? { rounds } : {}),
  }

  async function addExisting(workoutId: string, fmt: WodFormat | undefined) {
    await saveWodResult(sessionId, workoutId, { scoreType: defaultScoreType(fmt) ?? 'reps' }, true)
    close()
  }

  const moves = parseWodText(text, lookup)

  async function save() {
    if (!moves.length) return
    setSaving(true)
    try {
      const items = []
      for (const m of moves) {
        items.push({
          exerciseId: m.exerciseId ?? await ensureExercise(m.name),
          ...(m.reps !== undefined ? { reps: m.reps } : {}),
          ...(m.distanceM !== undefined ? { distanceM: m.distanceM } : {}),
          ...(m.calories !== undefined ? { calories: m.calories } : {}),
          ...(m.kg !== undefined ? { kg: m.kg } : {}),
          ...(m.note ? { note: m.note } : {}),
        })
      }
      const id = await createWorkout({ title: title.trim() || describeWorkout(shape), ...shape, items })
      await addExisting(id, format)
    } finally {
      setSaving(false)
    }
  }


  const sheetTitle = step === 'type' ? 'Tipo di lavoro' : step === 'benchmark' ? 'Benchmark' : step === 'saved' ? 'WOD già fatti' : KINDS.find((k) => k.id === kind)!.label

  return (
    <Sheet open={open} onClose={close} title={sheetTitle}>
      {step === 'type' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-2">
            {KINDS.map((k) => (
              <button key={k.id} type="button" onClick={() => chooseKind(k.id)} className="rounded-xl bg-zinc-800 p-3 text-left active:bg-zinc-700">
                <div className="font-semibold">{k.label}</div>
                <div className="text-xs text-zinc-400">{k.hint}</div>
              </button>
            ))}
            <button type="button" onClick={() => { close(); onStrength() }} className="rounded-xl bg-zinc-800 p-3 text-left active:bg-zinc-700">
              <div className="font-semibold">Serie</div>
              <div className="text-xs text-zinc-400">forza: serie × ripetizioni</div>
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Button onClick={() => setStep('benchmark')}>Benchmark</Button>
            <Button onClick={() => setStep('saved')} disabled={!saved?.length}>Già fatti</Button>
          </div>
        </div>
      )}

      {step === 'benchmark' && (
        <ul className="space-y-2">
          {BENCHMARKS.map((b) => (
            <li key={b.name}>
              <button
                type="button"
                className="w-full rounded-xl bg-zinc-800 p-3 text-left active:bg-zinc-700"
                onClick={async () => addExisting(await ensureBenchmarkWorkout(b.name, division), b.format)}
              >
                <div className="font-semibold">{b.name}</div>
                <div className="text-sm text-zinc-300">{b.description}</div>
                {b.movements.some((m) => m.kg) && (
                  <div className="text-xs text-zinc-400">
                    RX: {b.movements.filter((m) => m.kg).map((m) => `${m.exercise} ${rxKgLabel(m.kg!, division)}`).join(', ')}
                  </div>
                )}
              </button>
            </li>
          ))}
        </ul>
      )}

      {step === 'saved' && (
        <ul className="space-y-2">
          {(saved ?? []).map((w) => (
            <li key={w.id}>
              <button type="button" className="w-full rounded-xl bg-zinc-800 p-3 text-left active:bg-zinc-700" onClick={() => addExisting(w.id, w.format)}>
                <div className="font-semibold">{w.title}</div>
                <div className="text-xs text-zinc-400">{describeWorkout(w)}</div>
              </button>
            </li>
          ))}
        </ul>
      )}

      {step === 'details' && (
        <div className="space-y-4">
          <div className="space-y-3 rounded-2xl bg-zinc-800/60 p-3">
            {kind === 'amrap' && (
              <Row label="Minuti"><Stepper label="Minuti" min={1} max={120} value={minutes} onChange={setMinutes} /></Row>
            )}
            {kind === 'every' && <ClockField label="Ogni (m:ss)" value={every} onChange={setEvery} />}
            {kind === 'intervals' && (
              <div className="flex gap-3">
                <ClockField label="Lavoro (m:ss)" value={work} onChange={setWork} />
                <ClockField label="Recupero (m:ss)" value={rest} onChange={setRest} />
              </div>
            )}
            {kind !== 'amrap' && (
              <Row label={kind === 'emom' ? 'Minuti (round)' : 'Round'}>
                <Stepper label="Round" min={1} max={99} value={rounds} onChange={setRounds} />
              </Row>
            )}
            {(kind === 'for_time' || kind === 'chipper') && (
              <Row label="Time cap (minuti, 0 = nessuno)"><Stepper label="Time cap" min={0} max={120} value={capMin} onChange={setCapMin} /></Row>
            )}
            <p className="text-sm text-zinc-400">{describeWorkout(shape)}</p>
          </div>

          <div>
            <Label>Esercizi (uno per riga, come sulla lavagna)</Label>
            <TextArea
              value={text}
              onChange={(e) => setText(e.target.value)}
              rows={5}
              aria-label="Esercizi del WOD"
              placeholder={'10 burpee\n15 cal row\n20 wall ball 6 kg\n21-15-9 thruster @ 29'}
              className="text-base"
            />
            {moves.length > 0 && (
              <ul className="mt-2 space-y-1 text-sm" aria-label="Esercizi riconosciuti">
                {moves.map((m, i) => (
                  <li key={i} className="flex items-baseline gap-2">
                    <span className={m.exerciseId ? 'text-accent-400' : 'text-accent2-300'}>{m.exerciseId ? '✓' : '+'}</span>
                    <span>{describeMove(m, m.exerciseId ? exMap.get(m.exerciseId)?.name ?? m.name : m.name)}</span>
                    {!m.exerciseId && <span className="text-xs text-zinc-400">nuovo esercizio</span>}
                  </li>
                ))}
              </ul>
            )}
            <Button className="mt-2 w-full" onClick={() => setPicking(true)}>Cerca un esercizio</Button>
          </div>

          <div>
            <Label>Nome (facoltativo)</Label>
            <TextInput value={title} onChange={(e) => setTitle(e.target.value)} placeholder={describeWorkout(shape)} aria-label="Nome del WOD" />
          </div>

          <div className="flex gap-2">
            <Button className="flex-1" onClick={() => setStep('type')}>Indietro</Button>
            <Button variant="primary" className="flex-[2]" disabled={!moves.length || saving} onClick={save}>Aggiungi alla seduta</Button>
          </div>
          <ExercisePicker
            open={picking}
            title="Esercizio del WOD"
            onClose={() => setPicking(false)}
            onPick={(p) => setText((t) => `${t.trimEnd()}${t.trim() ? '\n' : ''}${exMap.get(p.id)?.name ?? p.id} `)}
          />
        </div>
      )}
    </Sheet>
  )
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="flex items-center justify-between gap-2"><span className="text-sm">{label}</span>{children}</div>
}

