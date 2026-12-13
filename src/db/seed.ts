import type { ExerciseCategory, MeasureUnit } from './types'

/**
 * Catalogo predefinito. Nomi SEMPRE in inglese ("snatch", "clean & jerk"…).
 * Gli id sono fissi (slug), così restano stabili tra dispositivi, export e import.
 * `olympic: true` = snatch, clean, jerk e varianti: usano la scala "kg in più"
 * e la curva di probabilità di riuscita (le tirate e gli squat no).
 */
interface SeedExercise {
  name: string
  category: ExerciseCategory
  olympic?: boolean
  units?: MeasureUnit[]
  aliases?: string[] // nomi alternativi riconosciuti dall'import (anche italiani)
}

export const SEED_EXERCISES: SeedExercise[] = [
  // Olimpiche — snatch
  // "snatch" e "clean" senza altro = ricezione libera (squat o power, come viene)
  { name: 'snatch', category: 'olympic', olympic: true, aliases: ['strappo'] },
  { name: 'squat snatch', category: 'olympic', olympic: true, aliases: ['ss', 'sq snatch', 'full snatch', 'strappo completo'] },
  { name: 'power snatch', category: 'olympic', olympic: true, aliases: ['strappo di potenza', 'strappo potenza'] },
  { name: 'hang snatch', category: 'olympic', olympic: true, aliases: ['strappo dalla sospensione', 'strappo da sospensione'] },
  { name: 'hang power snatch', category: 'olympic', olympic: true },
  { name: 'block snatch', category: 'olympic', olympic: true, aliases: ['strappo dai blocchi'] },
  { name: 'muscle snatch', category: 'olympic', olympic: true },
  { name: 'snatch balance', category: 'olympic', olympic: true },
  { name: 'snatch pull', category: 'pull', aliases: ['tirata di strappo', 'tirata strappo'] },
  { name: 'snatch high pull', category: 'pull' },
  { name: 'snatch deadlift', category: 'pull', aliases: ['stacco di strappo'] },
  { name: 'overhead squat', category: 'squat', aliases: ['ohs', 'squat overhead'] },
  // Olimpiche — clean & jerk
  { name: 'clean', category: 'olympic', olympic: true, aliases: ['girata'] },
  { name: 'squat clean', category: 'olympic', olympic: true, aliases: ['sc', 'sq clean', 'full clean', 'girata completa'] },
  { name: 'power clean', category: 'olympic', olympic: true, aliases: ['girata di potenza', 'girata potenza'] },
  { name: 'hang clean', category: 'olympic', olympic: true, aliases: ['girata dalla sospensione'] },
  { name: 'hang power clean', category: 'olympic', olympic: true },
  { name: 'block clean', category: 'olympic', olympic: true },
  { name: 'clean & jerk', category: 'olympic', olympic: true, aliases: ['clean and jerk', 'c&j', 'cj', 'slancio', 'girata e slancio'] },
  { name: 'jerk', category: 'olympic', olympic: true, aliases: ['spinta'] },
  { name: 'split jerk', category: 'olympic', olympic: true, aliases: ['spinta in sforbiciata'] },
  { name: 'power jerk', category: 'olympic', olympic: true },
  { name: 'push jerk', category: 'olympic', olympic: true },
  { name: 'squat jerk', category: 'olympic', olympic: true },
  { name: 'clean pull', category: 'pull', aliases: ['tirata di girata', 'tirata girata'] },
  { name: 'clean high pull', category: 'pull' },
  { name: 'clean deadlift', category: 'pull', aliases: ['stacco di girata'] },
  // Squat
  { name: 'back squat', category: 'squat', aliases: ['squat', 'squat dietro', 'back squat'] },
  { name: 'front squat', category: 'squat', aliases: ['squat frontale', 'squat davanti'] },
  { name: 'pause squat', category: 'squat' },
  { name: 'box squat', category: 'squat' },
  { name: 'split squat', category: 'squat', aliases: ['bulgarian split squat'] },
  // Press
  { name: 'strict press', category: 'press', aliases: ['shoulder press', 'military press', 'lento avanti', 'press'] },
  { name: 'push press', category: 'press', aliases: ['spinta con slancio'] },
  { name: 'bench press', category: 'press', aliases: ['panca piana', 'panca'] },
  { name: 'behind the neck press', category: 'press' },
  // Hinge
  { name: 'deadlift', category: 'hinge', aliases: ['stacco', 'stacco da terra'] },
  { name: 'romanian deadlift', category: 'hinge', aliases: ['rdl', 'stacco rumeno'] },
  { name: 'good morning', category: 'hinge' },
  { name: 'hip thrust', category: 'hinge' },
  // Accessori
  { name: 'barbell row', category: 'accessory', aliases: ['rematore'] },
  { name: 'lunge', category: 'accessory', aliases: ['affondi'] },
  // Ginnastica
  { name: 'pull-up', category: 'gymnastics', units: ['reps'], aliases: ['trazioni', 'pull up', 'pullup', 'kipping pull-up'] },
  { name: 'strict pull-up', category: 'gymnastics', units: ['reps'], aliases: ['trazioni strette', 'strict pull up'] },
  { name: 'chest-to-bar', category: 'gymnastics', units: ['reps'], aliases: ['c2b', 'chest to bar'] },
  { name: 'bar muscle-up', category: 'gymnastics', units: ['reps'], aliases: ['bmu', 'bar muscle up'] },
  { name: 'ring muscle-up', category: 'gymnastics', units: ['reps'], aliases: ['rmu', 'muscle-up', 'muscle up', 'ring muscle up'] },
  { name: 'toes-to-bar', category: 'gymnastics', units: ['reps'], aliases: ['t2b', 'ttb', 'toes to bar'] },
  { name: 'knee raise', category: 'gymnastics', units: ['reps'] },
  { name: 'ring row', category: 'gymnastics', units: ['reps'] },
  { name: 'ring dip', category: 'gymnastics', units: ['reps'] },
  { name: 'push-up', category: 'gymnastics', units: ['reps'], aliases: ['piegamenti', 'push up', 'flessioni'] },
  { name: 'handstand push-up', category: 'gymnastics', units: ['reps'], aliases: ['hspu', 'handstand push up'] },
  { name: 'handstand walk', category: 'gymnastics', units: ['m'], aliases: ['hs walk'] },
  { name: 'wall walk', category: 'gymnastics', units: ['reps'] },
  { name: 'pistol squat', category: 'gymnastics', units: ['reps'], aliases: ['pistol'] },
  { name: 'rope climb', category: 'gymnastics', units: ['reps'], aliases: ['salita alla fune'] },
  { name: 'air squat', category: 'gymnastics', units: ['reps'] },
  { name: 'sit-up', category: 'gymnastics', units: ['reps'], aliases: ['sit up', 'abmat sit-up'] },
  { name: 'burpee', category: 'gymnastics', units: ['reps'], aliases: ['burpees'] },
  { name: 'box jump', category: 'gymnastics', units: ['reps'] },
  // CrossFit con attrezzi
  { name: 'thruster', category: 'squat', units: ['kg', 'reps'], aliases: ['thrusters'] },
  { name: 'wall ball', category: 'squat', units: ['kg', 'reps'], aliases: ['wall balls', 'wallball'] },
  { name: 'kettlebell swing', category: 'hinge', units: ['kg', 'reps'], aliases: ['kb swing', 'kbs'] },
  { name: 'dumbbell snatch', category: 'accessory', units: ['kg', 'reps'], aliases: ['db snatch'] },
  // Monostrutturali
  { name: 'double under', category: 'monostructural', units: ['reps'], aliases: ['du', 'double unders', 'doppi salti'] },
  { name: 'single under', category: 'monostructural', units: ['reps'], aliases: ['salti con la corda'] },
  { name: 'row', category: 'monostructural', units: ['m', 'cal'], aliases: ['rowing', 'vogatore', 'remoergometro'] },
  { name: 'run', category: 'monostructural', units: ['m'], aliases: ['corsa', 'running'] },
  { name: 'bike erg', category: 'monostructural', units: ['m', 'cal'], aliases: ['bike', 'echo bike', 'assault bike', 'air bike'] },
  { name: 'ski erg', category: 'monostructural', units: ['m', 'cal'], aliases: ['ski'] },
]

