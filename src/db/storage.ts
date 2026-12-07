/**
 * Memoria persistente: chiede al browser di non cancellare i dati locali
 * quando lo spazio scarseggia. Su iOS i dati sono davvero al sicuro solo se
 * l'app è installata sulla schermata Home.
 */

export type PersistState = 'persisted' | 'denied' | 'unsupported'

export async function requestPersistentStorage(): Promise<PersistState> {
  if (typeof navigator === 'undefined' || !navigator.storage?.persist) return 'unsupported'
  try {
    if (await navigator.storage.persisted()) return 'persisted'
    return (await navigator.storage.persist()) ? 'persisted' : 'denied'
  } catch {
    return 'unsupported'
  }
}

/** True se l'app gira installata (dalla schermata Home) e non in una scheda del browser. */
export function isStandalone(): boolean {
  if (typeof window === 'undefined') return false
  const iosStandalone = (navigator as Navigator & { standalone?: boolean }).standalone === true
  return iosStandalone || window.matchMedia?.('(display-mode: standalone)').matches === true
}

export function isIos(): boolean {
  if (typeof navigator === 'undefined') return false
  return /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
}
