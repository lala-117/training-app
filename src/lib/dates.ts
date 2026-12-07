/** Utilità per le date. Le date di calendario sono stringhe "yyyy-mm-dd" in ora locale. */

const pad = (n: number) => String(n).padStart(2, '0')

/** Data locale "yyyy-mm-dd" di un istante. */
export function localDate(d: Date | string = new Date()): string {
  const date = typeof d === 'string' ? new Date(d) : d
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

/** Ora locale "HH:MM" di un istante. */
export function localTime(d: Date | string): string {
  const date = typeof d === 'string' ? new Date(d) : d
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`
}

/** Istante ISO da data locale e ora locale (default 12:00 se l'ora manca). */
export function isoFromLocal(date: string, time = '12:00'): string {
  const [y, m, d] = date.split('-').map(Number)
  const [h, min] = time.split(':').map(Number)
  return new Date(y!, (m ?? 1) - 1, d ?? 1, h ?? 12, min ?? 0).toISOString()
}

/** Data approssimativa valida: "2025", "2025-03" o "2025-03-14". */
export function isApproxDate(s: string): boolean {
  const m = /^(\d{4})(?:-(\d{2})(?:-(\d{2}))?)?$/.exec(s)
  if (!m) return false
  const month = m[2] ? Number(m[2]) : 1
  const day = m[3] ? Number(m[3]) : 1
  if (month < 1 || month > 12) return false
  const dt = new Date(Date.UTC(Number(m[1]), month - 1, day))
  return dt.getUTCMonth() === month - 1 && dt.getUTCDate() === day
}

/** Data approssimativa → data completa per ordinare e confrontare (inizio del periodo). */
export function approxToDate(s: string): string {
  if (/^\d{4}$/.test(s)) return `${s}-01-01`
  if (/^\d{4}-\d{2}$/.test(s)) return `${s}-01`
  return s
}

const MONTHS = ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic']

/** Formattazione italiana breve: "14 mar 2025", "mar 2025", "2025". */
export function formatApproxDate(s: string): string {
  const [y, m, d] = s.split('-')
  if (!m) return y!
  const month = MONTHS[Number(m) - 1] ?? m
  return d ? `${Number(d)} ${month} ${y}` : `${month} ${y}`
}

/** Numero da testo, accettando la virgola decimale. Null se non valido. */
export function parseDecimal(s: string): number | null {
  const t = s.trim().replace(',', '.')
  if (t === '') return null
  const n = Number(t)
  return Number.isFinite(n) ? n : null
}

/** "m:ss" o "h:mm:ss" o secondi → secondi. Null se non valido. */
export function parseDuration(s: string | number): number | null {
  if (typeof s === 'number') return Number.isFinite(s) && s >= 0 ? s : null
  const parts = s.trim().split(':')
  if (parts.length > 3 || parts.some((p) => !/^\d+$/.test(p))) return null
  return parts.map(Number).reduce((acc, p) => acc * 60 + p, 0)
}

export function formatDuration(sec: number): string {
  const h = Math.floor(sec / 3600)
  const m = Math.floor((sec % 3600) / 60)
  const s = Math.round(sec % 60)
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`
}

export function formatKg(kg: number): string {
  return `${Number.isInteger(kg) ? kg : kg.toFixed(1).replace('.', ',')} kg`
}
