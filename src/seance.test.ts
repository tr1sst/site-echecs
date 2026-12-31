import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { MECH } from './coach'
import { parse } from './puzzles'
import { build } from './Seance'

const list = readFileSync('public/puzzles.txt', 'utf8').trim().split('\n').map(parse)
test('séance : neuf exercices différents, sur le point faible et les erreurs du joueur', () => {
  for (const cause of ['fork', 'pin', 'mate', 'hanging', 'missedTactic'] as const) for (const score of [500, 1200, 2300]) {
    const p = build(list, cause, score, [], ['A', 'B', 'C'], 1), ids = p.items.map((x) => x.id), theme = MECH[cause].theme!
    expect(new Set(ids).size).toBe(9)
    expect(p.items.filter((x) => x.part === 'revanche').map((x) => x.id)).toEqual(['C', 'B'])
    for (const x of p.items.filter((x) => x.part === 'point')) expect(list.find((q) => q.id === x.id)!.themes).toContain(theme)
  }
  expect(build(list, 'fork', 900, [], [], 1).items.filter((x) => x.part === 'point')).toHaveLength(6)
})
