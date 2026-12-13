/**
 * Benchmark CrossFit più comuni, con i carichi RX ufficiali convertiti in kg
 * (95/65 lb → 43/29 kg, 135/95 lb → 61/43 kg, 225/155 lb → 102/70 kg,
 *  155/105 lb → 70/47 kg, 45/35 lb → 20/15 kg; kettlebell 24/16 kg; wall ball 9/6 kg).
 * `kg` = { women, men }; quale usare dipende dal sesso indicato nel Profilo (facoltativo).
 * I nomi degli esercizi corrispondono al catalogo (seed.ts).
 * Negli schemi a ripetizioni decrescenti (21-15-9…) `reps` è il totale e lo schema è in `note`.
 */
import type { ScoreType } from './wod'

export type RxDivision = 'women' | 'men'
export type BenchmarkFormat = 'for_time' | 'amrap' | 'emom'

export interface BenchmarkMovement {
  exercise: string
  reps?: number
  distanceM?: number
  kg?: { women: number; men: number }
  note?: string
}

export interface Benchmark {
  name: string
  format: BenchmarkFormat
  scoreType: ScoreType
  description: string
  rounds?: number
  durationSec?: number // AMRAP / EMOM
  movements: BenchmarkMovement[]
}

const kg = (women: number, men: number) => ({ women, men })

