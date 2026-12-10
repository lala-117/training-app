/**
 * WOD: definizione (Workout + WorkoutItem) separata dal risultato (WodResult + WodResultItem).
 * Lo stesso workout si riusa a ogni ripetizione (benchmark o WOD salvato) così si vede la progressione.
 */
import { refreshGoals } from '../../db/actions'
import { db as defaultDb, type TrainingDb } from '../../db/db'
import { newBase, nowIso } from '../../db/repo'
import { exerciseSlug } from '../../db/seed'
import { LOCAL_OWNER, type BandColor, type Exercise, type Workout, type WorkoutItem, type WodFormat, type WodResult, type WodResultItem } from '../../db/types'
import { findBenchmark, rxKgLabel, type RxDivision } from '../../domain/benchmarks'
import { localDate } from '../../lib/dates'
import type { Score } from '../../domain/wod'

export interface WorkoutInput {
  title: string
  format: WodFormat
  description?: string
  timeCapSec?: number
  durationSec?: number
  rounds?: number
  intervalSec?: number
  restSec?: number
  benchmarkName?: string
  items: { exerciseId: string; reps?: number; kg?: number; distanceM?: number; calories?: number; note?: string }[]
}

const defined = <T extends object>(o: T) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== '')) as T

export async function createWorkout(input: WorkoutInput, database: TrainingDb = defaultDb): Promise<string> {
  const base = newBase()
  const { items, benchmarkName, ...rest } = input
  const workout: Workout = {
    ...base, authorId: LOCAL_OWNER, type: 'crossfit', isBenchmark: Boolean(benchmarkName),
    ...defined({ ...rest, benchmarkName }),
    title: input.title.trim(),
  }
  await database.transaction('rw', database.workouts, database.workoutItems, async () => {
    await database.workouts.add(workout)
    await database.workoutItems.bulkAdd(items.map((it, i): WorkoutItem => ({ ...newBase(), workoutId: base.id, order: i, ...defined(it) })))
  })
  return base.id
}

/** Il workout del benchmark: riusa quello già esistente (anche importato), altrimenti lo crea con i carichi RX della categoria. */
export async function ensureBenchmarkWorkout(name: string, division: RxDivision | undefined, database: TrainingDb = defaultDb): Promise<string> {
  const b = findBenchmark(name)
  if (!b) throw new Error(`Benchmark sconosciuto: ${name}`)
  const existing = (await database.workouts.toArray())
    .filter((w) => !w.deletedAt && w.benchmarkName?.toLowerCase() === b.name.toLowerCase())
    .sort((x, y) => x.createdAt.localeCompare(y.createdAt))[0]
  if (existing) return existing.id
  return createWorkout({
    title: b.name, format: b.format, description: b.description, benchmarkName: b.name,
    ...(b.rounds ? { rounds: b.rounds } : {}),
    ...(b.durationSec ? { durationSec: b.durationSec } : {}),
    items: b.movements.map((m) => ({
      exerciseId: exerciseSlug(m.exercise),
      ...(m.reps !== undefined ? { reps: m.reps } : {}),
      ...(m.distanceM !== undefined ? { distanceM: m.distanceM } : {}),
      ...(m.kg && division ? { kg: m.kg[division] } : {}),
      // senza categoria: entrambi i carichi RX nella nota (es. "21-15-9 · RX 29 / 43 kg")
      ...(m.note || (m.kg && !division)
        ? { note: [m.note, m.kg && !division ? `RX ${rxKgLabel(m.kg, undefined)}` : ''].filter(Boolean).join(' · ') }
        : {}),
    })),
  }, database)
}

/** Id dell'esercizio con questo nome; se non esiste lo crea (esercizio personale, categoria "altro"). */
export async function ensureExercise(name: string, database: TrainingDb = defaultDb): Promise<string> {
  const id = `x-${exerciseSlug(name)}`
  const existing = await database.exercises.get(id)
  if (existing && !existing.deletedAt) return id
  const ex: Exercise = {
    ...newBase(id), name: name.trim().toLowerCase(), category: 'other', isOlympic: false, units: ['kg', 'reps'], global: false,
  }
  await database.exercises.put(ex)
  return id
}

