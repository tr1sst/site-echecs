import { Chess, type Move } from 'chess.js'
import { beforeEach, expect, test } from 'vitest'
import type { Cat } from './coach'
import { cases, close, closed, colds, known, recall, reopen, waiting } from './enquete'
import type { Line } from './levels'
import { together } from './merge'
import type { Judged } from './progress'

const mem = new Map<string, string>()
beforeEach(() => { mem.clear(); Object.assign(globalThis, { localStorage: { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => mem.set(k, v) } }) })
const L = (move: string, cp: number): Line => ({ move, pv: [move], score: { cp }, depth: 9 })
const GAME = 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6 O-O O-O Re1 a6 Bb3 Ba7 h3 h6'.split(' ')
const play = (bad: Record<number, number>) => {
  const g = new Chess(); for (const x of GAME) g.move(x)
  const moves = g.history({ verbose: true }) as Move[]
  return { all: moves.map((move, i): Judged => ({ move, verdict: { cat: (bad[i] ? 'mistake' : 'best') as Cat, loss: bad[i] ?? 0, before: .5, after: .5, score: { cp: 0 } } })), lines: [...moves.map((m, i) => [L(bad[i] ? 'a2a3' : m.lan, 100), L('h2h4', i === 12 ? -200 : 90)]), [L('a2a3', 0)]] }
}
test('les plus grosses erreurs, séparées, avec un bon coup caché, dans l’ordre de la partie', () => {
  const { all, lines } = play({ 4: .3, 6: .2, 8: .15, 16: .25, 3: .9 })
  const c = cases(all, lines, 'w'); expect(c.map((x) => [x.i, x.good])).toEqual([[4, false], [12, true], [16, false]])
})
test('sans erreur, pas d’enquête ; une partie pas encore analysée non plus', () => {
  const a = play({}); expect(cases(a.all, a.lines, 'w')).toEqual([])
  const b = play({ 4: .3 }); expect(cases(b.all, b.lines.map(() => undefined), 'w')).toEqual([])
})
test('un coup presque aussi bon que le meilleur compte ; un coup inconnu est à vérifier', () => {
  const m = (san: string) => new Chess().move(san) as Move, l = [L('e2e4', 30), L('d2d4', 25), L('g2g4', -300)]
  expect([m('e4'), m('d4'), m('g4'), m('c4')].map((x) => known(x, l))).toEqual([true, true, false, undefined])
})
test('une position ratée revient dans trois jours, puis de plus en plus tard', () => {
  reopen('F', 'a', 'b', 10); expect(waiting(12)).toEqual([]); expect(waiting(13)).toEqual(['F'])
  recall('F', true, 11); expect(colds().F.due).toBe(13)
  recall('F', true, 13); expect(colds().F.due).toBe(20); recall('F', true, 20); expect(colds().F.due).toBe(34)
  recall('F', false, 34); expect(colds().F.due).toBe(35); for (const d of [35, 38, 45, 59, 89]) recall('F', true, d)
  recall('F', true, 149); expect(waiting(5000)).toEqual([])
})
test('une enquête faite ne revient pas, sur aucun appareil', () => {
  close('1'); close('1'); expect([closed('1'), closed('2')]).toEqual([true, false]); expect(together('enquetes-vues', ['1'], ['2']).length).toBe(2)
  expect(together('enquete', { F: { at: 9, box: 0 } }, { F: { at: 5, box: 3 }, G: { at: 1 } })).toEqual({ F: { at: 9, box: 0 }, G: { at: 1 } })
})
