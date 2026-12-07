/**
 * Carico interno (metodo session-RPE di Foster).
 *
 *   carico della seduta (UA) = session-RPE (0-10) × durata in minuti
 *
 * La durata è quella reale (inizio-fine seduta), non il tempo in movimento.
 *
 * Carico acuto e cronico:
 *   acuto   = somma dei carichi della settimana corrente
 *   cronico = media dei carichi settimanali delle 4 settimane PRECEDENTI
 *   rapporto = acuto / cronico
 * Scelta "disaccoppiata": la settimana corrente non entra nella media cronica,
 * così il rapporto non è gonfiato verso 1. Le settimane senza sedute contano 0.
 * Se il cronico è 0 il rapporto non è definito (null).
 */
import { isoWeekKey, lastWeekKeys } from './week'

export interface LoadSession {
  date: string
  sessionRpe: number
  durationMin: number
}

export function sessionLoad(sessionRpe: number, durationMin: number): number | null {
  if (!(sessionRpe >= 0 && sessionRpe <= 10) || !(durationMin >= 0) || !Number.isFinite(durationMin)) {
    return null
  }
  return sessionRpe * durationMin
}

/** Durata in minuti tra inizio e fine (ISO). Null se la fine precede l'inizio. */
export function durationMinutes(startedAt: string, endedAt: string): number | null {
  const ms = new Date(endedAt).getTime() - new Date(startedAt).getTime()
  if (!Number.isFinite(ms) || ms < 0) return null
  return Math.round(ms / 60_000)
}

export function weeklyLoads(sessions: readonly LoadSession[]): Map<string, number> {
  const out = new Map<string, number>()
  for (const s of sessions) {
    const load = sessionLoad(s.sessionRpe, s.durationMin)
    if (load === null) continue
    const key = isoWeekKey(s.date)
    out.set(key, (out.get(key) ?? 0) + load)
  }
  return out
}

export interface AcuteChronic {
  acute: number
  chronic: number
  ratio: number | null
}

export function acuteChronic(
  sessions: readonly LoadSession[],
  today: Date | string,
  chronicWeeks = 4,
): AcuteChronic {
  const loads = weeklyLoads(sessions)
  const keys = lastWeekKeys(today, chronicWeeks + 1)
  const currentKey = keys[keys.length - 1]!
  const acute = loads.get(currentKey) ?? 0
  const previous = keys.slice(0, -1).map((k) => loads.get(k) ?? 0)
  const chronic = previous.reduce((a, b) => a + b, 0) / chronicWeeks
  return { acute, chronic, ratio: chronic > 0 ? acute / chronic : null }
}
