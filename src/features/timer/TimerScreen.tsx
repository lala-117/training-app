import { useState } from 'react'
import { describeTimer, formatClock, type TimerConfig } from '../../domain/timer'
import { parseDuration } from '../../lib/dates'
import { Button, Chip, Label, Stepper, TextInput } from '../../ui/components'
import { useTimer } from './TimerContext'

type Preset = 'stopwatch' | 'emom' | 'e2mom' | 'every' | 'tabata' | 'workrest' | 'amrap'

const PRESETS: { id: Preset; label: string }[] = [
  { id: 'emom', label: 'EMOM' },
  { id: 'e2mom', label: 'E2MOM' },
  { id: 'every', label: 'Ogni…' },
  { id: 'amrap', label: 'AMRAP' },
  { id: 'tabata', label: 'Tabata' },
  { id: 'workrest', label: 'Lavoro / recupero' },
  { id: 'stopwatch', label: 'Cronometro' },
]

const PHASE_LABEL = { lead: 'Preparati', work: 'Lavoro', rest: 'Recupero', done: 'Fine' } as const

/** Campo "m:ss" (accetta anche solo secondi). */
function ClockInput({ label, value, onChange }: { label: string; value: number; onChange: (sec: number) => void }) {
  const [text, setText] = useState(formatClock(value * 1000))
  return (
    <div className="flex-1">
      <Label>{label}</Label>
      <TextInput
        inputMode="numeric"
        value={text}
        aria-label={label}
        onChange={(e) => {
          setText(e.target.value)
          const s = parseDuration(e.target.value)
          if (s !== null && s > 0) onChange(s)
        }}
        onBlur={() => setText(formatClock(value * 1000))}
      />
    </div>
  )
}

function Setup() {
  const { start, state } = useTimer()
  const [preset, setPreset] = useState<Preset>('emom')
  const [rounds, setRounds] = useState(10)
  const [every, setEvery] = useState(90)
  const [work, setWork] = useState(40)
  const [rest, setRest] = useState(20)
  const [minutes, setMinutes] = useState(12)
  const [cap, setCap] = useState(0)
  const [lead, setLead] = useState(state.leadInSec)

  const config: TimerConfig = (() => {
    switch (preset) {
      case 'emom': return { kind: 'intervals', workSec: 60, restSec: 0, rounds }
      case 'e2mom': return { kind: 'intervals', workSec: 120, restSec: 0, rounds }
      case 'every': return { kind: 'intervals', workSec: every, restSec: 0, rounds }
      case 'tabata': return { kind: 'intervals', workSec: 20, restSec: 10, rounds }
      case 'workrest': return { kind: 'intervals', workSec: work, restSec: rest, rounds }
      case 'amrap': return { kind: 'countdown', totalSec: minutes * 60 }
      case 'stopwatch': return cap > 0 ? { kind: 'stopwatch', capSec: cap * 60 } : { kind: 'stopwatch' }
    }
  })()

  function choose(p: Preset) {
    setPreset(p)
    if (p === 'tabata') setRounds(8)
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2">
        {PRESETS.map((p) => <Chip key={p.id} selected={preset === p.id} onClick={() => choose(p.id)}>{p.label}</Chip>)}
      </div>

      <div className="space-y-4 rounded-2xl bg-zinc-900 p-4">
        {preset === 'every' && <ClockInput label="Ogni (m:ss)" value={every} onChange={setEvery} />}
        {preset === 'workrest' && (
          <div className="flex gap-3">
            <ClockInput label="Lavoro (m:ss)" value={work} onChange={setWork} />
            <ClockInput label="Recupero (m:ss)" value={rest} onChange={setRest} />
          </div>
        )}
        {['emom', 'e2mom', 'every', 'tabata', 'workrest'].includes(preset) && (
          <div className="flex items-center justify-between">
            <span className="text-sm">{preset === 'emom' ? 'Minuti (round)' : 'Round'}</span>
            <Stepper label="Round" min={1} max={99} value={rounds} onChange={setRounds} />
          </div>
        )}
        {preset === 'amrap' && (
          <div className="flex items-center justify-between">
            <span className="text-sm">Minuti</span>
            <Stepper label="Minuti" min={1} max={120} value={minutes} onChange={setMinutes} />
          </div>
        )}
        {preset === 'stopwatch' && (
          <div className="flex items-center justify-between">
            <span className="text-sm">Time cap (minuti, 0 = nessuno)</span>
            <Stepper label="Time cap in minuti" min={0} max={120} value={cap} onChange={setCap} />
          </div>
        )}
        <div>
          <Label>Preparazione</Label>
          <div className="flex gap-2">
            {[0, 5, 10, 15].map((s) => <Chip key={s} selected={lead === s} onClick={() => setLead(s)}>{s === 0 ? 'nessuna' : `${s} s`}</Chip>)}
          </div>
        </div>
        <p className="text-sm text-zinc-400">{describeTimer(config)}</p>
      </div>

      <Button variant="primary" className="w-full py-4 text-lg" onClick={() => start(config, lead)}>Avvia</Button>
    </div>
  )
}

