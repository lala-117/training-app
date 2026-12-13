import { useMemo } from 'react'
import { useExerciseMap } from '../../db/hooks'
import { useTrainingData } from '../../db/useTrainingData'
import { durationMinutes, sessionLoad } from '../../domain/load'
import { totalVolume } from '../../domain/volume'
import { localDate } from '../../lib/dates'
import { toVolumeEntries } from '../session/summary'
import { Card, Empty } from '../../ui/components'
import { ExerciseSearch } from './ExerciseHistory'

const TYPE_LABEL = { weightlifting: 'Weightlifting', crossfit: 'CrossFit', other: 'Altro' } as const

export function HistoryScreen({ onOpenSession }: { onOpenSession: (id: string) => void }) {
  const data = useTrainingData()
  const exMap = useExerciseMap()

  const rows = useMemo(() => {
    if (!data) return []
    return data.sessions.map((s) => {
      const date = localDate(s.startedAt)
      const mine = data.sets.filter((x) => x.sessionId === s.id)
      const exIds = [...new Set(mine.map((x) => x.exerciseId).filter(Boolean))] as string[]
      const minutes = s.durationUnknown ? null : durationMinutes(s.startedAt, s.endedAt!)
      return {
        s,
        minutes,
        load: s.sessionRpe !== null && minutes !== null ? sessionLoad(s.sessionRpe, minutes) : null,
        volume: totalVolume(toVolumeEntries(mine, data.attempts, data.complexMap, () => date)),
        exercises: [...(data.wodTitlesBySession.get(s.id) ?? []), ...exIds.map((id) => exMap.get(id)?.name ?? id)],
        nSets: mine.length,
      }
    })
  }, [data, exMap])

  if (!data) return null
  if (rows.length === 0) return <Empty>Nessuna seduta registrata. Iniziane una dalla scheda Oggi.</Empty>

  return (
    <>
    <ExerciseSearch />
    <ul className="space-y-2">
      {rows.map(({ s, minutes, load, volume, exercises, nSets }) => (
        <li key={s.id}>
          <button type="button" className="w-full text-left" onClick={() => onOpenSession(s.id)}>
            <Card className="space-y-1 active:bg-zinc-800">
              <div className="flex items-baseline justify-between">
                <span className="font-semibold capitalize">
                  {new Date(s.startedAt).toLocaleDateString('it-IT', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}
                </span>
                <span className="text-xs text-zinc-400">{TYPE_LABEL[s.type]}</span>
              </div>
              <div className="text-sm text-zinc-300">
                {[
                  minutes !== null && `${minutes} min`,
                  s.sessionRpe !== null && `sRPE ${s.sessionRpe}`,
                  load !== null && `carico ${load}`,
                  volume.lifts > 0 && `${volume.volumeKg.toLocaleString('it-IT')} kg · ${volume.lifts} alzate`,
                  volume.lifts === 0 && nSets > 0 && `${nSets} serie`,
                ].filter(Boolean).join(' · ')}
              </div>
              {exercises.length > 0 && <div className="text-sm text-zinc-400">{exercises.join(', ')}</div>}
              {s.didWod && (
                <div className="text-sm text-zinc-300">
                  <span className="mr-1 rounded-full bg-accent-600 px-2 py-0.5 text-xs text-white">WOD</span>
                  {s.wodNote && <span className="text-zinc-400">{s.wodNote}</span>}
                </div>
              )}
              {(s.tags.length > 0 || s.notes) && (
                <div className="text-sm text-zinc-400">
                  {s.tags.map((t) => <span key={t} className="mr-1 rounded-full bg-zinc-700 px-2 py-0.5 text-xs text-zinc-200">{t}</span>)}
                  {s.notes && <span className="line-clamp-2">{s.notes}</span>}
                </div>
              )}
            </Card>
          </button>
        </li>
      ))}
    </ul>
    </>
  )
}
