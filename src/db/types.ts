/**
 * Modello dati (vedi docs/SPEC.md, sezione "Modello dati").
 *
 * Ogni record ha i campi di `Base`:
 * - id generato sul dispositivo (UUID), così i record creati offline non
 *   collidono quando in futuro si sincronizzerà con un backend;
 * - ownerId: oggi sempre LOCAL_OWNER; con il login diventerà l'id utente.
 *   Regola: ogni dato è privato del suo proprietario, salvo condivisione esplicita;
 * - updatedAt / deletedAt: base per la sincronizzazione (last-write-wins,
 *   cancellazione "soft": i record non si eliminano, si marcano).
 *
 * Principio chiave: il WORKOUT (scritto una volta, es. dal coach) è separato
 * dal RISULTATO (la seduta di una persona: `Session` + serie / wodResult).
 */

export const LOCAL_OWNER = 'local'

export interface Base {
  id: string
  ownerId: string
  createdAt: string // ISO
  updatedAt: string // ISO
  deletedAt: string | null
}

/** Data anche approssimativa: "2025", "2025-03" o "2025-03-14". */
export type ApproxDate = string

// ---------- Catalogo ----------

export type ExerciseCategory =
  | 'olympic' // snatch, clean, jerk e varianti
  | 'squat'
  | 'pull'
  | 'press'
  | 'hinge'
  | 'gymnastics'
  | 'monostructural' // corsa, remo, bike, corda…
  | 'accessory'
  | 'other'

export type MeasureUnit = 'kg' | 'reps' | 'm' | 'cal' | 's'

export interface Exercise extends Base {
  name: string // sempre il nome inglese: "snatch", "clean & jerk"…
  category: ExerciseCategory
  isOlympic: boolean // usa la scala "kg in più" e la curva di riuscita
  units: MeasureUnit[]
  global: boolean // true = catalogo predefinito, false = creato dall'utente
}

export interface ComplexComponent {
  exerciseId: string
  reps: number
}

/** Complesso, es. 1 snatch pull + 1 snatch + 1 overhead squat, trattato come unità. */
export interface Complex extends Base {
  name: string
  components: ComplexComponent[]
  referenceExerciseId: string // esercizio su cui si calcola la %
}

// ---------- Atleta ----------

export interface BodyWeight extends Base {
  date: string // yyyy-mm-dd
  kg: number
}

export type MaxSource = 'historical' | 'tested' | 'competition'
export type MaxConfidence = 'certain' | 'memory'

export interface Max extends Base {
  exerciseId: string
  kg: number
  reps: number // 1 = massimale vero; >1 = massimale su più ripetizioni
  date: ApproxDate
  confidence: MaxConfidence
  source: MaxSource
  note?: string
}

export type GoalKind = 'kg' | 'time' | 'reps'

export interface Goal extends Base {
  kind: GoalKind
  exerciseId?: string
  workoutId?: string // benchmark
  skillStepId?: string
  label: string
  target: number // kg, secondi o ripetizioni
  deadline?: string
  achievedAt: string | null // compilato automaticamente
}

export type Sex = 'female' | 'male' | 'unspecified'

export interface Settings {
  id: 'settings'
  chartExerciseIds: string[] // esercizi di riferimento mostrati nei grafici
  e1rmMethod: 'rts' | 'epley'
  roundingKg: number
  weeklySessionsTarget: number
  calibrationMinSets: number
  /** Facoltativo; serve solo a precompilare i carichi RX dei benchmark. 'unspecified' = altro / preferisce non dirlo. */
  sex?: Sex
}

// ---------- Workout (prescrizione) ----------

export type SessionType = 'weightlifting' | 'crossfit' | 'other'
export type WodFormat = 'amrap' | 'emom' | 'for_time' | 'chipper' | 'tabata' | 'intervals' | 'other'

export interface Workout extends Base {
  authorId: string
  type: SessionType
  title: string
  description?: string
  format?: WodFormat
  timeCapSec?: number
  durationSec?: number
  rounds?: number
  intervalSec?: number // EMOM/E2MOM/"ogni": durata di ogni intervallo; Intervalli: lavoro
  restSec?: number // Intervalli: recupero
  isBenchmark: boolean
  benchmarkName?: string // "Fran", "Cindy"…
}

export interface WorkoutItem extends Base {
  workoutId: string
  order: number
  exerciseId: string
  reps?: number
  kg?: number
  distanceM?: number
  calories?: number
  note?: string
}

// ---------- Risultato (seduta di una persona) ----------

export interface Session extends Base {
  workoutId: string | null
  type: SessionType
  startedAt: string // ISO
  endedAt: string | null // null = seduta in corso
  durationUnknown?: boolean // seduta importata senza durata: esclusa dal carico interno
  sessionRpe: number | null // 0-10, chiesto alla fine
  didWod?: boolean // "WOD": nella seduta c'è stato anche un WOD
  wodNote?: string // cosa si è fatto nel WOD (testo libero)
  notes: string
  tags: string[]
}

export type KgMore = 0 | 2 | 5 | 10

/** Attrezzo usato. I kg sono SEMPRE per singolo attrezzo (es. 2 manubri da 22,5 → kg 22,5, count 2). */
export type Implement = 'barbell' | 'dumbbell' | 'kettlebell'

/** Una serie di weightlifting (esercizio singolo o complesso). */
export interface SetEntry extends Base {
  sessionId: string
  order: number
  exerciseId?: string
  complexId?: string
  kg: number // per singolo attrezzo
  implement?: Implement // assente = bilanciere
  implementCount?: 1 | 2 // manubri/kettlebell: uno o due
  percentInput?: number // se l'utente ha inserito la % invece dei kg
  reps: number // per i complessi: quante volte il complesso
  restSec?: number
  rpe?: number
  kgMore?: KgMore
  peakVelocity?: number // m/s
  velocitySource?: 'manual' | 'import'
}

/** Ogni ripetizione/tentativo, riuscito o fallito. */
export interface Attempt extends Base {
  setId: string
  index: number
  success: boolean
}

export type ScoreType = 'time' | 'rounds_reps' | 'load' | 'reps' | 'calories' | 'distance'

export interface WodResult extends Base {
  sessionId: string
  workoutId: string
  scoreType: ScoreType
  timeSec?: number
  rounds?: number
  reps?: number
  kg?: number
  value?: number
  rx: boolean
  cappedOut?: boolean
}

export type BandColor = 'none' | 'yellow' | 'red' | 'black' | 'purple' | 'green' | 'blue' | 'orange' | 'other'

export interface WodResultItem extends Base {
  wodResultId: string
  workoutItemId: string
  kg?: number
  band?: BandColor
  bandThicknessMm?: number
  variantExerciseId?: string // es. ring row al posto del pull-up
  rx: boolean
}

// ---------- Skill ----------

export interface SkillTrack extends Base {
  name: string
  global: boolean
}

export interface SkillStep extends Base {
  trackId: string
  order: number
  name: string
}

export interface SkillProgress extends Base {
  stepId: string
  unlockedAt: string
  note?: string
}

export interface SkillLog extends Base {
  stepId: string
  date: string
  band: BandColor
  note?: string
}
