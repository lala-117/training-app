/** Tipi di WOD: etichette, punteggio predefinito, descrizione e timer corrispondente. */
import type { WodFormat } from '../../db/types'
import { formatClock, type TimerConfig } from '../../domain/timer'
import type { ScoreType } from '../../domain/wod'

export interface WorkoutShape {
  format?: WodFormat
  timeCapSec?: number
  durationSec?: number
  rounds?: number
  intervalSec?: number
  restSec?: number
}

export const FORMAT_LABEL: Record<WodFormat, string> = {
  for_time: 'For Time', amrap: 'AMRAP', emom: 'EMOM', chipper: 'Chipper', tabata: 'Tabata', intervals: 'Intervalli', other: 'Altro',
}

/** Punteggio proposto per il tipo (null = nessuno: si registra solo cosa si è fatto). */
export function defaultScoreType(format: WodFormat | undefined): ScoreType | null {
  if (format === 'for_time' || format === 'chipper') return 'time'
  if (format === 'amrap') return 'rounds_reps'
  return null
}

const min = (sec: number) => (sec % 60 === 0 ? `${sec / 60}′` : formatClock(sec * 1000))

/** Es. "AMRAP 12′", "3 round For Time · cap 15′", "EMOM 10′", "Ogni 1:30 × 8", "Intervalli 0:40 / 0:20 × 5". */
export function describeWorkout(w: WorkoutShape): string {
  const rounds = w.rounds ?? 0
  switch (w.format) {
    case 'amrap': return w.durationSec ? `AMRAP ${min(w.durationSec)}` : 'AMRAP'
    case 'for_time':
    case 'chipper': {
      const base = `${rounds > 1 ? `${rounds} round ` : ''}${FORMAT_LABEL[w.format]}`
      return w.timeCapSec ? `${base} · cap ${min(w.timeCapSec)}` : base
    }
    case 'emom': {
      const every = w.intervalSec ?? 60
      if (every === 60) return rounds ? `EMOM ${rounds}′` : 'EMOM'
      if (every % 60 === 0) return `E${every / 60}MOM${rounds ? ` × ${rounds}` : ''}`
      return `Ogni ${formatClock(every * 1000)}${rounds ? ` × ${rounds}` : ''}`
    }
    case 'tabata': return `Tabata${rounds ? ` × ${rounds}` : ''}`
    case 'intervals':
      return `Intervalli ${formatClock((w.intervalSec ?? 0) * 1000)} / ${formatClock((w.restSec ?? 0) * 1000)}${rounds ? ` × ${rounds}` : ''}`
    default: return 'WOD'
  }
}

/** Timer adatto al WOD, se ha i dati necessari. */
export function timerConfigFor(w: WorkoutShape): TimerConfig | null {
  switch (w.format) {
    case 'amrap': return w.durationSec ? { kind: 'countdown', totalSec: w.durationSec } : null
    case 'emom': return w.rounds ? { kind: 'intervals', workSec: w.intervalSec ?? 60, restSec: 0, rounds: w.rounds } : null
    case 'tabata': return { kind: 'intervals', workSec: 20, restSec: 10, rounds: w.rounds ?? 8 }
    case 'intervals': return w.intervalSec && w.rounds ? { kind: 'intervals', workSec: w.intervalSec, restSec: w.restSec ?? 0, rounds: w.rounds } : null
    case 'for_time':
    case 'chipper': return w.timeCapSec ? { kind: 'stopwatch', capSec: w.timeCapSec } : { kind: 'stopwatch' }
    default: return null
  }
}
