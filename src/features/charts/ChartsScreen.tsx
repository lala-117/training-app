import { useMemo, useState } from 'react'
import { useExerciseMap } from '../../db/hooks'
import { useTrainingData } from '../../db/useTrainingData'
import { acuteChronic } from '../../domain/load'
import { entryVolume } from '../../domain/volume'
import { isoWeekKey } from '../../domain/week'
import { escapeHtml } from '../../lib/escape'
import { Card, Chip, Empty, SectionTitle } from '../../ui/components'
import { lastWeeks, weeklyLoadSeries, weeklyVolumeSeries } from './chartData'
import { baseOption, CHART, EChart, type ChartOption } from './EChart'

const WEEKS = 12

interface TipParam { axisValueLabel: string; seriesName: string; value: number | null; seriesIndex: number }

/** Tooltip con testo sempre "escapato" e classi CSS (niente stili inline). */
function tooltip(unit: string) {
  return (params: TipParam | TipParam[]) => {
    const list = Array.isArray(params) ? params : [params]
    const rows = list
      .filter((p) => p.value !== null && p.value !== undefined)
      .map((p) => `<span class="tip-row"><span class="tip-dot s${p.seriesIndex + 1}"></span>${escapeHtml(p.seriesName)}: <b>${escapeHtml(Number(p.value).toLocaleString('it-IT'))}</b>${escapeHtml(unit)}</span>`)
    return `<span class="tip-title">Settimana del ${escapeHtml(list[0]?.axisValueLabel)}</span>${rows.join('')}`
  }
}

function barSeries(name: string, data: number[]) {
  return {
    name, type: 'bar', data, barMaxWidth: 22,
    itemStyle: { color: CHART.series1, borderRadius: [4, 4, 0, 0] },
  }
}

