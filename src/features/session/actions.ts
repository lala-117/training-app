import { db } from '../../db/db'
import { refreshGoals } from '../../db/actions'
import { newBase, nowIso, softDelete } from '../../db/repo'
import type { Implement, KgMore, Session, SessionType, SetEntry } from '../../db/types'

export async function startSession(type: SessionType): Promise<string> {
  const s: Session = { ...newBase(), workoutId: null, type, startedAt: nowIso(), endedAt: null, sessionRpe: null, notes: '', tags: [] }
  await db.sessions.add(s)
  return s.id
}

export async function activeSession(): Promise<Session | undefined> {
  return (await db.sessions.toArray()).find((s) => !s.endedAt && !s.deletedAt)
}

export interface NewSet {
  exerciseId?: string
  complexId?: string
  /** kg per singolo attrezzo (per 2 manubri: il peso di uno). */
  kg: number
  implement?: Implement
  implementCount?: 1 | 2
  percentInput?: number
  reps: number
  successfulReps: number
  rpe?: number
  kgMore?: KgMore
  restSec?: number
  peakVelocity?: number
}

/** Salva una serie con i suoi tentativi (le prime `successfulReps` riuscite). */
export async function addSet(sessionId: string, input: NewSet): Promise<void> {
  await db.transaction('rw', db.setEntries, db.attempts, async () => {
    const existing = await db.setEntries.where('sessionId').equals(sessionId).toArray()
    const order = Math.max(-1, ...existing.map((s) => s.order)) + 1
    const { successfulReps, ...rest } = input
    const set: SetEntry = {
      ...newBase(), sessionId, order, ...rest,
      ...(rest.peakVelocity !== undefined ? { velocitySource: 'manual' as const } : {}),
    }
    await db.setEntries.add(set)
    await db.attempts.bulkAdd(
      Array.from({ length: input.reps }, (_, i) => ({ ...newBase(), setId: set.id, index: i, success: i < successfulReps })),
    )
  })
}

export async function deleteSet(setId: string): Promise<void> {
  await db.transaction('rw', db.setEntries, db.attempts, async () => {
    await softDelete(db.setEntries, setId)
    for (const a of await db.attempts.where('setId').equals(setId).toArray()) await softDelete(db.attempts, a.id)
  })
}

/** Annulla una cancellazione: ripristina la serie e i suoi tentativi. */
export async function restoreSet(setId: string): Promise<void> {
  await db.transaction('rw', db.setEntries, db.attempts, async () => {
    const updatedAt = nowIso()
    await db.setEntries.update(setId, { deletedAt: null, updatedAt })
    for (const a of await db.attempts.where('setId').equals(setId).toArray()) await db.attempts.update(a.id, { deletedAt: null, updatedAt })
  })
}

/** Scambia la posizione di due serie (riordino). */
export async function swapSets(aId: string, bId: string): Promise<void> {
  await db.transaction('rw', db.setEntries, async () => {
    const [a, b] = await Promise.all([db.setEntries.get(aId), db.setEntries.get(bId)])
    if (!a || !b) return
    const updatedAt = nowIso()
    await db.setEntries.update(a.id, { order: b.order, updatedAt })
    await db.setEntries.update(b.id, { order: a.order, updatedAt })
  })
}

export interface FinishInput {
  startedAt: string
  endedAt: string
  sessionRpe: number | null
  notes: string
  tags: string[]
  newMaxes: { exerciseId: string; kg: number; date: string }[]
}

export async function finishSession(sessionId: string, f: FinishInput): Promise<void> {
  await db.transaction('rw', db.sessions, db.maxes, async () => {
    await db.sessions.update(sessionId, {
      startedAt: f.startedAt, endedAt: f.endedAt, sessionRpe: f.sessionRpe, notes: f.notes, tags: f.tags,
      durationUnknown: false, updatedAt: nowIso(),
    })
    for (const m of f.newMaxes) {
      await db.maxes.add({ ...newBase(), exerciseId: m.exerciseId, kg: m.kg, reps: 1, date: m.date, confidence: 'certain', source: 'tested', note: 'da seduta' })
    }
  })
  await refreshGoals()
}

export async function deleteSession(sessionId: string): Promise<void> {
  await db.transaction('rw', [db.sessions, db.setEntries, db.attempts, db.wodResults, db.wodResultItems], async () => {
    for (const r of await db.wodResults.where('sessionId').equals(sessionId).toArray()) {
      await softDelete(db.wodResults, r.id)
      for (const it of await db.wodResultItems.where('wodResultId').equals(r.id).toArray()) await softDelete(db.wodResultItems, it.id)
    }
    for (const s of await db.setEntries.where('sessionId').equals(sessionId).toArray()) {
      await softDelete(db.setEntries, s.id)
      for (const a of await db.attempts.where('setId').equals(s.id).toArray()) await softDelete(db.attempts, a.id)
    }
    await softDelete(db.sessions, sessionId)
  })
}
