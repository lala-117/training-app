/**
 * Escape dell'HTML per i testi dell'utente (note, tag, nomi) mostrati dove la
 * libreria usa innerHTML, es. tooltip ed etichette di ECharts.
 * React fa già l'escape da solo: questa funzione serve solo fuori da React.
 */
const MAP: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
  '`': '&#96;',
}

export function escapeHtml(value: unknown): string {
  return String(value ?? '').replace(/[&<>"'`]/g, (c) => MAP[c]!)
}
