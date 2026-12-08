import { useMemo, useState } from 'react'
import { useExerciseMap, useMaxes, useSettings } from '../../db/hooks'
import { useTrainingData } from '../../db/useTrainingData'
import { acuteChronic } from '../../domain/load'
import { approxToDate, localDate } from '../../lib/dates'
import { successfulRepsBySet } from '../session/summary'
import { escapeHtml } from '../../lib/escape'
import { Card, Chip, Empty, SectionTitle } from '../../ui/components'
import { e1rmSeries, lastWeeks, movingAverage, weeklyLoadSeries, weeklyVolumeSeries } from './chartData'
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

const fmt = (n: number) => n.toLocaleString('it-IT')
const dayLabel = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString('it-IT', { day: 'numeric', month: 'short', year: '2-digit' })

const MONTHS_IT = ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic']
/** Etichette dell'asse temporale in italiano: "gen 26", "mar", oppure "5 mar" su periodi brevi. */
function monthLabel(v: number): string {
  const d = new Date(v)
  if (d.getDate() !== 1) return `${d.getDate()} ${MONTHS_IT[d.getMonth()]}`
  return d.getMonth() === 0 ? `gen ${String(d.getFullYear()).slice(2)}` : MONTHS_IT[d.getMonth()]!
}

type VolumeMode = 'reps' | 'tonnage'

