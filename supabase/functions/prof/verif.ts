import { Chess } from 'npm:chess.js@1.4.0'

/** Contrôle une réponse de l'IA : elle ne doit pas parler d'une pièce sur une case qu'elle ne peut pas atteindre, ni donner le coup à trouver. */
const LETTER: Record<string, string> = { R: 'k', D: 'q', T: 'r', F: 'b', C: 'n' }
const WORD: Record<string, string> = { roi: 'k', dame: 'q', tour: 'r', fou: 'b', cavalier: 'n' }
type Claim = { type: string; to: string; said: string }

export function claims(t: string): Claim[] {
  const out: Claim[] = []
  for (const m of t.matchAll(/(?<![A-Za-zÀ-ÿ])([RDTFC])[a-h1-8]?x?([a-h][1-8])(?![a-z0-9])/g)) out.push({ type: LETTER[m[1]], to: m[2], said: m[0] })
  for (const m of t.matchAll(/(?<![a-zà-ÿ])(roi|dame|tour|fou|cavalier)(?: (?:blanche?|noire?|adverse|ennemie?))?(?: est)? (?:en|sur|de) ([a-h][1-8])(?![a-z0-9])/gi)) out.push({ type: WORD[m[1].toLowerCase()], to: m[2], said: m[0] })
  return out
}

/** Les cases où chaque sorte de pièce se trouve, ou peut aller : tout de suite, en deux coups, ou dans la suite de l'ordinateur. */
function reach(fen: string, line: string[]) {
  const seen = new Set<string>()
  const look = (f: string, deep: boolean) => {
    for (const turn of ['w', 'b']) {
      const p = f.split(' '); if (p[1] !== turn) { p[1] = turn; p[3] = '-' }
      try {
        const g = new Chess(p.join(' '), { skipValidation: true })
        g.board().flat().forEach((x) => x && seen.add(x.type + x.square))
        // Les noms des coups suffisent au deuxième niveau : c'est dix fois plus rapide que leur détail.
        if (!deep) for (const m of g.moves()) { if (m[0] === 'O') seen.add('k' + (m.startsWith('O-O-O') ? 'c' : 'g') + (turn === 'w' ? 1 : 8)); else seen.add((m.split('=')[1] ?? (/[KQRBN]/.test(m[0]) ? m[0] : 'p'))[0].toLowerCase() + m.replace(/=.*|[+#]/g, '').slice(-2)) }
        else for (const m of g.moves({ verbose: true })) { seen.add((m.promotion ?? m.piece) + m.to); look(m.after, false) }
      } catch { /* position sans sens avec l'autre camp au trait */ }
    }
  }
  look(fen, true)
  const g = new Chess(fen)
  for (const m of line) { try { g.move(m) } catch { break } look(g.fen(), false) }
  if (/[KQ]/.test(fen.split(' ')[2])) for (const q of ['g1', 'c1']) seen.add('k' + q)
  if (/[kq]/.test(fen.split(' ')[2])) for (const q of ['g8', 'c8']) seen.add('k' + q)
  return seen
}

export function wrong(answer: string, at: { fen: string; line?: string[]; text?: string }): string[] {
  const list = claims(answer)
  if (!list.length) return []
  const ok = reach(at.fen, at.line ?? [])
  for (const c of claims(at.text ?? '')) ok.add(c.type + c.to)
  return [...new Set(list.filter((c) => !ok.has(c.type + c.to)).map((c) => c.said))]
}

/** Vrai si la réponse donne le coup que le joueur doit encore trouver. */
export function tells(answer: string, fen: string, hidden: string, text = '') {
  let m
  try { m = new Chess(fen).move(hidden) } catch { return false }
  if (m.piece === 'p') { const r = RegExp(`(?<![A-Za-z0-9])${m.san.replace(/[+#]/g, '').replace('=', '=?').replace(/[QRBN]$/, '')}(?![0-9])`); return r.test(answer) && !r.test(text) }
  const says = (t: string) => claims(t).some((c) => c.type === m.piece && c.to === m.to) || (m.san.startsWith('O-O') && /O-O|roque/i.test(t))
  return says(answer) && !says(text)
}
