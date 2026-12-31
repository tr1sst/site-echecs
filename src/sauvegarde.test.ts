import { expect, test } from 'vitest'
import { days, flames, together } from './merge'
import { best, monday, scoreOf, week } from './semaine'
import type { Entry } from './games'

test('la flamme se poursuit d’un appareil à l’autre', () => {
  const f = (day: number, n: number, best = n) => ({ day, n, best })
  expect(flames(f(10, 1), f(9, 12))).toEqual(f(10, 13)); expect(flames(f(9, 12), f(10, 1))).toEqual(f(10, 13))
  expect(flames(f(10, 3), f(10, 5))).toEqual(f(10, 5)); expect(flames(f(10, 1, 4), f(7, 9))).toEqual(f(10, 1, 9)); expect(flames(f(0, 0), f(10, 2))).toEqual(f(10, 2)); expect(flames(f(10, 1), f(0, 0))).toEqual(f(10, 1))
})
test('réunir deux appareils ne perd rien', () => {
  expect(together('joueur', { elo: 900, games: 2 }, { elo: 1200, games: 30 })).toEqual({ elo: 1200, games: 30 })
  expect(together('problemes', { score: 1100, streak: 2, best: 3, solved: ['a', 'b'] }, { score: 900, streak: 0, best: 7, solved: ['c'] })).toEqual({ score: 1100, streak: 2, best: 7, solved: ['c', 'a', 'b'] })
  expect(together('historique', [{ id: 3 }], [{ id: 5 }, { id: 3 }, { id: 1 }])).toEqual([{ id: 5 }, { id: 3 }, { id: 1 }])
  expect(together('lecons', [{ id: 'x', title: 'ici' }], [{ id: 'x', title: 'là' }, { id: 'y' }])).toEqual([{ id: 'y' }, { id: 'x', title: 'ici' }])
  expect(days({ 5: { v: 1, p: 2, c: { fork: 1 } } }, { 5: { v: 1, p: 1, l: 3 }, 4: { v: 1 } })).toEqual({ 4: { v: 1 }, 5: { v: 1, p: 2, l: 3, c: { fork: 1 } } })
  expect(together('vus', 'abîmé', ['a'])).toBeDefined()
})
const game = (result: string, me: 'w' | 'b' | undefined = 'w', sans: string[] = ['e4'], at = Date.now()): Entry => ({ id: '1', at, names: ['a', 'b'], kind: '', review: { sans, me, names: ['a', 'b'], result } })
test('le résultat d’une partie, pour toi', () => {
  expect([game('Tu as gagné par abandon.'), game('Tu as perdu au temps.'), game('Tu as abandonné.'), game('Temps écoulé. Les Noirs ont gagné.', 'b'), game('Partie nulle : pat.'), game('Partie arrêtée en cours de route.')].map(scoreOf)).toEqual([1, 0, 0, 1, 0.5, undefined])
  const two = game('Les Blancs ont gagné.'); delete two.review.me; expect(scoreOf(two)).toBeUndefined()
  expect(scoreOf(game('Échec et mat', 'b', ['f3', 'e5', 'g4', 'Qh4#']))).toBe(1); expect(scoreOf(game('Échec et mat', 'w', ['f3', 'e5', 'g4', 'Qh4#']))).toBe(0)
})
test('la semaine', () => {
  expect(new Date(monday(20818) * 864e5).getUTCDay()).toBe(1); expect(monday(monday(20818))).toBe(monday(20818)); expect(monday(monday(20818) + 6)).toBe(monday(20818))
  const j = { 95: { v: 1, e: 1000 }, 102: { v: 1, p: 6, m: 1, e: 1010, c: { fork: 2, unclear: 9 } }, 104: { v: 1, l: 2, e: 1030 } }, w = week(j, [game('Tu as gagné.', 'w', ['e4'], 103 * 864e5 + 43200000)], 102)
  expect(w).toMatchObject({ games: 1, won: 1, solved: 6, tried: 7, lessons: 2, elo: [1000, 1030], worst: 'fork' }); expect(w.active).toEqual([true, true, true, false, false, false, false])
  expect(best(w, week({}, [], 95))).toMatch(/30 points/); expect(best(week({}, [], 1), week({}, [], 1))).toBeUndefined()
})