export function ChartsScreen() {
  const data = useTrainingData()
  const exMap = useExerciseMap()
  const settings = useSettings()
  const maxes = useMaxes()
  const [chosen, setChosen] = useState<string | null>(null)
  const [volumeMode, setVolumeMode] = useState<VolumeMode>('reps')
  const [volumeAll, setVolumeAll] = useState(false)
  const today = new Date()
  const weeks = useMemo(() => lastWeeks(today, WEEKS), [today.toDateString()]) // eslint-disable-line react-hooks/exhaustive-deps

  const dateOf = useMemo(() => {
    const m = new Map((data?.sessions ?? []).map((s) => [s.id, localDate(s.startedAt)]))
    return (id: string) => m.get(id)
  }, [data])
  const okBySet = useMemo(() => successfulRepsBySet(data?.attempts ?? []), [data])

  // Solo gli esercizi di riferimento (Profilo → Esercizi nei grafici) che hanno dati.
  const options = useMemo(() => {
    if (!data) return []
    const withData = new Set<string>([...data.volumeEntries.map((e) => e.exerciseId), ...maxes.map((m) => m.exerciseId)])
    return settings.chartExerciseIds.filter((id) => withData.has(id) && exMap.has(id))
  }, [data, maxes, settings.chartExerciseIds, exMap])

  const selected = chosen && options.includes(chosen) ? chosen : options[0] ?? null

  const e1rm = useMemo(() => {
    if (!data || !selected) return []
    return e1rmSeries(
      data.sets.map((s) => ({ ...s, ok: okBySet.get(s.id)?.ok ?? s.reps })),
      selected, settings.e1rmMethod, dateOf,
    )
  }, [data, selected, settings.e1rmMethod, okBySet, dateOf])
  const realMaxes = useMemo(
    () => maxes.filter((m) => m.exerciseId === selected && m.reps === 1 && m.kg > 0)
      .map((m) => ({ date: approxToDate(m.date), kg: m.kg }))
      .sort((a, b) => a.date.localeCompare(b.date)),
    [maxes, selected],
  )

  if (!data) return null
  if (options.length === 0) {
    return <Empty>I grafici mostrano solo gli esercizi di riferimento (Profilo → Esercizi nei grafici). Registra una seduta o un massimale di uno di questi.</Empty>
  }

  const name = selected ? exMap.get(selected)?.name ?? selected : ''
  const vol = weeklyVolumeSeries(data.volumeEntries, weeks, volumeAll ? null : selected)
  const volValues = volumeMode === 'reps' ? vol.lifts : vol.volume
  const volName = volumeAll ? 'tutti gli esercizi' : name
  const load = weeklyLoadSeries(data.loadSessions, today, WEEKS)
  const ac = acuteChronic(data.loadSessions, today)
  const labels = weeks.map((w) => w.label)
  const avg = movingAverage(e1rm.map((p) => p.e1rm))
  const allY = [...e1rm.map((p) => p.e1rm), ...realMaxes.map((m) => m.kg)]

  const e1rmOption: ChartOption = {
    animation: false,
    grid: { left: 8, right: 12, top: 36, bottom: 4, containLabel: true },
    legend: {
      top: 0, left: 0, itemWidth: 12, itemHeight: 8, textStyle: { color: CHART.ink2, fontSize: 11 },
      data: ['e1RM', 'Media ultime 3', 'Massimale'],
    },
    xAxis: {
      type: 'time',
      axisLine: { lineStyle: { color: CHART.grid } },
      axisLabel: { color: CHART.ink2, fontSize: 11, hideOverlap: true, formatter: monthLabel },
      splitLine: { show: false },
    },
    yAxis: {
      type: 'value', scale: true,
      min: allY.length ? Math.floor((Math.min(...allY) * 0.95) / 5) * 5 : undefined,
      splitLine: { lineStyle: { color: CHART.grid } },
      axisLabel: { color: CHART.ink2, fontSize: 11 },
    },
    tooltip: {
      ...(baseOption(labels).tooltip as object),
      trigger: 'item',
      formatter: (p: { seriesIndex: number; dataIndex: number }) => {
        if (p.seriesIndex === 2) {
          const m = realMaxes[p.dataIndex]!
          return `<span class="tip-title">${escapeHtml(dayLabel(m.date))}</span><span class="tip-row"><span class="tip-dot s2"></span>Massimale: <b>${escapeHtml(fmt(m.kg))} kg</b></span>`
        }
        const pt = e1rm[p.dataIndex]!
        const from = `${fmt(pt.kg)} kg × ${pt.reps}${pt.kgMore !== undefined ? ` · +${pt.kgMore} kg` : ''}${pt.rpe !== undefined && pt.kgMore === undefined ? ` @ RPE ${fmt(pt.rpe)}` : ''}`
        return `<span class="tip-title">${escapeHtml(dayLabel(pt.date))}</span>`
          + `<span class="tip-row"><span class="tip-dot s1"></span>e1RM: <b>${escapeHtml(fmt(pt.e1rm))} kg</b></span>`
          + `<span class="tip-row">da ${escapeHtml(from)}</span>`
          + `<span class="tip-row">media ultime 3: ${escapeHtml(fmt(avg[p.dataIndex]!))} kg</span>`
      },
    },
    series: [
      {
        name: 'e1RM', type: 'scatter', data: e1rm.map((p) => [p.date, p.e1rm]),
        symbolSize: 7, itemStyle: { color: CHART.series1, opacity: 0.55 },
      },
      {
        name: 'Media ultime 3', type: 'line', data: e1rm.map((p, i) => [p.date, avg[i]]),
        showSymbol: false, silent: true, lineStyle: { color: CHART.series1, width: 2 }, itemStyle: { color: CHART.series1 },
      },
      {
        name: 'Massimale', type: 'scatter', data: realMaxes.map((m) => [m.date, m.kg]),
        symbol: 'diamond', symbolSize: 12, itemStyle: { color: CHART.series2, borderColor: '#000000', borderWidth: 1 },
      },
    ],
  }

  const volumeOption: ChartOption = {
    ...baseOption(labels),
    tooltip: { ...(baseOption(labels).tooltip as object), formatter: tooltip(volumeMode === 'reps' ? ' rip' : ' kg') },
    series: [barSeries(volumeMode === 'reps' ? 'Ripetizioni riuscite' : 'Tonnellaggio', volValues)],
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
        lineStyle: { color: CHART.series2, width: 2 }, itemStyle: { color: CHART.series2, borderColor: '#000000', borderWidth: 2 },
        symbol: 'circle', symbolSize: 8,
      },
    ],
  }

  const hasVolume = volValues.some((v) => v > 0)
  const hasLoad = load.load.some((v) => v > 0)
  const lastPt = e1rm[e1rm.length - 1]

  return (
    <div>
      <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1" role="group" aria-label="Esercizio">
        {options.map((id) => (
          <Chip key={id} selected={selected === id} onClick={() => setChosen(id)} className="shrink-0">{exMap.get(id)?.name ?? id}</Chip>
        ))}
      </div>

      <SectionTitle>Massimale stimato (e1RM)</SectionTitle>
      <Card className="space-y-3">
        {e1rm.length > 0 || realMaxes.length > 0 ? (
          <>
            {lastPt && (
              <p className="text-sm text-zinc-300">
                Ultimo e1RM: <b>{fmt(lastPt.e1rm)} kg</b> ({dayLabel(lastPt.date)}) · media ultime 3: <b>{fmt(avg[avg.length - 1]!)} kg</b>
              </p>
            )}
            <EChart option={e1rmOption} label={`Massimale stimato di ${name} nel tempo, con i massimali registrati`} height={230} />
            {e1rm.length === 0 && (
              <p className="text-xs text-zinc-400">Per l'e1RM indica l'RPE (o i "kg in più" nelle olimpiche) nelle serie col bilanciere.</p>
            )}
            <DataTable
              headers={['Data', 'e1RM / max', 'Da']}
              rows={[
                ...e1rm.map((p) => [p.date, `${fmt(p.e1rm)} kg`, `${fmt(p.kg)}×${p.reps}${p.kgMore !== undefined ? ` +${p.kgMore}` : p.rpe !== undefined ? ` @${fmt(p.rpe)}` : ''}`]),
                ...realMaxes.map((m) => [m.date, `${fmt(m.kg)} kg`, 'massimale']),
              ].sort((a, b) => b[0]!.localeCompare(a[0]!)).map(([d, ...r]) => [dayLabel(d!), ...r] as string[])}
            />
          </>
        ) : (
          <Empty>Nessun dato per {name}. Indica l'RPE o i "kg in più" nelle serie per vedere l'e1RM.</Empty>
        )}
      </Card>

      <SectionTitle>Volume settimanale</SectionTitle>
      <Card className="space-y-3">
        <div className="grid grid-cols-2 gap-2">
          <Chip selected={volumeMode === 'reps'} onClick={() => setVolumeMode('reps')}>Serie × ripetizioni</Chip>
          <Chip selected={volumeMode === 'tonnage'} onClick={() => setVolumeMode('tonnage')}>Tonnellaggio</Chip>
          <Chip selected={!volumeAll} onClick={() => setVolumeAll(false)} className="text-xs">{name}</Chip>
          <Chip selected={volumeAll} onClick={() => setVolumeAll(true)} className="text-xs">Tutti gli esercizi</Chip>
        </div>
        {hasVolume ? (
          <>
            <h3 className="text-sm font-medium">
              {volumeMode === 'reps' ? 'Ripetizioni riuscite' : 'Tonnellaggio (kg)'} · {volName}
            </h3>
            <EChart option={volumeOption} label={`${volumeMode === 'reps' ? 'Ripetizioni riuscite' : 'Tonnellaggio'} settimanale di ${volName}, ultime ${WEEKS} settimane`} height={190} />
            <DataTable
              headers={['Settimana', 'Ripetizioni', 'Tonnellaggio (kg)']}
              rows={weeks.map((w, i) => [w.label, String(vol.lifts[i]), fmt(vol.volume[i]!)])}
            />
          </>
        ) : (
          <Empty>Nessuna serie nelle ultime {WEEKS} settimane.</Empty>
        )}
      </Card>

      <SectionTitle>Carico settimanale (sRPE × minuti)</SectionTitle>
      <Card className="space-y-3">
        {hasLoad ? (
          <>
            <p className="text-sm text-zinc-300">
              Questa settimana: <b>{fmt(ac.acute)}</b>
              {ac.ratio !== null && (
                <> · rapporto con le 4 precedenti <b>{ac.ratio.toFixed(2).replace('.', ',')}</b></>
              )}
            </p>
            <EChart option={loadOption} label={`Carico settimanale delle ultime ${WEEKS} settimane con la media delle 4 settimane precedenti`} />
            <DataTable
              headers={['Settimana', 'Carico', 'Media 4 prec.']}
              rows={load.weeks.map((w, i) => [w.label, fmt(load.load[i]!), load.chronic[i] !== null && load.chronic[i] !== undefined ? fmt(load.chronic[i]!) : '—'])}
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
