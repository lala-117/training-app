import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { TrainingDb } from './db'
import { ensureSeed, getSettings } from './repo'

describe('seed del database', () => {
  it('inserisce il catalogo una sola volta', async () => {
    const database = new TrainingDb(`test-${Math.random()}`)
    await ensureSeed(database)
    const n = await database.exercises.count()
    expect(n).toBeGreaterThan(50)
    expect((await database.exercises.get('clean-and-jerk'))?.name).toBe('clean & jerk')
    expect((await database.exercises.get('snatch'))?.isOlympic).toBe(true)
    expect((await database.exercises.get('snatch-pull'))?.isOlympic).toBe(false)
    await ensureSeed(database)
    expect(await database.exercises.count()).toBe(n)
    expect((await getSettings(database)).e1rmMethod).toBe('rts')
    expect(await database.skillSteps.where('trackId').equals('skill-bar-muscle-up').count()).toBe(9)
  })
})
