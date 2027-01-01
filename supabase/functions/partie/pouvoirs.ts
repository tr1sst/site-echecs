import { Chess, type Color, type Move, type PieceSymbol, type Square } from 'npm:chess.js@1.4.0'

/** Le jeu des pouvoirs : de vrais échecs, et trois pouvoirs par joueur, qui servent une fois chacun.
 *  Le même code sert sur le site et sur le serveur, qui vérifie chaque action. Un pouvoir ne fait jamais échec et ne prend jamais une dame ni une tour. */
export const POWERS = {
  double: { name: 'Double pas', text: 'Joue deux coups d’affilée, sans prendre.', steps: ['Ta première pièce', 'Où va-t-elle ?', 'Ta deuxième pièce', 'Où va-t-elle ?'] },
  swap: { name: 'Échange', text: 'Deux de tes pièces changent de place.', steps: ['La première pièce', 'La deuxième'] },
  warp: { name: 'Téléportation', text: 'Une de tes pièces saute sur une case vide de ta moitié.', steps: ['La pièce à déplacer', 'Sa nouvelle case'] },
  back: { name: 'Retour', text: 'Un cavalier ou un fou perdu revient chez lui.', steps: ['Où revient-il ?'] },
  ghost: { name: 'Fantôme', text: 'Ta dame, ta tour ou ton fou traverse une de tes pièces.', steps: ['La pièce qui traverse', 'Où va-t-elle ?'] },
  hop: { name: 'Cavalerie', text: 'Une de tes pièces bouge comme un cavalier.', steps: ['La pièce qui saute', 'Où va-t-elle ?'] },
  shield: { name: 'Bouclier', text: 'Ta pièce ne peut pas être prise au prochain coup. Tu joues juste après.', steps: ['La pièce à protéger'] },
  freeze: { name: 'Gel', text: 'Une pièce adverse ne peut pas bouger au prochain coup. Tu joues juste après.', steps: ['La pièce à geler'] },
  knight: { name: 'Adoubement', text: 'Un de tes pions devient un cavalier.', steps: ['Le pion à transformer'] },
  turn: { name: 'Trahison', text: 'Un pion adverse passe dans ton camp. Il faut avoir déjà perdu un pion.', steps: ['Le pion qui trahit'] },
  charge: { name: 'Sprint', text: 'Un de tes pions avance jusqu’à trois cases, sans aller au bout.', steps: ['Le pion qui court', 'Où s’arrête-t-il ?'] },
  recall: { name: 'Renvoi', text: 'Un cavalier, un fou ou une tour adverse rentre à sa case de départ. Tu joues juste après.', steps: ['La pièce à renvoyer'] },
  mirror: { name: 'Miroir', text: 'Une de tes pièces passe de l’autre côté de l’échiquier, sur la même rangée.', steps: ['La pièce à faire passer'] },
  push: { name: 'Bourrasque', text: 'Une pièce adverse, sauf le roi et la dame, recule d’une case. Tu joues juste après.', steps: ['La pièce à repousser'] },
  morph: { name: 'Métamorphose', text: 'Ton cavalier devient un fou, ou ton fou un cavalier. Il faut avoir déjà perdu un pion. Tu joues juste après.', steps: ['La pièce à transformer'] },
  lure: { name: 'Appât', text: 'Un pion adverse avance d’une case. Tu joues juste après.', steps: ['Le pion à attirer'] },
  stride: { name: 'Évasion', text: 'Ton roi saute sur une case vide, à deux cases de lui au plus.', steps: ['Où va ton roi ?'] },
  pawn: { name: 'Renfort', text: 'Un pion perdu revient sur sa rangée de départ.', steps: ['Où revient-il ?'] },
} satisfies Record<string, { name: string; text: string; steps: string[] }>
export type Power = keyof typeof POWERS
type Two<T> = Record<Color, T>
export type State = {
  seed: number; fen: string; /** Coups joués par chacun. */ n: Two<number>; picks: Two<Power[]>; used: Two<Power[]>; lost: Two<PieceSymbol[]>
  /** Bouclier et gel : valables pendant le coup de l'adversaire de `by`. */
  guard?: { sq: Square; by: Color }; ice?: { sq: Square; by: Color }
  log: { by: Color; k?: Power; san?: string; from?: Square; to?: Square }[]; seen: Record<string, number>; over?: { winner: Color | null; reason: string }
}
export type Action = { t: 'pick'; k: Power } | { t: 'move'; from: Square; to: Square; promotion?: string } | { t: 'power'; k: Power; at: Square[] }

