import { lazy, Suspense, useEffect, useState } from 'react'
import { db } from '../db/db'
import { ensureSeed } from '../db/repo'
import { isIos, isStandalone, requestPersistentStorage, type PersistState } from '../db/storage'
import { HistoryScreen } from '../features/history/HistoryScreen'
import { InfoSheet } from '../features/info/InfoSheet'
import { TimerProvider } from '../features/timer/TimerContext'
import { TimerButton, TimerOverlay, TimerPill } from '../features/timer/TimerScreen'
import { ProfileScreen } from '../features/profile/ProfileScreen'
import { SessionScreen } from '../features/session/SessionScreen'
import { TodayScreen } from '../features/session/TodayScreen'

const ChartsScreen = lazy(() => import('../features/charts/ChartsScreen').then((m) => ({ default: m.ChartsScreen })))

type Tab = 'today' | 'history' | 'charts' | 'profile'

const TABS: { id: Tab; label: string }[] = [
  { id: 'today', label: 'Oggi' },
  { id: 'history', label: 'Storico' },
  { id: 'charts', label: 'Grafici' },
  { id: 'profile', label: 'Profilo' },
]

export function App() {
  return (
    <TimerProvider>
      <Shell />
      <TimerPill />
      <TimerOverlay />
    </TimerProvider>
  )
}

function Shell() {
  const [tab, setTab] = useState<Tab>('today')
  const [openSession, setOpenSession] = useState<string | null>(null)
  const [persist, setPersist] = useState<PersistState | null>(null)
  const [info, setInfo] = useState(false)
  const [dbState, setDbState] = useState<'loading' | 'ready' | 'error'>('loading')

  useEffect(() => {
    requestPersistentStorage().then(setPersist)
    db.open()
      .then(() => ensureSeed())
      .then(() => setDbState('ready'), () => setDbState('error'))
  }, [])

  if (dbState === 'error') {
    return <div className="p-6 text-accent2-300">Impossibile aprire il database locale. Prova a ricaricare la pagina.</div>
  }
  if (dbState === 'loading') return null

  if (openSession) {
    return <SessionScreen sessionId={openSession} onClose={() => setOpenSession(null)} />
  }

  const showInstallHint = isIos() && !isStandalone()

  return (
    <div className="mx-auto flex h-full max-w-md flex-col">
      <header className="flex items-center justify-between px-4 pb-2 pt-[max(1rem,env(safe-area-inset-top))]">
        <h1 className="text-xl font-semibold">{TABS.find((t) => t.id === tab)?.label}</h1>
        <div className="flex gap-2">
          <TimerButton />
          <button type="button" onClick={() => setInfo(true)} className="rounded-full border border-zinc-700 px-3 py-1 text-sm text-zinc-300" aria-label="Info: spiegazioni di sigle e calcoli">
            Info
          </button>
        </div>
      </header>
      <InfoSheet open={info} onClose={() => setInfo(false)} />

      <main className="flex-1 overflow-y-auto px-4 pb-24">
        {showInstallHint && (
          <Notice>
            Per non perdere i dati su iPhone, installa l'app: tocca <b>Condividi</b> e poi <b>Aggiungi alla schermata Home</b>.
          </Notice>
        )}
        {persist === 'denied' && !showInstallHint && (
          <Notice>
            Il browser non garantisce di conservare i dati in modo permanente. Installa l'app sulla schermata Home per proteggerli.
          </Notice>
        )}
        {tab === 'today' && <TodayScreen onOpenSession={setOpenSession} onGoProfile={() => setTab('profile')} />}
        {tab === 'history' && <HistoryScreen onOpenSession={setOpenSession} />}
        {tab === 'charts' && (
          <Suspense fallback={<p className="text-zinc-400">Carico i grafici…</p>}>
            <ChartsScreen />
          </Suspense>
        )}
        {tab === 'profile' && <ProfileScreen />}
      </main>

      <nav className="grid grid-cols-4 border-t border-zinc-800 bg-black pb-[env(safe-area-inset-bottom)]">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`py-3 text-sm font-medium ${tab === t.id ? 'text-accent-400' : 'text-zinc-400'}`}
            aria-current={tab === t.id ? 'page' : undefined}
          >
            {t.label}
          </button>
        ))}
      </nav>
    </div>
  )
}

function Notice({ children }: { children: React.ReactNode }) {
  return <div className="mb-3 rounded-xl bg-accent-500/15 p-3 text-sm text-accent-200">{children}</div>
}
