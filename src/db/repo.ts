import { newId } from '../lib/id'
import { db, type TrainingDb } from './db'
import { DEFAULT_CHART_EXERCISES, exerciseSlug, SEED_EXERCISES, SEED_SKILL_TRACKS } from './seed'
import { LOCAL_OWNER, type Base, type Exercise, type Settings, type SkillStep, type SkillTrack } from './types'

export const DEFAULT_SETTINGS: Settings = {
  id: 'settings',
  e1rmMethod: 'rts',
  chartExerciseIds: DEFAULT_CHART_EXERCISES,
  roundingKg: 0.5,
  weeklySessionsTarget: 3,
  calibrationMinSets: 15,
}

export function nowIso(): string {
  return new Date().toISOString()
}

/** Campi comuni per un nuovo record. */
export function newBase(id: string = newId(), at: string = nowIso()): Base {
  return { id, ownerId: LOCAL_OWNER, createdAt: at, updatedAt: at, deletedAt: null }
}

export function alive<T extends { deletedAt: string | null }>(rows: T[]): T[] {
  return rows.filter((r) => !r.deletedAt)
}

/** Tabella aggiornabile (qualsiasi tabella Dexie con chiave stringa). */
interface Updatable<T> {
  update(id: string, changes: Partial<T>): PromiseLike<number>
}

/** Aggiorna un record marcando `updatedAt`. */
export async function patch<T extends Base>(table: Updatable<T>, id: string, changes: Partial<T>) {
  await table.update(id, { ...changes, updatedAt: nowIso() })
}

/** Cancellazione "soft": il record resta, marcato come cancellato. */
export async function softDelete<T extends Base>(table: Updatable<T>, id: string) {
  const at = nowIso()
  await table.update(id, { deletedAt: at, updatedAt: at } as Partial<T>)
}

export function skillTrackId(name: string) {
  return `skill-${exerciseSlug(name)}`
}
export function skillStepId(trackName: string, step: string) {
  return `${skillTrackId(trackName)}--${exerciseSlug(step)}`
}

/**
 * Inserisce il catalogo predefinito (esercizi, linee di skill) e le impostazioni
 * se mancano. Idempotente: non tocca i record già presenti (anche se modificati).
 */
export async function ensureSeed(database: TrainingDb = db) {
  const at = '2026-01-01T00:00:00.000Z'
  await database.transaction('rw', [database.exercises, database.skillTracks, database.skillSteps, database.settings], async () => {
    const exercises: Exercise[] = SEED_EXERCISES.map((e) => ({
      ...newBase(exerciseSlug(e.name), at),
      name: e.name,
      category: e.category,
      isOlympic: e.olympic ?? false,
      units: e.units ?? ['kg', 'reps'],
      global: true,
    }))
    const existingEx = new Set(await database.exercises.where('id').anyOf(exercises.map((e) => e.id)).primaryKeys())
    await database.exercises.bulkAdd(exercises.filter((e) => !existingEx.has(e.id)))

    const tracks: SkillTrack[] = []
    const steps: SkillStep[] = []
    for (const t of SEED_SKILL_TRACKS) {
      tracks.push({ ...newBase(skillTrackId(t.name), at), name: t.name, global: true })
      t.steps.forEach((s, i) => steps.push({ ...newBase(skillStepId(t.name, s), at), trackId: skillTrackId(t.name), order: i, name: s }))
    }
    const existingTr = new Set(await database.skillTracks.toCollection().primaryKeys())
    await database.skillTracks.bulkAdd(tracks.filter((t) => !existingTr.has(t.id)))
    const existingSt = new Set(await database.skillSteps.toCollection().primaryKeys())
    await database.skillSteps.bulkAdd(steps.filter((s) => !existingSt.has(s.id)))

    if (!(await database.settings.get('settings'))) await database.settings.add(DEFAULT_SETTINGS)
  })
}

export async function getSettings(database: TrainingDb = db): Promise<Settings> {
  return { ...DEFAULT_SETTINGS, ...(await database.settings.get('settings')) }
}
