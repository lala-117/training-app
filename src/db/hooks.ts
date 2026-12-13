import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo } from 'react'
import { currentMax, referenceMax, type CurrentMax } from '../domain/maxes'
import { MAX_FALLBACK } from './seed'
import { db } from './db'
import { DEFAULT_SETTINGS } from './repo'
import type { Exercise, Max, Settings } from './types'

/** Query reattive: i componenti si aggiornano da soli quando i dati cambiano. */

export function useExercises(): Exercise[] {
  return useLiveQuery(async () => (await db.exercises.toArray()).filter((e) => !e.deletedAt), []) ?? []
}

export function useExerciseMap(): Map<string, Exercise> {
  const list = useExercises()
  return useMemo(() => new Map(list.map((e) => [e.id, e])), [list])
}

export function useMaxes(): Max[] {
  return useLiveQuery(async () => (await db.maxes.toArray()).filter((m) => !m.deletedAt), []) ?? []
}

export function useCurrentMaxes(): (exerciseId: string) => CurrentMax | null {
  const maxes = useMaxes()
  return useMemo(() => {
    const cache = new Map<string, CurrentMax | null>()
    return (id: string) => {
      if (!cache.has(id)) cache.set(id, currentMax(maxes, id))
      return cache.get(id)!
    }
  }, [maxes])
}

export function useSettings(): Settings {
  return useLiveQuery(async () => ({ ...DEFAULT_SETTINGS, ...(await db.settings.get('settings')) }), []) ?? DEFAULT_SETTINGS
}

export function useComplexes() {
  return useLiveQuery(async () => (await db.complexes.toArray()).filter((c) => !c.deletedAt), []) ?? []
}

/** Massimale per calcolare % e kg, con ripiego sull'esercizio "genitore" (squat snatch → snatch). */
export function useReferenceMaxes(): (exerciseId: string) => (CurrentMax & { fromExerciseId: string }) | null {
  const maxes = useMaxes()
  return useMemo(() => (id: string) => referenceMax(maxes, id, MAX_FALLBACK), [maxes])
}
