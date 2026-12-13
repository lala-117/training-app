import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { cuesBetween, timerAt, totalDurationMs, type TimerConfig, type TimerView } from '../../domain/timer'
import { playCue, unlockAudio } from './sound'

/**
 * Stato del timer condiviso da tutta l'app: continua anche chiudendo il pannello
 * o cambiando scheda. Il tempo si calcola da Date.now(), non contando i tick.
 */
interface TimerState {
  config: TimerConfig
  leadInSec: number
  startedAt: number | null // null = in pausa / fermo
  accMs: number // tempo accumulato prima dell'ultima ripresa
  laps: number[] // ms dall'inizio del lavoro (cronometro)
  active: boolean // avviato almeno una volta e non azzerato
}

interface TimerApi {
  state: TimerState
  view: TimerView
  running: boolean
  open: boolean
  sound: boolean
  setOpen: (v: boolean) => void
  setSound: (v: boolean) => void
  start: (config: TimerConfig, leadInSec: number) => void
  pause: () => void
  resume: () => void
  reset: () => void
  lap: () => void
}

const Ctx = createContext<TimerApi | null>(null)

const IDLE: TimerState = { config: { kind: 'stopwatch' }, leadInSec: 10, startedAt: null, accMs: 0, laps: [], active: false }

function elapsedOf(s: TimerState, now: number) {
  return s.accMs + (s.startedAt !== null ? now - s.startedAt : 0)
}

/** Tiene lo schermo acceso mentre il timer gira (dove supportato). */
function useWakeLock(on: boolean) {
  useEffect(() => {
    if (!on || !('wakeLock' in navigator)) return
    let lock: WakeLockSentinel | null = null
    let cancelled = false
    const request = async () => {
      try {
        lock = await navigator.wakeLock.request('screen')
        if (cancelled) void lock.release()
      } catch {
        /* negato (batteria scarica, scheda nascosta…) */
      }
    }
    const onVisible = () => document.visibilityState === 'visible' && void request()
    void request()
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      cancelled = true
      document.removeEventListener('visibilitychange', onVisible)
      void lock?.release().catch(() => {})
    }
  }, [on])
}

export function TimerProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<TimerState>(IDLE)
  const [now, setNow] = useState(() => Date.now())
  const [open, setOpen] = useState(false)
  const [sound, setSound] = useState(true)
  const lastMs = useRef(0)
  const running = state.startedAt !== null

  useWakeLock(running)

  useEffect(() => {
    if (!running) return
    const t = setInterval(() => setNow(Date.now()), 100)
    return () => clearInterval(t)
  }, [running])

  const elapsed = elapsedOf(state, running ? now : 0)
  const view = timerAt(state.config, elapsed, state.leadInSec)

  // Segnali e arresto automatico alla fine.
  useEffect(() => {
    if (!running) return
    const from = lastMs.current
    lastMs.current = elapsed
    // dopo una lunga pausa del browser (schermo spento) non recupera tutti i bip persi
    if (elapsed - from <= 2500) for (const c of cuesBetween(state.config, state.leadInSec, from, elapsed)) playCue(c, sound)
    if (view.phase === 'done') {
      const total = totalDurationMs(state.config) ?? 0
      setState((s) => ({ ...s, startedAt: null, accMs: s.leadInSec * 1000 + total }))
    }
  }, [elapsed]) // eslint-disable-line react-hooks/exhaustive-deps

  const start = useCallback((config: TimerConfig, leadInSec: number) => {
    unlockAudio()
    const t = Date.now()
    lastMs.current = -1
    setNow(t)
    setState({ config, leadInSec, startedAt: t, accMs: 0, laps: [], active: true })
  }, [])
  const pause = useCallback(() => setState((s) => (s.startedAt === null ? s : { ...s, accMs: elapsedOf(s, Date.now()), startedAt: null })), [])
  const resume = useCallback(() => {
    unlockAudio()
    const t = Date.now()
    setNow(t)
    setState((s) => (s.startedAt !== null ? s : { ...s, startedAt: t }))
  }, [])
  const reset = useCallback(() => {
    lastMs.current = 0
    setState((s) => ({ ...IDLE, config: s.config, leadInSec: s.leadInSec }))
  }, [])
  const lap = useCallback(() => setState((s) => {
    const t = elapsedOf(s, Date.now()) - s.leadInSec * 1000
    return t > 0 ? { ...s, laps: [...s.laps, t] } : s
  }), [])

  const api = useMemo<TimerApi>(
    () => ({ state, view, running, open, sound, setOpen, setSound, start, pause, resume, reset, lap }),
    [state, view, running, open, sound, start, pause, resume, reset, lap],
  )
  return <Ctx.Provider value={api}>{children}</Ctx.Provider>
}

export function useTimer(): TimerApi {
  const v = useContext(Ctx)
  if (!v) throw new Error('useTimer fuori da TimerProvider')
  return v
}
