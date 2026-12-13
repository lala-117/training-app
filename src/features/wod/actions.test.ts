import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { TrainingDb } from '../../db/db'
import { ensureSeed, newBase } from '../../db/repo'
import type { Session } from '../../db/types'
import { createWorkout, deleteWodResult, ensureBenchmarkWorkout, saveWodResult, workoutHistory } from './actions'

async function setup() {
  const database = new TrainingDb(`test-${Math.random()}`)
  await ensureSeed(database)
  const session = async (startedAt: string) => {
    const s: Session = { ...newBase(), workoutId: null, type: 'crossfit', startedAt, endedAt: startedAt, sessionRpe: 8, notes: '', tags: [] }
    await database.sessions.add(s)
    return s.id
  }
  return { database, session }
}

describe('WOD', () => {
  it('benchmark: crea una volta sola, con i carichi della categoria', async () => {
    const { database } = await setup()
    const id = await ensureBenchmarkWorkout('fran', 'women', database)
    expect(await ensureBenchmarkWorkout('Fran', 'men', database)).toBe(id)
    const items = await database.workoutItems.where('workoutId').equals(id).sortBy('order')
    expect(items.map((i) => [i.exerciseId, i.reps, i.kg])).toEqual([['thruster', 45, 29], ['pull-up', 45, undefined]])
    expect((await database.workouts.get(id))?.isBenchmark).toBe(true)
  })

  it('benchmark senza categoria: entrambi i carichi nella nota', async () => {
    const { database } = await setup()
    const id = await ensureBenchmarkWorkout('Grace', undefined, database)
    const [it] = await database.workoutItems.where('workoutId').equals(id).toArray()
    expect(it).toMatchObject({ reps: 30, note: 'RX 43 / 61 kg' })
    expect(it!.kg).toBeUndefined()
  })

  it('risultato: salva, sostituisce senza lasciare campi vecchi, collega la seduta', async () => {
    const { database, session } = await setup()
    const w = await ensureBenchmarkWorkout('Fran', 'women', database)
    const items = await database.workoutItems.where('workoutId').equals(w).sortBy('order')
    const s = await session('2026-03-01T09:00:00.000Z')
    const r1 = await saveWodResult(s, w, { scoreType: 'time', timeSec: 420 }, false,
      [{ workoutItemId: items[0]!.id, rx: false, kg: 20 }, { workoutItemId: items[1]!.id, rx: false, band: 'red' }], database)
    const r2 = await saveWodResult(s, w, { scoreType: 'time', cappedOut: true, reps: 70 }, false,
      [{ workoutItemId: items[1]!.id, rx: false, band: 'black' }], database)
    expect(r2).toBe(r1)
    const saved = await database.wodResults.get(r1)
    expect(saved).toMatchObject({ cappedOut: true, reps: 70 })
    expect(saved?.timeSec).toBeUndefined()
    expect((await database.sessions.get(s))?.workoutId).toBe(w)
    const hist = await workoutHistory(w, database)
    expect(hist).toHaveLength(1)
    expect(hist[0]!.items.map((i) => i.band)).toEqual(['black'])
  })

  it('storico: dal più vecchio, unisce i workout con lo stesso benchmark, esclude i cancellati', async () => {
    const { database, session } = await setup()
    const a = await ensureBenchmarkWorkout('Grace', 'women', database)
    const imported = await createWorkout({ title: 'Grace', format: 'for_time', benchmarkName: 'Grace', items: [{ exerciseId: 'clean-and-jerk', reps: 30 }] }, database)
    const r1 = await saveWodResult(await session('2026-05-01T09:00:00.000Z'), a, { scoreType: 'time', timeSec: 300 }, true, [], database)
    await saveWodResult(await session('2026-01-01T09:00:00.000Z'), imported, { scoreType: 'time', timeSec: 360 }, true, [], database)
    await saveWodResult(await session('2026-03-01T09:00:00.000Z'), a, { scoreType: 'time', timeSec: 330 }, true, [], database)
    expect((await workoutHistory(a, database)).map((r) => r.result.timeSec)).toEqual([360, 330, 300])
    await deleteWodResult(r1, database)
    expect((await workoutHistory(imported, database)).map((r) => r.result.timeSec)).toEqual([360, 330])
  })

  it('WOD libero: campi vuoti non salvati', async () => {
    const { database } = await setup()
    const id = await createWorkout({ title: ' AMRAP del martedì ', format: 'amrap', durationSec: 720, description: '', items: [{ exerciseId: 'burpee', reps: 10, note: '' }] }, database)
    const w = await database.workouts.get(id)
    expect(w?.title).toBe('AMRAP del martedì')
    expect('description' in w!).toBe(false)
    expect(w?.isBenchmark).toBe(false)
    const it0 = (await database.workoutItems.where('workoutId').equals(id).toArray())[0]
    expect('note' in it0!).toBe(false)
  })
})

describe('obiettivi', () => {
  it('un risultato RX sotto il target segna l\'obiettivo con la data della seduta', async () => {
    const { database, session } = await setup()
    const w = await ensureBenchmarkWorkout('Fran', 'women', database)
    await database.goals.add({ ...newBase(), kind: 'time', workoutId: w, label: 'Fran sotto 5:00', target: 300, achievedAt: null })
    await saveWodResult(await session('2026-04-10T08:00:00.000Z'), w, { scoreType: 'time', timeSec: 280 }, false, [], database)
    expect((await database.goals.toArray())[0]!.achievedAt).toBeNull()
    await saveWodResult(await session('2026-05-10T08:00:00.000Z'), w, { scoreType: 'time', timeSec: 295 }, true, [], database)
    expect((await database.goals.toArray())[0]!.achievedAt).toBe('2026-05-10')
  })
})

describe('esercizi nuovi dal WOD scritto', () => {
  it('crea l\'esercizio una volta sola', async () => {
    const { database } = await setup()
    const { ensureExercise } = await import('./actions')
    const id = await ensureExercise('Devil Press', database)
    expect(await ensureExercise('devil press', database)).toBe(id)
    expect(await database.exercises.get(id)).toMatchObject({ name: 'devil press', category: 'other', global: false })
  })
})
