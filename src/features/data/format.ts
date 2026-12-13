/**
 * Formato di import/export "training-app" v1 (documentato in docs/IMPORT.md).
 *
 * Pensato per essere scritto anche a mano o da un assistente: gli esercizi
 * si indicano per NOME (inglese; alcuni nomi italiani vengono riconosciuti e
 * convertiti), non per id. Validazione rigorosa: campi sconosciuti rifiutati,
 * tipi e intervalli controllati, limiti di dimensione e di numero di elementi.
 */
import { z } from 'zod'
import { isApproxDate } from '../../lib/dates'

export const FORMAT_NAME = 'training-app'
export const FORMAT_VERSION = 1
export const MAX_FILE_BYTES = 5 * 1024 * 1024

export const LIMITS = {
  maxes: 2000,
  bodyWeights: 5000,
  goals: 500,
  sessions: 5000,
  liftsPerSession: 50,
  setsPerLift: 100,
  repeatSets: 50,
  movementsPerWod: 50,
  skills: 1000,
  exercises: 500,
  tagsPerSession: 20,
} as const

const uuid = z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/, 'id non valido')
const approxDate = z.string().refine(isApproxDate, 'data non valida: usa aaaa, aaaa-mm oppure aaaa-mm-gg')
const fullDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'data non valida: usa aaaa-mm-gg').refine(isApproxDate, 'data inesistente')
const clock = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'ora non valida: usa HH:MM')
const name = z.string().trim().min(1, 'nome mancante').max(80)
const kg = z.number().min(0, 'i kg non possono essere negativi').max(500)
const rpe = z.number().min(0, "l'RPE va da 0 a 10").max(10, "l'RPE va da 0 a 10")
const band = z.enum(['none', 'yellow', 'red', 'black', 'purple', 'green', 'blue', 'orange', 'other'])

export const exerciseDefSchema = z.strictObject({
  name,
  category: z.enum(['olympic', 'squat', 'pull', 'press', 'hinge', 'gymnastics', 'monostructural', 'accessory', 'other']),
  olympic: z.boolean().optional(),
})

export const maxSchema = z.strictObject({
  id: uuid.optional(),
  exercise: name,
  kg: kg.positive('i kg devono essere maggiori di 0'),
  reps: z.number().int().min(1).max(30).default(1),
  date: approxDate,
  confidence: z.enum(['certain', 'memory']).default('certain'),
  source: z.enum(['historical', 'tested', 'competition']).default('historical'),
  note: z.string().max(500).optional(),
})

export const bodyWeightSchema = z.strictObject({
  id: uuid.optional(),
  date: fullDate,
  kg: z.number().min(20).max(300),
})

export const goalSchema = z.strictObject({
  id: uuid.optional(),
  kind: z.enum(['kg', 'time', 'reps']),
  exercise: name.optional(),
  label: z.string().trim().min(1).max(120),
  target: z.number().positive(),
  deadline: fullDate.optional(),
  achievedAt: approxDate.nullable().optional(),
})

export const setSchema = z
  .strictObject({
    kg: kg.optional(),
    percent: z.number().min(0).max(150).optional(),
    reps: z.number().int().min(1).max(100),
    sets: z.number().int().min(1).max(LIMITS.repeatSets).optional(),
    implement: z.enum(['barbell', 'dumbbell', 'kettlebell']).optional(),
    implementCount: z.union([z.literal(1), z.literal(2)]).optional(),
    successfulReps: z.number().int().min(0).optional(),
    rpe: rpe.optional(),
    kgMore: z.union([z.literal(0), z.literal(2), z.literal(5), z.literal(10)]).optional(),
    restSec: z.number().int().min(0).max(3600).optional(),
    peakVelocity: z.number().min(0).max(5).optional(),
  })
  .refine((s) => s.kg !== undefined || s.percent !== undefined, { message: 'serve "kg" oppure "percent"' })
  .refine((s) => s.implementCount === undefined || (s.implement !== undefined && s.implement !== 'barbell'), {
    message: '"implementCount" vale solo per manubri o kettlebell',
    path: ['implementCount'],
  })
  .refine((s) => s.percent === undefined || s.kg !== undefined || s.implement === undefined || s.implement === 'barbell', {
    message: 'con manubri o kettlebell indica i kg (la % vale solo per il bilanciere)',
  })
  .refine((s) => s.successfulReps === undefined || s.successfulReps <= s.reps, {
    message: '"successfulReps" non può superare "reps"',
    path: ['successfulReps'],
  })

