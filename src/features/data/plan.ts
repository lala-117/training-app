/**
 * Dal file validato ai record da scrivere nel database (funzione pura, senza DB).
 *
 * - Esercizi per nome: si cercano tra nomi e alias del catalogo (anche italiani,
 *   es. "strappo" → "snatch"); i nomi sconosciuti diventano esercizi personali.
 * - Id deterministici: chi non ha un id riceve un hash del proprio contenuto,
 *   quindi reimportare lo stesso file non crea duplicati.
 * - Serie indicate solo in %: i kg si calcolano dal massimale valido alla data
 *   della seduta (quello più recente non successivo), arrotondati a 0,5 kg.
 * - Serie ripetute ("sets": 3) diventano 3 serie distinte.
 * - Tentativi: le prime `successfulReps` ripetizioni sono riuscite, le altre fallite.
 */
import { approxToDate, isoFromLocal, parseDuration } from '../../lib/dates'
import { contentId } from '../../lib/id'
import { referenceMax, type MaxLike } from '../../domain/maxes'
import { kgFromPercent } from '../../domain/percent'
import { exerciseSlug, MAX_FALLBACK, nameKey, SEED_EXERCISES } from '../../db/seed'
import { skillStepId, skillTrackId } from '../../db/repo'
import {
  LOCAL_OWNER, type Attempt, type Base, type BodyWeight, type Complex, type Exercise, type Goal, type Max,
  type Session, type SetEntry, type SkillLog, type SkillProgress, type SkillStep, type SkillTrack,
  type Workout, type WorkoutItem, type WodResult, type WodResultItem,
} from '../../db/types'
import type { ImportFile, ImportWod, ParseError } from './format'

export interface PlanContext {
  exercises: Exercise[]
  complexes: Complex[]
  maxes: MaxLike[]
  skillTracks: SkillTrack[]
  skillSteps: SkillStep[]
  now: string // ISO, per createdAt/updatedAt
}

export interface ImportPlan {
  exercises: Exercise[]
  complexes: Complex[]
  maxes: Max[]
  bodyWeights: BodyWeight[]
  goals: Goal[]
  sessions: Session[]
  setEntries: SetEntry[]
  attempts: Attempt[]
  workouts: Workout[]
  workoutItems: WorkoutItem[]
  wodResults: WodResult[]
  wodResultItems: WodResultItem[]
  skillTracks: SkillTrack[]
  skillSteps: SkillStep[]
  skillProgress: SkillProgress[]
  skillLogs: SkillLog[]
  newExerciseNames: string[]
  errors: ParseError[]
}

export type PlanTable = Exclude<keyof ImportPlan, 'newExerciseNames' | 'errors'>
export const PLAN_TABLES: PlanTable[] = [
  'exercises', 'complexes', 'maxes', 'bodyWeights', 'goals', 'sessions', 'setEntries', 'attempts',
  'workouts', 'workoutItems', 'wodResults', 'wodResultItems', 'skillTracks', 'skillSteps', 'skillProgress', 'skillLogs',
]

/** Risolve i nomi degli esercizi; crea esercizi personali per i nomi sconosciuti. */
export class ExerciseResolver {
  private byKey = new Map<string, string>()
  readonly created: Exercise[] = []

  constructor(
    existing: Exercise[],
    private readonly definitions: NonNullable<ImportFile['exercises']>,
    private readonly now: string,
  ) {
    for (const e of existing) if (!e.deletedAt) this.byKey.set(nameKey(e.name), e.id)
    for (const s of SEED_EXERCISES) {
      const id = exerciseSlug(s.name)
      for (const a of s.aliases ?? []) if (!this.byKey.has(nameKey(a))) this.byKey.set(nameKey(a), id)
    }
  }

  resolve(name: string): string {
    const key = nameKey(name)
    const found = this.byKey.get(key)
    if (found) return found
    const def = this.definitions.find((d) => nameKey(d.name) === key)
    const ex: Exercise = {
      ...base(`x-${exerciseSlug(name)}`, this.now),
      name: name.trim().toLowerCase(),
      category: def?.category ?? 'other',
      isOlympic: def?.olympic ?? false,
      units: ['kg', 'reps'],
      global: false,
    }
    this.created.push(ex)
    this.byKey.set(key, ex.id)
    return ex.id
  }
}

