import { Chess } from 'chess.js'
import { describe, expect, it } from 'vitest'
import { UNITS, units } from './parcours'
import { check, LESSONS } from './lessons'
import { QUIZ, RULES } from './regles'
import { ALL, GAPS, OPENINGS, review } from './openings'

describe('apprendre', () => {
  it('toutes les variantes sont légales et durent au moins 5 coups', () => {
    for (const { line } of ALL) { const g = new Chess(); for (const m of line.moves) expect(g.move(m).san, line.name).toBe(m); expect(line.moves.length, line.name).toBeGreaterThanOrEqual(10) }
    for (const o of OPENINGS) for (const k of o.notes.keys()) expect(o.lines.some((l) => l.moves.join(' ').startsWith(k))).toBe(true)
  })
  it('toutes les leçons sont valides', () => { for (const l of LESSONS) expect(check(l), l.title).toEqual(l) })
  it('chaque leçon a une seule place dans le parcours', () => {
    const ids = units().flatMap((u) => u.nodes.map((n) => n.id))
    expect(new Set(ids).size).toBe(ids.length)
    for (const l of [...LESSONS, ...RULES]) expect(ids, l.id).toContain(l.id)
  })
  it('toutes les règles et le défi sont jouables', () => {
    for (const l of RULES) expect(check(l), l.title).toEqual(l)
    for (const q of QUIZ) if (q.move) expect(new Chess(q.fen).move(q.move).san).toBe(q.move); else expect(q.choices![q.good!]).toBeTruthy()
  })
  it('refuse une leçon abîmée', () => {
    const l = LESSONS[1]
    for (const bad of [null, {}, { ...l, steps: [] }, { ...l, steps: [{ fen: 'x', text: '', moves: [] }] }, { ...l, steps: [{ ...l.steps[0], moves: ['Qh8'] }] }, { ...l, steps: [{ ...l.steps[0], text: 3 }] }]) expect(check(bad)).toBeUndefined()
  })
  it('espace les révisions', () => {
    let m = {} as ReturnType<typeof review>, day = 100
    for (const gap of [...GAPS, 60]) { m = review(m, 'a', true, day); expect(m.a.due).toBe(day + gap); expect(review(m, 'a', true, day)).toBe(m); day = m.a.due }
    expect(review(m, 'a', false, day).a).toEqual({ box: 0, due: day + 1 })
  })
})
it('chaque étape du parcours a son propre dessin', async () => {
  const { drawn, MIX } = await import('./Glyph'), ids = UNITS.flatMap((u) => u.ids.split(' '))
  expect(ids.filter((id) => !drawn(id))).toEqual([])
  expect(new Set(Object.values(MIX)).size).toBe(Object.keys(MIX).length)
})