/** Un pouvoir au départ, un autre après 8 coups, le dernier après 16. Aucun ne sert avant d'avoir joué 3 coups. */
export const ROUNDS: Two<number[]> = { w: [0, 8, 16], b: [0, 8, 16] }, CALM: Two<number> = { w: 3, b: 3 }
const START = new Chess().fen(), other = (c: Color): Color => (c === 'w' ? 'b' : 'w'), load = (fen: string) => new Chess(fen, { skipValidation: true })
export const fresh = (seed: number): State => ({ seed, fen: START, n: { w: 0, b: 0 }, picks: { w: [], b: [] }, used: { w: [], b: [] }, lost: { w: [], b: [] }, log: [], seen: {} })
/** Les pouvoirs mélangés : les deux joueurs choisissent toujours dans les trois mêmes. */
export function deck(seed: number) {
  const l = Object.keys(POWERS) as Power[]
  let a = seed | 0
  const r = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
  for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [l[i], l[j]] = [l[j], l[i]] }
  return l
}
export const turnOf = (s: State) => s.fen.split(' ')[1] as Color
export const hand = (s: State, c: Color) => s.picks[c].filter((k) => !s.used[c].includes(k))
/** Les trois pouvoirs proposés, s'il y a un choix à faire. */
export const offer = (s: State, c: Color) => { const i = s.picks[c].length; return i < ROUNDS[c].length && s.n[c] >= ROUNDS[c][i] && !s.over ? deck(s.seed).slice(i * 3, i * 3 + 3) : undefined }
export const ready = (s: State) => s.picks.w.length > 0 && s.picks.b.length > 0

const iced = (s: State, by: Color, q?: Square) => !!s.ice && s.ice.by !== by && s.ice.sq === q
/** La pièce prise : en passant, elle n'est pas sur la case d'arrivée. */
const prey = (m: Move) => (m.flags.includes('e') ? m.to[0] + m.from[1] : m.to) as Square
/** La tour qui bouge dans un roque : d'où, et vers où. */
const rook = (m: Move): [Square, Square] | undefined => (/[kq]/.test(m.flags) ? [(m.flags.includes('k') ? 'h' : 'a') + m.from[1], (m.flags.includes('k') ? 'f' : 'd') + m.from[1]] as [Square, Square] : undefined)
const held = (s: State, by: Color, q: Square) => !!s.guard && s.guard.by !== by && s.guard.sq === q
/** Les coups permis : ceux des échecs, moins le gel et le bouclier. S'il n'en reste aucun, le gel et le bouclier cèdent. */
export function moves(s: State): Move[] {
  const all = load(s.fen).moves({ verbose: true }), by = turnOf(s), fine = all.filter((m) => !iced(s, by, m.from) && !iced(s, by, rook(m)?.[0]) && !(m.captured && held(s, by, prey(m))))
  return fine.length ? fine : all
}

