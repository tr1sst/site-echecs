import { Chess, type Move, type Square } from 'chess.js'
import { between, forked, ray, unveil } from './facts'

/** Ce qu'on dessine sur l'échiquier d'entraînement. `line` : la seconde pièce est derrière la première, sur la même ligne. */
export type Spot = { name: 'Clouage' | 'Enfilade' | 'Fourchette' | 'À la découverte'; from: Square; to: Square; then?: Square; line?: boolean }

/** Le motif que ce coup vient de créer, s'il y en a un. Les mêmes règles que les explications écrites. */
export function motif(m: Move): Spot | undefined {
  const g = new Chess(m.after)
  if (g.isGameOver()) return
  const f = forked(g, m); if (f.length) return { name: 'Fourchette', from: m.to, to: f[0].sq, then: f[1].sq }
  const r = ray(g, m); if (r) return { name: worth(r.back) > worth(r.front) ? 'Clouage' : 'Enfilade', from: m.to, to: r.at[0], then: r.at[1], line: true }
  const u = unveil(m) ?? opened(g, m); if (u) return { name: 'À la découverte', from: u.from, to: u.to }
}
/** Le coup donne échec et ouvre en même temps la ligne d'une autre pièce : l'échec occupe l'adversaire, la cible tombe. */
function opened(g: Chess, m: Move) {
  if (!g.isCheck() || m.isKingsideCastle() || m.isQueensideCastle()) return
  for (const t of g.board().flat().filter((p) => p && p.color !== m.color && p.type !== 'p' && p.type !== 'k').sort((a, b) => worth(b!.type) - worth(a!.type))) {
    const by = g.attackers(t!.square, m.color).find((a) => a !== m.to && between(a, t!.square).includes(m.from))
    if (by && (worth(t!.type) > worth(g.get(by)!.type) || !g.attackers(t!.square, t!.color).length)) return { from: by, to: t!.square }
  }
}
const worth = (t: string) => 'pnbrqk'.indexOf(t)
/** Cette pièce protège son roi : si elle bouge, il est en échec. */
export function tied(g: Chess, sq: Square): Spot | undefined {
  const p = g.get(sq); if (!p || p.type === 'k') return
  const king = g.findPiece({ type: 'k', color: p.color })[0]; if (!king) return
  const x = new Chess(g.fen(), { skipValidation: true }); x.remove(sq)
  const by = x.attackers(king, p.color === 'w' ? 'b' : 'w').find((a) => between(a, king).includes(sq))
  return by && { name: 'Clouage', from: by, to: sq, then: king, line: true }
}
export const pins = (g: Chess) => g.board().flat().flatMap((p) => { const t = p && tied(g, p.square); return t ? [t] : [] }).slice(0, 2)
/** L'adversaire attend que le motif se soit dessiné avant de répondre. */
export const pause = (m: Move | undefined, usual: number) => (m && motif(m) ? 1800 : usual)
