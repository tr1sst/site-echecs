import { Chess, type Color, type Move, type PieceSymbol, type Square } from 'chess.js'
import { french } from './rules'

export const VALUE: Record<PieceSymbol, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 }
const NAME: Record<PieceSymbol, [string, boolean]> = { p: ['pion', false], n: ['cavalier', false], b: ['fou', false], r: ['tour', true], q: ['dame', true], k: ['roi', false] }
const other = (c: Color): Color => (c === 'w' ? 'b' : 'w')
const fem = (t: PieceSymbol) => NAME[t][1]
/** « ton cavalier » ou « le cavalier adverse ». */
const label = (t: PieceSymbol, mine: boolean) => (mine ? `${fem(t) ? 'ta' : 'ton'} ${NAME[t][0]}` : `${fem(t) ? 'la' : 'le'} ${NAME[t][0]} adverse`)

/** Gain net, pour le camp au trait, des prises successives sur une case. */
export function exchange(g: Chess, sq: Square): number {
  const takes = g.moves({ verbose: true }).filter((m) => m.to === sq && m.captured)
  if (!takes.length) return 0
  const m = takes.reduce((a, b) => (VALUE[b.piece] < VALUE[a.piece] ? b : a))
  return Math.max(0, VALUE[m.captured!] - exchange(new Chess(m.after), sq))
}
/** Même position, mais au tour de l'autre camp. Impossible si le roi est en échec. */
export function pass(fen: string) {
  const f = fen.split(' ')
  f[1] = f[1] === 'w' ? 'b' : 'w'
  f[3] = '-'
  try { return new Chess(fen).isCheck() ? undefined : new Chess(f.join(' ')) } catch { return undefined }
}
/** Pièces (hors pions) que le camp au trait peut prendre avec profit. */
export function loose(g: Chess) {
  return g.board().flat().flatMap((p) => {
    if (!p || p.color === g.turn() || p.type === 'p' || p.type === 'k') return []
    const gain = exchange(g, p.square)
    return gain > 0 ? [{ square: p.square, type: p.type, gain }] : []
  })
}

function fork(g: Chess, m: Move) {
  if (exchange(g, m.to) > 0) return []
  const type = g.get(m.to)!.type
  const hit = g.board().flat().flatMap((p) => {
    if (!p || p.color === m.color || p.type === 'p' || !g.attackers(p.square, m.color).includes(m.to)) return []
    return p.type === 'k' || VALUE[p.type] > VALUE[type] || !g.attackers(p.square, p.color).length ? [p.type] : []
  })
  return hit.length > 1 ? hit.sort((a, b) => VALUE[b] - VALUE[a]) : []
}
/** Deux pièces adverses alignées devant une pièce à longue portée. */
function ray(g: Chess, m: Move): { front: PieceSymbol; back: PieceSymbol } | undefined {
  const type = g.get(m.to)!.type
  if (exchange(g, m.to) > 0) return
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]].filter(([a, b]) =>
    type === 'q' || (type === 'r' && !(a && b)) || (type === 'b' && a && b))
  for (const [a, b] of dirs) {
    const seen: PieceSymbol[] = []
    for (let x = m.to.charCodeAt(0) + a, y = +m.to[1] + b; x > 96 && x < 105 && y > 0 && y < 9; x += a, y += b) {
      const p = g.get((String.fromCharCode(x) + y) as Square)
      if (!p) continue
      if (p.color === m.color || p.type === 'p') break
      seen.push(p.type)
      if (seen.length === 2) break
    }
    const [front, back] = seen
    if (back && VALUE[front] !== VALUE[back] && Math.max(VALUE[front], VALUE[back]) > VALUE[type]) return { front, back }
  }
}

