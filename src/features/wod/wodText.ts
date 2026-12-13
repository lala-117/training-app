/**
 * WOD scritto "come sulla lavagna": una riga per esercizio (o più esercizi separati da virgola).
 *
 *   21-15-9 thruster 29 kg   → schema 21-15-9 (45 rip in tutto), thruster, 29 kg
 *   15 cal row               → 15 calorie, row
 *   400m run · 2 km run      → metri (km convertiti)
 *   20 wall ball @6          → 20 rip, wall ball, 6 kg
 *   row 500 m                → quantità anche in fondo
 *   10 box jump (60 cm)      → il testo tra parentesi diventa una nota
 *
 * Il nome si cerca tra gli esercizi (nome, alias e abbreviazioni comuni, singolare/plurale).
 * Se non si trova, l'esercizio verrà creato al salvataggio.
 */
import { nameKey } from '../../db/seed'

export interface ParsedMove {
  raw: string
  name: string // nome scritto (pulito)
  exerciseId: string | null // null = esercizio nuovo
  reps?: number
  distanceM?: number
  calories?: number
  kg?: number
  note?: string
}

/** Abbreviazioni tipiche delle lavagne CrossFit → nome nel catalogo. */
const ABBREVIATIONS: Record<string, string> = {
  du: 'double under', dus: 'double under', 'double unders': 'double under', su: 'single under',
  t2b: 'toes-to-bar', ttb: 'toes-to-bar', 'toes to bar': 'toes-to-bar',
  c2b: 'chest-to-bar', 'chest to bar': 'chest-to-bar',
  hspu: 'handstand push-up', 'handstand push up': 'handstand push-up', hspus: 'handstand push-up',
  kbs: 'kettlebell swing', 'kb swing': 'kettlebell swing', 'kb swings': 'kettlebell swing',
  wb: 'wall ball', wallball: 'wall ball', 'wall balls': 'wall ball', 'wall ball shots': 'wall ball',
  ohs: 'overhead squat', bmu: 'bar muscle-up', rmu: 'ring muscle-up', mu: 'ring muscle-up',
  'pull up': 'pull-up', 'pull ups': 'pull-up', pullup: 'pull-up', pullups: 'pull-up',
  'push up': 'push-up', 'push ups': 'push-up', pushup: 'push-up', pushups: 'push-up',
  'sit up': 'sit-up', 'sit ups': 'sit-up', situp: 'sit-up', 'air squats': 'air squat', squat: 'air squat',
  'box jumps': 'box jump', bj: 'box jump', burpees: 'burpee', 'ring dips': 'ring dip', dips: 'ring dip',
  'db snatch': 'dumbbell snatch', 'rope climbs': 'rope climb', rc: 'rope climb',
  rowing: 'row', 'run': 'run', corsa: 'run', bike: 'bike erg', 'assault bike': 'bike erg', ski: 'ski erg',
  thrusters: 'thruster', 'pistols': 'pistol squat', pistol: 'pistol squat', 'kettlebell swings': 'kettlebell swing',
}

export type ExerciseLookup = (name: string) => string | null

/** Costruisce la ricerca per nome da (id, nome, alias). */
export function makeLookup(entries: readonly { id: string; name: string; aliases?: readonly string[] }[]): ExerciseLookup {
  const byKey = new Map<string, string>()
  for (const e of entries) {
    if (!byKey.has(nameKey(e.name))) byKey.set(nameKey(e.name), e.id)
    for (const a of e.aliases ?? []) if (!byKey.has(nameKey(a))) byKey.set(nameKey(a), e.id)
  }
  const find = (k: string) => byKey.get(k) ?? null
  return (name) => {
    const k = nameKey(name)
    if (!k) return null
    const abbr = ABBREVIATIONS[k] ?? ABBREVIATIONS[k.replace(/-/g, ' ')]
    return find(k)
      ?? (abbr ? find(nameKey(abbr)) : null)
      ?? find(k.replace(/-/g, ' '))
      ?? find(k.replace(/ /g, '-'))
      ?? (k.endsWith('es') ? find(k.slice(0, -2)) : null)
      ?? (k.endsWith('s') ? find(k.slice(0, -1)) : null)
  }
}

