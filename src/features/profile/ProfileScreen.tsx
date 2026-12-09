import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo, useState } from 'react'
import { db } from '../../db/db'
import { refreshGoals } from '../../db/actions'
import { useCurrentMaxes, useExerciseMap, useMaxes, useSettings } from '../../db/hooks'
import { newBase, patch, softDelete } from '../../db/repo'
import type { Goal, GoalKind, Max, MaxConfidence, MaxSource, Sex } from '../../db/types'
import { goalProgress } from '../../domain/goals'
import { approxToDate, formatApproxDate, formatDuration, formatKg, localDate, parseDuration } from '../../lib/dates'
import { Button, Card, Chip, Empty, Label, NumberInput, ProgressBar, SectionTitle, Sheet, Stepper, TextInput } from '../../ui/components'
import { ExercisePicker } from '../session/ExercisePicker'
import { ApproxDateInput } from './ApproxDateInput'
import { DataSection } from '../data/DataSection'

export function ProfileScreen() {
  return (
    <div className="space-y-2">
      <MaxesSection />
      <GoalsSection />
      <BodyWeightSection />
      <SettingsSection />
      <DataSection />
    </div>
  )
}

const SOURCE_LABEL: Record<MaxSource, string> = { historical: 'storico', tested: 'testato', competition: 'gara' }

