import { Chess, type Move } from 'chess.js'
import { expect, test } from 'vitest'
import { accuracy, ended, explain, judge, type Verdict } from './coach'
import { describe, intent } from './facts'
import type { Line, Score } from './levels'
import { GOALS, streaks } from './progress'

const L = (pv: string, score: Score | number): Line => ({ move: pv.split(' ')[0], pv: pv.split(' '), depth: 14, score: typeof score === 'number' ? { cp: score } : score })
const mv = (fen: string, m: string): Move => new Chess(fen).move(m)
const START = new Chess().fen()
const cat = (before: number, after: number, book = false) => judge(mv(START, 'a3'), [L('e2e4', before)], [L('e7e5', -after)], undefined, book).cat

test('catégories selon la perte', () => {
  expect([[30, 20], [30, -10], [30, -50], [30, -130], [30, -500]].map(([a, b]) => cat(a, b))).toEqual(['excellent', 'good', 'inaccuracy', 'mistake', 'blunder'])
  expect(cat(30, 20, true)).toBe('book')
  expect(cat(30, -500, true)).toBe('blunder')
})
test('très bon : seul bon coup, sauf simple reprise', () => {
  const m = mv(START, 'e4'), pre = [L('e2e4', 50), L('d2d4', -300)]
  expect(judge(m, pre, [L('e7e5', -50)], undefined, false).cat).toBe('great')
})
test('reprendre ou prendre une pièce offerte : « meilleur », jamais « très bon »', () => {
  // Le fou noir vient de prendre en c3 : on le reprend.
  const g = new Chess('rnbqk1nr/pppp1ppp/4p3/8/1b1PP3/2N5/PPP2PPP/R1BQKBNR b KQkq - 0 3'), took = g.move('Bxc3+'), back = g.move('bxc3')
  const prev = { move: took, verdict: { cat: 'good', loss: 0, before: 0.5, after: 0.5, score: { cp: 0 } } as Verdict }
  expect(judge(back, [L('b2c3', 60), L('c1d2', -250)], [L('g8f6', -60)], prev, false).cat).toBe('best')
  // Un fou posé sans défense, sans prise au coup d'avant.
  const free = mv('4k3/8/8/3b4/8/8/8/3RK3 w - - 0 1', 'Rxd5')
  expect(judge(free, [L('d1d5', 900), L('e1e2', 100)], [L('e8e7', -900)], undefined, false).cat).toBe('best')
})
test('« meilleur » est réservé au coup de Stockfish, et gagner lentement n’est pas une erreur', () => {
  expect(cat(30, 30)).toBe('excellent')
  expect(judge(mv(START, 'a3'), [L('e2e4', { mate: 3 })], [L('e7e5', -900)], undefined, false).cat).toMatch(/good|excellent/)
})
test('occasion manquée, mais gaffe si on se met à perdre', () => {
  const prev = { move: mv(START, 'e4'), verdict: { cat: 'blunder', loss: 0.3, before: 0.5, after: 0.2, score: { cp: -376 } } as Verdict }
  const at = (cp: number) => judge(mv(START, 'a3'), [L('e2e4', 376)], [L('e7e5', -cp)], prev, false).cat
  expect(at(0)).toBe('missed')
  expect(at(-400)).toBe('blunder')
})
test('brillant : sacrifice de dame qui mate, pas une dame simplement donnée', () => {
  // Mat de Légal : 1.Cxe5 abandonne la dame en d1.
  const fen = 'rn1qkbnr/ppp2p1p/3p2p1/4p3/2B1P1b1/2N2N2/PPPP1PPP/R1BQK2R w KQkq - 0 5'
  const m = mv(fen, 'Nxe5')
  expect(judge(m, [L('f3e5', 300), L('h2h3', 80)], [L('d6e5', -300)], undefined, false).cat).toBe('brilliant')
  expect(judge(m, [L('h2h3', 80)], [L('g4d1', 700)], undefined, false).cat).toBe('blunder')
})
test('mat donné : aucune perte', () => {
  const m = mv('r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4', 'Qxf7')
  expect(judge(m, [L('h5f7', { mate: 1 }), L('d2d3', 0)], ended(new Chess(m.after)), undefined, false).loss).toBe(0)
})
test('fourchette, clouage, pièce non défendue', () => {
  expect(describe(mv('r3k3/8/8/3N4/8/8/8/4K3 w - - 0 1', 'Nc7'), 'b').text).toMatch(/ton roi et ta tour \(une fourchette\)/)
  expect(describe(mv('4k3/8/2n5/8/8/8/8/4KB2 w - - 0 1', 'Bb5'), 'w').text).toMatch(/cloue le cavalier adverse : le bouger exposerait le roi adverse/)
  expect(describe(mv('4k3/8/8/3n4/8/8/8/3RK3 w - - 0 1', 'Rxd5'), 'b').text).toMatch(/prend ton cavalier, que rien ne défendait/)
  expect(describe(mv(START, 'a3'), 'w').text).toBe('Tu joues a3.')
})
test('explication : pièce posée sur une case attaquée', () => {
  const m = mv('4k3/8/3p4/8/8/3N4/8/4K3 w - - 0 1', 'Ne5')
  const pre = [L('d3f4 e8d7 e1d2', 300)], post = [L('d6e5 e1d2 e8d7', 100)]
  const e = explain(m, pre, post, judge(m, pre, post, undefined, false))
  expect(e.cause).toBe('unsafe')
  expect(e.punish.texts[0]).toMatch(/tu perds un cavalier/)
  expect(e.punish.texts).toHaveLength(e.punish.moves.length + 1)
})
test('explication : dit ce qui baisse quand il n’y a pas de tactique', () => {
  const m = mv(START, 'a3'), pre = [L('e2e4 e7e5 g1f3', 30)], post = [L('e7e5 e2e4 g8f6', 60)]
  expect(explain(m, pre, post, judge(m, pre, post, undefined, false)).punish.texts[0]).toMatch(/pion de bord/)
  expect(intent(m)).toBeUndefined()
})
test('explication : ne dit pas « rien de perdu » quand les deux coups coûtent une pièce', () => {
  const fen = 'r1bqkb1r/2p2ppp/p7/1p1PpP2/2n3n1/1Q3N1P/PP1PP1P1/RNB1KB1R b KQkq - 1 10'
  const m = mv(fen, 'Bxf5'), pre = [L('g4f6 d2d3 h7h6 d3c4', -20)], post = [L('h3g4 f5b1 a1b1 h7h6', 430)]
  const t = explain(m, pre, post, judge(m, pre, post, undefined, false)).punish.texts
  expect(t[0]).toMatch(/déjà en difficulté : au bout de la suite, tu perds un fou contre un pion/)
  expect(t[3]).toBe('L’adversaire joue Txb1. Ce coup reprend ton fou. Bilan : tu perds un fou contre un pion.')
})
test('précision, séries et défis', () => {
  const v = (cat: Verdict['cat'], loss = 0) => ({ move: mv(START, 'e4'), verdict: { cat, loss } as Verdict })
  expect(accuracy([v('best').verdict])).toBe(100)
  expect(streaks([v('best'), v('good'), v('blunder'), v('best')])).toEqual({ now: 1, top: 2 })
  expect(GOALS[0].done(Array(5).fill(v('book')), false)).toBe(true)
  expect(GOALS[3].done([...Array(11).fill(v('good')), v('blunder', 0.5), v('good')], false)).toBe(false)
})
test('juge selon le niveau du joueur', () => {
  const at = (elo: number, san: string, cp: number) => judge(mv(START, san), [L('e2e4', 40)], [L('e7e5', -cp)], undefined, false, elo).cat
  expect(at(600, 'Nf3', -90)).toBe('good')
  expect(at(600, 'Nc3', -60)).toMatch(/good|excellent/)
  expect(at(2300, 'Nc3', -60)).toBe('inaccuracy')
  expect(at(600, 'a3', -900)).toBe('blunder')
})
test('explication : nomme la pièce, la case et la raison', () => {
  const say = (fen: string, san: string, pre: Line[], post: Line[]) => { const m = mv(fen, san); return explain(m, pre, post, judge(m, pre, post, undefined, false)).punish.texts[0] }
  // Dame posée sur une case attaquée.
  const queen = say('r1bqkb1r/pppp1ppp/2n2n2/4p3/4P3/5Q2/PPPP1PPP/RNB1KBNR w KQkq - 0 4', 'Qh5', [L('f3d3 d7d5', 0)], [L('f6h5 f1c4', 800)])
  expect(queen).toMatch(/En h5, ta dame est à portée du cavalier adverse en f6, et rien ne la défend\./); expect(queen).not.toMatch(/devine/)
  // Dame déjà attaquée, oubliée.
  expect(say('r4rk1/3n1ppp/2p1p3/pb2q3/7Q/1P4P1/nB1R1PBP/1N1K3R b - - 7 21', 'c5', [L('e5c7 d2d7 c7d7', 100)], [L('b2e5 d7e5', 500)])).toMatch(/Ta dame en e5 était déjà attaquée par le fou adverse/)
  // Ligne ouverte vers la dame.
  expect(say('rnbqkb1r/pp3ppp/4pn2/2p3B1/2pPP3/2N2N2/PP3PPP/R2QKB1R b KQkq - 1 6', 'Nxe4', [L('c5d4 f3d4', 0)], [L('g5d8 e8d8', 800)])).toMatch(/fermait le passage.*le fou adverse et ta dame en d8/)
})
