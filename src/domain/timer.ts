/**
 * Timer per l'allenamento (funzioni pure: lo stato si calcola dal tempo trascorso,
 * così pause e riprese non accumulano errori).
 *
 *   stopwatch   cronometro, con time cap facoltativo (allo scadere suona e si ferma)
 *   intervals   "ogni X per N round": EMOM = 60 s, E2MOM = 120 s, ogni 90 s…;
 *               con recupero > 0 diventa lavoro/recupero (Tabata 20/10 × 8).
 *               Dopo l'ultimo round di lavoro non c'è recupero.
 *   countdown   conto alla rovescia (AMRAP N minuti)
 *
 * Prima di partire c'è un conto alla rovescia di preparazione (`leadInSec`).
 * Segnali sonori: 3-2-1 prima di ogni cambio di fase, "via" all'inizio del lavoro,
 * "recupero" all'inizio del recupero, "fine" alla fine.
 */

export type TimerConfig =
  | { kind: 'stopwatch'; capSec?: number }
  | { kind: 'intervals'; workSec: number; restSec: number; rounds: number }
  | { kind: 'countdown'; totalSec: number }

export type Phase = 'lead' | 'work' | 'rest' | 'done'

export interface TimerView {
  phase: Phase
  round: number // 1-based (0 durante la preparazione)
  rounds: number | null // null = cronometro / conto alla rovescia
  phaseRemainingMs: number | null // null = cronometro senza cap
  phaseElapsedMs: number
  totalElapsedMs: number // dall'inizio del lavoro (escluso la preparazione)
  totalMs: number | null // durata totale (null = cronometro senza cap)
}

export type Cue = 'tick' | 'go' | 'rest' | 'end'

/** Durata totale del lavoro in ms (null = senza fine). */
export function totalDurationMs(c: TimerConfig): number | null {
  switch (c.kind) {
    case 'stopwatch': return c.capSec ? c.capSec * 1000 : null
    case 'countdown': return c.totalSec * 1000
    case 'intervals': return (c.rounds * c.workSec + Math.max(0, c.rounds - 1) * c.restSec) * 1000
  }
}

/** Stato del timer dopo `elapsedMs` dall'avvio (preparazione inclusa). */
export function timerAt(c: TimerConfig, elapsedMs: number, leadInSec: number): TimerView {
  const lead = leadInSec * 1000
  const total = totalDurationMs(c)
  const rounds = c.kind === 'intervals' ? c.rounds : null
  if (elapsedMs < lead) {
    return { phase: 'lead', round: 0, rounds, phaseRemainingMs: lead - elapsedMs, phaseElapsedMs: elapsedMs, totalElapsedMs: 0, totalMs: total }
  }
  const t = elapsedMs - lead
  if (total !== null && t >= total) {
    return { phase: 'done', round: rounds ?? 1, rounds, phaseRemainingMs: 0, phaseElapsedMs: 0, totalElapsedMs: total, totalMs: total }
  }
  if (c.kind !== 'intervals') {
    return { phase: 'work', round: 1, rounds, phaseRemainingMs: total === null ? null : total - t, phaseElapsedMs: t, totalElapsedMs: t, totalMs: total }
  }
  const cycle = (c.workSec + c.restSec) * 1000
  const i = Math.floor(t / cycle)
  const inCycle = t - i * cycle
  const work = c.workSec * 1000
  if (inCycle < work) {
    return { phase: 'work', round: i + 1, rounds, phaseRemainingMs: work - inCycle, phaseElapsedMs: inCycle, totalElapsedMs: t, totalMs: total }
  }
  return { phase: 'rest', round: i + 1, rounds, phaseRemainingMs: cycle - inCycle, phaseElapsedMs: inCycle - work, totalElapsedMs: t, totalMs: total }
}

/** Istanti (ms dall'avvio) dei cambi di fase, con il segnale corrispondente. */
export function boundaries(c: TimerConfig, leadInSec: number): { at: number; cue: Exclude<Cue, 'tick'> }[] {
  const lead = leadInSec * 1000
  const out: { at: number; cue: Exclude<Cue, 'tick'> }[] = [{ at: lead, cue: 'go' }]
  if (c.kind === 'intervals') {
    const cycle = (c.workSec + c.restSec) * 1000
    for (let i = 0; i < c.rounds; i++) {
      const start = lead + i * cycle
      if (i > 0) out.push({ at: start, cue: 'go' })
      if (c.restSec > 0 && i < c.rounds - 1) out.push({ at: start + c.workSec * 1000, cue: 'rest' })
    }
  }
  const total = totalDurationMs(c)
  if (total !== null) out.push({ at: lead + total, cue: 'end' })
  return out
}

/**
 * Segnali da emettere passando da `fromMs` (escluso) a `toMs` (incluso).
 * Il 3-2-1 suona negli ultimi 3 secondi prima di ogni cambio, se la fase dura più di 3 s.
 */
export function cuesBetween(c: TimerConfig, leadInSec: number, fromMs: number, toMs: number): Cue[] {
  if (toMs <= fromMs) return []
  const out: { at: number; cue: Cue }[] = []
  const bs = boundaries(c, leadInSec)
  bs.forEach((b, i) => {
    const prev = i === 0 ? 0 : bs[i - 1]!.at
    for (const s of [3000, 2000, 1000]) {
      const at = b.at - s
      if (at > prev) out.push({ at, cue: 'tick' })
    }
    out.push({ at: b.at, cue: b.cue })
  })
  return out.filter((e) => e.at > fromMs && e.at <= toMs).sort((a, b) => a.at - b.at).map((e) => e.cue)
}

/** "1:30", "0:05", "12:00"; arrotonda per eccesso (il display non mostra 0:00 finché manca qualcosa). */
export function formatClock(ms: number, roundUp = true): string {
  const total = Math.max(0, roundUp ? Math.ceil(ms / 1000) : Math.floor(ms / 1000))
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  const pad = (n: number) => String(n).padStart(2, '0')
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`
}

/** Descrizione breve, es. "EMOM 10′", "Ogni 1:30 × 8", "Tabata 20/10 × 8", "AMRAP 12′", "Cronometro (cap 15′)". */
export function describeTimer(c: TimerConfig): string {
  const min = (s: number) => (s % 60 === 0 ? `${s / 60}′` : formatClock(s * 1000))
  switch (c.kind) {
    case 'stopwatch': return c.capSec ? `Cronometro (cap ${min(c.capSec)})` : 'Cronometro'
    case 'countdown': return `AMRAP ${min(c.totalSec)}`
    case 'intervals':
      if (c.restSec > 0) return c.workSec === 20 && c.restSec === 10 ? `Tabata 20/10 × ${c.rounds}` : `${c.workSec}″ lavoro / ${c.restSec}″ recupero × ${c.rounds}`
      if (c.workSec === 60) return `EMOM ${c.rounds}′`
      if (c.workSec % 60 === 0) return `E${c.workSec / 60}MOM × ${c.rounds} (${c.rounds * c.workSec / 60}′)`
      return `Ogni ${formatClock(c.workSec * 1000)} × ${c.rounds}`
  }
}