export type Tag = 'mate' | 'take' | 'fork' | 'pin' | 'skewer' | 'check'
/** Décrit un coup avec des faits vérifiés sur le plateau. `me` : le joueur à qui l'on parle. */
export function describe(m: Move, me: Color, prev?: Move): { text: string; tag?: Tag } {
  const g = new Chess(m.after), mine = m.color === me, theirs = !mine
  const san = french(m.san), who = mine ? 'Tu joues' : 'L’adversaire joue'
  if (g.isCheckmate()) return { text: `${who} ${san} : échec et mat.`, tag: 'mate' }
  const bits: string[] = []
  let tag: Tag | undefined
  if (m.captured) {
    const back = prev?.captured && prev.to === m.to
    const free = !back && !m.isEnPassant() && !new Chess(m.before).attackers(m.to, other(m.color)).length
    bits.push(`${back ? 'reprend' : 'prend'} ${label(m.captured, theirs)}${free ? ', que rien ne défendait' : ''}`)
    tag = 'take'
  }
  if (m.promotion) bits.push(`transforme le pion en ${NAME[m.promotion][0]}`)
  const f = fork(g, m), r = f.length ? undefined : ray(g, m)
  if (f.length) {
    bits.push(`attaque en même temps ${label(f[0], theirs)} et ${label(f[1], theirs)} (une fourchette)`)
    tag = 'fork'
  } else if (r && VALUE[r.back] > VALUE[r.front]) {
    bits.push(`cloue ${label(r.front, theirs)} : ${fem(r.front) ? 'la' : 'le'} bouger exposerait ${label(r.back, theirs)}, juste derrière`)
    tag ??= 'pin'
  } else if (r) {
    bits.push(`attaque ${label(r.front, theirs)}, avec ${label(r.back, theirs)} juste derrière (une enfilade)`)
    tag ??= 'skewer'
  }
  if (g.isCheck() && f[0] !== 'k' && r?.front !== 'k') {
    bits.push(g.attackers(g.findPiece({ type: 'k', color: g.turn() })[0], m.color).length > 1 ? 'donne un échec double : deux pièces visent le roi' : `met ${label('k', theirs)} en échec`)
    tag ??= 'check'
  }
  if (m.isKingsideCastle() || m.isQueensideCastle()) bits.push('met le roi à l’abri (le roque)')
  return { text: `${who} ${san}${bits.length ? `. Ce coup ${bits.join(', et ')}` : ''}.`, tag }
}

/** Ce que le joueur voulait sans doute faire, ou rien si ce n'est pas clair. */
export function intent(m: Move): string | undefined {
  const g = new Chess(m.after), before = pass(m.before)
  if (m.isKingsideCastle() || m.isQueensideCastle()) return 'Tu voulais sans doute mettre ton roi à l’abri.'
  if (m.captured) return `Tu voulais sans doute prendre ${label(m.captured, false)}.`
  if (new Chess(m.before).isCheck()) return 'Tu devais répondre à l’échec.'
  if (g.isCheck()) return 'Tu voulais sans doute mettre la pression sur le roi adverse avec un échec.'
  if (before && m.piece !== 'p' && exchange(before, m.from) > 0) return `Tu voulais sans doute sauver ${label(m.piece, true)}, qui était attaqué${fem(m.piece) ? 'e' : ''}.`
  const old = new Chess(m.before)
  const hit = g.board().flat().filter((p) => p && p.color !== m.color && VALUE[p.type] > VALUE[m.piece] && g.attackers(p.square, m.color).includes(m.to) && !old.attackers(p.square, m.color).length)[0]
  if (hit) return `Tu voulais sans doute attaquer ${label(hit.type, false)}.`
  if ('nb'.includes(m.piece) && m.from[1] === (m.color === 'w' ? '1' : '8')) return `Tu voulais sans doute mettre ${label(m.piece, true)} en jeu.`
  if (m.piece === 'p' && /[de][45]/.test(m.to)) return 'Tu voulais sans doute prendre de la place au centre.'
}

/** Bilan matériel d'une suite de coups, du point de vue de `me`. */
export function material(moves: Move[], me: Color) {
  const n: Record<string, number> = {}
  let net = 0
  for (const m of moves) {
    const s = m.color === me ? 1 : -1
    if (m.captured) { n[m.captured] = (n[m.captured] ?? 0) + s; net += s * VALUE[m.captured] }
    if (m.promotion) net += s * (VALUE[m.promotion] - 1)
  }
  const list = (s: number) => (['q', 'r', 'b', 'n', 'p'] as const).filter((t) => (n[t] ?? 0) * s > 0).map((t) => {
    const k = Math.abs(n[t])
    return k > 1 ? `${k} ${NAME[t][0]}s` : `${fem(t) ? 'une' : 'un'} ${NAME[t][0]}`
  }).join(' et ')
  return { net, won: list(1), lost: list(-1) }
}
