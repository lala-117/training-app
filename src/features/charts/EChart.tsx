import { BarChart, LineChart, ScatterChart } from 'echarts/charts'
import { GridComponent, LegendComponent, MarkLineComponent, TooltipComponent } from 'echarts/components'
import * as echarts from 'echarts/core'
import { CanvasRenderer } from 'echarts/renderers'
import { useEffect, useRef } from 'react'

echarts.use([BarChart, LineChart, ScatterChart, GridComponent, TooltipComponent, LegendComponent, MarkLineComponent, CanvasRenderer])

/** Colori dei grafici (palette validata per contrasto e daltonismo su sfondo scuro). */
export const CHART = {
  series1: '#8400ff', // viola (accent)
  series2: '#cf5cff', // tinta di #b700ff (accent2), validata sul nero
  ink: '#efefef',
  ink2: '#9c9c9c',
  grid: '#2e2e33',
} as const

export type ChartOption = echarts.EChartsCoreOption

/** Contenitore ECharts: crea, aggiorna, ridimensiona e distrugge il grafico. */
export function EChart({ option, height = 220, label }: { option: ChartOption; height?: number; label: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const chart = useRef<echarts.ECharts | null>(null)

  useEffect(() => {
    if (!ref.current) return
    chart.current = echarts.init(ref.current, undefined, { renderer: 'canvas' })
    const ro = new ResizeObserver(() => chart.current?.resize())
    ro.observe(ref.current)
    return () => {
      ro.disconnect()
      chart.current?.dispose()
      chart.current = null
    }
  }, [])

  useEffect(() => {
    chart.current?.setOption(option, { notMerge: true })
  }, [option])

  return <div ref={ref} role="img" aria-label={label} style={{ height }} className="w-full" />
}

/** Opzioni comuni: assi discreti, griglia leggera, tooltip senza stili inline (CSP). */
export function baseOption(categories: string[]): ChartOption {
  return {
    animation: false,
    grid: { left: 8, right: 8, top: 16, bottom: 4, containLabel: true },
    xAxis: {
      type: 'category',
      data: categories,
      axisLine: { lineStyle: { color: CHART.grid } },
      axisTick: { show: false },
      axisLabel: { color: CHART.ink2, fontSize: 11, hideOverlap: true },
    },
    yAxis: {
      type: 'value',
      splitLine: { lineStyle: { color: CHART.grid, width: 1 } },
      axisLabel: { color: CHART.ink2, fontSize: 11 },
    },
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'shadow', shadowStyle: { color: 'rgba(255,255,255,0.06)' } },
      className: 'chart-tip',
      backgroundColor: '#000000',
      borderColor: '#3f3f46',
      textStyle: { color: CHART.ink, fontSize: 12 },
      confine: true,
    },
  }
}
