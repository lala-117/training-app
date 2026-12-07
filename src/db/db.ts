import Dexie, { type EntityTable } from 'dexie'
import type {
  Attempt, BodyWeight, Complex, Exercise, Goal, Max, Session, SetEntry, Settings,
  SkillLog, SkillProgress, SkillStep, SkillTrack, Workout, WorkoutItem, WodResult, WodResultItem,
} from './types'

/**
 * Database locale (IndexedDB) tramite Dexie.
 * Indici: il primo campo è la chiave primaria; gli altri sono quelli su cui si filtra.
 * Ogni modifica allo schema richiede una nuova `version()` con migrazione.
 */
export class TrainingDb extends Dexie {
  exercises!: EntityTable<Exercise, 'id'>
  complexes!: EntityTable<Complex, 'id'>
  bodyWeights!: EntityTable<BodyWeight, 'id'>
  maxes!: EntityTable<Max, 'id'>
  goals!: EntityTable<Goal, 'id'>
  settings!: EntityTable<Settings, 'id'>
  workouts!: EntityTable<Workout, 'id'>
  workoutItems!: EntityTable<WorkoutItem, 'id'>
  sessions!: EntityTable<Session, 'id'>
  setEntries!: EntityTable<SetEntry, 'id'>
  attempts!: EntityTable<Attempt, 'id'>
  wodResults!: EntityTable<WodResult, 'id'>
  wodResultItems!: EntityTable<WodResultItem, 'id'>
  skillTracks!: EntityTable<SkillTrack, 'id'>
  skillSteps!: EntityTable<SkillStep, 'id'>
  skillProgress!: EntityTable<SkillProgress, 'id'>
  skillLogs!: EntityTable<SkillLog, 'id'>

  constructor(name = 'training-app') {
    super(name)
    this.version(1).stores({
      exercises: 'id, name, category, updatedAt',
      complexes: 'id, name, updatedAt',
      bodyWeights: 'id, date, updatedAt',
      maxes: 'id, exerciseId, date, [exerciseId+date], updatedAt',
      goals: 'id, exerciseId, achievedAt, updatedAt',
      settings: 'id',
      workouts: 'id, type, isBenchmark, benchmarkName, updatedAt',
      workoutItems: 'id, workoutId, exerciseId, updatedAt',
      sessions: 'id, workoutId, type, startedAt, updatedAt',
      setEntries: 'id, sessionId, exerciseId, complexId, updatedAt',
      attempts: 'id, setId, updatedAt',
      wodResults: 'id, sessionId, workoutId, updatedAt',
      wodResultItems: 'id, wodResultId, workoutItemId, updatedAt',
      skillTracks: 'id, updatedAt',
      skillSteps: 'id, trackId, updatedAt',
      skillProgress: 'id, stepId, updatedAt',
      skillLogs: 'id, stepId, date, updatedAt',
    })
  }
}

export const db = new TrainingDb()
