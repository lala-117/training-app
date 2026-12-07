/** Id casuale (UUID v4) per i record creati nell'app. */
export function newId(): string {
  return crypto.randomUUID()
}

/**
 * Id deterministico da un contenuto: SHA-256 → formato UUID.
 * Usato dall'import: lo stesso elemento importato due volte riceve lo stesso id,
 * così il reimport non crea duplicati.
 */
export async function contentId(namespace: string, content: unknown): Promise<string> {
  const bytes = new TextEncoder().encode(`${namespace}:${canonicalJson(content)}`)
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))
  const hex = Array.from(hash.slice(0, 16), (b) => b.toString(16).padStart(2, '0')).join('')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`
}

/** JSON con le chiavi ordinate, per hash stabili. */
export function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(',')}]`
  if (value && typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : 1))
    return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonicalJson(v)}`).join(',')}}`
  }
  return JSON.stringify(value)
}
