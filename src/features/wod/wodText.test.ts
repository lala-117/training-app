import { describe, expect, it } from 'vitest'
import { exerciseSlug, SEED_EXERCISES } from '../../db/seed'
import { makeLookup, parseWodText } from './wodText'

const lookup = makeLookup(SEED_EXERCISES.map((e) => ({ id: exerciseSlug(e.name), name: e.name, aliases: e.aliases ?? [] })))
const p = (t: string) => parseWodText(t, lookup).map(({ raw: _raw, ...m }) => m)

describe('WOD come sulla lavagna', () => {
  it('righe semplici: ripetizioni, calorie, metri, kg', () => {
    expect(p('10 burpee\n15 cal row\n20 wall ball 6 kg\n400m run')).toEqual([
      { name: 'burpee', exerciseId: 'burpee', reps: 10 },
      { name: 'row', exerciseId: 'row', calories: 15 },
      { name: 'wall ball', exerciseId: 'wall-ball', reps: 20, kg: 6 },
      { name: 'run', exerciseId: 'run', distanceM: 400 },
    ])
  })
  it('schema 21-15-9, @kg, decimali, note tra parentesi', () => {
    expect(p('21-15-9 thruster @ 29')).toEqual([{ name: 'thruster', exerciseId: 'thruster', reps: 45, kg: 29, note: '21-15-9' }])
    expect(p('5 power clean 52,5kg')[0]).toMatchObject({ exerciseId: 'power-clean', reps: 5, kg: 52.5 })
    expect(p('10 box jump (60 cm)')[0]).toMatchObject({ exerciseId: 'box-jump', reps: 10, note: '60 cm' })
  })
  it('abbreviazioni, plurali, quantità in fondo, km', () => {
    expect(p('50 DU, 10 T2B, 5 HSPU, 15 KBS 16kg, 12 pull ups, 10 burpees').map((m) => m.exerciseId))
      .toEqual(['double-under', 'toes-to-bar', 'handstand-push-up', 'kettlebell-swing', 'pull-up', 'burpee'])
    expect(p('row 500 m')[0]).toMatchObject({ exerciseId: 'row', distanceM: 500 })
    expect(p('2 km run')[0]).toMatchObject({ exerciseId: 'run', distanceM: 2000 })
  })
  it('esercizio sconosciuto: resta il nome, id null; righe vuote ignorate', () => {
    expect(p('\n  \n8 devil press 15 kg\n')).toEqual([{ name: 'devil press', exerciseId: null, reps: 8, kg: 15 }])
  })
})