const file = (q: Square) => q.charCodeAt(0) - 97, rank = (q: Square) => +q[1], name = (x: number, y: number) => (x >= 0 && x < 8 && y > 0 && y < 9 ? 'abcdefgh'[x] + y : undefined) as Square | undefined
const SQUARES = Array.from({ length: 64 }, (_, i) => name(i % 8, (i >> 3) + 1)!)
const HOMES: Partial<Record<PieceSymbol, string>> = { n: 'bg', b: 'cf', r: 'ah' }
const home = (p: PieceSymbol, c: Color) => [...(HOMES[p] ?? '')].map((f) => (f + (c === 'w' ? 1 : 8)) as Square)
/** Rend la main à l'adversaire. Rien si un roi est attaqué ou si un pion est mal placé. */
function seal(g: Chess, by: Color): string | undefined {
  const foe = other(by), kings = [g.findPiece({ type: 'k', color: by })[0], g.findPiece({ type: 'k', color: foe })[0]]
  if (!kings[0] || !kings[1] || g.isAttacked(kings[0], foe) || g.isAttacked(kings[1], by)) return
  // Jamais plus de pièces qu'une vraie partie ne le permet : Stockfish refuse ces positions.
  for (const c of [by, foe]) { const own = g.board().flat().filter((p) => p?.color === c); const n = (x: PieceSymbol) => own.filter((p) => p!.type === x).length; if (n('p') + Math.max(0, n('q') - 1) + Math.max(0, n('r') - 2) + Math.max(0, n('b') - 2) + Math.max(0, n('n') - 2) > 8) return }
  if (SQUARES.some((q) => (rank(q) === 1 || rank(q) === 8) && g.get(q)?.type === 'p')) return
  const f = g.fen().split(' '), is = (q: Square, t: PieceSymbol, c: Color) => { const p = g.get(q); return p?.type === t && p.color === c }
  const rights = [...f[2]].filter((x) => { const c = x < 'a' ? 'w' : 'b', r = c === 'w' ? 1 : 8; return x !== '-' && is(('e' + r) as Square, 'k', c) && is(((x.toLowerCase() === 'k' ? 'h' : 'a') + r) as Square, 'r', c) }).join('')
  return [f[0], foe, rights || '-', '-', '0', by === 'b' ? +f[5] + 1 : f[5]].join(' ')
}
type Cast = { fen: string; free?: 'guard' | 'ice' | 'again'; from?: Square; to?: Square; took?: PieceSymbol; back?: PieceSymbol }
const DIAG = [[1, 1], [1, -1], [-1, 1], [-1, -1]], LINE = [[1, 0], [-1, 0], [0, 1], [0, -1]], HOP = [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]]
/** Ce que fait un pouvoir sur ces cases, ou rien si ce n'est pas permis. */
export function cast(s: State, k: Power, at: Square[]): Cast | undefined {
  if (at.length !== POWERS[k].steps.length || at.some((q) => !SQUARES.includes(q))) return
  const by = turnOf(s), foe = other(by), g = load(s.fen), [a, b] = at, p = a && g.get(a), q = b && g.get(b), mine = p?.color === by, half = (x: Square) => (by === 'w' ? rank(x) < 5 : rank(x) > 4)
  const end = (x: Omit<Cast, 'fen'> = {}): Cast | undefined => { const fen = seal(g, by); return fen ? { fen, ...x } : undefined }
  /** La main ne change pas de camp : il joue juste après. */
  const again = (from: Square, to: Square): Cast | undefined => {
    const f = seal(g, by)?.split(' '); if (!f) return
    const fen = [f[0], by, f[2], '-', '0', s.fen.split(' ')[5]].join(' ')
    return load(fen).moves().length ? { fen, free: 'again', from, to } : undefined
  }
  const shift = (t?: Square) => { if (!t || g.get(t)) return; g.remove(a); g.put(p!, t); return t }
  const slide = (): Cast | undefined => { if (q && (q.color === by || 'kqr'.includes(q.type) || held(s, by, b))) return; g.remove(a); g.remove(b); g.put(p!, b); return end({ from: a, to: b, took: q?.type }) }
  if (iced(s, by, a) || (k === 'swap' && iced(s, by, b))) return
  switch (k) {
    case 'shield': return mine && p!.type !== 'k' ? { fen: s.fen, free: 'guard', from: a, to: a } : undefined
    case 'freeze': return p?.color === foe && p.type !== 'k' && p.type !== 'q' ? { fen: s.fen, free: 'ice', from: a, to: a } : undefined
    case 'double': {
      const quiet = (l: Move[], f: Square, t: Square) => l.find((m) => m.from === f && m.to === t && !m.captured && !m.promotion && !/[kq]/.test(m.flags))
      const one = quiet(moves(s), a, b); if (!one || load(one.after).isCheck()) return
      const f = one.after.split(' '), two = quiet(load([f[0], by, f[2], '-', f[4], f[5]].join(' ')).moves({ verbose: true }), at[2], at[3])
      if (!two || iced(s, by, two.from) || (two.from === one.to && two.to === one.from)) return
      g.load(two.after, { skipValidation: true }); return end({ from: at[2], to: at[3] })
    }
    case 'swap': if (!mine || q?.color !== by || SQUARES.indexOf(a) >= SQUARES.indexOf(b) || p!.type === q.type) return; g.remove(a); g.remove(b); g.put(p!, b); g.put(q, a); return end({ from: a, to: b })
    case 'warp': if (!mine || 'kp'.includes(p!.type) || q || !half(b)) return; g.remove(a); g.put(p!, b); return end({ from: a, to: b })
    case 'back': { const t = (['n', 'b'] as const).find((t) => home(t, by).includes(a)); if (!t || p || !s.lost[by].includes(t)) return; g.put({ type: t, color: by }, a); return end({ from: a, to: a, back: t }) }
    case 'ghost': {
      if (!mine || !'qrb'.includes(p!.type)) return
      const dx = Math.sign(file(b) - file(a)), dy = Math.sign(rank(b) - rank(a)), far = Math.max(Math.abs(file(b) - file(a)), Math.abs(rank(b) - rank(a))), ways = p!.type === 'q' ? [...DIAG, ...LINE] : p!.type === 'b' ? DIAG : LINE
      if (!far || name(file(a) + dx * far, rank(a) + dy * far) !== b || !ways.some(([x, y]) => x === dx && y === dy)) return
      let crossed = 0
      for (let i = 1; i < far; i++) { const c = g.get(name(file(a) + dx * i, rank(a) + dy * i)!); if (c && c.color !== by) return; if (c) crossed++ }
      return crossed === 1 ? slide() : undefined
    }
    case 'hop': return mine && p!.type !== 'n' && p!.type !== 'k' && HOP.some(([x, y]) => name(file(a) + x, rank(a) + y) === b) ? slide() : undefined
    case 'knight': if (!mine || p!.type !== 'p') return; g.remove(a); g.put({ type: 'n', color: by }, a); return end({ from: a, to: a })
    case 'turn': if (p?.color !== foe || p.type !== 'p' || held(s, by, a) || (by === 'w' ? rank(a) > 6 : rank(a) < 3)) return; g.remove(a); g.put({ type: 'p', color: by }, a); return end({ from: a, to: a })
    case 'charge': {
      const d = by === 'w' ? 1 : -1, n = (rank(b) - rank(a)) * d
      if (!mine || p!.type !== 'p' || file(a) !== file(b) || n < 1 || n > 3 || rank(b) < 2 || rank(b) > 7) return
      for (let i = 1; i <= n; i++) if (g.get(name(file(a), rank(a) + d * i)!)) return
      g.remove(a); g.put(p!, b); return end({ from: a, to: b })
    }
    case 'recall': {
      if (p?.color !== foe || !HOMES[p.type]) return
      const h = home(p.type, foe), t = h.includes(a) ? undefined : h.find((x) => !g.get(x)); if (!t) return
      g.remove(a); g.put(p, t); return again(a, t)
    }
    case 'mirror': { const t = mine && p!.type !== 'k' ? shift(name(7 - file(a), rank(a))) : undefined; return t && end({ from: a, to: t }) }
    case 'push': { const t = p?.color === foe && !'kq'.includes(p.type) ? shift(name(file(a), rank(a) + (foe === 'w' ? -1 : 1))) : undefined; return t && again(a, t) }
    case 'lure': { const t = p?.color === foe && p.type === 'p' ? shift(name(file(a), rank(a) + (foe === 'w' ? 1 : -1))) : undefined; return t && again(a, t) }
    case 'morph': if (!mine || !'nb'.includes(p!.type)) return; g.remove(a); g.put({ type: p!.type === 'n' ? 'b' : 'n', color: by }, a); return again(a, a)
    case 'stride': { const k = g.findPiece({ type: 'k', color: by })[0]; if (p || iced(s, by, k) || Math.max(Math.abs(file(k) - file(a)), Math.abs(rank(k) - rank(a))) > 2) return; g.remove(k); g.put({ type: 'k', color: by }, a); return end({ from: k, to: a }) }
    case 'pawn': if (p || rank(a) !== (by === 'w' ? 2 : 7) || !s.lost[by].includes('p')) return; g.put({ type: 'p', color: by }, a); return end({ from: a, to: a, back: 'p' })
  }
}
/** Toutes les façons de se servir d'un pouvoir maintenant. */
export function ways(s: State, k: Power): Square[][] {
  const by = turnOf(s), g = load(s.fen), own = SQUARES.filter((q) => g.get(q)?.color === by), foe = SQUARES.filter((q) => g.get(q) && g.get(q)!.color !== by), free = SQUARES.filter((q) => !g.get(q)), pairs = (l: Square[], m: Square[]) => l.flatMap((a) => m.map((b) => [a, b]))
  const quiet = (l: Move[]) => l.filter((m) => !m.captured && !m.promotion && !/[kq]/.test(m.flags))
  // Le double pas a des centaines de suites : on les lit d'un trait, sans tout revérifier une par une.
  if (k === 'double') return quiet(moves(s)).flatMap((m) => {
    const f = m.after.split(' '); if (load(m.after).isCheck()) return []
    return quiet(load([f[0], by, f[2], '-', f[4], f[5]].join(' ')).moves({ verbose: true })).flatMap((x) => {
      if ((x.from === m.to && x.to === m.from) || iced(s, by, x.from)) return []
      const g = load(x.after); return g.isCheck() ? [] : [[m.from, m.to, x.from, x.to]]
    })
  })
  const list: Square[][] = k === 'swap' ? pairs(own, own) : k === 'warp' || k === 'charge' ? pairs(own, free) : k === 'ghost' || k === 'hop' ? pairs(own, [...free, ...foe])
    : k === 'back' ? [...home('n', by), ...home('b', by)].map((q) => [q]) : ['shield', 'knight', 'mirror', 'morph'].includes(k) ? own.map((q) => [q]) : k === 'stride' || k === 'pawn' ? free.map((q) => [q]) : foe.map((q) => [q])
  return list.filter((at) => cast(s, k, at))
}
export const mayCast = (s: State, c: Color) => !s.over && ready(s) && turnOf(s) === c && s.n[c] >= CALM[c] && !offer(s, c) && !(s.log.at(-1)?.by === c && s.log.at(-1)?.k)