function Running() {
  const { view, state, running, pause, resume, reset, lap } = useTimer()
  const isStopwatch = state.config.kind === 'stopwatch'
  const big = view.phase === 'lead' || view.phaseRemainingMs !== null
    ? formatClock(view.phaseRemainingMs ?? 0)
    : formatClock(view.totalElapsedMs, false)
  const color = view.phase === 'rest' ? 'text-accent2-400' : view.phase === 'lead' ? 'text-zinc-300' : view.phase === 'done' ? 'text-white' : 'text-accent-400'

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
      <p className="text-sm text-zinc-400">{describeTimer(state.config)}</p>
      <p className={`text-2xl font-semibold uppercase tracking-wide ${color}`} aria-live="polite">{PHASE_LABEL[view.phase]}</p>
      <p className={`font-mono text-8xl font-bold tabular-nums ${color}`} role="timer" aria-label={`Tempo ${big}`}>{big}</p>
      {view.rounds !== null && view.phase !== 'lead' && (
        <p className="text-2xl tabular-nums">Round <b>{view.round}</b> / {view.rounds}</p>
      )}
      {view.totalMs !== null && view.phase !== 'lead' && (
        <p className="text-sm tabular-nums text-zinc-400">Totale {formatClock(view.totalElapsedMs, false)} / {formatClock(view.totalMs)}</p>
      )}
      {!running && view.phase !== 'done' && <p className="text-sm text-accent2-300">In pausa</p>}

      <div className="mt-4 flex w-full max-w-sm gap-2">
        {view.phase === 'done' ? (
          <Button variant="primary" className="flex-1 py-4" onClick={reset}>Nuovo timer</Button>
        ) : (
          <>
            <Button className="flex-1 py-4" onClick={reset}>Azzera</Button>
            {isStopwatch && running && view.phase === 'work' && <Button className="flex-1 py-4" onClick={lap}>Giro</Button>}
            {running
              ? <Button variant="primary" className="flex-[2] py-4" onClick={pause}>Pausa</Button>
              : <Button variant="primary" className="flex-[2] py-4" onClick={resume}>Riprendi</Button>}
          </>
        )}
      </div>
      {state.laps.length > 0 && (
        <ol className="max-h-40 w-full max-w-sm overflow-y-auto text-sm tabular-nums text-zinc-300">
          {state.laps.map((t, i) => (
            <li key={i} className="flex justify-between border-t border-zinc-800 py-1">
              <span>Giro {i + 1}</span>
              <span>{formatClock(t - (state.laps[i - 1] ?? 0), false)}</span>
              <span className="text-zinc-500">{formatClock(t, false)}</span>
            </li>
          ))}
        </ol>
      )}
    </div>
  )
}

/** Pannello a tutto schermo del timer. */
export function TimerOverlay() {
  const { open, setOpen, state, sound, setSound } = useTimer()
  if (!open) return null
  return (
    <div role="dialog" aria-modal="true" aria-label="Timer" className="fixed inset-0 z-50 flex flex-col bg-black">
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-[max(0.75rem,env(safe-area-inset-top))]">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-xl font-semibold">Timer</h2>
          <div className="flex items-center gap-1">
            <Button variant="ghost" className="px-3 text-sm text-zinc-300" onClick={() => setSound(!sound)} aria-pressed={sound}>
              {sound ? 'Suono sì' : 'Suono no'}
            </Button>
            <Button variant="ghost" className="px-3" onClick={() => setOpen(false)} aria-label="Chiudi il timer (continua a girare)">✕</Button>
          </div>
        </div>
        {state.active ? <Running /> : <Setup />}
      </div>
    </div>
  )
}

/** Pastiglia visibile quando il timer gira e il pannello è chiuso. */
export function TimerPill() {
  const { open, setOpen, state, view, running } = useTimer()
  if (open || !state.active) return null
  const time = view.phase === 'lead' || view.phaseRemainingMs !== null ? formatClock(view.phaseRemainingMs ?? 0) : formatClock(view.totalElapsedMs, false)
  return (
    <button
      type="button"
      onClick={() => setOpen(true)}
      className={`fixed bottom-[calc(4rem+env(safe-area-inset-bottom))] right-4 z-40 rounded-full px-4 py-2 font-mono text-lg font-semibold tabular-nums shadow-lg ${
        view.phase === 'rest' ? 'bg-accent2-600' : 'bg-accent-600'
      } ${running ? '' : 'opacity-70'}`}
      aria-label={`Apri il timer: ${PHASE_LABEL[view.phase]} ${time}`}
    >
      {time}{view.rounds !== null && view.phase !== 'lead' ? ` · ${view.round}/${view.rounds}` : ''}
    </button>
  )
}

/** Pulsante "Timer" per le intestazioni. */
export function TimerButton({ className = '' }: { className?: string }) {
  const { setOpen } = useTimer()
  return (
    <button type="button" onClick={() => setOpen(true)} className={`rounded-full border border-zinc-700 px-3 py-1 text-sm text-zinc-300 ${className}`}>
      Timer
    </button>
  )
}
