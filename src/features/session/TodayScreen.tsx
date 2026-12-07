import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../db/db'
import { useMaxes, useSettings } from '../../db/hooks'
import type { SessionType } from '../../db/types'
import { useTrainingData } from '../../db/useTrainingData'
import { acuteChronic } from '../../domain/load'
import { isoWeekKey } from '../../domain/week'
import { localDate } from '../../lib/dates'
import { Button, Card, SectionTitle } from '../../ui/components'
import { startSession } from './actions'

export function TodayScreen({ onOpenSession, onGoProfile }: { onOpenSession: (id: string) => void; onGoProfile: () => void }) {
  const active = useLiveQuery(async () => (await db.sessions.toArray()).find((s) => !s.endedAt && !s.deletedAt) ?? null, [])
  const maxes = useMaxes()
  const settings = useSettings()
  const data = useTrainingData()

  async function start(type: SessionType) {
    onOpenSession(await startSession(type))
  }

  const thisWeek = isoWeekKey(localDate())
  const weekSessions = data?.sessions.filter((s) => isoWeekKey(localDate(s.startedAt)) === thisWeek).length ?? 0
  const ac = data ? acuteChronic(data.loadSessions, new Date()) : null

  return (
    <div className="space-y-4">
      {active ? (
        <Card className="space-y-3 border border-yellow-400/40">
          <div>
            <div className="font-semibold">Seduta in corso</div>
            <div className="text-sm text-zinc-400">Iniziata alle {new Date(active.startedAt).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })}</div>
          </div>
          <Button variant="primary" className="w-full" onClick={() => onOpenSession(active.id)}>Riprendi</Button>
        </Card>
      ) : (
        <Card className="space-y-3">
          <div className="font-semibold">Nuova seduta</div>
          <Button variant="primary" className="w-full text-lg" onClick={() => start('weightlifting')}>Weightlifting</Button>
          <div className="flex gap-2">
            <Button className="flex-1" onClick={() => start('crossfit')}>CrossFit</Button>
            <Button className="flex-1" onClick={() => start('other')}>Altro</Button>
          </div>
        </Card>
      )}

      {maxes.length === 0 && (
        <Card className="space-y-2">
          <div className="font-semibold">Primo avvio</div>
          <p className="text-sm text-zinc-300">
            Inserisci i tuoi massimali: servono per passare da % a kg durante la seduta. Se hai già i dati altrove, puoi importarli.
          </p>
          <Button className="w-full" onClick={onGoProfile}>Vai a massimali e import</Button>
        </Card>
      )}

      <div>
        <SectionTitle>Questa settimana</SectionTitle>
        <Card className="grid grid-cols-2 gap-3">
          <div>
            <div className="text-2xl font-semibold tabular-nums">{weekSessions}<span className="text-base text-zinc-400"> / {settings.weeklySessionsTarget}</span></div>
            <div className="text-xs text-zinc-400">sedute</div>
          </div>
          <div>
            <div className="text-2xl font-semibold tabular-nums">{ac ? ac.acute.toLocaleString('it-IT') : '—'}</div>
            <div className="text-xs text-zinc-400">
              carico (sRPE × min){ac?.ratio != null && ` · ${ac.ratio.toFixed(2).replace('.', ',')}× la media`}
            </div>
          </div>
        </Card>
      </div>
    </div>
  )
}
