import { expect, test } from 'vitest'
import type { Entry } from './games'
import { together } from './merge'
import { ALL, facts } from './trophees'

const g = (sans: string[], me: 'w' | 'b', result: string, more: Partial<Entry> = {}): Entry => ({ id: '1', at: 1, names: ['a', 'b'], kind: 'Coach, 1200 Elo', review: { sans, me, names: ['a', 'b'], result }, ...more })
const fool = ['f3', 'e5', 'g4', 'Qh4#'], win = (l: Entry[]) => ALL.filter((t) => t.at(facts(l)) >= t.goal).map((t) => t.id)
test('les trophées sont mérités', () => {
  expect(win([])).toEqual([])
  expect(win([g(fool, 'w', 'Échec et mat.')])).toEqual([])
  expect(win([g(fool, 'b', 'Échec et mat.', { foe: 1200, helped: false })])).toEqual(['mat', 'eclair', 'coach1000'])
  expect(win([g(fool, 'b', 'Échec et mat.', { foe: 2200 })])).toEqual(['mat', 'eclair'])
  expect(win([g(['e4'], 'w', 'Tu as gagné par abandon.', { kind: 'En ligne, blitz 3+0', foe: 2500 })])).toEqual(['duel'])
  expect(new Set(ALL.map((t) => t.id)).size).toBe(21)
})
test('un trophée garde sa première date', () => expect(together('trophees', { mat: 9 }, { mat: 4, duel: 7 })).toEqual({ mat: 4, duel: 7 }))
