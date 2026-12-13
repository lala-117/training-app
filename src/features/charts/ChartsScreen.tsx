import { useMemo, useState } from 'react'
import { useExerciseMap, useMaxes, useSettings } from '../../db/hooks'
import { useTrainingData } from '../../db/useTrainingData'
import { acuteChronic } from '../../domain/load'
import { approxToDate, localDate } from '../../lib/dates'
import { successfulRepsBySet } from '../session/summary'
import { LIFT_FAMILIES, membersOf, PLAIN_AS_VARIANT, percentBaseOf } from '../../db/seed'
import { lastMonths, liftsFromSets, withPercent, ZONES, zoneSummary, zoneTimeline } from './intensity'
import { escapeHtml } from '../../lib/escape'
import { Card, Chip, Empty, Label, SectionTitle } from '../../ui/components'
import { e1rmSeries, lastWeeks, movingAverage, weeklyLoadSeries, weeklyVolumeSeries } from './chartData'
import { baseOption, CHART, EChart, type ChartOption } from './EChart'

const WEEKS = 12

interface TipParam { axisValueLabel: string; seriesName: string; value: number | null; seriesIndex: number; dataIndex: number }

/** Tooltip con testo sempre "escapato" e classi CSS (niente stili inline). */
function tooltip(unit: string, titlePrefix = 'Settimana del ') {
  return (params: TipParam | TipParam[]) => {
    const list = Array.isArray(params) ? params : [params]
    const rows = list
      .filter((p) => p.value !== null && p.value !== undefined)
      .map((p) => `<span class="tip-row"><span class="tip-dot s${p.seriesIndex + 1}"></span>${escapeHtml(p.seriesName)}: <b>${escapeHtml(Number(p.value).toLocaleString('it-IT'))}</b>${escapeHtml(unit)}</span>`)
    return `<span class="tip-title">${escapeHtml(titlePrefix)}${escapeHtml(list[0]?.axisValueLabel)}</span>${rows.join('')}`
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

type Period = '3m' | '6m' | '1y' | 'all'
const PERIODS: { id: Period; label: string }[] = [
  { id: '3m', label: '3 mesi' }, { id: '6m', label: '6 mesi' }, { id: '1y', label: '1 anno' }, { id: 'all', label: 'Tutto' },
]
const PERIOD_MONTHS: Partial<Record<Period, number>> = { '3m': 3, '6m': 6, '1y': 12 }
/** Mesi dalla prima alzata a oggi (almeno 1, al massimo 60). */
function monthsSinceFirst(lifts: readonly { date: string }[], today: Date): number {
  const first = lifts.reduce<string | null>((a, l) => (a === null || l.date < a ? l.date : a), null)
  if (!first) return 1
  const [y, m] = first.split('-').map(Number) as [number, number]
  return Math.min(60, Math.max(1, (today.getFullYear() - y) * 12 + today.getMonth() + 1 - m + 1))
}

type VolumeMode = 'reps' | 'tonnage'

export function ChartsScreen() {
  const data = useTrainingData()
  const exMap = useExerciseMap()
  const settings = useSettings()
  const maxes = useMaxes()
  const [chosen, setChosen] = useState<string | null>(null) // esercizio o famiglia ("Snatch" = tutte le varianti)
  const [variant, setVariant] = useState<string | null>(null) // variante scelta dentro la famiglia
  const [period, setPeriod] = useState<Period>('6m')
  const [zoneId, setZoneId] = useState('80')
  const [zoneView, setZoneView] = useState<'pct' | 'count'>('pct')
  const [volumeMode, setVolumeMode] = useState<VolumeMode>('reps')
  const [volumeAll, setVolumeAll] = useState(false)
  const today = new Date()
  const weeks = useMemo(() => lastWeeks(today, WEEKS), [today.toDateString()]) // eslint-disable-line react-hooks/exhaustive-deps

  const dateOf = useMemo(() => {
    const m = new Map((data?.sessions ?? []).map((s) => [s.id, localDate(s.startedAt)]))
    return (id: string) => m.get(id)
  }, [data])
  const okBySet = useMemo(() => successfulRepsBySet(data?.attempts ?? []), [data])

  // Esercizi di riferimento (Profilo → Esercizi nei grafici) con dati. Le varianti olimpiche
  // (squat, power, hang… snatch) stanno sotto un unico pulsante "Snatch" che le somma tutte.
  const withData = useMemo(
    () => new Set<string>([...(data?.volumeEntries ?? []).map((e) => e.exerciseId), ...maxes.map((m) => m.exerciseId)]),
    [data, maxes],
  )
  const options = useMemo(() => {
    const out: { id: string; label: string }[] = []
    for (const id of settings.chartExerciseIds) {
      if (!withData.has(id) || !exMap.has(id)) continue
      const fam = LIFT_FAMILIES.find((f) => f.members.includes(id))
      if (fam) {
        if (!out.some((o) => o.id === fam.id)) out.push({ id: fam.id, label: exMap.get(fam.parent)?.name ?? fam.parent })
      } else out.push({ id, label: exMap.get(id)?.name ?? id })
    }
    return out
  }, [withData, settings.chartExerciseIds, exMap])

  const top = chosen && options.some((o) => o.id === chosen) ? chosen : options[0]?.id ?? null
  const family = LIFT_FAMILIES.find((f) => f.id === top)
  // Varianti sempre tutte visibili (squat, power, hang…). Lo snatch / clean semplice conta come
  // squat snatch / squat clean; il jerk senza variante compare come "non specificata" solo se ha dati.
  const variants = family
    ? family.members.filter((m) => exMap.has(m) && (m !== family.parent || (!PLAIN_AS_VARIANT[m] && withData.has(m))))
      .sort((x, y) => Number(x === family.parent) - Number(y === family.parent))
    : []
  const selection = family && variant && variants.includes(variant) ? variant : top
  const members = selection ? membersOf(selection) : []
  // e1RM: un solo esercizio (per la famiglia intera si usa il genitore, es. snatch)
  const selected = family && selection === family.id ? family.parent : selection
  // e1RM e massimali della variante: anche lo snatch semplice per squat snatch
  const e1rmIds = useMemo(() => (selected ? (family && selection !== family.id ? membersOf(selected) : [selected]) : []), [selected, family, selection])

  const e1rm = useMemo(() => {
    if (!data || !selected) return []
    return e1rmSeries(
      data.sets.map((s) => ({ ...s, ok: okBySet.get(s.id)?.ok ?? s.reps })),
      e1rmIds, settings.e1rmMethod, dateOf,
    )
  }, [data, selected, e1rmIds, settings.e1rmMethod, okBySet, dateOf])
  const realMaxes = useMemo(
    () => maxes.filter((m) => e1rmIds.includes(m.exerciseId) && m.reps === 1 && m.kg > 0)
      .map((m) => ({ date: approxToDate(m.date), kg: m.kg }))
      .sort((a, b) => a.date.localeCompare(b.date)),
    [maxes, e1rmIds],
  )
  const allLifts = useMemo(
    () => (data ? withPercent(liftsFromSets(data.sets, data.attempts, data.complexMap, dateOf), maxes) : { lifts: [], withoutMax: 0 }),
    [data, dateOf, maxes],
  )

  if (!data) return null
  if (options.length === 0) {
    return <Empty>I grafici mostrano solo gli esercizi di riferimento (Profilo → Esercizi nei grafici). Registra una seduta o un massimale di uno di questi.</Empty>
  }

  const name = family && selection === family.id ? exMap.get(family.parent)?.name ?? '' : selected ? exMap.get(selected)?.name ?? selected : ''
  const selName = family && selection === family.id ? `${name} (tutte le varianti)` : name
  const memberSet = new Set(members)
  const vol = weeklyVolumeSeries(volumeAll ? data.volumeEntries : data.volumeEntries.filter((e) => memberSet.has(e.exerciseId)), weeks, null)
  const volValues = volumeMode === 'reps' ? vol.lifts : vol.volume
  const volName = volumeAll ? 'tutti gli esercizi' : selName

  // --- Fasce di intensità ---
  const months = lastMonths(today, PERIOD_MONTHS[period] ?? monthsSinceFirst(allLifts.lifts, today))
  const fromDate = months[0]!.from
  const zoneLifts = allLifts.lifts.filter((l) => memberSet.has(l.exerciseId) && l.date >= fromDate)
  const noMax = allLifts.withoutMax
  const summary = zoneSummary(zoneLifts)
  const timeline = zoneTimeline(zoneLifts, zoneId, months)
  const zone = ZONES.find((z) => z.id === zoneId)!
  // cambi del massimale su cui si calcola la % (snatch per tutte le varianti di snatch)
  const baseId = selection ? percentBaseOf(members[0] ?? selection) : null
  const maxChanges = maxes
    .filter((m) => m.exerciseId === baseId && m.reps === 1 && m.kg > 0)
    .map((m) => ({ date: approxToDate(m.date), kg: m.kg }))
    .sort((a, b) => a.date.localeCompare(b.date))
    .filter((m, i, arr) => i === 0 || m.kg !== arr[i - 1]!.kg)
  const maxMarks = months.flatMap((b) => {
    const inMonth = maxChanges.filter((m) => m.date >= b.from && m.date <= b.to)
    const last = inMonth[inMonth.length - 1]
    return last ? [{ xAxis: b.label, label: `max ${fmt(last.kg)}` }] : []
  })
  const monthLabels = months.map((m) => m.label)
  const stacked = (name2: string, values: (number | null)[], color: string, top2: boolean) => ({
    name: name2, type: 'bar', stack: 'tot', data: values, barMaxWidth: 26,
    itemStyle: { color, borderRadius: top2 ? [4, 4, 0, 0] : 0 },
  })
  const asPct = zoneView === 'pct'
  /** In "%" le barre arrivano al 100% dei tentativi; sopra la barra il numero di tentativi. */
  const zoneBars = (ok: number[], failed: number[]) => {
    const tot = ok.map((v, i) => v + failed[i]!)
    const val = (v: number, i: number) => (tot[i] ? (asPct ? Math.round((v / tot[i]!) * 1000) / 10 : v) : null)
    const top = stacked('Fallite', failed.map(val), CHART.series2, true)
    return [
      stacked('Riuscite', ok.map(val), CHART.series1, false),
      asPct
        ? { ...top, label: { show: true, position: 'top', color: CHART.ink2, fontSize: 10, formatter: (p: { dataIndex: number }) => (tot[p.dataIndex] ? `${tot[p.dataIndex]}` : '') } }
        : top,
    ]
  }
  // il tooltip mostra sempre entrambi: "3 su 4 (75%)"
  const zoneTip = (ok: number[], failed: number[], titlePrefix: string) => (params: TipParam | TipParam[]) => {
    const p = Array.isArray(params) ? params[0] : params
    const i = p?.dataIndex ?? 0
    const tot = ok[i]! + failed[i]!
    const title = `<span class="tip-title">${escapeHtml(titlePrefix)}${escapeHtml(p?.axisValueLabel)}</span>`
    if (!tot) return `${title}<span class="tip-row">Nessuna alzata</span>`
    const pct = (v: number) => `${Math.round((v / tot) * 100)}%`
    return title
      + `<span class="tip-row"><span class="tip-dot s1"></span>Riuscite: <b>${ok[i]} su ${tot}</b> (${pct(ok[i]!)})</span>`
      + `<span class="tip-row"><span class="tip-dot s2"></span>Fallite: <b>${failed[i]}</b> (${pct(failed[i]!)})</span>`
  }
  const pctAxis = asPct ? { yAxis: { ...(baseOption([]).yAxis as object), max: 100, axisLabel: { color: CHART.ink2, fontSize: 11, formatter: '{value}%' } } } : {}
  const sumOk = summary.map((z) => z.ok)
  const sumFailed = summary.map((z) => z.failed)
  const zonesOption: ChartOption = {
    ...baseOption(summary.map((z) => z.zone.label)),
    ...pctAxis,
    grid: { left: 8, right: 8, top: 36, bottom: 4, containLabel: true },
    legend: { top: 0, left: 0, itemWidth: 12, itemHeight: 8, textStyle: { color: CHART.ink2, fontSize: 11 }, data: ['Riuscite', 'Fallite'] },
    tooltip: { ...(baseOption(monthLabels).tooltip as object), formatter: zoneTip(sumOk, sumFailed, 'Fascia ') },
    series: zoneBars(sumOk, sumFailed),
  }
  const timelineOption: ChartOption = {
    ...baseOption(monthLabels),
    grid: { left: 8, right: 8, top: 36, bottom: 4, containLabel: true },
    legend: { top: 0, left: 0, itemWidth: 12, itemHeight: 8, textStyle: { color: CHART.ink2, fontSize: 11 }, data: ['Riuscite', 'Fallite'] },
    ...pctAxis,
    tooltip: { ...(baseOption(monthLabels).tooltip as object), formatter: zoneTip(timeline.ok, timeline.failed, 'Mese: ') },
    series: [
      {
        ...zoneBars(timeline.ok, timeline.failed)[0],
        markLine: {
          silent: true, symbol: 'none',
          lineStyle: { color: CHART.ink2, type: 'dashed', width: 1 },
          label: { color: CHART.ink, fontSize: 10, formatter: (p: { data: { label?: string } }) => p.data.label ?? '' , position: 'insideEndTop' },
          data: maxMarks.map((m) => ({ xAxis: m.xAxis, label: m.label })),
        },
      },
      zoneBars(timeline.ok, timeline.failed)[1],
    ],
  }
  const zoneTotal = zoneLifts.length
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
          const m = realMaxes[Math.min(p.dataIndex, realMaxes.length - 1)]!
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
        // il massimale resta valido fino al successivo: linea a gradini fino a oggi
        name: 'Massimale', type: 'line', step: 'end',
        data: [...realMaxes.map((m) => [m.date, m.kg]), ...(realMaxes.length ? [[localDate(today.toISOString()), realMaxes[realMaxes.length - 1]!.kg]] : [])],
        symbol: 'diamond', symbolSize: (_: unknown, p: { dataIndex: number }) => (p.dataIndex < realMaxes.length ? 12 : 0),
        lineStyle: { color: CHART.series2, width: 1.5 },
        itemStyle: { color: CHART.series2, borderColor: '#000000', borderWidth: 1 },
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
        {options.map((o) => (
          <Chip key={o.id} selected={top === o.id} onClick={() => { setChosen(o.id); setVariant(null) }} className="shrink-0">{o.label}</Chip>
        ))}
      </div>
      {family && variants.length > 0 && (
        <div className="-mx-1 mt-1 flex gap-2 overflow-x-auto px-1 pb-1" role="group" aria-label="Variante">
          <Chip selected={selection === family.id} onClick={() => setVariant(null)} className="min-h-8 shrink-0 text-xs">Tutte</Chip>
          {variants.map((v) => (
            <Chip key={v} selected={selection === v} onClick={() => setVariant(v)} className="min-h-8 shrink-0 text-xs">{v === family.parent ? 'non specificata' : exMap.get(v)?.name ?? v}</Chip>
          ))}
        </div>
      )}

      <SectionTitle>Alzate per fascia di carico</SectionTitle>
      <Card className="space-y-3">
        <div className="flex flex-wrap gap-1" role="group" aria-label="Periodo">
          {PERIODS.map((p) => <Chip key={p.id} selected={period === p.id} onClick={() => setPeriod(p.id)} className="min-h-8 px-2 text-xs">{p.label}</Chip>)}
        </div>
        <div className="flex flex-wrap gap-1" role="group" aria-label="Mostra">
          <Chip selected={asPct} onClick={() => setZoneView('pct')} className="min-h-8 px-2 text-xs">% sui tentativi</Chip>
          <Chip selected={!asPct} onClick={() => setZoneView('count')} className="min-h-8 px-2 text-xs">Numero di alzate</Chip>
        </div>
        {zoneTotal > 0 ? (
          <>
            <h3 className="text-sm font-medium">{selName} · % del massimale di {exMap.get(baseId ?? '')?.name ?? '—'} valido in quel giorno</h3>
            {asPct && <p className="text-xs text-zinc-400">Parte viola = riuscite su 100% dei tentativi; il numero sopra è quanti tentativi.</p>}
            <EChart option={zonesOption} label={`Alzate riuscite e fallite per fascia di intensità${asPct ? ' in percentuale sui tentativi' : ''}, ${selName}`} height={200} />
            <DataTable
              headers={['Fascia', 'Riuscite', 'Fallite', '% riuscita']}
              rows={summary.map((z) => [z.zone.label, String(z.ok), String(z.failed), z.ok + z.failed ? `${Math.round((z.ok / (z.ok + z.failed)) * 100)}%` : '—'])}
            />
            <div>
              <Label>Nel tempo, fascia</Label>
              <div className="flex flex-wrap gap-1">
                {ZONES.map((z) => <Chip key={z.id} selected={zoneId === z.id} onClick={() => setZoneId(z.id)} className="min-h-8 px-2 text-xs">{z.label}</Chip>)}
              </div>
            </div>
            <h3 className="text-sm font-medium">{zone.label} per mese{maxMarks.length ? ' · linee tratteggiate = nuovo massimale' : ''}</h3>
            <EChart option={timelineOption} label={`Alzate al ${zone.label} per mese, ${selName}, con i cambi di massimale`} height={200} />
            <DataTable
              headers={['Mese', 'Riuscite', 'Fallite', '% riuscita', 'Massimale']}
              rows={months.map((m, i) => [m.label, String(timeline.ok[i]), String(timeline.failed[i]), timeline.ok[i]! + timeline.failed[i]! ? `${Math.round((timeline.ok[i]! / (timeline.ok[i]! + timeline.failed[i]!)) * 100)}%` : '—', maxMarks.find((x) => x.xAxis === m.label)?.label.replace('max ', '') ?? ''])}
            />
          </>
        ) : (
          <Empty>Nessuna alzata col bilanciere di {selName} nel periodo, oppure manca il massimale per calcolare la %.</Empty>
        )}
        {noMax > 0 && <p className="text-xs text-zinc-400">{noMax} alzate (di tutti gli esercizi) non sono conteggiate perché manca il massimale.</p>}
      </Card>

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
          <Chip selected={!volumeAll} onClick={() => setVolumeAll(false)} className="text-xs">{selName}</Chip>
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
