import { Chess } from 'chess.js'
import { expect, test } from 'vitest'
import { describe, motifs } from './facts'
import { step } from './tv'

const mv = (fen: string, m: string) => new Chess(fen).move(m)
test('les découvertes, échecs doubles et mats connus sont nommés', () => {
  // Le problème de la capture : le pion part de e6 et ouvre la colonne de la dame.
  const m = mv('r1bqkb1r/pp1p1pp1/2n1Pn2/2p3p1/2B5/8/PPPPQ1PP/RNB1K2R w KQkq - 0 1', 'exf7')
  expect(motifs(m)[0]).toBe('Échec double')
  expect(describe(m, 'w').text).toMatch(/échec et mat, par un échec double/)
  expect(motifs(mv('4k3/8/8/8/4N3/8/8/4RK2 w - - 0 1', 'Nc3'))).toEqual(['Échec à la découverte'])
  const d = mv('3qk3/8/8/8/3N4/8/8/3RK3 w - - 0 1', 'Nb3')
  expect(motifs(d)).toContain('Attaque à la découverte')
  expect(describe(d, 'w').text).toMatch(/découvre ta tour, qui attaque la dame adverse/)
  expect(motifs(mv('6rk/6pp/7N/8/8/8/8/6K1 w - - 0 1', 'Nf7'))).toEqual(['Mat à l’étouffée'])
  expect(motifs(mv('6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1', 'Ra8'))).toEqual(['Mat du couloir'])
  expect(motifs(mv(new Chess().fen(), 'e4'))).toEqual([])
})
test('le flux de Lichess : une partie, puis ses coups', () => {
  const a = step(undefined, '{"t":"featured","d":{"id":"qVSOPtMc","orientation":"black","players":[{"color":"white","user":{"name":"lizen9","id":"lizen9","title":"GM"},"rating":2531,"seconds":60},{"color":"black","user":{"name":"lizen29"},"rating":2594,"seconds":60}],"fen":"rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR"}}', 5)!
  expect(a).toMatchObject({ flipped: true, white: { title: 'GM', rating: 2531 }, wc: 60 })
  const b = step(a, '{"t":"fen","d":{"fen":"rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b","lm":"e2e4","wc":59,"bc":60}}', 9)!
  expect(b).toMatchObject({ last: { from: 'e2', to: 'e4' }, wc: 59, at: 9 }); new Chess(b.fen, { skipValidation: true })
})
