import { Chess, type Move } from 'chess.js'
import { expect, it } from 'vitest'
import { COACHS, habit } from './coachs'
import { level, type Line } from './levels'
import { OPENINGS } from './openings'
import { answer } from './rival'

const flat = (g: Chess): Line[] => g.moves({ verbose: true }).map((m) => ({ move: m.lan, pv: [], depth: 1, score: { cp: 0 } }))
/** Part des tirages où le coup choisi remplit la condition. */
const rate = (g: Chess, elo: number, ok: (m: string) => boolean) => {
  const past = g.history({ verbose: true }) as Move[], lines = flat(g)
  let n = 0
  for (let i = 0; i < 60; i++) if (ok(answer(level(elo), lines[0].move, lines, past))) n++
  return n / 60
}
it('en échec par une pièce sans défense, il la prend au lieu de fuir', () => {
  const g = new Chess(); for (const m of 'e4 e5 Bc4 Nc6 Bxf7+'.split(' ')) g.move(m)
  for (const elo of [300, 700, 1200]) expect(rate(g, elo, (m) => m === 'e8f7')).toBeGreaterThan(0.85)
})
it('il ne promène pas son roi au début, même tout petit', () => {
  const g = new Chess(); for (const m of 'e4 e5 Nf3 Nc6 Bc4'.split(' ')) g.move(m)
  expect(rate(g, 300, (m) => m === 'e8e7')).toBeLessThan(0.05)
})
it('chaque coach a ses ouvertures, jouables', () => {
  for (const c of COACHS) for (const id of c.plays) expect(OPENINGS.some((o) => o.id === id), `${c.id} ${id}`).toBe(true)
  const m = habit([], 1500, () => 0); if (m) new Chess().move(m)
})