export interface ScalingInput {
  workoutItemId: string
  rx: boolean
  kg?: number
  band?: BandColor
  bandThicknessMm?: number
  variantExerciseId?: string
}

/** Salva (o sostituisce) il risultato di un WOD in una seduta. */
export async function saveWodResult(
  sessionId: string, workoutId: string, score: Score, rx: boolean, scaling: ScalingInput[] = [],
  database: TrainingDb = defaultDb,
): Promise<string> {
  const id = await database.transaction('rw', [database.wodResults, database.wodResultItems, database.sessions], async () => {
    const at = nowIso()
    const old = (await database.wodResults.where('sessionId').equals(sessionId).toArray()).find((r) => r.workoutId === workoutId && !r.deletedAt)
    const id = old?.id ?? newBase().id
    const base = old
      ? { id: old.id, ownerId: old.ownerId, createdAt: old.createdAt, deletedAt: null }
      : newBase(id, at)
    // si riparte dai soli campi base: i campi del punteggio precedente non restano (es. tempo → cap)
    const result: WodResult = {
      ...base, updatedAt: at,
      sessionId, workoutId, rx, scoreType: score.scoreType,
      ...defined({ timeSec: score.timeSec, rounds: score.rounds, reps: score.reps, kg: score.kg, value: score.value }),
      ...(score.cappedOut ? { cappedOut: true } : {}),
    }
    await database.wodResults.put(result)
    for (const it of await database.wodResultItems.where('wodResultId').equals(id).toArray()) {
      if (!it.deletedAt) await database.wodResultItems.update(it.id, { deletedAt: at, updatedAt: at })
    }
    await database.wodResultItems.bulkAdd(scaling.map((s): WodResultItem => ({ ...newBase(), wodResultId: id, ...defined(s) })))
    const session = await database.sessions.get(sessionId)
    if (session && !session.workoutId) await database.sessions.update(sessionId, { workoutId, updatedAt: at })
    return id
  })
  await refreshGoals(database)
  return id
}

/** Nota: un obiettivo già raggiunto resta raggiunto anche se il risultato viene cancellato. */
export async function deleteWodResult(resultId: string, database: TrainingDb = defaultDb): Promise<void> {
  const at = nowIso()
  await database.transaction('rw', database.wodResults, database.wodResultItems, async () => {
    await database.wodResults.update(resultId, { deletedAt: at, updatedAt: at })
    for (const it of await database.wodResultItems.where('wodResultId').equals(resultId).toArray()) {
      await database.wodResultItems.update(it.id, { deletedAt: at, updatedAt: at })
    }
  })
}

export interface WodHistoryRow {
  result: WodResult
  date: string // yyyy-mm-dd della seduta
  items: WodResultItem[]
}

/**
 * Tutti i risultati di un workout, dal più vecchio. Per i benchmark include anche gli altri
 * workout con lo stesso nome (es. importati con una definizione leggermente diversa).
 */
export async function workoutHistory(workoutId: string, database: TrainingDb = defaultDb): Promise<WodHistoryRow[]> {
  const w = await database.workouts.get(workoutId)
  if (!w) return []
  const ids = w.benchmarkName
    ? (await database.workouts.toArray()).filter((x) => !x.deletedAt && x.benchmarkName?.toLowerCase() === w.benchmarkName!.toLowerCase()).map((x) => x.id)
    : [workoutId]
  const results = (await database.wodResults.where('workoutId').anyOf(ids).toArray()).filter((r) => !r.deletedAt)
  const sessions = new Map((await database.sessions.bulkGet(results.map((r) => r.sessionId))).filter(Boolean).map((s) => [s!.id, s!]))
  const rows: WodHistoryRow[] = []
  for (const r of results) {
    const s = sessions.get(r.sessionId)
    if (!s || s.deletedAt) continue
    const items = (await database.wodResultItems.where('wodResultId').equals(r.id).toArray()).filter((i) => !i.deletedAt)
    rows.push({ result: r, date: localDate(s.startedAt), items })
  }
  return rows.sort((a, b) => a.date.localeCompare(b.date))
}
