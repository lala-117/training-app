import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { db } from '../../db/db'
import { useExerciseMap } from '../../db/hooks'
import type { BandColor, WodResult, WorkoutItem } from '../../db/types'
import { formatClock } from '../../domain/timer'
import { formatScore, type Score, type ScoreType } from '../../domain/wod'
import { parseDuration } from '../../lib/dates'
import { Button, Chip, Label, NumberInput, Select, TextInput } from '../../ui/components'
import { useTimer } from '../timer/TimerContext'
import { deleteWodResult, saveWodResult, type ScalingInput } from './actions'
import { describeWorkout, timerConfigFor } from './wodFormat'

const SCORE_TYPES: { id: ScoreType | 'none'; label: string }[] = [
  { id: 'none', label: 'Nessuno' },
  { id: 'time', label: 'Tempo' },
  { id: 'rounds_reps', label: 'Round + rip' },
  { id: 'load', label: 'Carico' },
  { id: 'reps', label: 'Rip' },
  { id: 'calories', label: 'Cal' },
  { id: 'distance', label: 'Metri' },
]

export const BAND_LABEL: Record<BandColor, string> = {
  none: 'nessun elastico', yellow: 'giallo', red: 'rosso', black: 'nero', purple: 'viola', green: 'verde', blue: 'blu', orange: 'arancione', other: 'altro',
}

const n = (v: number) => String(v).replace('.', ',')

export function itemLabel(it: WorkoutItem, name: string): string {
  const qty = it.reps !== undefined ? `${it.reps} ` : it.distanceM !== undefined ? `${it.distanceM} m ` : it.calories !== undefined ? `${it.calories} cal ` : ''
  return `${qty}${name}${it.kg !== undefined ? ` · ${n(it.kg)} kg` : ''}${it.note ? ` (${it.note})` : ''}`
}

/** Un punteggio è "vuoto" se non contiene numeri: si salva solo cosa si è fatto. */
const isEmptyScore = (r: WodResult) => r.timeSec === undefined && r.rounds === undefined && r.reps === undefined && r.kg === undefined && r.value === undefined && !r.cappedOut

/** WOD dentro una seduta: esercizi, timer, RX/scalato, scaling e punteggio facoltativo. */
export function WodCard({ result }: { result: WodResult }) {
  const data = useLiveQuery(async () => {
    const workout = await db.workouts.get(result.workoutId)
    const items = (await db.workoutItems.where('workoutId').equals(result.workoutId).toArray()).filter((i) => !i.deletedAt).sort((a, b) => a.order - b.order)
    const scaling = (await db.wodResultItems.where('wodResultId').equals(result.id).toArray()).filter((i) => !i.deletedAt)
    return { workout, items, scaling }
  }, [result.workoutId, result.id, result.updatedAt])
  const exMap = useExerciseMap()
  const timer = useTimer()
  const [editing, setEditing] = useState(false)

  if (!data?.workout) return null
  const { workout, items, scaling } = data
  const config = timerConfigFor(workout)
  const scaledById = new Map(scaling.map((s) => [s.workoutItemId, s]))

  return (
    <section className="rounded-2xl bg-zinc-900 p-3">
      <div className="flex items-start gap-2">
        <div className="flex-1">
          <div className="font-semibold">{workout.title}</div>
          {(describeWorkout(workout) !== workout.title || workout.isBenchmark) && (
            <div className="text-xs text-zinc-400">{describeWorkout(workout)}{workout.isBenchmark ? ' · benchmark' : ''}</div>
          )}
        </div>
        {config && (
          <Button className="min-h-9 px-3 text-sm" onClick={() => { timer.start(config, 10); timer.setOpen(true) }}>▶ Timer</Button>
        )}
      </div>
      <ul className="mt-2 space-y-0.5 text-sm">
        {items.map((it) => {
          const sc = scaledById.get(it.id)
          const scaledText = sc && !sc.rx
            ? [sc.kg !== undefined ? `${n(sc.kg)} kg` : '', sc.band && sc.band !== 'none' ? `elastico ${BAND_LABEL[sc.band]}` : ''].filter(Boolean).join(', ')
            : ''
          return (
            <li key={it.id}>
              {itemLabel(it, exMap.get(it.exerciseId)?.name ?? it.exerciseId)}
              {scaledText && <span className="text-accent2-300"> → {scaledText}</span>}
            </li>
          )
        })}
      </ul>

      {editing ? (
        <ResultEditor result={result} items={items} scaling={scaledById} names={exMap} onDone={() => setEditing(false)} />
      ) : (
        <div className="mt-3 flex items-center gap-2 border-t border-zinc-700/60 pt-3">
          <span className="flex-1 text-sm">
            <span className={result.rx ? 'text-accent-300' : 'text-accent2-300'}>{result.rx ? 'RX' : 'Scalato'}</span>
            {!isEmptyScore(result) && <> · <b>{formatScore(result)}</b></>}
          </span>
          <Button className="min-h-9 px-3 text-sm" onClick={() => setEditing(true)}>Risultato</Button>
          <Button variant="ghost" className="min-h-9 px-2 text-zinc-500" aria-label="Togli il WOD dalla seduta" onClick={() => deleteWodResult(result.id)}>✕</Button>
        </div>
      )}
    </section>
  )
}

