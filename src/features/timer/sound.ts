/**
 * Segnali sonori generati con Web Audio (nessun file esterno, compatibile con la CSP)
 * e vibrazione. Su iPhone l'audio si sblocca solo dopo un tocco: `unlockAudio()`
 * va chiamata nel gestore del pulsante Avvia.
 */
import type { Cue } from '../../domain/timer'

let ctx: AudioContext | null = null

export function unlockAudio(): void {
  try {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AC) return
    ctx ??= new AC()
    if (ctx.state === 'suspended') void ctx.resume()
  } catch {
    ctx = null
  }
}

function beep(freq: number, ms: number, delayMs = 0, volume = 0.25) {
  if (!ctx) return
  const t = ctx.currentTime + delayMs / 1000
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.type = 'square'
  osc.frequency.value = freq
  gain.gain.setValueAtTime(0, t)
  gain.gain.linearRampToValueAtTime(volume, t + 0.01)
  gain.gain.setValueAtTime(volume, t + ms / 1000 - 0.02)
  gain.gain.linearRampToValueAtTime(0, t + ms / 1000)
  osc.connect(gain).connect(ctx.destination)
  osc.start(t)
  osc.stop(t + ms / 1000 + 0.02)
}

function vibrate(pattern: number | number[]) {
  try {
    navigator.vibrate?.(pattern)
  } catch {
    /* non supportato */
  }
}

export function playCue(cue: Cue, sound: boolean): void {
  if (sound) {
    if (cue === 'tick') beep(880, 120)
    else if (cue === 'go') beep(1320, 450)
    else if (cue === 'rest') beep(520, 450)
    else { beep(1320, 250); beep(1320, 250, 350); beep(1320, 600, 700) }
  }
  if (cue === 'tick') vibrate(60)
  else if (cue === 'end') vibrate([300, 150, 300, 150, 500])
  else vibrate(300)
}
