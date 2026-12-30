import { Chess, type Move } from 'chess.js'
import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { describe } from './facts'
import { choose, parse, settle, THEMES, type Record_ } from './puzzles'

const run = (fen: string, moves: string[]) => { const g = new Chess(fen); return { g, moves: moves.map((m): Move => g.move(m)) } }
const list = readFileSync('public/puzzles.txt', 'utf8').split('\n').map(parse)

test('les exemples illustrent bien leur thème', () => {
  const x = Object.fromEntries(Object.entries(THEMES).map(([k, t]) => [k, run(t.fen, t.moves.split(' '))]))
  for (const k of ['1', '2', '3', 's']) expect(x[k].g.isCheckmate()).toBe(true)
  for (const k of ['c', 'e', 'd', 'x', 'v', 'r', 'f']) expect(x[k].moves.at(-1)!.captured).toBeTruthy()
  const say = (k: string) => describe(x[k].moves[0], 'w').text
  expect(say('f')).toMatch(/fourchette/)
  expect(say('c')).toMatch(/cloue/)
  expect(say('e')).toMatch(/enfilade/)
  expect(new Chess(x.x.moves[0].after).attackers('e8', 'w')).toHaveLength(2)
})
test('tous les problèmes sont jouables, chaque thème et chaque difficulté est fourni', () => {
  for (const p of list) {
    const { g } = run(p.fen, p.moves)
    if (/[123]/.test(p.themes)) expect(g.isCheckmate()).toBe(true)
  }
  const r: Record_ = { score: 1000, streak: 0, best: 0, solved: [] }
  for (const theme of Object.keys(THEMES)) for (const level of ['easy', 'medium', 'hard'] as const) expect(choose(list, { theme, level }, r)?.themes).toContain(theme)
})
test('score et série', () => {
  const p = { ...list[0], rating: 1000 }, r: Record_ = { score: 1000, streak: 2, best: 2, solved: [] }
  expect(settle(r, p, 'win')).toEqual({ score: 1016, streak: 3, best: 3, solved: [p.id] })
  expect(settle(r, p, 'miss')).toEqual({ score: 984, streak: 0, best: 2, solved: [] })
  expect(settle(r, p, 'helped')).toMatchObject({ score: 1000, streak: 2 })
})
test('à mon niveau : problèmes proches du score, jamais déjà résolus', () => {
  const r: Record_ = { score: 1000, streak: 0, best: 0, solved: [] }, f = { theme: 'all', level: 'mine' } as const
  const p = choose(list, f, r)!
  expect(Math.abs(p.rating! - 1000)).toBeLessThan(60)
  expect(choose(list, f, { ...r, solved: list.slice(1).map((x) => x.id) })!.id).toBe(list[0].id)
})