const NUM = String.raw`(\d+(?:[.,]\d+)?)`
const toNum = (s: string) => Number(s.replace(',', '.'))

function parseLine(raw: string, lookup: ExerciseLookup): ParsedMove | null {
  let s = raw.trim().replace(/^[-•*·]\s*/, '')
  if (!s) return null
  const notes: string[] = []
  s = s.replace(/\(([^)]*)\)/g, (_, n: string) => { if (n.trim()) notes.push(n.trim()); return ' ' })
  const out: Omit<ParsedMove, 'name' | 'exerciseId'> = { raw: raw.trim() }

  // kg: "29 kg", "29kg", "@29", "@ 22,5"
  const kg = s.match(new RegExp(String.raw`(?:@\s*${NUM}\s*(?:kg)?|${NUM}\s*kg)\b`, 'i'))
  if (kg) {
    out.kg = toNum(kg[1] ?? kg[2]!)
    s = s.replace(kg[0], ' ')
  }

  const setQty = (n: number, unit: string | undefined) => {
    const u = unit?.toLowerCase()
    if (u === 'cal' || u === 'kcal' || u === 'calorie' || u === 'calories') out.calories = n
    else if (u === 'km') out.distanceM = n * 1000
    else if (u === 'm' || u === 'mt' || u === 'metri') out.distanceM = n
    else out.reps = n
  }

  // schema "21-15-9" (anche con spazi: "21 - 15 - 9")
  const scheme = s.match(/^\s*(\d+(?:\s*-\s*\d+)+)\b/)
  if (scheme) {
    const parts = scheme[1]!.split('-').map((p) => Number(p.trim()))
    out.reps = parts.reduce((a, b) => a + b, 0)
    notes.unshift(parts.join('-'))
    s = s.slice(scheme[0].length)
  } else {
    const lead = s.match(new RegExp(String.raw`^\s*${NUM}\s*(?:x\s+)?(cal|kcal|calorie|calories|km|metri|mt|m)?(?=\s|$)`, 'i'))
    if (lead) {
      setQty(toNum(lead[1]!), lead[2])
      s = s.slice(lead[0].length)
    } else {
      const tail = s.match(new RegExp(String.raw`\s${NUM}\s*(cal|kcal|calorie|calories|km|metri|mt|m)?\s*$`, 'i'))
      if (tail) {
        setQty(toNum(tail[1]!), tail[2])
        s = s.slice(0, tail.index)
      }
    }
  }

  const name = s.replace(/\s+/g, ' ').replace(/^[\s:,.-]+|[\s:,.-]+$/g, '').trim()
  if (!name) return null
  return { ...out, ...(notes.length ? { note: notes.join(' · ') } : {}), name, exerciseId: lookup(name) }
}

/** Divide in righe (a capo, ";" e virgole non decimali) e riconosce ogni esercizio. */
export function parseWodText(text: string, lookup: ExerciseLookup): ParsedMove[] {
  return text
    .split(/\n|;|,(?!\d)/)
    .map((l) => parseLine(l, lookup))
    .filter((m): m is ParsedMove => m !== null)
}

/** Riga leggibile per l'anteprima, es. "21-15-9 · 45 thruster · 29 kg". */
export function describeMove(m: ParsedMove, displayName: string): string {
  const qty = m.reps !== undefined ? `${m.reps} ` : m.distanceM !== undefined ? `${m.distanceM} m ` : m.calories !== undefined ? `${m.calories} cal ` : ''
  return `${qty}${displayName}${m.kg !== undefined ? ` · ${String(m.kg).replace('.', ',')} kg` : ''}${m.note ? ` (${m.note})` : ''}`
}
