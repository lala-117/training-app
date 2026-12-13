/**
 * Lettura/scrittura del database per import ed export.
 * - `checkImport`: conta nuovi e già presenti senza scrivere (anteprima).
 * - `applyImport`: scrive tutto in un'unica transazione (o tutto o niente);
 *   i record con un id già presente vengono saltati, mai sovrascritti.
 * - `buildExport`: produce un file nello stesso formato dell'import.
 */
import type { Table } from 'dexie'
import { db, type TrainingDb } from '../../db/db'
import { refreshGoals } from '../../db/actions'
import type { Base, Exercise } from '../../db/types'
import { localDate, localTime } from '../../lib/dates'
import { FORMAT_NAME, FORMAT_VERSION, parseImport, type ImportFile, type ParseError } from './format'
import { PLAN_TABLES, planImport, type ImportPlan, type PlanTable } from './plan'

export type Counts = Partial<Record<PlanTable, { new: number; existing: number }>>

function table(database: TrainingDb, name: PlanTable): Table<Base, string> {
  return database[name] as unknown as Table<Base, string>
}

export async function buildPlan(file: ImportFile, database: TrainingDb = db): Promise<ImportPlan> {
  const [exercises, complexes, maxes, skillTracks, skillSteps] = await Promise.all([
    database.exercises.toArray(), database.complexes.toArray(), database.maxes.toArray(),
    database.skillTracks.toArray(), database.skillSteps.toArray(),
  ])
  return planImport(file, {
    exercises, complexes, maxes: maxes.filter((m) => !m.deletedAt), skillTracks, skillSteps, now: new Date().toISOString(),
  })
}

export type PrepareResult =
  | { ok: true; plan: ImportPlan; counts: Counts }
  | { ok: false; errors: ParseError[] }

/** Valida il testo, costruisce il piano e conta i record nuovi: nessuna scrittura. */
export async function prepareImport(text: string, database: TrainingDb = db): Promise<PrepareResult> {
  const parsed = parseImport(text)
  if (!parsed.ok) return parsed
  const plan = await buildPlan(parsed.data, database)
  if (plan.errors.length) return { ok: false, errors: plan.errors }
  return { ok: true, plan, counts: await checkImport(plan, database) }
}

export async function checkImport(plan: ImportPlan, database: TrainingDb = db): Promise<Counts> {
  const counts: Counts = {}
  for (const name of PLAN_TABLES) {
    const rows = plan[name] as Base[]
    if (rows.length === 0) continue
    const existing = new Set(await table(database, name).where(':id').anyOf(rows.map((r) => r.id)).primaryKeys())
    counts[name] = { new: rows.filter((r) => !existing.has(r.id)).length, existing: existing.size }
  }
  return counts
}

export async function applyImport(plan: ImportPlan, database: TrainingDb = db): Promise<Counts> {
  const tables = PLAN_TABLES.map((n) => table(database, n))
  const counts: Counts = {}
  await database.transaction('rw', tables, async () => {
    for (const name of PLAN_TABLES) {
      const rows = plan[name] as Base[]
      if (rows.length === 0) continue
      const t = table(database, name)
      const existing = new Set(await t.where(':id').anyOf(rows.map((r) => r.id)).primaryKeys())
      const fresh = rows.filter((r) => !existing.has(r.id))
      await t.bulkAdd(fresh)
      counts[name] = { new: fresh.length, existing: existing.size }
    }
  })
  await refreshGoals(database)
  return counts
}

const omitEmpty = <T extends Record<string, unknown>>(o: T): T =>
  Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== null && v !== '' && !(Array.isArray(v) && v.length === 0))) as T

