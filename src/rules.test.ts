import { Chess } from 'chess.js'
import { expect, test } from 'vitest'
import { french, replay, status } from './rules'

const at = (fen: string) => status(new Chess(fen)).text
const sans = (fen: string) => new Chess(fen).moves()

test('roque des deux côtés, interdit à travers un échec', () => {
  expect(sans('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1')).toEqual(expect.arrayContaining(['O-O', 'O-O-O']))
  const m = sans('4kr2/8/8/8/8/8/8/R3K2R w KQ - 0 1')
  expect(m).toContain('O-O-O')
  expect(m).not.toContain('O-O')
})
test('prise en passant, seulement au coup suivant', () => {
  expect(replay(['e4', 'a6', 'e5', 'd5']).moves()).toContain('exd6')
  expect(replay(['e4', 'a6', 'e5', 'd5', 'a3', 'a5']).moves()).not.toContain('exd6')
})
test('promotion en quatre pièces', () => {
  expect(sans('8/P6k/8/8/8/8/8/K7 w - - 0 1').filter((m) => m.startsWith('a8=')).length).toBe(4)
})
test('mat', () => expect(status(replay(['f3', 'e5', 'g4', 'Qh4#']))).toEqual({ over: true, text: 'Échec et mat. Les Noirs ont gagné.' }))
test('pat', () => expect(at('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1')).toMatch(/^Pat/))
test('matériel insuffisant', () => expect(at('8/8/4k3/8/8/3KB3/8/8 w - - 0 1')).toMatch(/insuffisant/))
test('50 coups', () => {
  expect(at('4k3/8/8/8/8/8/8/R3K3 w - - 100 80')).toMatch(/^50 coups/)
  expect(at('4k3/8/8/8/8/8/8/R3K3 w - - 99 80')).toMatch(/^Aux/)
})
test('triple répétition', () => {
  const c = ['Nf3', 'Nf6', 'Ng1', 'Ng8']
  expect(status(replay([...c])).over).toBe(false)
  expect(status(replay([...c, ...c])).text).toMatch(/trois fois/)
})
test('notation française', () => expect(['Nf3', 'exd8=Q+', 'O-O', 'Bb5'].map(french)).toEqual(['Cf3', 'exd8=D+', 'O-O', 'Fb5']))