export function ChartsScreen() {
  const data = useTrainingData()
  const exMap = useExerciseMap()
  const [exerciseId, setExerciseId] = useState<string | null | undefined>(undefined)
  const today = new Date()
  const weeks = useMemo(() => lastWeeks(today, WEEKS), [today.toDateString()]) // eslint-disable-line react-hooks/exhaustive-deps

  // Esercizi con volume nel periodo, dal più allenato.
  const exerciseOptions = useMemo(() => {
    if (!data) return []
    const keys = new Set(weeks.map((w) => w.key))
    const byEx = new Map<string, number>()
    for (const e of data.volumeEntries) {
      if (!keys.has(isoWeekKey(e.date))) continue
      byEx.set(e.exerciseId, (byEx.get(e.exerciseId) ?? 0) + entryVolume(e).volumeKg)
    }
    return [...byEx.entries()].filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]).map(([id]) => id)
  }, [data, weeks])

  const selected = exerciseId === undefined ? exerciseOptions[0] ?? null : exerciseId

  if (!data) return null
  const vol = weeklyVolumeSeries(data.volumeEntries, weeks, selected)
  const load = weeklyLoadSeries(data.loadSessions, today, WEEKS)
  const ac = acuteChronic(data.loadSessions, today)
  const labels = weeks.map((w) => w.label)
  const selectedName = selected ? exMap.get(selected)?.name ?? selected : 'tutti gli esercizi'

  const volumeOption: ChartOption = {
    ...baseOption(labels),
    tooltip: { ...(baseOption(labels).tooltip as object), formatter: tooltip(' kg') },
    series: [barSeries('Volume', vol.volume)],
  }
  const liftsOption: ChartOption = {
    ...baseOption(labels),
    tooltip: { ...(baseOption(labels).tooltip as object), formatter: tooltip('') },
    series: [barSeries('Alzate', vol.lifts)],
  }
  const loadOption: ChartOption = {
    ...baseOption(labels),
    grid: { left: 8, right: 8, top: 36, bottom: 4, containLabel: true },
    legend: {
      top: 0, left: 0, itemWidth: 12, itemHeight: 8,
      textStyle: { color: CHART.ink2, fontSize: 11 },
      data: ['Carico', 'Media 4 sett. precedenti'],
    },
    tooltip: { ...(baseOption(labels).tooltip as object), formatter: tooltip(' UA') },
    series: [
      barSeries('Carico', load.load),
      {
        name: 'Media 4 sett. precedenti', type: 'line', data: load.chronic, connectNulls: false,
        lineStyle: { color: CHART.series2, width: 2 }, itemStyle: { color: CHART.series2, borderColor: '#27272a', borderWidth: 2 },
        symbol: 'circle', symbolSize: 8,
      },
    ],
  }

  const hasVolume = vol.volume.some((v) => v > 0)
  const hasLoad = load.load.some((v) => v > 0)

  return (
    <div>
      <SectionTitle>Volume settimanale</SectionTitle>
      <Card className="space-y-3">
        {exerciseOptions.length > 0 && (
          <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
            {exerciseOptions.map((id) => (
              <Chip key={id} selected={selected === id} onClick={() => setExerciseId(id)} className="shrink-0">{exMap.get(id)?.name ?? id}</Chip>
            ))}
            <Chip selected={selected === null} onClick={() => setExerciseId(null)} className="shrink-0">tutti</Chip>
          </div>
        )}
        {hasVolume ? (
          <>
            <div>
              <h3 className="text-sm font-medium">Volume load (kg) · {selectedName}</h3>
              <EChart option={volumeOption} label={`Volume settimanale in kg di ${selectedName}, ultime ${WEEKS} settimane`} height={190} />
            </div>
            <div>
              <h3 className="text-sm font-medium">Numero di alzate riuscite · {selectedName}</h3>
              <EChart option={liftsOption} label={`Numero di alzate settimanali di ${selectedName}`} height={160} />
            </div>
            <DataTable
              headers={['Settimana', 'Volume (kg)', 'Alzate']}
              rows={weeks.map((w, i) => [w.label, vol.volume[i]!.toLocaleString('it-IT'), String(vol.lifts[i])])}
            />
          </>
        ) : (
          <Empty>Registra qualche seduta di pesi per vedere il volume.</Empty>
        )}
      </Card>

      <SectionTitle>Carico settimanale (sRPE × minuti)</SectionTitle>
      <Card className="space-y-3">
        {hasLoad ? (
          <>
            <p className="text-sm text-zinc-300">
              Questa settimana: <b>{ac.acute.toLocaleString('it-IT')}</b>
              {ac.ratio !== null && (
                <> · rapporto con le 4 precedenti <b>{ac.ratio.toFixed(2).replace('.', ',')}</b></>
              )}
            </p>
            <EChart option={loadOption} label={`Carico settimanale delle ultime ${WEEKS} settimane con la media delle 4 settimane precedenti`} />
            <DataTable
              headers={['Settimana', 'Carico', 'Media 4 prec.']}
              rows={load.weeks.map((w, i) => [w.label, load.load[i]!.toLocaleString('it-IT'), load.chronic[i]?.toLocaleString('it-IT') ?? '—'])}
            />
          </>
        ) : (
          <Empty>Il carico compare quando chiudi una seduta indicando l'sRPE.</Empty>
        )}
      </Card>
    </div>
  )
}

function DataTable({ headers, rows }: { headers: string[]; rows: string[][] }) {
  return (
    <details className="text-sm">
      <summary className="cursor-pointer text-xs text-zinc-400">Mostra i dati in tabella</summary>
      <table className="mt-2 w-full tabular-nums">
        <thead>
          <tr className="text-left text-xs text-zinc-400">{headers.map((h) => <th key={h} className="py-1 font-medium">{h}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="border-t border-zinc-700/60">{r.map((c, j) => <td key={j} className="py-1">{c}</td>)}</tr>
          ))}
        </tbody>
      </table>
    </details>
  )
}