/**
 * Se un esercizio non ha un massimale proprio, la % si calcola sul massimale
 * di questo esercizio "genitore" (es. squat snatch → snatch).
 */
export const MAX_FALLBACK: Record<string, string> = {
  'squat-snatch': 'snatch',
  'squat-clean': 'clean',
}

/**
 * Famiglie di alzate olimpiche: varianti separate (power, squat, hang, block…) che si possono
 * anche guardare insieme ("Snatch (tutti)"). Nelle statistiche per fasce la % di ogni variante
 * si calcola sul massimale del "genitore" (snatch / clean / jerk), come nei programmi di pesistica.
 */
export interface LiftFamily { id: string; name: string; parent: string; members: string[] }

export const LIFT_FAMILIES: readonly LiftFamily[] = [
  { id: 'family:snatch', name: 'Snatch (tutti)', parent: 'snatch', members: ['snatch', 'squat-snatch', 'power-snatch', 'hang-snatch', 'hang-power-snatch', 'block-snatch'] },
  { id: 'family:clean', name: 'Clean (tutti)', parent: 'clean', members: ['clean', 'squat-clean', 'power-clean', 'hang-clean', 'hang-power-clean', 'block-clean'] },
  { id: 'family:jerk', name: 'Jerk (tutti)', parent: 'jerk', members: ['jerk', 'split-jerk', 'power-jerk', 'push-jerk', 'squat-jerk'] },
]

