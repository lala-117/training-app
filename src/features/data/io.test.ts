import 'fake-indexeddb/auto'
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { TrainingDb } from '../../db/db'
import { ensureSeed } from '../../db/repo'
import { parseImport, MAX_FILE_BYTES } from './format'
import { applyImport, buildExport, prepareImport } from './io'

const sample = readFileSync(new URL('./__fixtures__/sample.json', import.meta.url), 'utf8')

async function freshDb() {
  const database = new TrainingDb(`test-${Math.random()}`)
  await ensureSeed(database)
  return database
}

async function importText(database: TrainingDb, text: string) {
  const r = await prepareImport(text, database)
  if (!r.ok) throw new Error(JSON.stringify(r.errors))
  return applyImport(r.plan, database)
}

describe('validazione', () => {
  it('accetta il file di esempio', () => {
    expect(parseImport(sample).ok).toBe(true)
  })
  it('rifiuta campi sconosciuti indicando il percorso', () => {
    const bad = JSON.parse(sample)
    bad.sessions[0].lifts[0].sets[1].peso = 50
    const r = parseImport(JSON.stringify(bad))
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.errors[0]).toEqual({ path: 'sessions[0].lifts[0].sets[1]', message: 'campo sconosciuto: peso' })
  })
  it('rifiuta valori fuori intervallo', () => {
    const bad = JSON.parse(sample)
    bad.sessions[0].sessionRpe = 12
    bad.maxes[0].kg = -5
    bad.maxes[1].date = 'marzo 2025'
    const r = parseImport(JSON.stringify(bad))
    expect(r.ok).toBe(false)
    if (!r.ok) {
      const paths = r.errors.map((e) => e.path)
      expect(paths).toEqual(expect.arrayContaining(['sessions[0].sessionRpe', 'maxes[0].kg', 'maxes[1].date']))
    }
  })
  it('rifiuta file troppo grandi prima di leggerli', () => {
    const r = parseImport(' '.repeat(MAX_FILE_BYTES + 1))
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.errors[0]!.message).toMatch(/troppo grande/)
  })
  it('rifiuta JSON non valido e formato sbagliato', () => {
    expect(parseImport('{').ok).toBe(false)
    expect(parseImport(JSON.stringify({ format: 'altro', version: 1 })).ok).toBe(false)
  })
  it('segnala le serie in % senza massimale', async () => {
    const database = await freshDb()
    const file = { format: 'training-app', version: 1, sessions: [{ date: '2026-11-01', lifts: [{ exercise: 'jerk', sets: [{ percent: 80, reps: 1 }] }] }] }
    const r = await prepareImport(JSON.stringify(file), database)
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.errors[0]!.path).toBe('sessions[0].lifts[0].sets[0]')
  })
})

describe('import', () => {
  it('scrive i dati convertendo i nomi e calcolando i kg dalle %', async () => {
    const database = await freshDb()
    await importText(database, sample)
    const maxes = await database.maxes.toArray()
    expect(maxes.filter((m) => m.exerciseId === 'snatch')).toHaveLength(2) // "Strappo" → snatch
    expect(maxes.find((m) => m.kg === 75)?.exerciseId).toBe('clean-and-jerk')
    expect((await database.exercises.get('x-zercher-squat'))?.category).toBe('squat')

    const sets = await database.setEntries.orderBy('id').toArray()
    expect(sets).toHaveLength(3 + 1 + 1 + 2 + 1)
    const pctSets = sets.filter((s) => s.percentInput === 70)
    expect(pctSets).toHaveLength(3)
    expect(pctSets[0]!.kg).toBe(43.5) // 70% di 62 (massimale del 2026-10-10) = 43,4 → 43,5
    const failed = sets.find((s) => s.kg === 58)!
    expect((await database.attempts.where('setId').equals(failed.id).toArray()).map((a) => a.success)).toEqual([false])

    const complex = (await database.complexes.toArray())[0]!
    expect(complex.components.map((c) => c.exerciseId)).toEqual(['snatch-pull', 'snatch', 'overhead-squat'])
    expect(complex.referenceExerciseId).toBe('snatch')

    const wod = (await database.wodResults.toArray())[0]!
    expect(wod.timeSec).toBe(372)
    expect(wod.rx).toBe(false)
    expect((await database.wodResultItems.toArray())[0]!.band).toBe('green')

    const s2 = (await database.sessions.toArray()).find((s) => s.type === 'crossfit')!
    expect(s2.durationUnknown).toBe(true)

    expect(await database.skillProgress.count()).toBe(2)
    expect((await database.skillTracks.get('skill-rope'))?.global).toBe(false)

    const goals = await database.goals.toArray()
    expect(goals.find((g) => g.target === 75)?.achievedAt).toBe('2026-09-01') // raggiunto in automatico
    expect(goals.find((g) => g.target === 70)?.achievedAt).toBeNull()
  })

  it('reimportare lo stesso file non crea duplicati', async () => {
    const database = await freshDb()
    await importText(database, sample)
    const before = await database.setEntries.count()
    const counts = await importText(database, sample)
    expect(counts.sessions).toEqual({ new: 0, existing: 2 })
    expect(counts.maxes).toEqual({ new: 0, existing: 4 })
    expect(await database.setEntries.count()).toBe(before)
    expect(await database.sessions.count()).toBe(2)
  })

  it('export → import → export restituisce gli stessi dati', async () => {
    const a = await freshDb()
    await importText(a, sample)
    const exportA = await buildExport(a)
    const b = await freshDb()
    await importText(b, JSON.stringify(exportA))
    const exportB = await buildExport(b)
    const strip = (x: object) => ({ ...x, exportedAt: undefined })
    expect(strip(exportB)).toEqual(strip(exportA))
    expect(parseImport(JSON.stringify(exportA)).ok).toBe(true)
    expect(exportA.sessions?.[0]?.notes).toBe('Gambe pesanti <b>test</b>') // testo conservato così com'è
  })
})
