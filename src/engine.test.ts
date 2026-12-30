import { expect, test } from 'vitest'
import { split } from './factors'
import { choose, LEVELS, parseInfo, win } from './levels'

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
test('les petits niveaux se trompent, les grands non', () => {
  const lines = [{ cp: 0 }, { cp: -900 }].map((score, i) => ({ move: 'ab'[i], pv: [], depth: 1, score }))
  expect(choose(LEVELS[0], 'a', lines, () => 0.999)).toBe('b')
  expect(choose(LEVELS[6], 'a', lines, () => 0.999)).toBe('a')
})