/** Esercizi compresi in una scelta: la famiglia intera oppure il solo esercizio. */
export function membersOf(id: string): string[] {
  const fam = LIFT_FAMILIES.find((f) => f.id === id)
  if (fam) return fam.members
  const plain = Object.entries(PLAIN_AS_VARIANT).find(([, v]) => v === id)?.[0]
  return plain ? [id, plain] : [id]
}

/** Nelle statistiche lo snatch / clean "semplice" conta come squat snatch / squat clean. */
export const PLAIN_AS_VARIANT: Readonly<Record<string, string>> = { snatch: 'squat-snatch', clean: 'squat-clean' }

/** Esercizio sul cui massimale si calcola la % per le statistiche (genitore della famiglia, altrimenti sé stesso). */
export function percentBaseOf(exerciseId: string): string {
  return LIFT_FAMILIES.find((f) => f.members.includes(exerciseId))?.parent ?? exerciseId
}

/** Slug stabile dal nome: "clean & jerk" → "clean-and-jerk". */
export function exerciseSlug(name: string): string {
  return name
    .toLowerCase()
    .replace(/&/g, ' and ')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

/** Chiave per confrontare nomi: minuscole, spazi e trattini uniformati. */
export function nameKey(name: string): string {
  return name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/\band\b/g, '&')
    .replace(/[-_]+/g, ' ')
    .replace(/\s*&\s*/g, ' & ')
    .replace(/\s+/g, ' ')
    .trim()
}

/** Linee di skill predefinite (sezione 5 della specifica), modificabili dall'utente. */
export const SEED_SKILL_TRACKS: { name: string; steps: string[] }[] = [
  {
    name: 'Bar muscle-up',
    steps: ['hollow/arch hold', 'kipping swing', 'pull-up con elastico', 'strict pull-up', 'kipping pull-up',
      'butterfly', 'chest-to-bar', 'hip-to-bar e transizioni', 'bar muscle-up'],
  },
  { name: 'Ring muscle-up', steps: ['ring row', 'false grip', 'ring dip', 'transizione bassa', 'ring muscle-up'] },
  { name: 'Toes-to-bar', steps: ['knee raise', 'kipping knee raise', 'toes-to-bar'] },
  { name: 'Handstand', steps: ['wall hold', 'wall walk', 'pike/abmat HSPU', 'HSPU', 'handstand walk'] },
  { name: 'Double under', steps: ['single', 'power single', 'DU singoli', 'DU unbroken'] },
  { name: 'Altre', steps: ['pistol squat', 'rope climb', 'legless rope climb'] },
]

/** Esercizi di riferimento mostrati nei grafici (modificabili dal Profilo). */
export const DEFAULT_CHART_EXERCISES = [
  'snatch', 'squat-snatch', 'clean', 'squat-clean', 'jerk', 'clean-and-jerk', 'front-squat', 'back-squat',
  'overhead-squat', 'deadlift', 'strict-press', 'push-press', 'pull-up',
]

/** Etichette rapide predefinite per le note della seduta. */
export const DEFAULT_TAGS = ['dormito male', 'ciclo', 'spalla', 'stressata', 'in gran forma']
