import { readFileSync } from 'node:fs'
import { Chess } from 'chess.js'
import { describe, expect, it, test } from 'vitest'
import { split } from './factors'
import { choose, level, MAX, options, parseInfo, win } from './levels'
import { named, print, read } from './names'
import { burn, daily, settleGame, STARTS } from './player'

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'
const sum = (a: number[]) => a.reduce((x, y) => x + y)

test('chances de gain', () => {
  expect(win({ cp: 0 })).toBe(0.5)
  expect(win({ cp: -60 })).toBeCloseTo(0.445, 3)
  expect([win({ mate: 3 }), win({ mate: -1 })]).toEqual([1, 0])
})
test('lecture de Stockfish', () => {
  const i = 'info depth 12 seldepth 18 multipv 1 score cp -34 nodes 1 nps 1 hashfull 0 tbhits 0 time 9 pv e7e5 g1f3'
  expect(parseInfo(i)).toEqual({ n: 1, line: { move: 'e7e5', pv: ['e7e5', 'g1f3'], depth: 12, score: { cp: -34 } } })
  expect(parseInfo(i.replace('-34', '-34 lowerbound'))).toBeUndefined()
  expect(parseInfo('info depth 3 multipv 2 score mate -2 nodes 5 pv a7a8q')?.line.score).toEqual({ mate: -2 })
})
test('les 5 thèmes totalisent toujours le score', () => {
  for (const cp of [0, 34, -60, 512, -1234]) expect(sum(split(START, [], cp))).toBe(Math.round(cp / 10))
  expect(split(START, [], 0).every((v) => Math.abs(v) === 0)).toBe(true)
})
test('une dame de plus se voit dans le matériel, un échange en cours non', () => {
  expect(split(START.replace('rnbq', 'rnb1'), [], 900)[0]).toBeGreaterThan(80)
  const fen = 'rnbqkbnr/ppp1pppp/8/3P4/8/8/PPPP1PPP/RNBQKBNR b KQkq - 0 2'
  expect(Math.abs(split(fen, ['d8d5'], 40)[0])).toBeLessThan(3)
})
test('de 100 à 3000 Elo, chaque réglage est plus fort que le précédent', () => {
  expect([100, 200, 300].map((e) => level(e).numb ?? 0)).toEqual([1, 0.5, 0]); expect(level(100).slip).toBe(1)
  for (let e = 100; e <= MAX; e += 50) expect(level(e).go, String(e)).toMatch(/^(depth|movetime) \d+$/)
})
test('les petits niveaux se trompent, les grands non', () => {
  const lines = [{ cp: 0 }, { cp: -900 }].map((score, i) => ({ move: 'ab'[i], pv: [], depth: 1, score }))
  expect(choose(level(300), 'a', lines, () => 0.999)).toBe('b')
  expect(choose(level(MAX), 'a', lines, () => 0.999)).toBe('a')
})

describe('elo, flamme et ouvertures', () => {
  it('le réglage devient plus précis quand l’Elo monte', () => {
    const f = [300, 380, 500, 740, 900, 1100, 1300].map((e) => level(e).fuzz!)
    expect(f).toEqual([...f].sort((a, b) => b - a)); expect(f[0]).toBeCloseTo(2)
    expect(options(level(1500))).toContain('setoption name UCI_Elo value 1500')
    expect(options(level(MAX))).toContain('setoption name UCI_LimitStrength value false')
  })
  it('un niveau surestimé redescend vite', () => {
    let p = { start: 2000, elo: 2000, games: 0 } as ReturnType<typeof settleGame>
    for (let i = 1; i <= 6; i++) p = settleGame(p, i, p.elo, 0)
    expect(p.elo).toBe(1400); expect(settleGame(p, 6, 1400, 1)).toBe(p)
    for (const { elo } of STARTS) expect(settleGame({ start: elo, elo, games: 0 }, 1, 300, 0).elo).toBeGreaterThanOrEqual(100)
  })
  it('compte les jours de suite', () => {
    let f = burn({ day: 0, n: 0, best: 0 }, 10); f = burn(f, 11); expect(burn(f, 11)).toBe(f); expect(f.n).toBe(2)
    expect(burn(f, 13)).toEqual({ day: 13, n: 1, best: 2 })
  })
  it('un problème par jour, varié', () => { const l = Array.from({ length: 900 }, (_, i) => ({ rating: 900 + (i % 600), i })); expect(new Set(Array.from({ length: 60 }, (_, d) => daily(l, 20800 + d).i)).size).toBeGreaterThan(50) })
  it('nomme les ouvertures, même par un autre ordre de coups', () => {
    const b = read(readFileSync('public/openings.txt', 'utf8'))
    const fens = (s: string) => { const g = new Chess(); return s.split(' ').map((m) => { g.move(m); return g.fen() }) }
    expect(named(b, fens('e4 c5'))).toEqual({ w: 'Défense sicilienne', b: 'Défense sicilienne' })
    // L'est-indienne est reconnue dès le fianchetto, quel que soit l'ordre des coups et le système blanc.
    for (const l of ['d4 Nf6 c4 g6', 'd4 Nf6 Nf3 g6', 'd4 Nf6 c4 g6 Nc3 Bg7', 'd4 Nf6 Bf4 g6 e3 Bg7 Nf3 d6', 'd4 Nf6 e3 g6 Nf3 Bg7 Bd3 d6 O-O O-O', 'Nf3 Nf6 c4 g6 Nc3 Bg7 e4 d6 d4 O-O', 'c4 Nf6 Nc3 g6 e4 d6 d4 Bg7', 'd4 Nf6 Nf3 g6 g3 Bg7 Bg2 O-O O-O d6']) expect(named(b, fens(l)).b, l).toMatch(/^Défense est-indienne/)
    expect(named(b, fens('d4 Nf6 Nf3 g6 Bf4 Bg7 e3 d6'))).toEqual({ w: 'Système de Londres', b: 'Défense est-indienne, contre le système de Londres' })
    expect(named(b, fens('d4 Nf6 c4 g6 Nc3 d5 cxd5 Nxd5')).b).toMatch(/^Défense Grünfeld/)
    expect(named(b, fens('d4 Nf6 Nc3 g6 e4 d6 Nf3 Bg7')).b).toMatch(/^Défense Pirc/)
    expect(named(b, fens('e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Be3')).b).toBe('Défense sicilienne : variante Najdorf, attaque anglaise')
    expect(b.get(print(fens('Nf3 d5 d4 Nf6 c4 e6').at(-1)!))).toBe(b.get(print(fens('d4 d5 c4 e6 Nf3 Nf6').at(-1)!)))
  })
})
