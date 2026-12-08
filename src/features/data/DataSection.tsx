import { useRef, useState } from 'react'
import { Button, Card, SectionTitle, Sheet } from '../../ui/components'
import type { ParseError } from './format'
import type { Counts } from './io'
import type { ImportPlan, PlanTable } from './plan'

const TABLE_LABEL: Partial<Record<PlanTable, string>> = {
  maxes: 'Massimali',
  bodyWeights: 'Pesi corporei',
  goals: 'Obiettivi',
  sessions: 'Sedute',
  setEntries: 'Serie',
  complexes: 'Complessi',
  workouts: 'WOD',
  wodResults: 'Risultati WOD',
  skillProgress: 'Skill sbloccate',
  skillLogs: 'Note sulle skill',
  exercises: 'Nuovi esercizi',
}

type State =
  | { step: 'idle' }
  | { step: 'checking' }
  | { step: 'errors'; errors: ParseError[] }
  | { step: 'preview'; plan: ImportPlan; counts: Counts }
  | { step: 'done'; counts: Counts }

export function DataSection() {
  const fileRef = useRef<HTMLInputElement>(null)
  const [state, setState] = useState<State>({ step: 'idle' })
  const [busy, setBusy] = useState(false)

  async function onFile(file: File | undefined) {
    if (!file) return
    const { MAX_FILE_BYTES } = await import('./format')
    if (file.size > MAX_FILE_BYTES) {
      setState({ step: 'errors', errors: [{ path: '', message: 'File troppo grande (massimo 5 MB)' }] })
      return
    }
    setState({ step: 'checking' })
    const { prepareImport } = await import('./io')
    const r = await prepareImport(await file.text())
    setState(r.ok ? { step: 'preview', plan: r.plan, counts: r.counts } : { step: 'errors', errors: r.errors })
    if (fileRef.current) fileRef.current.value = ''
  }

  async function confirmImport(plan: ImportPlan) {
    setBusy(true)
    try {
      const { applyImport } = await import('./io')
      setState({ step: 'done', counts: await applyImport(plan) })
    } catch (e) {
      setState({ step: 'errors', errors: [{ path: '', message: `Errore durante il salvataggio: ${(e as Error).message}. Nessun dato è stato importato.` }] })
    } finally {
      setBusy(false)
    }
  }

  async function exportData() {
    const { buildExport, exportFileName } = await import('./io')
    const data = await buildExport()
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = exportFileName()
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 10_000)
  }

  const close = () => setState({ step: 'idle' })

  return (
    <>
      <SectionTitle>Dati</SectionTitle>
      <Card className="space-y-3">
        <p className="text-sm text-zinc-400">
          I dati sono salvati solo su questo telefono. Esportali ogni tanto come copia di sicurezza.
        </p>
        <div className="flex gap-2">
          <Button className="flex-1" onClick={() => fileRef.current?.click()}>Importa dati</Button>
          <Button className="flex-1" onClick={exportData}>Esporta dati</Button>
        </div>
        <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
      </Card>

      <Sheet open={state.step !== 'idle'} onClose={close} title="Importa dati">
        {state.step === 'checking' && <p className="text-zinc-300">Controllo il file…</p>}

        {state.step === 'errors' && (
          <div className="space-y-3">
            <p className="text-accent2-300">Il file non è stato importato. Correggi questi punti e riprova:</p>
            <ul className="space-y-2 text-sm">
              {state.errors.slice(0, 50).map((e, i) => (
                <li key={i} className="rounded-lg bg-zinc-900 p-2">
                  {e.path && <code className="block text-xs text-accent-300">{e.path}</code>}
                  {e.message}
                </li>
              ))}
            </ul>
            {state.errors.length > 50 && <p className="text-sm text-zinc-400">…e altri {state.errors.length - 50} errori.</p>}
            <Button className="w-full" onClick={close}>Chiudi</Button>
          </div>
        )}

        {state.step === 'preview' && (
          <div className="space-y-3">
            <p className="text-zinc-300">Ho trovato:</p>
            <CountsTable counts={state.counts} />
            {state.plan.newExerciseNames.length > 0 && (
              <p className="text-sm text-zinc-400">
                Esercizi non presenti nel catalogo, verranno creati: {state.plan.newExerciseNames.join(', ')}
              </p>
            )}
            <div className="flex gap-2">
              <Button variant="ghost" className="flex-1" onClick={close}>Annulla</Button>
              <Button variant="primary" className="flex-1" disabled={busy} onClick={() => confirmImport(state.plan)}>Importa</Button>
            </div>
          </div>
        )}

        {state.step === 'done' && (
          <div className="space-y-3">
            <p className="text-accent-300">Importazione completata.</p>
            <CountsTable counts={state.counts} />
            <Button variant="primary" className="w-full" onClick={close}>Fatto</Button>
          </div>
        )}
      </Sheet>
    </>
  )
}

function CountsTable({ counts }: { counts: Counts }) {
  const rows = (Object.keys(TABLE_LABEL) as PlanTable[]).filter((k) => counts[k])
  return (
    <table className="w-full text-sm">
      <thead>
        <tr className="text-left text-xs text-zinc-400">
          <th className="py-1 font-medium" />
          <th className="py-1 text-right font-medium">nuovi</th>
          <th className="py-1 text-right font-medium">già presenti</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((k) => (
          <tr key={k} className="border-t border-zinc-800">
            <td className="py-1.5">{TABLE_LABEL[k]}</td>
            <td className="py-1.5 text-right tabular-nums">{counts[k]!.new}</td>
            <td className="py-1.5 text-right tabular-nums text-zinc-500">{counts[k]!.existing}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
