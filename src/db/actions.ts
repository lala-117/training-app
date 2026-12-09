import { currentMax } from '../domain/maxes'
import { goalAchievedOn, wodGoalAchievedOn } from '../domain/goals'
import { localDate } from '../lib/dates'
import { db, type TrainingDb } from './db'
import { nowIso } from './repo'

/**
 * Segna come raggiunti gli obiettivi in kg superati dal massimale attuale
 * (data del massimale) e quelli sui WOD raggiunti con un risultato RX
 * (data della seduta). Da chiamare dopo ogni modifica a massimali o risultati
 * (inserimento, fine seduta, risultato WOD, import).
 */
export async function refreshGoals(database: TrainingDb = db): Promise<number> {
  const goals = (await database.goals.toArray()).filter((g) => !g.deletedAt && !g.achievedAt)
  if (goals.length === 0) return 0
  const maxes = (await database.maxes.toArray()).filter((m) => !m.deletedAt)
  let n = 0
  for (const g of goals) {
    const on = g.workoutId
      ? wodGoalAchievedOn(g, await wodResultsFor(database, g.workoutId))
      : goalAchievedOn(g, g.exerciseId ? currentMax(maxes, g.exerciseId) : null)
    if (on) {
      await database.goals.update(g.id, { achievedAt: on, updatedAt: nowIso() })
      n++
    }
  }
  return n
}

/** Risultati di un workout (e dei workout con lo stesso nome di benchmark) con la data della seduta. */
async function wodResultsFor(database: TrainingDb, workoutId: string) {
  const w = await database.workouts.get(workoutId)
  if (!w) return []
  const ids = w.benchmarkName
    ? (await database.workouts.toArray()).filter((x) => !x.deletedAt && x.benchmarkName?.toLowerCase() === w.benchmarkName!.toLowerCase()).map((x) => x.id)
    : [workoutId]
  const results = (await database.wodResults.where('workoutId').anyOf(ids).toArray()).filter((r) => !r.deletedAt)
  const sessions = new Map((await database.sessions.bulkGet(results.map((r) => r.sessionId))).filter(Boolean).map((s) => [s!.id, s!]))
  return results.flatMap((r) => {
    const s = sessions.get(r.sessionId)
    return s && !s.deletedAt ? [{ ...r, date: localDate(s.startedAt) }] : []
  })
}