export const liftSchema = z
  .strictObject({
    exercise: name.optional(),
    complex: z.array(z.strictObject({ exercise: name, reps: z.number().int().min(1).max(20) })).min(2).max(6).optional(),
    reference: name.optional(),
    sets: z.array(setSchema).min(1).max(LIMITS.setsPerLift),
  })
  .refine((l) => (l.exercise === undefined) !== (l.complex === undefined), {
    message: 'indica "exercise" oppure "complex" (non entrambi)',
  })

export const movementSchema = z.strictObject({
  exercise: name,
  reps: z.number().int().min(0).max(10000).optional(),
  kg: kg.optional(),
  distanceM: z.number().min(0).max(100000).optional(),
  calories: z.number().min(0).max(5000).optional(),
  note: z.string().max(300).optional(),
  scaling: z
    .strictObject({
      kg: kg.optional(),
      band: band.optional(),
      bandThicknessMm: z.number().min(0).max(200).optional(),
      variant: name.optional(),
      rx: z.boolean().optional(),
    })
    .optional(),
})

export const wodSchema = z.strictObject({
  title: z.string().trim().min(1).max(120),
  format: z.enum(['amrap', 'emom', 'for_time', 'chipper', 'tabata', 'intervals', 'other']).optional(),
  description: z.string().max(2000).optional(),
  timeCapMin: z.number().min(0).max(600).optional(),
  durationMin: z.number().min(0).max(600).optional(),
  rounds: z.number().int().min(0).max(1000).optional(),
  intervalSec: z.number().int().min(0).max(3600).optional(),
  benchmark: z.string().trim().min(1).max(60).optional(),
  movements: z.array(movementSchema).max(LIMITS.movementsPerWod).default([]),
  score: z
    .strictObject({
      type: z.enum(['time', 'rounds_reps', 'load', 'reps', 'calories', 'distance']),
      time: z.union([z.string().regex(/^\d+(:\d{1,2}){0,2}$/, 'tempo non valido: usa m:ss'), z.number().min(0)]).optional(),
      rounds: z.number().int().min(0).optional(),
      reps: z.number().int().min(0).optional(),
      kg: kg.optional(),
      value: z.number().min(0).optional(),
      cappedOut: z.boolean().optional(),
    })
    .optional(),
  rx: z.boolean().default(true),
})

export const sessionSchema = z.strictObject({
  id: uuid.optional(),
  date: fullDate,
  start: clock.optional(),
  durationMin: z.number().min(0).max(600).optional(),
  type: z.enum(['weightlifting', 'crossfit', 'other']).optional(),
  sessionRpe: rpe.optional(),
  notes: z.string().max(2000).optional(),
  tags: z.array(z.string().trim().min(1).max(40)).max(LIMITS.tagsPerSession).optional(),
  lifts: z.array(liftSchema).max(LIMITS.liftsPerSession).optional(),
  wod: wodSchema.optional(),
  didWod: z.boolean().optional(), // "WOD": quel giorno ha fatto anche un WOD (senza dettagli strutturati)
  wodNote: z.string().max(2000).optional(), // cosa ha fatto nel WOD, testo libero
})

export const skillSchema = z.strictObject({
  track: name,
  step: name,
  unlockedAt: approxDate,
  note: z.string().max(500).optional(),
})

