/**
 * Settimane ISO 8601: iniziano il lunedì; la settimana 1 è quella che
 * contiene il primo giovedì dell'anno. Chiave nel formato "2026-W49".
 * Calcolo in UTC sulla data di calendario, per evitare effetti dell'ora legale.
 */

function toUtcDate(d: Date | string): Date {
  if (typeof d === 'string') {
    // "yyyy-mm-dd" è una data di calendario: non va spostata dal fuso orario.
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d)
    if (m) return new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])))
  }
  const date = typeof d === 'string' ? new Date(d) : d
  return new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()))
}

export function isoWeekKey(d: Date | string): string {
  const date = toUtcDate(d)
  const day = date.getUTCDay() || 7 // lunedì = 1 … domenica = 7
  date.setUTCDate(date.getUTCDate() + 4 - day) // giovedì della stessa settimana
  const year = date.getUTCFullYear()
  const yearStart = Date.UTC(year, 0, 1)
  const week = Math.ceil(((date.getTime() - yearStart) / 86_400_000 + 1) / 7)
  return `${year}-W${String(week).padStart(2, '0')}`
}

/** Lunedì (in UTC, ore 00:00) della settimana che contiene `d`. */
export function weekStart(d: Date | string): Date {
  const date = toUtcDate(d)
  const day = date.getUTCDay() || 7
  date.setUTCDate(date.getUTCDate() - (day - 1))
  return date
}

/** Chiavi delle `count` settimane consecutive che terminano con quella di `d` (in ordine). */
export function lastWeekKeys(d: Date | string, count: number): string[] {
  const start = weekStart(d)
  const keys: string[] = []
  for (let i = count - 1; i >= 0; i--) {
    const day = new Date(start)
    day.setUTCDate(start.getUTCDate() - 7 * i)
    keys.push(isoWeekKey(new Date(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate())))
  }
  return keys
}
