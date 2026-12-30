import { Chess, type Color, type Square } from 'chess.js'

export const FACTORS = [
  { name: 'Matériel', color: '#e3a92b', text: 'La valeur des pièces de chaque camp.' },
  { name: 'Roi', color: '#ea5054', text: 'La sécurité du roi : pions qui l’abritent, pièces adverses qui le visent.' },
  { name: 'Pions', color: '#4f82e3', text: 'La solidité des pions, et ceux qui peuvent aller à promotion.' },
  { name: 'Espace', color: '#25a589', text: 'Les cases contrôlées dans la moitié adverse.' },
  { name: 'Activité', color: '#f47d2c', text: 'La liberté des pièces : plus elles visent de cases, mieux c’est.' },
]
const VALUE = { p: 1, n: 3, b: 3.2, r: 5, q: 9, k: 0 }
const REACH = { p: 0, n: 0.04, b: 0.04, r: 0.02, q: 0.01, k: 0 }
/** Part de chaque thème dans ce que Stockfish voit et que nos calculs simples ne voient pas. */
const REST = [0.1, 0.25, 0.1, 0.15, 0.4]
const SQUARES = Array.from({ length: 64 }, (_, i) => ('abcdefgh'[i % 8] + (8 - (i >> 3))) as Square)

function side(g: Chess, me: Color) {
  const foe = me === 'w' ? 'b' : 'w'
  const pieces = g.board().flat().filter((p) => p !== null)
  const file = (q: string) => q.charCodeAt(0), rank = (q: string) => (me === 'w' ? +q[1] : 9 - +q[1])
  const pawns = (c: Color) => pieces.filter((p) => p.color === c && p.type === 'p').map((p) => p.square)
  const mine = pawns(me), theirs = pawns(foe)
  const heavy = pieces.reduce((n, p) => n + (p.type === 'p' ? 0 : VALUE[p.type]), 0) / 62
  const king = pieces.find((p) => p.color === me && p.type === 'k')!.square
  const near = (q: string) => Math.abs(file(q) - file(king)) <= 1 && Math.abs(+q[1] - +king[1]) <= 1

  const material = pieces.reduce((n, p) => n + (p.color === me ? VALUE[p.type] : 0), 0)
  let safety = 0.15 * mine.filter((q) => Math.abs(file(q) - file(king)) <= 1 && rank(q) > rank(king) && rank(q) <= rank(king) + 2).length
  let space = 0, activity = 0, structure = 0
  for (const q of SQUARES) {
    const a = g.attackers(q, me)
    if (rank(q) > 4 && a.length) space += 0.04
    for (const s of a) activity += REACH[g.get(s)!.type]
    if (near(q)) safety -= 0.07 * g.attackers(q, foe).length
  }
  for (const q of mine) {
    if (mine.some((o) => file(o) === file(q) && rank(o) > rank(q))) structure -= 0.2
    if (!mine.some((o) => Math.abs(file(o) - file(q)) === 1)) structure -= 0.15
    if (!theirs.some((o) => Math.abs(file(o) - file(q)) <= 1 && rank(o) > rank(q))) structure += 0.05 * (rank(q) - 1) ** 1.5
  }
  return [material, safety * heavy, structure, space, activity]
}

/**
 * Répartit le score de Stockfish (en centipions, vu des Blancs) entre les 5 thèmes.
 * Le total vient de Stockfish ; la répartition est notre estimation. Résultat en dixièmes de pion.
 */
export function split(fen: string, pv: string[], cp: number): number[] {
  const g = new Chess(fen)
  // Un échange en cours fausserait le matériel : on joue d'abord les prises prévues par Stockfish.
  for (const m of pv.slice(0, 8)) {
    if (!g.get(m.slice(2, 4) as Square)) break
    g.move(m)
  }
  const b = side(g, 'b')
  const raw = side(g, 'w').map((v, i) => (v - b[i]) * 10)
  const total = Math.round(cp / 10)
  const rest = total - raw.reduce((x, y) => x + y)
  const exact = raw.map((v, i) => v + rest * REST[i])
  const out = exact.map(Math.floor)
  const missing = total - out.reduce((x, y) => x + y)
  exact.map((v, i) => [v - out[i], i]).sort((x, y) => y[0] - x[0]).slice(0, missing).forEach(([, i]) => out[i]++)
  return out
}
