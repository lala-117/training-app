import { useEffect, useState } from 'react'
import { db } from '../db/db'
import { isIos, isStandalone, requestPersistentStorage, type PersistState } from '../db/storage'

type Tab = 'today' | 'history' | 'charts' | 'profile'

const TABS: { id: Tab; label: string }[] = [
  { id: 'today', label: 'Oggi' },
  { id: 'history', label: 'Storico' },
  { id: 'charts', label: 'Grafici' },
  { id: 'profile', label: 'Profilo' },
]

export function App() {
  const [tab, setTab] = useState<Tab>('today')
  const [persist, setPersist] = useState<PersistState | null>(null)
  const [dbReady, setDbReady] = useState<boolean | null>(null)

  useEffect(() => {
    requestPersistentStorage().then(setPersist)
    db.open().then(() => setDbReady(true), () => setDbReady(false))
  }, [])

  const showInstallHint = isIos() && !isStandalone()

  return (
    <div className="mx-auto flex h-full max-w-md flex-col">
      <header className="px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-2">
        <h1 className="text-xl font-semibold">{TABS.find((t) => t.id === tab)?.label}</h1>
      </header>

      <main className="flex-1 overflow-y-auto px-4 pb-4">
        {showInstallHint && (
          <Notice>
            Per non perdere i dati su iPhone, installa l'app: tocca <b>Condividi</b> e poi{' '}
            <b>Aggiungi alla schermata Home</b>.
          </Notice>
        )}
        {persist === 'denied' && !showInstallHint && (
          <Notice>
            Il browser non garantisce di conservare i dati in modo permanente. Installa l'app
            sulla schermata Home per proteggerli.
          </Notice>
        )}
        {dbReady === false && <Notice>Impossibile aprire il database locale.</Notice>}

        <section className="rounded-xl bg-zinc-800 p-4 text-zinc-300">
          {tab === 'today' && <p>Qui inizierai una seduta. In arrivo con la Fase 1.</p>}
          {tab === 'history' && <p>Qui vedrai le sedute registrate.</p>}
          {tab === 'charts' && <p>Qui ci saranno volume settimanale e carico settimanale.</p>}
          {tab === 'profile' && <p>Qui inserirai massimali, peso corporeo e obiettivi, e importerai i tuoi dati.</p>}
        </section>
      </main>

      <nav className="grid grid-cols-4 border-t border-zinc-800 bg-zinc-900 pb-[env(safe-area-inset-bottom)]">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`py-3 text-sm font-medium ${tab === t.id ? 'text-yellow-400' : 'text-zinc-400'}`}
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
  return <div className="mb-3 rounded-xl bg-yellow-400/10 p-3 text-sm text-yellow-200">{children}</div>
}