/** Joue une action, ou explique pourquoi elle est refusée. L'état reçu n'est jamais modifié. */
export function act(before: State, by: Color, a: Action): State {
  const no = (m: string): never => { throw Error(m) }, s = structuredClone(before)
  if (s.over) no('La partie est finie.')
  if (a.t === 'pick') { if (!offer(s, by)?.includes(a.k)) no('Ce pouvoir n’est pas proposé.'); s.picks[by].push(a.k); return s }
  if (turnOf(s) !== by) no('Ce n’est pas ton tour.')
  if (!ready(s)) no('Ton adversaire choisit son pouvoir.')
  if (offer(s, by)) no('Choisis d’abord ton pouvoir.')
  const foe = other(by), take = (t?: PieceSymbol) => { if (t) s.lost[foe].push(t) }
  let from: Square | undefined, to: Square | undefined, tower: [Square, Square] | undefined
  if (a.t === 'move') {
    const m = moves(s).find((x) => x.from === a.from && x.to === a.to && (x.promotion ?? '') === (x.promotion ? a.promotion ?? '' : '')) ?? no('Ce coup n’est pas permis.')
    take(m.captured); s.fen = m.after; ({ from, to } = m); tower = rook(m); s.log.push({ by, san: m.san, from, to })
  } else {
    if (!hand(s, by).includes(a.k)) no('Tu n’as pas ce pouvoir.')
    if (s.n[by] < CALM[by]) no('Les pouvoirs s’ouvrent après 3 coups.')
    if (s.log.at(-1)?.by === by && s.log.at(-1)?.k) no('Un seul pouvoir par tour.')
    const c = cast(s, a.k, a.at) ?? no('Ce pouvoir ne peut pas servir là.')
    s.used[by].push(a.k); s.log.push({ by, k: a.k, from: c.from, to: c.to })
    if (c.free) { if (c.free === 'again') { s.fen = c.fen; if (s.guard && s.guard.sq === c.from && c.to) s.guard.sq = c.to } else s[c.free] = { sq: a.at[0], by }; return s }
    take(c.took); if (c.back) s.lost[by].splice(s.lost[by].indexOf(c.back), 1)
    s.fen = c.fen; ({ from, to } = c)
  }
  s.n[by]++
  if (s.guard?.by === by) { if (s.guard.sq === from && to) s.guard.sq = to; else if (s.guard.sq === tower?.[0]) s.guard.sq = tower[1] } else delete s.guard
  if (s.ice?.by !== by) delete s.ice
  const g = load(s.fen), key = s.fen.split(' ').slice(0, 4).join(' ') + s.used.w.length + s.used.b.length
  s.seen[key] = (s.seen[key] ?? 0) + 1
  if (!g.moves().length) s.over = g.isCheck() ? { winner: by, reason: 'mate' } : { winner: null, reason: 'stalemate' }
  else if (s.seen[key] > 2) s.over = { winner: null, reason: 'repetition' }
  else if (+s.fen.split(' ')[4] >= 100) s.over = { winner: null, reason: 'fifty' }
  else if (g.isInsufficientMaterial() && !hand(s, 'w').length && !hand(s, 'b').length) s.over = { winner: null, reason: 'material' }
  return s
}
