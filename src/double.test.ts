import { expect, test } from 'vitest'
import { Chess, type Move } from 'chess.js'
import { flawed, habits, opening, slips } from './double'
import { frames, short, victims } from './Film'
import { explain } from './coach'
import type { Line } from './levels'

test('une faute corrigée s’efface, partie après partie', () => {
  const j = { 100: { c: { fork: 6 } } }, one = habits(j, [100, 100], 100).fork!, later = habits(j, [100, 100, 105, 110, 114, 114], 114).fork!
  expect(one).toBeCloseTo(1.5); expect(later).toBeLessThan(one / 2)
  expect(habits({ 100: { c: { unclear: 9 } } }, [100], 100)).toEqual({})
  expect(habits({ 120: { c: { fork: 3 } } }, [120], 100)).toEqual({})
})
test('il joue mes ouvertures, avec ma couleur', () => {
  const games = [{ sans: ['e4', 'c5', 'Nf3', 'd6'], me: 'b' as const, day: 1 }, { sans: ['d4', 'd5', 'c4'], me: 'w' as const, day: 1 }]
  expect(opening({ games }, ['e4'])).toBe('c5'); expect(opening({ games }, [])).toBe('d4')
  expect(opening({ games }, ['Nf3', 'c5', 'e4'])).toBe('d6'); expect(opening({ games }, ['c4'])).toBeUndefined()
})
test('il se trompe à peu près aussi souvent que moi', () => {
  expect(slips({ rate: 6 }, 2, () => 0)).toBe(false); expect(slips({ rate: 3 }, 20, () => 0.09)).toBe(true); expect(slips({ rate: 3 }, 20, () => 0.11)).toBe(false)
})
const FEN = '4k3/8/8/3p4/8/8/4Q3/4K3 w - - 0 1'
const L = (pv: string[], cp: number): Line => ({ move: pv[0], pv, score: { cp }, depth: 8 })
test('sa faute est celle demandée, jamais une autre', () => {
  const lines = [L(['e2b5', 'e8f8'], 900), L(['e2e4', 'd5e4'], -100), L(['e2f1', 'e8f8'], 880)]
  expect(flawed(FEN, lines, [['unsafe', 1]], () => 0)).toBe('e2e4'); expect(flawed(FEN, lines, [['fork', 1]], () => 0)).toBeUndefined()
})
test('la scène : ma pièce est montrée, elle est prise, puis on revient au départ', () => {
  const m = new Chess(FEN).move('Qe4+') as Move, x = explain(m, [L(['e2b5', 'e8f8'], 900)], [L(['d5e4', 'e1e2'], 100)], { cat: 'blunder', loss: .5, before: 1, after: .5, score: { cp: -100 } })
  expect(victims(x, 'w')).toEqual(['e4']); expect(short(x, 'w')).toBe('Ta dame en e4 était attaquée, sans défense.')
  const f = frames(m, x); expect(f.at(-1)!.fen).toBe(FEN); expect(f[1].alive!.prey).toEqual(['e4']); expect(f[2].last!.san).toBe('dxe4')
})
