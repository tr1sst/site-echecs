import { drawn } from './Art'
import { GAMES } from './catalogue'
import { CHAPTERS, DRILLS } from './cours'
import { LEGENDS } from './legendes'
import { choose } from './puzzles'
import { RULES } from './regles'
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
it('les parties de légende vont jusqu’au mat', () => {
  for (const x of LEGENDS) { const g = new Chess(); for (const m of x.moves) expect(g.move(m).san, x.id).toBe(m); expect(x.key, x.id).toBeLessThanOrEqual(x.moves.length); expect(g.isCheckmate(), x.id).toBe(/^Mat/.test(x.end) || ['opera', 'immortelle', 'toujours-jeune'].includes(x.id)) }
})
it('chaque jeu, leçon, règle et finale a son dessin', () => {
  for (const n of [...Object.keys(GAMES), ...CHAPTERS.flatMap((c) => c.ids).filter((x) => x !== 'pions'), ...RULES.map((r) => r.id), ...DRILLS.map((d) => 'finale-' + d.id)]) expect(drawn(n), n).toBe(true)
})
it('un problème déjà montré ne revient pas tant qu’il en reste', () => {
  const list = Array.from({ length: 30 }, (_, i) => ({ id: 'p' + i, fen: '', moves: [], rating: 1000, themes: '1', start: 1 as const })), saw: string[] = []
  for (let i = 0; i < 30; i++) saw.push(choose(list, { theme: 'all', level: 'mine' }, { score: 1000, streak: 0, best: 0, solved: [] }, undefined, Math.random, saw)!.id)
  expect(new Set(saw).size).toBe(30)
})
it('chaque coup des légendes est commenté', async () => {
  const { TALES, comment } = await import('./recits'), { Chess: C } = await import('chess.js')
  for (const x of LEGENDS) {
    const g = new C(); x.moves.forEach((m) => g.move(m)); const all = g.history({ verbose: true })
    expect(Object.keys(TALES[x.id].notes).every((n) => +n <= all.length), x.id).toBe(true)
    all.forEach((m, i) => expect(comment(x.id, i + 1, m, all[i - 1])).not.toMatch(/undefined|Tu joues|\bton\b/))
  }
})