function ResultEditor({ result, items, scaling, names, onDone }: {
  result: WodResult
  items: WorkoutItem[]
  scaling: Map<string, { rx: boolean; kg?: number; band?: BandColor }>
  names: Map<string, { name: string }>
  onDone: () => void
}) {
  const [rx, setRx] = useState(result.rx)
  const [type, setType] = useState<ScoreType | 'none'>(isEmptyScore(result) ? (result.scoreType === 'time' || result.scoreType === 'rounds_reps' ? result.scoreType : 'none') : result.scoreType)
  const [time, setTime] = useState(result.timeSec ? formatClock(result.timeSec * 1000, false) : '')
  const [capped, setCapped] = useState(Boolean(result.cappedOut))
  const [rounds, setRounds] = useState<number | null>(result.rounds ?? null)
  const [reps, setReps] = useState<number | null>(result.reps ?? null)
  const [kg, setKg] = useState<number | null>(result.kg ?? null)
  const [value, setValue] = useState<number | null>(result.value ?? null)
  const [scale, setScale] = useState(() => new Map(items.map((it) => {
    const s = scaling.get(it.id)
    return [it.id, { rx: s?.rx ?? true, kg: s?.kg ?? null as number | null, band: s?.band ?? 'none' as BandColor }]
  })))

  function setItem(id: string, ch: Partial<{ rx: boolean; kg: number | null; band: BandColor }>) {
    const next = new Map(scale)
    next.set(id, { ...next.get(id)!, ...ch })
    setScale(next)
  }

  async function save() {
    const t: ScoreType = type === 'none' ? result.scoreType : type
    const score: Score = { scoreType: t }
    if (type === 'time') {
      if (capped) { score.cappedOut = true; if (reps !== null) score.reps = reps }
      else { const s = parseDuration(time); if (s) score.timeSec = s }
    } else if (type === 'rounds_reps') {
      if (rounds !== null) score.rounds = rounds
      if (reps !== null) score.reps = reps
    } else if (type === 'load') { if (kg !== null) score.kg = kg }
    else if (type !== 'none' && value !== null) score.value = value
    const sc: ScalingInput[] = rx ? [] : items.flatMap((it) => {
      const s = scale.get(it.id)!
      if (s.rx) return []
      return [{ workoutItemId: it.id, rx: false, ...(s.kg !== null ? { kg: s.kg } : {}), ...(s.band !== 'none' ? { band: s.band } : {}) }]
    })
    await saveWodResult(result.sessionId, result.workoutId, score, rx, sc)
    onDone()
  }

  return (
    <div className="mt-3 space-y-3 border-t border-zinc-700/60 pt-3">
      <div className="grid grid-cols-2 gap-2">
        <Chip selected={rx} onClick={() => setRx(true)}>RX</Chip>
        <Chip selected={!rx} onClick={() => setRx(false)}>Scalato</Chip>
      </div>
      {!rx && (
        <div className="space-y-2">
          <Label>Cosa hai scalato</Label>
          {items.map((it) => {
            const s = scale.get(it.id)!
            return (
              <div key={it.id} className="space-y-1 rounded-xl bg-zinc-800/60 p-2">
                <div className="flex items-center justify-between gap-2 text-sm">
                  <span>{names.get(it.exerciseId)?.name ?? it.exerciseId}</span>
                  <Chip selected={!s.rx} onClick={() => setItem(it.id, { rx: !s.rx })} className="min-h-8 px-2 text-xs">{s.rx ? 'come scritto' : 'scalato'}</Chip>
                </div>
                {!s.rx && (
                  <div className="flex gap-2">
                    <div className="w-24"><NumberInput value={s.kg} onChange={(v) => setItem(it.id, { kg: v })} placeholder="kg" aria-label={`Kg usati per ${names.get(it.exerciseId)?.name}`} /></div>
                    <Select value={s.band} onChange={(e) => setItem(it.id, { band: e.target.value as BandColor })} aria-label="Elastico" className="flex-1">
                      {Object.entries(BAND_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                    </Select>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      <div>
        <Label>Punteggio (facoltativo)</Label>
        <div className="flex flex-wrap gap-1">
          {SCORE_TYPES.map((s) => <Chip key={s.id} selected={type === s.id} onClick={() => setType(s.id)} className="min-h-8 px-2 text-xs">{s.label}</Chip>)}
        </div>
      </div>
      {type === 'time' && (
        <div className="flex items-end gap-2">
          {capped
            ? <div className="flex-1"><Label>Ripetizioni fatte</Label><NumberInput value={reps} onChange={setReps} step="int" aria-label="Ripetizioni fatte al cap" /></div>
            : <div className="flex-1"><Label>Tempo (m:ss)</Label><TextInput inputMode="numeric" value={time} onChange={(e) => setTime(e.target.value)} placeholder="m:ss" aria-label="Tempo" /></div>}
          <Chip selected={capped} onClick={() => setCapped(!capped)}>Cap</Chip>
        </div>
      )}
      {type === 'rounds_reps' && (
        <div className="flex gap-2">
          <div className="flex-1"><Label>Round</Label><NumberInput value={rounds} onChange={setRounds} step="int" aria-label="Round" /></div>
          <div className="flex-1"><Label>+ ripetizioni</Label><NumberInput value={reps} onChange={setReps} step="int" aria-label="Ripetizioni in più" /></div>
        </div>
      )}
      {type === 'load' && <div><Label>Kg</Label><NumberInput value={kg} onChange={setKg} aria-label="Carico" /></div>}
      {(type === 'reps' || type === 'calories' || type === 'distance') && (
        <div><Label>{type === 'reps' ? 'Ripetizioni' : type === 'calories' ? 'Calorie' : 'Metri'}</Label><NumberInput value={value} onChange={setValue} aria-label="Valore" /></div>
      )}
      <div className="flex gap-2">
        <Button className="flex-1" onClick={onDone}>Annulla</Button>
        <Button variant="primary" className="flex-[2]" onClick={save}>Salva</Button>
      </div>
    </div>
  )
}
