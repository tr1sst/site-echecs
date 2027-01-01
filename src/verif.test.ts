import { expect, test } from 'vitest'
import { DRILLS } from './cours'
import { LESSONS } from './lessons'
import { tells, wrong } from './verif'

const LUCENA = DRILLS.find((d) => d.id === 'lucena')!.fen
test('une pièce qui ne peut pas être là est repérée', () => {
  expect(wrong('Ta tour en d4 sert de bouclier, après Td1+.', { fen: LUCENA })).toEqual([])
  expect(wrong('Joue ton cavalier en f3, puis Dh5.', { fen: LUCENA })).toEqual(['Dh5', 'cavalier en f3'])
  expect(wrong('Une fourchette attaque deux pièces.', { fen: LUCENA })).toEqual([])
  expect(wrong('Ton roi en g1 est à l’abri.', { fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1' })).toEqual([])
})
test('le coup à trouver n’est pas donné', () => {
  const fen = 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2'
  expect(tells('Joue Cf3.', fen, 'Nf3')).toBe(true); expect(tells('Mets ton cavalier en f3.', fen, 'Nf3')).toBe(true)
  expect(tells('Sors un cavalier qui attaque e5.', fen, 'Nf3')).toBe(false); expect(tells('Joue d4.', fen, 'd4')).toBe(true); expect(tells('Joue d4.', fen, 'd4', 'Avance en d4.')).toBe(false)
})
test('aucune leçon du site n’est jugée fausse', () => {
  for (const l of LESSONS) for (const s of l.steps) expect(wrong(s.text, { fen: s.fen, line: s.moves, text: s.text })).toEqual([])
})

test('le contrôle est rapide', () => {
  const t = performance.now(); wrong('Dh5', { fen: 'r1bq1rk1/ppp2ppp/2np1n2/2b1p3/2B1P3/2NP1N2/PPP2PPP/R1BQ1RK1 w - - 0 7' }); expect(performance.now() - t).toBeLessThan(900)
})