function base(id: string, at: string): Base {
  return { id, ownerId: LOCAL_OWNER, createdAt: at, updatedAt: at, deletedAt: null }
}

function maxAt(maxes: MaxLike[], exerciseId: string, date: string) {
  const before = maxes.filter((m) => approxToDate(m.date) <= date)
  return referenceMax(before, exerciseId, MAX_FALLBACK) ?? referenceMax(maxes, exerciseId, MAX_FALLBACK)
}

export async function planImport(file: ImportFile, ctx: PlanContext): Promise<ImportPlan> {
  const at = ctx.now
  const plan: ImportPlan = {
    exercises: [], complexes: [], maxes: [], bodyWeights: [], goals: [], sessions: [], setEntries: [], attempts: [],
    workouts: [], workoutItems: [], wodResults: [], wodResultItems: [], skillTracks: [], skillSteps: [],
    skillProgress: [], skillLogs: [], newExerciseNames: [], errors: [],
  }
  const ex = new ExerciseResolver(ctx.exercises, file.exercises ?? [], at)

  // --- Massimali (prima delle sedute: servono per le serie in %) ---
  for (const m of file.maxes ?? []) {
    const id = m.id ?? (await contentId('max', m))
    plan.maxes.push({
      ...base(id, at), exerciseId: ex.resolve(m.exercise), kg: m.kg, reps: m.reps, date: m.date,
      confidence: m.confidence, source: m.source, ...(m.note ? { note: m.note } : {}),
    })
  }
  const allMaxes: MaxLike[] = [...ctx.maxes, ...plan.maxes]

  for (const b of file.bodyWeights ?? []) {
    plan.bodyWeights.push({ ...base(b.id ?? (await contentId('bw', b)), at), date: b.date, kg: b.kg })
  }

  for (const g of file.goals ?? []) {
    plan.goals.push({
      ...base(g.id ?? (await contentId('goal', g)), at),
      kind: g.kind, label: g.label, target: g.target, achievedAt: g.achievedAt ?? null,
      ...(g.exercise ? { exerciseId: ex.resolve(g.exercise) } : {}),
      ...(g.deadline ? { deadline: g.deadline } : {}),
    })
  }

  // --- Complessi: riusa quelli esistenti con gli stessi componenti ---
  const complexBySignature = new Map<string, Complex>()
  const signature = (c: { components: { exerciseId: string; reps: number }[]; referenceExerciseId: string }) =>
    `${c.components.map((p) => `${p.reps}x${p.exerciseId}`).join('+')}@${c.referenceExerciseId}`
  for (const c of ctx.complexes) if (!c.deletedAt) complexBySignature.set(signature(c), c)

  async function resolveComplex(parts: { exercise: string; reps: number }[], reference?: string): Promise<Complex> {
    const components = parts.map((p) => ({ exerciseId: ex.resolve(p.exercise), reps: p.reps }))
    const olympic = components.find((c) => ctx.exercises.find((e) => e.id === c.exerciseId)?.isOlympic)
    const referenceExerciseId = reference ? ex.resolve(reference) : (olympic ?? components[0]!).exerciseId
    const sig = signature({ components, referenceExerciseId })
    const existing = complexBySignature.get(sig)
    if (existing) return existing
    const names = parts.map((p) => `${p.reps} ${p.exercise.trim().toLowerCase()}`).join(' + ')
    const c: Complex = { ...base(await contentId('complex', sig), at), name: names, components, referenceExerciseId }
    complexBySignature.set(sig, c)
    plan.complexes.push(c)
    return c
  }

  // --- Workout (riusati se identici, es. lo stesso benchmark) ---
  const workoutIds = new Set<string>()
  async function addWorkout(w: ImportWod, type: Session['type']): Promise<{ id: string; itemIds: string[] }> {
    const def = { ...w, score: undefined, rx: undefined, movements: w.movements.map((m) => ({ ...m, scaling: undefined })) }
    const id = await contentId('workout', def)
    const itemIds = w.movements.map((_, i) => `${id.slice(0, 24)}${String(i).padStart(12, '0')}`)
    if (!workoutIds.has(id)) {
      workoutIds.add(id)
      plan.workouts.push({
        ...base(id, at), authorId: LOCAL_OWNER, type, title: w.title, isBenchmark: Boolean(w.benchmark),
        ...(w.benchmark ? { benchmarkName: w.benchmark } : {}),
        ...(w.description ? { description: w.description } : {}),
        ...(w.format ? { format: w.format } : {}),
        ...(w.timeCapMin !== undefined ? { timeCapSec: Math.round(w.timeCapMin * 60) } : {}),
        ...(w.durationMin !== undefined ? { durationSec: Math.round(w.durationMin * 60) } : {}),
        ...(w.rounds !== undefined ? { rounds: w.rounds } : {}),
        ...(w.intervalSec !== undefined ? { intervalSec: w.intervalSec } : {}),
      })
      w.movements.forEach((m, i) => {
        plan.workoutItems.push({
          ...base(itemIds[i]!, at), workoutId: id, order: i, exerciseId: ex.resolve(m.exercise),
          ...(m.reps !== undefined ? { reps: m.reps } : {}),
          ...(m.kg !== undefined ? { kg: m.kg } : {}),
          ...(m.distanceM !== undefined ? { distanceM: m.distanceM } : {}),
          ...(m.calories !== undefined ? { calories: m.calories } : {}),
          ...(m.note ? { note: m.note } : {}),
        })
      })
    }
    return { id, itemIds }
  }

  // --- Sedute ---
  for (const [si, s] of (file.sessions ?? []).entries()) {
    const sessionId = s.id ?? (await contentId('session', s))
    const type = s.type ?? (s.wod ? 'crossfit' : s.lifts?.length ? 'weightlifting' : 'other')
    const startedAt = isoFromLocal(s.date, s.start ?? '12:00')
    const endedAt = new Date(new Date(startedAt).getTime() + (s.durationMin ?? 0) * 60_000).toISOString()
    const session: Session = {
      ...base(sessionId, at), workoutId: null, type, startedAt, endedAt,
      sessionRpe: s.sessionRpe ?? null, notes: s.notes ?? '', tags: s.tags ?? [],
      ...(s.durationMin === undefined ? { durationUnknown: true } : {}),
      ...(s.didWod || s.wod || s.wodNote ? { didWod: true } : {}),
      ...(s.wodNote?.trim() ? { wodNote: s.wodNote.trim() } : {}),
    }

    let order = 0
    for (const [li, lift] of (s.lifts ?? []).entries()) {
      let exerciseId: string | undefined
      let complexId: string | undefined
      let refId: string
      if (lift.complex) {
        const c = await resolveComplex(lift.complex, lift.reference)
        complexId = c.id
        refId = c.referenceExerciseId
      } else {
        exerciseId = ex.resolve(lift.exercise!)
        refId = exerciseId
      }
      for (const [sj, set] of lift.sets.entries()) {
        let setKg = set.kg
        if (setKg === undefined) {
          const max = maxAt(allMaxes, refId, s.date)
          const computed = max ? kgFromPercent(set.percent!, max.kg) : null
          if (computed === null) {
            plan.errors.push({
              path: `sessions[${si}].lifts[${li}].sets[${sj}]`,
              message: 'serie in % ma manca un massimale per calcolare i kg',
            })
            continue
          }
          setKg = computed
        }
        const repeat = set.sets ?? 1
        for (let r = 0; r < repeat; r++) {
          const setId = await contentId('set', { sessionId, li, sj, r })
          plan.setEntries.push({
            ...base(setId, at), sessionId, order: order++, kg: setKg, reps: set.reps,
            ...(exerciseId ? { exerciseId } : {}),
            ...(complexId ? { complexId } : {}),
            ...(set.percent !== undefined ? { percentInput: set.percent } : {}),
            ...(set.implement && set.implement !== 'barbell' ? { implement: set.implement, implementCount: set.implementCount ?? 1 } : {}),
            ...(set.rpe !== undefined ? { rpe: set.rpe } : {}),
            ...(set.kgMore !== undefined ? { kgMore: set.kgMore } : {}),
            ...(set.restSec !== undefined ? { restSec: set.restSec } : {}),
            ...(set.peakVelocity !== undefined ? { peakVelocity: set.peakVelocity, velocitySource: 'import' as const } : {}),
          })
          const ok = set.successfulReps ?? set.reps
          for (let k = 0; k < set.reps; k++) {
            plan.attempts.push({ ...base(`${setId.slice(0, 24)}${String(k).padStart(12, '0')}`, at), setId, index: k, success: k < ok })
          }
        }
      }
    }

    if (s.wod) {
      const w = await addWorkout(s.wod, type)
      session.workoutId = w.id
      const resultId = await contentId('wodresult', sessionId)
      const sc = s.wod.score
      const time = sc?.time !== undefined ? parseDuration(sc.time) : null
      plan.wodResults.push({
        ...base(resultId, at), sessionId, workoutId: w.id, scoreType: sc?.type ?? 'time', rx: s.wod.rx,
        ...(time !== null ? { timeSec: time } : {}),
        ...(sc?.rounds !== undefined ? { rounds: sc.rounds } : {}),
        ...(sc?.reps !== undefined ? { reps: sc.reps } : {}),
        ...(sc?.kg !== undefined ? { kg: sc.kg } : {}),
        ...(sc?.value !== undefined ? { value: sc.value } : {}),
        ...(sc?.cappedOut !== undefined ? { cappedOut: sc.cappedOut } : {}),
      })
      s.wod.movements.forEach((m, i) => {
        if (!m.scaling) return
        const sc2 = m.scaling
        plan.wodResultItems.push({
          ...base(`${resultId.slice(0, 24)}${String(i).padStart(12, '0')}`, at),
          wodResultId: resultId, workoutItemId: w.itemIds[i]!, rx: sc2.rx ?? s.wod!.rx,
          ...(sc2.kg !== undefined ? { kg: sc2.kg } : {}),
          ...(sc2.band ? { band: sc2.band } : {}),
          ...(sc2.bandThicknessMm !== undefined ? { bandThicknessMm: sc2.bandThicknessMm } : {}),
          ...(sc2.variant ? { variantExerciseId: ex.resolve(sc2.variant) } : {}),
        })
      })
    }
    plan.sessions.push(session)
  }

  // --- Skill ---
  const tracks = new Map(ctx.skillTracks.filter((t) => !t.deletedAt).map((t) => [nameKey(t.name), t]))
  const steps = [...ctx.skillSteps.filter((s) => !s.deletedAt)]
  function resolveStep(trackName: string, stepName: string): string {
    let track = tracks.get(nameKey(trackName))
    if (!track) {
      track = { ...base(skillTrackId(trackName), at), name: trackName.trim(), global: false }
      tracks.set(nameKey(trackName), track)
      plan.skillTracks.push(track)
    }
    const inTrack = steps.filter((s) => s.trackId === track!.id)
    const found = inTrack.find((s) => nameKey(s.name) === nameKey(stepName))
    if (found) return found.id
    const step: SkillStep = {
      ...base(skillStepId(track.name, stepName), at), trackId: track.id,
      order: Math.max(-1, ...inTrack.map((s) => s.order)) + 1, name: stepName.trim(),
    }
    steps.push(step)
    plan.skillSteps.push(step)
    return step.id
  }
  for (const k of file.skills ?? []) {
    const stepId = resolveStep(k.track, k.step)
    plan.skillProgress.push({
      ...base(await contentId('skillprog', k), at), stepId, unlockedAt: k.unlockedAt, ...(k.note ? { note: k.note } : {}),
    })
  }
  for (const k of file.skillLogs ?? []) {
    const stepId = resolveStep(k.track, k.step)
    plan.skillLogs.push({
      ...base(await contentId('skilllog', k), at), stepId, date: k.date, band: k.band, ...(k.note ? { note: k.note } : {}),
    })
  }

  plan.exercises = ex.created
  plan.newExerciseNames = ex.created.map((e) => e.name)
  return plan
}