export const BENCHMARKS: readonly Benchmark[] = [
  {
    name: 'Fran', format: 'for_time', scoreType: 'time', description: '21-15-9: thruster, pull-up',
    movements: [{ exercise: 'thruster', reps: 45, kg: kg(29, 43), note: '21-15-9' }, { exercise: 'pull-up', reps: 45, note: '21-15-9' }],
  },
  {
    name: 'Grace', format: 'for_time', scoreType: 'time', description: '30 clean & jerk',
    movements: [{ exercise: 'clean & jerk', reps: 30, kg: kg(43, 61) }],
  },
  {
    name: 'Isabel', format: 'for_time', scoreType: 'time', description: '30 snatch',
    movements: [{ exercise: 'snatch', reps: 30, kg: kg(43, 61) }],
  },
  {
    name: 'Diane', format: 'for_time', scoreType: 'time', description: '21-15-9: deadlift, handstand push-up',
    movements: [{ exercise: 'deadlift', reps: 45, kg: kg(70, 102), note: '21-15-9' }, { exercise: 'handstand push-up', reps: 45, note: '21-15-9' }],
  },
  {
    name: 'Elizabeth', format: 'for_time', scoreType: 'time', description: '21-15-9: squat clean, ring dip',
    movements: [{ exercise: 'squat clean', reps: 45, kg: kg(43, 61), note: '21-15-9' }, { exercise: 'ring dip', reps: 45, note: '21-15-9' }],
  },
  {
    name: 'Amanda', format: 'for_time', scoreType: 'time', description: '9-7-5: ring muscle-up, squat snatch',
    movements: [{ exercise: 'ring muscle-up', reps: 21, note: '9-7-5' }, { exercise: 'squat snatch', reps: 21, kg: kg(43, 61), note: '9-7-5' }],
  },
  {
    name: 'Annie', format: 'for_time', scoreType: 'time', description: '50-40-30-20-10: double under, sit-up',
    movements: [{ exercise: 'double under', reps: 150, note: '50-40-30-20-10' }, { exercise: 'sit-up', reps: 150, note: '50-40-30-20-10' }],
  },
  {
    name: 'Karen', format: 'for_time', scoreType: 'time', description: '150 wall ball',
    movements: [{ exercise: 'wall ball', reps: 150, kg: kg(6, 9) }],
  },
  {
    name: 'Jackie', format: 'for_time', scoreType: 'time', description: '1000 m row, 50 thruster, 30 pull-up',
    movements: [{ exercise: 'row', distanceM: 1000 }, { exercise: 'thruster', reps: 50, kg: kg(15, 20) }, { exercise: 'pull-up', reps: 30 }],
  },
  {
    name: 'Helen', format: 'for_time', scoreType: 'time', rounds: 3, description: '3 round: 400 m run, 21 kettlebell swing, 12 pull-up',
    movements: [{ exercise: 'run', distanceM: 400 }, { exercise: 'kettlebell swing', reps: 21, kg: kg(16, 24) }, { exercise: 'pull-up', reps: 12 }],
  },
  {
    name: 'Nancy', format: 'for_time', scoreType: 'time', rounds: 5, description: '5 round: 400 m run, 15 overhead squat',
    movements: [{ exercise: 'run', distanceM: 400 }, { exercise: 'overhead squat', reps: 15, kg: kg(29, 43) }],
  },
  {
    name: 'Kelly', format: 'for_time', scoreType: 'time', rounds: 5, description: '5 round: 400 m run, 30 box jump, 30 wall ball',
    movements: [
      { exercise: 'run', distanceM: 400 },
      { exercise: 'box jump', reps: 30, note: 'box 50 cm donne / 60 cm uomini' },
      { exercise: 'wall ball', reps: 30, kg: kg(6, 9) },
    ],
  },
  {
    name: 'DT', format: 'for_time', scoreType: 'time', rounds: 5, description: '5 round: 12 deadlift, 9 hang power clean, 6 push jerk',
    movements: [
      { exercise: 'deadlift', reps: 12, kg: kg(47, 70) },
      { exercise: 'hang power clean', reps: 9, kg: kg(47, 70) },
      { exercise: 'push jerk', reps: 6, kg: kg(47, 70) },
    ],
  },
  {
    name: 'Murph', format: 'for_time', scoreType: 'time', description: '1600 m run, 100 pull-up, 200 push-up, 300 air squat, 1600 m run (RX con giubbotto 6/9 kg)',
    movements: [
      { exercise: 'run', distanceM: 1600 },
      { exercise: 'pull-up', reps: 100 },
      { exercise: 'push-up', reps: 200 },
      { exercise: 'air squat', reps: 300 },
      { exercise: 'run', distanceM: 1600 },
    ],
  },
  {
    name: 'Cindy', format: 'amrap', scoreType: 'rounds_reps', durationSec: 20 * 60, description: 'AMRAP 20′: 5 pull-up, 10 push-up, 15 air squat',
    movements: [{ exercise: 'pull-up', reps: 5 }, { exercise: 'push-up', reps: 10 }, { exercise: 'air squat', reps: 15 }],
  },
  {
    name: 'Mary', format: 'amrap', scoreType: 'rounds_reps', durationSec: 20 * 60, description: 'AMRAP 20′: 5 handstand push-up, 10 pistol squat, 15 pull-up',
    movements: [{ exercise: 'handstand push-up', reps: 5 }, { exercise: 'pistol squat', reps: 10 }, { exercise: 'pull-up', reps: 15 }],
  },
  {
    name: 'Chelsea', format: 'emom', scoreType: 'rounds_reps', durationSec: 30 * 60, description: 'EMOM 30′: 5 pull-up, 10 push-up, 15 air squat (punteggio: round completati)',
    movements: [{ exercise: 'pull-up', reps: 5 }, { exercise: 'push-up', reps: 10 }, { exercise: 'air squat', reps: 15 }],
  },
]

/** Carichi RX da usare: donne / uomini; nessuno (si mostrano entrambi) se non specificato. */
export function rxDivisionFor(sex: 'female' | 'male' | 'unspecified' | undefined): RxDivision | undefined {
  return sex === 'female' ? 'women' : sex === 'male' ? 'men' : undefined
}

/** Testo del carico RX, es. "29 kg" oppure "29 / 43 kg" (donne / uomini) se la categoria non è indicata. */
export function rxKgLabel(kg: { women: number; men: number }, division: RxDivision | undefined): string {
  const n = (v: number) => String(v).replace('.', ',')
  return division ? `${n(kg[division])} kg` : `${n(kg.women)} / ${n(kg.men)} kg`
}

export function findBenchmark(name: string): Benchmark | undefined {
  const k = name.trim().toLowerCase()
  return BENCHMARKS.find((b) => b.name.toLowerCase() === k)
}