function MaxesSection() {
  const maxes = useMaxes()
  const exMap = useExerciseMap()
  const current = useCurrentMaxes()
  const [adding, setAdding] = useState(false)
  const [expanded, setExpanded] = useState<string | null>(null)

  const groups = useMemo(() => {
    const by = new Map<string, Max[]>()
    for (const m of maxes) by.set(m.exerciseId, [...(by.get(m.exerciseId) ?? []), m])
    return [...by.entries()]
      .map(([id, list]) => [id, list.sort((a, b) => approxToDate(b.date).localeCompare(approxToDate(a.date)))] as const)
      .sort(([a], [b]) => (exMap.get(a)?.name ?? a).localeCompare(exMap.get(b)?.name ?? b))
  }, [maxes, exMap])

  return (
    <>
      <SectionTitle action={<Button variant="primary" className="min-h-9 px-3 text-sm" onClick={() => setAdding(true)}>+ Aggiungi</Button>}>
        Massimali
      </SectionTitle>
      <Card className="p-0">
        {groups.length === 0 && <div className="p-4"><Empty>Inserisci i tuoi massimali: servono per calcolare % e kg durante la seduta.</Empty></div>}
        <ul className="divide-y divide-zinc-700/60">
          {groups.map(([exId, list]) => {
            const cur = current(exId)
            return (
              <li key={exId}>
                <button type="button" className="flex min-h-12 w-full items-center justify-between px-4 py-2 text-left"
                  onClick={() => setExpanded(expanded === exId ? null : exId)} aria-expanded={expanded === exId}>
                  <span className="font-medium">{exMap.get(exId)?.name ?? exId}</span>
                  <span className="tabular-nums text-zinc-200">
                    {cur ? `${cur.estimated ? '≈ ' : ''}${formatKg(cur.kg)}` : '—'}
                    <span className="ml-2 text-xs text-zinc-500">{list.length > 1 ? `${list.length} voci` : ''}</span>
                  </span>
                </button>
                {expanded === exId && (
                  <ul className="space-y-1 px-4 pb-3">
                    {list.map((m) => (
                      <li key={m.id} className="flex items-center justify-between text-sm text-zinc-300">
                        <span>
                          {formatKg(m.kg)} × {m.reps} · {formatApproxDate(m.date)} · {SOURCE_LABEL[m.source]}
                          {m.confidence === 'memory' && ' · a memoria'}
                        </span>
                        <Button variant="ghost" className="min-h-9 px-2" aria-label="Elimina massimale"
                          onClick={() => confirm('Eliminare questo massimale?') && softDelete(db.maxes, m.id)}>✕</Button>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            )
          })}
        </ul>
      </Card>
      {adding && <MaxForm onClose={() => setAdding(false)} />}
    </>
  )
}

function MaxForm({ onClose }: { onClose: () => void }) {
  const exMap = useExerciseMap()
  const [exerciseId, setExerciseId] = useState<string | null>(null)
  const [picking, setPicking] = useState(true)
  const [kg, setKg] = useState<number | null>(null)
  const [reps, setReps] = useState(1)
  const [date, setDate] = useState(localDate())
  const [confidence, setConfidence] = useState<MaxConfidence>('certain')
  const [source, setSource] = useState<MaxSource>('historical')

  const valid = exerciseId && kg !== null && kg > 0 && /^\d{4}/.test(date)
  async function save(another: boolean) {
    if (!valid) return
    await db.maxes.add({ ...newBase(), exerciseId: exerciseId!, kg: kg!, reps, date, confidence, source })
    await refreshGoals()
    if (another) {
      setExerciseId(null)
      setKg(null)
      setReps(1)
      setPicking(true)
    } else onClose()
  }

  return (
    <>
      <Sheet open onClose={onClose} title="Nuovo massimale">
        <div className="space-y-4">
          <div>
            <Label>Esercizio</Label>
            <Button className="w-full text-left" onClick={() => setPicking(true)}>{exerciseId ? exMap.get(exerciseId)?.name : 'Scegli…'}</Button>
          </div>
          <div className="flex items-end gap-3">
            <div className="flex-1">
              <Label>Kg</Label>
              <NumberInput value={kg} onChange={setKg} placeholder="kg" aria-label="Kg" />
            </div>
            <div>
              <Label>Ripetizioni</Label>
              <Stepper label="Ripetizioni" min={1} max={30} value={reps} onChange={setReps} />
            </div>
          </div>
          <div>
            <Label>Data (anche approssimativa)</Label>
            <ApproxDateInput value={date} onChange={setDate} />
          </div>
          <div>
            <Label>Quanto sei sicura?</Label>
            <div className="flex gap-2">
              <Chip selected={confidence === 'certain'} onClick={() => setConfidence('certain')}>Certo</Chip>
              <Chip selected={confidence === 'memory'} onClick={() => setConfidence('memory')}>A memoria</Chip>
            </div>
          </div>
          <div>
            <Label>Tipo</Label>
            <div className="flex gap-2">
              {(Object.keys(SOURCE_LABEL) as MaxSource[]).map((s) => (
                <Chip key={s} selected={source === s} onClick={() => setSource(s)}>{SOURCE_LABEL[s]}</Chip>
              ))}
            </div>
          </div>
          <div className="flex gap-2">
            <Button className="flex-1" disabled={!valid} onClick={() => save(true)}>Salva e aggiungi</Button>
            <Button variant="primary" className="flex-1" disabled={!valid} onClick={() => save(false)}>Salva</Button>
          </div>
        </div>
      </Sheet>
      <ExercisePicker open={picking} onClose={() => setPicking(false)} onPick={(p) => setExerciseId(p.id)} />
    </>
  )
}

const KIND_LABEL: Record<GoalKind, string> = { kg: 'Carico (kg)', time: 'Tempo', reps: 'Ripetizioni' }

function GoalsSection() {
  const goals = useLiveQuery(async () => (await db.goals.toArray()).filter((g) => !g.deletedAt), []) ?? []
  const current = useCurrentMaxes()
  const exMap = useExerciseMap()
  const [adding, setAdding] = useState(false)
  const sorted = [...goals].sort((a, b) => Number(Boolean(a.achievedAt)) - Number(Boolean(b.achievedAt)))

  return (
    <>
      <SectionTitle action={<Button variant="primary" className="min-h-9 px-3 text-sm" onClick={() => setAdding(true)}>+ Aggiungi</Button>}>
        Obiettivi
      </SectionTitle>
      <Card className="space-y-4">
        {sorted.length === 0 && <Empty>Nessun obiettivo. Esempio: snatch 70 kg entro giugno.</Empty>}
        {sorted.map((g) => {
          const max = g.exerciseId ? current(g.exerciseId) : null
          const progress = goalProgress(g, max)
          const targetText = g.kind === 'kg' ? formatKg(g.target) : g.kind === 'time' ? formatDuration(g.target) : `${g.target} rip`
          return (
            <div key={g.id}>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="font-medium">{g.label}</div>
                  <div className="text-xs text-zinc-400">
                    {g.exerciseId && `${exMap.get(g.exerciseId)?.name} · `}target {targetText}
                    {g.kind === 'kg' && max && !g.achievedAt && ` · ora ${formatKg(max.kg)}`}
                    {g.deadline && ` · entro ${formatApproxDate(g.deadline)}`}
                  </div>
                </div>
                <Button variant="ghost" className="min-h-9 px-2" aria-label="Elimina obiettivo"
                  onClick={() => confirm('Eliminare questo obiettivo?') && softDelete(db.goals, g.id)}>✕</Button>
              </div>
              {g.achievedAt ? (
                <div className="mt-1 text-sm font-medium text-accent-400">✓ Raggiunto il {formatApproxDate(g.achievedAt)}</div>
              ) : progress !== null ? (
                <div className="mt-2"><ProgressBar value={progress} /></div>
              ) : (
                <Button className="mt-2 min-h-9 text-sm" onClick={() => patch<Goal>(db.goals, g.id, { achievedAt: localDate() })}>Segna come raggiunto</Button>
              )}
            </div>
          )
        })}
      </Card>
      {adding && <GoalForm onClose={() => setAdding(false)} />}
    </>
  )
}

function GoalForm({ onClose }: { onClose: () => void }) {
  const exMap = useExerciseMap()
  const [kind, setKind] = useState<GoalKind>('kg')
  const [exerciseId, setExerciseId] = useState<string | null>(null)
  const [picking, setPicking] = useState(false)
  const [target, setTarget] = useState<number | null>(null)
  const [timeText, setTimeText] = useState('')
  const [label, setLabel] = useState('')
  const [deadline, setDeadline] = useState('')

  const targetValue = kind === 'time' ? parseDuration(timeText) : target
  const autoLabel = kind === 'kg' && exerciseId && target ? `${exMap.get(exerciseId)?.name} ${String(target).replace('.', ',')} kg` : ''
  const finalLabel = label.trim() || autoLabel
  const valid = targetValue !== null && targetValue > 0 && finalLabel && (kind !== 'kg' || exerciseId)

  async function save() {
    if (!valid) return
    await db.goals.add({
      ...newBase(), kind, label: finalLabel, target: targetValue!, achievedAt: null,
      ...(kind === 'kg' && exerciseId ? { exerciseId } : {}),
      ...(deadline ? { deadline } : {}),
    })
    await refreshGoals()
    onClose()
  }

  return (
    <>
      <Sheet open onClose={onClose} title="Nuovo obiettivo">
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {(Object.keys(KIND_LABEL) as GoalKind[]).map((k) => (
              <Chip key={k} selected={kind === k} onClick={() => setKind(k)}>{KIND_LABEL[k]}</Chip>
            ))}
          </div>
          {kind === 'kg' && (
            <div>
              <Label>Esercizio</Label>
              <Button className="w-full text-left" onClick={() => setPicking(true)}>{exerciseId ? exMap.get(exerciseId)?.name : 'Scegli…'}</Button>
            </div>
          )}
          <div>
            <Label>{kind === 'kg' ? 'Target (kg)' : kind === 'time' ? 'Target (tempo, es. 4:30)' : 'Target (ripetizioni)'}</Label>
            {kind === 'time'
              ? <TextInput inputMode="numeric" placeholder="m:ss" value={timeText} onChange={(e) => setTimeText(e.target.value)} aria-label="Tempo target" />
              : <NumberInput value={target} onChange={setTarget} step={kind === 'reps' ? 'int' : 'decimal'} aria-label="Target" />}
          </div>
          <div>
            <Label>Nome {autoLabel && '(facoltativo)'}</Label>
            <TextInput value={label} placeholder={autoLabel || 'es. Fran sotto i 5 minuti'} onChange={(e) => setLabel(e.target.value)} maxLength={120} aria-label="Nome obiettivo" />
          </div>
          <div>
            <Label>Scadenza (facoltativa)</Label>
            <TextInput type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} aria-label="Scadenza" />
          </div>
          <Button variant="primary" className="w-full" disabled={!valid} onClick={save}>Salva obiettivo</Button>
        </div>
      </Sheet>
      <ExercisePicker open={picking} onClose={() => setPicking(false)} onPick={(p) => setExerciseId(p.id)} />
    </>
  )
}

function BodyWeightSection() {
  const weights = useLiveQuery(async () => (await db.bodyWeights.orderBy('date').reverse().toArray()).filter((w) => !w.deletedAt), []) ?? []
  const [kg, setKg] = useState<number | null>(null)
  const [date, setDate] = useState(localDate())
  const valid = kg !== null && kg >= 20 && kg <= 300 && date

  async function save() {
    if (!valid) return
    await db.bodyWeights.add({ ...newBase(), date, kg: kg! })
    setKg(null)
  }

  return (
    <>
      <SectionTitle>Peso corporeo (facoltativo)</SectionTitle>
      <Card className="space-y-3">
        <div className="flex items-end gap-2">
          <div className="w-24">
            <Label>Kg</Label>
            <NumberInput value={kg} onChange={setKg} aria-label="Peso corporeo" />
          </div>
          <div className="flex-1">
            <Label>Data</Label>
            <TextInput type="date" value={date} onChange={(e) => setDate(e.target.value)} aria-label="Data peso" />
          </div>
          <Button variant="primary" disabled={!valid} onClick={save}>Salva</Button>
        </div>
        <ul className="space-y-1 text-sm text-zinc-300">
          {weights.slice(0, 5).map((w) => (
            <li key={w.id} className="flex items-center justify-between">
              <span>{formatApproxDate(w.date)}</span>
              <span className="flex items-center gap-2">
                {formatKg(w.kg)}
                <Button variant="ghost" className="min-h-8 px-2" aria-label="Elimina peso" onClick={() => softDelete(db.bodyWeights, w.id)}>✕</Button>
              </span>
            </li>
          ))}
        </ul>
      </Card>
    </>
  )
}

const SEX_OPTIONS: { id: Sex; label: string }[] = [
  { id: 'female', label: 'Donna' },
  { id: 'male', label: 'Uomo' },
  { id: 'unspecified', label: 'Altro / preferisco non dirlo' },
]

function SettingsSection() {
  const s = useSettings()
  const set = (changes: Partial<typeof s>) => db.settings.put({ ...s, ...changes })
  return (
    <>
      <SectionTitle>Impostazioni</SectionTitle>
      <Card className="space-y-4">
        <div>
          <Label>Sesso (facoltativo)</Label>
          <div className="flex flex-wrap gap-2">
            {SEX_OPTIONS.map((o) => (
              <Chip key={o.id} selected={s.sex === o.id} onClick={() => set(s.sex === o.id ? { sex: undefined } : { sex: o.id })}>{o.label}</Chip>
            ))}
          </div>
          <p className="mt-1 text-xs text-zinc-400">
            Serve solo per proporre i carichi RX dei benchmark CrossFit (es. Fran 29 o 43 kg). Se non lo indichi, li vedi entrambi.
          </p>
        </div>
        <div>
          <Label>Metodo per il massimale stimato (e1RM)</Label>
          <div className="flex gap-2">
            <Chip selected={s.e1rmMethod === 'rts'} onClick={() => set({ e1rmMethod: 'rts' })}>Tabella RTS</Chip>
            <Chip selected={s.e1rmMethod === 'epley'} onClick={() => set({ e1rmMethod: 'epley' })}>Epley + RIR</Chip>
          </div>
        </div>
        <div>
          <Label>Arrotondamento dei kg calcolati dalla %</Label>
          <div className="flex gap-2">
            {[0.5, 1, 2.5].map((r) => (
              <Chip key={r} selected={s.roundingKg === r} onClick={() => set({ roundingKg: r })}>{String(r).replace('.', ',')} kg</Chip>
            ))}
          </div>
        </div>
        <ChartExercises ids={s.chartExerciseIds} onChange={(ids) => set({ chartExerciseIds: ids })} />
        <div className="flex items-center justify-between">
          <span className="text-sm">Sedute a settimana (obiettivo)</span>
          <Stepper label="Sedute a settimana" min={1} max={14} value={s.weeklySessionsTarget} onChange={(v) => set({ weeklySessionsTarget: v })} />
        </div>
      </Card>
    </>
  )
}

/** Esercizi di riferimento mostrati nei grafici. */
function ChartExercises({ ids, onChange }: { ids: string[]; onChange: (ids: string[]) => void }) {
  const exMap = useExerciseMap()
  const [picking, setPicking] = useState(false)
  return (
    <div>
      <Label>Esercizi nei grafici</Label>
      <div className="flex flex-wrap gap-2">
        {ids.filter((id) => exMap.has(id)).map((id) => (
          <Chip key={id} selected onClick={() => onChange(ids.filter((x) => x !== id))} aria-label={`Togli ${exMap.get(id)?.name} dai grafici`}>
            {exMap.get(id)?.name} ✕
          </Chip>
        ))}
        <Chip onClick={() => setPicking(true)}>+ Aggiungi</Chip>
      </div>
      <ExercisePicker
        open={picking}
        title="Aggiungi ai grafici"
        onClose={() => setPicking(false)}
        onPick={(p) => !ids.includes(p.id) && onChange([...ids, p.id])}
      />
    </div>
  )
}
