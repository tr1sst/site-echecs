import { expect, test } from 'vitest'
import { left, nice, ronde, sortTours, split, when, type Game, type Top } from './direct'

const top = (name: string, tier: number, ongoing = false): Top => ({ tour: { id: name, name, tier }, round: { id: 'r', name: 'Round 1', ongoing } })
test('les tournois en cours d’abord, puis les plus grands, sans les ordinateurs', () => {
  expect(sortTours([top('Petit', 3), top('TCEC Leagues', 5, true), top('Grand', 5), top('Hastings', 3, true)]).map((x) => x.tour.name)).toEqual(['Hastings', 'Grand', 'Petit'])
})
test('les noms en français', () => {
  expect(nice('Carlsen, Magnus')).toBe('Magnus Carlsen'); expect(nice('Md Imran')).toBe('Md Imran')
  expect(ronde('Round 5')).toBe('Ronde 5'); expect(ronde('Semifinals')).toBe('Demi-finales'); expect(ronde('Finals')).toBe('Finale')
  expect(split({ id: '1', name: '54th Rilton Cup | Rilton Cup' }, '54th Rilton Cup')).toEqual({ title: '54th Rilton Cup', sub: 'Rilton Cup' })
})
test('la pendule du joueur au trait avance, l’autre attend', () => {
  const g: Game = { id: 'a', fen: '8/8/8/8/8/8/8/K1k5 b - - 0 1', players: [{ name: 'A', clock: 6000 }, { name: 'B', clock: 6000 }], status: '*', thinkTime: 10 }
  expect([left(g, 0, 0, 5000), left(g, 1, 0, 5000)]).toEqual([60000, 45000]); expect(left({ ...g, status: '1-0' }, 1, 0, 5000)).toBe(60000)
})
test('l’heure d’une ronde', () => {
  const now = new Date(2026, 11, 31, 12).getTime(), r = (startsAt: number, x = {}) => when({ id: '', name: '', startsAt, ...x }, now)
  expect(r(now, { ongoing: true })).toBe('En direct'); expect(r(now + 36e5)).toBe('Aujourd’hui à 13:00'); expect(r(now + 864e5)).toBe('Demain à 12:00'); expect(r(now - 1)).toBe('Va commencer')
})
