import { Chess, type Move } from 'chess.js'
import { expect, test } from 'vitest'
import { motif, pins, tied } from './motif'
import { THEMES } from './puzzles'

const on = (fen: string, lan: string) => motif(new Chess(fen).move(lan) as Move)
test('les exemples de chaque thème montrent leur motif, sur les bonnes cases', () => {
  const first = (k: string) => on(THEMES[k].fen, THEMES[k].moves.split(' ')[0])
  expect(first('f')).toEqual({ name: 'Fourchette', from: 'c7', to: 'e8', then: 'a8' })
  expect(first('c')).toEqual({ name: 'Clouage', from: 'b5', to: 'c6', then: 'e8', line: true })
  expect(first('e')).toEqual({ name: 'Enfilade', from: 'a5', to: 'd5', then: 'h5', line: true })
  expect(first('d')).toEqual({ name: 'À la découverte', from: 'd1', to: 'd8' })
})
test('un coup calme ou un mat ne dessine rien', () => {
  expect(motif(new Chess().move('e4') as Move)).toBeUndefined(); expect(on(THEMES[1].fen, 'd1d8')).toBeUndefined()
})
test('une pièce clouée au roi est reconnue, de chaque camp ; une pièce libre non', () => {
  const g = new Chess('4k3/8/2n1b3/1B6/8/4R3/8/3QK3 b - - 0 1')
  expect(tied(g, 'c6')).toEqual({ name: 'Clouage', from: 'b5', to: 'c6', then: 'e8', line: true })
  expect(tied(g, 'e6')?.from).toBe('e3'); expect(tied(g, 'd1')).toBeUndefined(); expect(tied(g, 'e8')).toBeUndefined(); expect(pins(g)).toHaveLength(2)
  expect(pins(new Chess())).toEqual([])
})