export const skillLogSchema = z.strictObject({
  track: name,
  step: name,
  date: fullDate,
  band,
  note: z.string().max(500).optional(),
})

export const importSchema = z.strictObject({
  format: z.literal(FORMAT_NAME, { message: `"format" deve essere "${FORMAT_NAME}"` }),
  version: z.literal(FORMAT_VERSION, { message: `"version" deve essere ${FORMAT_VERSION}` }),
  exportedAt: z.string().max(40).optional(),
  exercises: z.array(exerciseDefSchema).max(LIMITS.exercises).optional(),
  maxes: z.array(maxSchema).max(LIMITS.maxes).optional(),
  bodyWeights: z.array(bodyWeightSchema).max(LIMITS.bodyWeights).optional(),
  goals: z.array(goalSchema).max(LIMITS.goals).optional(),
  sessions: z.array(sessionSchema).max(LIMITS.sessions).optional(),
  skills: z.array(skillSchema).max(LIMITS.skills).optional(),
  skillLogs: z.array(skillLogSchema).max(LIMITS.skills).optional(),
})

export type ImportFile = z.infer<typeof importSchema>
export type ImportSession = z.infer<typeof sessionSchema>
export type ImportLift = z.infer<typeof liftSchema>
export type ImportSet = z.infer<typeof setSchema>
export type ImportWod = z.infer<typeof wodSchema>

export interface ParseError {
  path: string // es. "sessions[3].lifts[0].sets[1].kg"
  message: string
}

export type ParseResult = { ok: true; data: ImportFile } | { ok: false; errors: ParseError[] }

function formatPath(path: readonly PropertyKey[]): string {
  return path.reduce<string>((acc, p) => (typeof p === 'number' ? `${acc}[${p}]` : acc ? `${acc}.${String(p)}` : String(p)), '')
}

const TYPE_NAMES: Record<string, string> = {
  number: 'un numero', string: 'un testo', boolean: 'true/false', array: 'una lista', object: 'un oggetto',
}

function italianMessage(issue: z.core.$ZodIssue): string {
  if (issue.code === 'unrecognized_keys') return `campo sconosciuto: ${issue.keys.join(', ')}`
  if (issue.code === 'invalid_type') {
    const expected = TYPE_NAMES[issue.expected] ?? issue.expected
    return issue.input === undefined ? 'campo obbligatorio mancante' : `tipo non valido: serve ${expected}`
  }
  if (issue.code === 'invalid_value' && issue.message.startsWith('Invalid')) {
    return `valore non ammesso: usa ${issue.values.map((v) => JSON.stringify(v)).join(', ')}`
  }
  if (issue.code === 'too_big' && issue.message.startsWith('Too big')) return `valore troppo grande (massimo ${String(issue.maximum)})`
  if (issue.code === 'too_small' && issue.message.startsWith('Too small')) return `valore troppo piccolo (minimo ${String(issue.minimum)})`
  if (issue.code === 'invalid_format' && issue.message.startsWith('Invalid')) return 'formato non valido'
  return issue.message
}

/** Controlla dimensione, JSON e schema. Non scrive nulla. */
export function parseImport(text: string): ParseResult {
  const bytes = new TextEncoder().encode(text).length
  if (bytes > MAX_FILE_BYTES) {
    return { ok: false, errors: [{ path: '', message: `File troppo grande (${(bytes / 1048576).toFixed(1)} MB, massimo 5 MB)` }] }
  }
  let json: unknown
  try {
    json = JSON.parse(text)
  } catch (e) {
    return { ok: false, errors: [{ path: '', message: `Il file non è un JSON valido: ${(e as Error).message}` }] }
  }
  const r = importSchema.safeParse(json)
  if (r.success) return { ok: true, data: r.data }
  return {
    ok: false,
    errors: r.error.issues.slice(0, 100).map((i) => ({ path: formatPath(i.path), message: italianMessage(i) })),
  }
}
