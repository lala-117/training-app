import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo } from 'react'
import { localDate } from '../lib/dates'
import { durationMinutes, type LoadSession } from '../domain/load'
import type { VolumeEntry } from '../domain/volume'
import { toVolumeEntries } from '../features/session/summary'
import { db } from './db'
import type { Session } from './types'

/** Sedute concluse con serie e tentativi, già pronte per i calcoli. */
export function useTrainingData() {
  const data = useLiveQuery(async () => {
    const [sessions, sets, attempts, complexes, wodResults, workouts] = await Promise.all([
      db.sessions.toArray(), db.setEntries.toArray(), db.attempts.toArray(), db.complexes.toArray(),
      db.wodResults.toArray(), db.workouts.toArray(),
    ])
    return { sessions: sessions.filter((s) => !s.deletedAt && s.endedAt), sets, attempts, complexes, wodResults: wodResults.filter((r) => !r.deletedAt), workouts }
  }, [])

  return useMemo(() => {
    if (!data) return null
    const dateById = new Map(data.sessions.map((s) => [s.id, localDate(s.startedAt)]))
    const complexMap = new Map(data.complexes.map((c) => [c.id, c]))
    const volumeEntries: VolumeEntry[] = toVolumeEntries(data.sets, data.attempts, complexMap, (id) => dateById.get(id))
    const loadSessions: LoadSession[] = data.sessions
      .filter((s) => s.sessionRpe !== null && !s.durationUnknown)
      .map((s) => ({ date: localDate(s.startedAt), sessionRpe: s.sessionRpe!, durationMin: durationMinutes(s.startedAt, s.endedAt!) ?? 0 }))
    const sessions: Session[] = [...data.sessions].sort((a, b) => b.startedAt.localeCompare(a.startedAt))
    const workoutTitle = new Map(data.workouts.map((w) => [w.id, w.title]))
    const wodTitlesBySession = new Map<string, string[]>()
    for (const r of data.wodResults) wodTitlesBySession.set(r.sessionId, [...(wodTitlesBySession.get(r.sessionId) ?? []), workoutTitle.get(r.workoutId) ?? 'WOD'])
    return { sessions, volumeEntries, loadSessions, sets: data.sets.filter((s) => !s.deletedAt), attempts: data.attempts, complexMap, wodTitlesBySession }
  }, [data])
}