/** Esporta tutti i dati (esclusi i record cancellati) nel formato di import. */
export async function buildExport(database: TrainingDb = db): Promise<ImportFile> {
  const live = <T extends Base>(rows: T[]) => rows.filter((r) => !r.deletedAt)
  const [exercises, complexes, maxes, bodyWeights, goals, sessions, setEntries, attempts, workouts, workoutItems,
    wodResults, wodResultItems, skillTracks, skillSteps, skillProgress, skillLogs] = await Promise.all([
    database.exercises.toArray(), database.complexes.toArray(), database.maxes.toArray(), database.bodyWeights.toArray(),
    database.goals.toArray(), database.sessions.toArray(), database.setEntries.toArray(), database.attempts.toArray(),
    database.workouts.toArray(), database.workoutItems.toArray(), database.wodResults.toArray(),
    database.wodResultItems.toArray(), database.skillTracks.toArray(), database.skillSteps.toArray(),
    database.skillProgress.toArray(), database.skillLogs.toArray(),
  ])
  const exById = new Map<string, Exercise>(exercises.map((e) => [e.id, e]))
  const exName = (id: string) => exById.get(id)?.name ?? id
  const complexById = new Map(complexes.map((c) => [c.id, c]))
  const attemptsBySet = new Map<string, number[]>()
  for (const a of live(attempts)) {
    const v = attemptsBySet.get(a.setId) ?? [0, 0]
    v[a.success ? 0 : 1]!++
    attemptsBySet.set(a.setId, v)
  }
  const stepById = new Map(skillSteps.map((s) => [s.id, s]))
  const trackById = new Map(skillTracks.map((t) => [t.id, t]))
  const stepNames = (stepId: string) => {
    const step = stepById.get(stepId)
    return { track: trackById.get(step?.trackId ?? '')?.name ?? '?', step: step?.name ?? '?' }
  }
  const byStart = live(sessions).filter((s) => s.endedAt).sort((a, b) => a.startedAt.localeCompare(b.startedAt))

  const out: ImportFile = {
    format: FORMAT_NAME,
    version: FORMAT_VERSION,
    exportedAt: new Date().toISOString(),
    exercises: live(exercises).filter((e) => !e.global).map((e) => omitEmpty({ name: e.name, category: e.category, olympic: e.isOlympic || undefined })),
    maxes: live(maxes).sort((a, b) => a.date.localeCompare(b.date)).map((m) => omitEmpty({
      id: m.id, exercise: exName(m.exerciseId), kg: m.kg, reps: m.reps, date: m.date,
      confidence: m.confidence, source: m.source, note: m.note,
    })),
    bodyWeights: live(bodyWeights).sort((a, b) => a.date.localeCompare(b.date)).map((b) => ({ id: b.id, date: b.date, kg: b.kg })),
    goals: live(goals).map((g) => omitEmpty({
      id: g.id, kind: g.kind, exercise: g.exerciseId ? exName(g.exerciseId) : undefined, label: g.label,
      target: g.target, deadline: g.deadline, achievedAt: g.achievedAt,
    })),
    sessions: byStart.map((s) => {
      const sets = live(setEntries).filter((e) => e.sessionId === s.id).sort((a, b) => a.order - b.order)
      const lifts: NonNullable<ImportFile['sessions']>[number]['lifts'] = []
      let lastKey = ''
      for (const e of sets) {
        const key = e.complexId ? `c:${e.complexId}` : `e:${e.exerciseId}`
        if (key !== lastKey) {
          const c = e.complexId ? complexById.get(e.complexId) : undefined
          lifts.push(c
            ? { complex: c.components.map((p) => ({ exercise: exName(p.exerciseId), reps: p.reps })), reference: exName(c.referenceExerciseId), sets: [] }
            : { exercise: exName(e.exerciseId ?? ''), sets: [] })
          lastKey = key
        }
        const att = attemptsBySet.get(e.id)
        lifts[lifts.length - 1]!.sets.push(omitEmpty({
          kg: e.kg, reps: e.reps, percent: e.percentInput,
          implement: e.implement, implementCount: e.implement ? e.implementCount : undefined,
          successfulReps: att && att[1]! > 0 ? att[0] : undefined,
          rpe: e.rpe, kgMore: e.kgMore, restSec: e.restSec, peakVelocity: e.peakVelocity,
        }))
      }
      const result = live(wodResults).find((r) => r.sessionId === s.id)
      const workout = result ? workouts.find((w) => w.id === result.workoutId) : undefined
      let wod: NonNullable<ImportFile['sessions']>[number]['wod']
      if (result && workout) {
        const items = live(workoutItems).filter((i) => i.workoutId === workout.id).sort((a, b) => a.order - b.order)
        const scaled = live(wodResultItems).filter((r) => r.wodResultId === result.id)
        wod = omitEmpty({
          title: workout.title, format: workout.format, description: workout.description,
          timeCapMin: workout.timeCapSec !== undefined ? workout.timeCapSec / 60 : undefined,
          durationMin: workout.durationSec !== undefined ? workout.durationSec / 60 : undefined,
          rounds: workout.rounds, intervalSec: workout.intervalSec, benchmark: workout.benchmarkName,
          movements: items.map((i) => {
            const sc = scaled.find((r) => r.workoutItemId === i.id)
            return omitEmpty({
              exercise: exName(i.exerciseId), reps: i.reps, kg: i.kg, distanceM: i.distanceM, calories: i.calories, note: i.note,
              scaling: sc ? omitEmpty({
                kg: sc.kg, band: sc.band, bandThicknessMm: sc.bandThicknessMm,
                variant: sc.variantExerciseId ? exName(sc.variantExerciseId) : undefined, rx: sc.rx,
              }) : undefined,
            })
          }),
          score: omitEmpty({
            type: result.scoreType, time: result.timeSec, rounds: result.rounds, reps: result.reps,
            kg: result.kg, value: result.value, cappedOut: result.cappedOut,
          }),
          rx: result.rx,
        })
      }
      const minutes = s.endedAt && !s.durationUnknown
        ? Math.round((new Date(s.endedAt).getTime() - new Date(s.startedAt).getTime()) / 60_000)
        : undefined
      return omitEmpty({
        id: s.id, date: localDate(s.startedAt), start: localTime(s.startedAt), durationMin: minutes, type: s.type,
        sessionRpe: s.sessionRpe ?? undefined, notes: s.notes, tags: s.tags, lifts, wod,
        didWod: s.didWod || undefined, wodNote: s.wodNote,
      })
    }),
    skills: live(skillProgress).map((p) => omitEmpty({ ...stepNames(p.stepId), unlockedAt: p.unlockedAt, note: p.note })),
    skillLogs: live(skillLogs).map((l) => omitEmpty({ ...stepNames(l.stepId), date: l.date, band: l.band, note: l.note })),
  }
  return omitEmpty(out as unknown as Record<string, unknown>) as unknown as ImportFile
}

/** Nome del file di export, es. "training-export-2026-12-07.json". */
export function exportFileName(d = new Date()): string {
  return `training-export-${localDate(d)}.json`
}
