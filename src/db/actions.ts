import { currentMax } from '../domain/maxes'
import { goalAchievedOn } from '../domain/goals'
import { db, type TrainingDb } from './db'
import { nowIso } from './repo'

/**
 * Segna come raggiunti gli obiettivi in kg superati dal massimale attuale,
 * salvando automaticamente la data del massimale. Da chiamare dopo ogni
 * modifica ai massimali (inserimento, fine seduta, import).
 */
export async function refreshGoals(database: TrainingDb = db): Promise<number> {
  const goals = (await database.goals.toArray()).filter((g) => !g.deletedAt && !g.achievedAt)
  if (goals.length === 0) return 0
  const maxes = (await database.maxes.toArray()).filter((m) => !m.deletedAt)
  let n = 0
  for (const g of goals) {
    const on = goalAchievedOn(g, g.exerciseId ? currentMax(maxes, g.exerciseId) : null)
    if (on) {
      await database.goals.update(g.id, { achievedAt: on, updatedAt: nowIso() })
      n++
    }
  }
  return n
}
