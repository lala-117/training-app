/**
 * Conversione % ↔ kg rispetto al massimale attuale.
 *
 *   kg = massimale × % / 100   (arrotondato al passo dei dischi, default 0,5 kg)
 *   %  = kg / massimale × 100
 *
 * L'utente inserisce uno dei due valori e l'app calcola l'altro.
 */

export const DEFAULT_ROUNDING_KG = 0.5

/** Arrotonda al multiplo di `step` più vicino (es. 0,5 kg o 1 kg). */
export function roundToStep(value: number, step = DEFAULT_ROUNDING_KG): number {
  if (!(step > 0)) return value
  const rounded = Math.round(value / step) * step
  return Number(rounded.toFixed(4)) // elimina gli errori di virgola mobile (es. 72.50000001)
}

export function kgFromPercent(
  percent: number,
  maxKg: number,
  step = DEFAULT_ROUNDING_KG,
): number | null {
  if (!(maxKg > 0) || !(percent >= 0) || !Number.isFinite(percent)) return null
  return roundToStep((maxKg * percent) / 100, step)
}

/** % del massimale, con una cifra decimale. */
export function percentFromKg(kg: number, maxKg: number): number | null {
  if (!(maxKg > 0) || !(kg >= 0) || !Number.isFinite(kg)) return null
  return Math.round((kg / maxKg) * 1000) / 10
}
