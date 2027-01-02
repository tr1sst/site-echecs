import { Chess, type Color, type Move, type PieceSymbol, type Square } from 'chess.js'
import { french } from './rules'
import type { Line } from './levels'

export const VALUE: Record<PieceSymbol, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 }
const NAME: Record<PieceSymbol, [string, boolean]> = { p: ['pion', false], n: ['cavalier', false], b: ['fou', false], r: ['tour', true], q: ['dame', true], k: ['roi', false] }
const other = (c: Color): Color => (c === 'w' ? 'b' : 'w')
export const fem = (t: PieceSymbol) => NAME[t][1]
/** « ton cavalier » ou « le cavalier adverse ». */
export const label = (t: PieceSymbol, mine: boolean) => (mine ? `${fem(t) ? 'ta' : 'ton'} ${NAME[t][0]}` : `${fem(t) ? 'la' : 'le'} ${NAME[t][0]} adverse`)

/** Gain net, pour le camp au trait, des prises successives sur une case. */
export function exchange(g: Chess, sq: Square): number {
  // Seules les pièces qui visent la case comptent, dans l'ordre de l'échiquier. Une case vide : la prise en passant.
  const from = g.get(sq) ? g.attackers(sq, g.turn()).sort((a, b) => +b[1] - +a[1] || a.charCodeAt(0) - b.charCodeAt(0)) : undefined
  const takes = (from ? from.flatMap((square) => g.moves({ square, verbose: true })) : g.moves({ verbose: true })).filter((m) => m.to === sq && m.captured)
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

export function forked(g: Chess, m: Move) {
  if (exchange(g, m.to) > 0) return []
  const type = g.get(m.to)!.type
  const hit = g.board().flat().flatMap((p) => {
    if (!p || p.color === m.color || p.type === 'p' || !g.attackers(p.square, m.color).includes(m.to)) return []
    return p.type === 'k' || VALUE[p.type] > VALUE[type] || !g.attackers(p.square, p.color).length ? [{ type: p.type, sq: p.square }] : []
  })
  return hit.length > 1 ? hit.sort((a, b) => VALUE[b.type] - VALUE[a.type]) : []
}
const fork = (g: Chess, m: Move) => forked(g, m).map((x) => x.type)
/** Deux pièces adverses alignées devant une pièce à longue portée. */
export function ray(g: Chess, m: Move): { front: PieceSymbol; back: PieceSymbol; at: [Square, Square] } | undefined {
  const type = g.get(m.to)!.type
  if (exchange(g, m.to) > 0) return
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]].filter(([a, b]) =>
    type === 'q' || (type === 'r' && !(a && b)) || (type === 'b' && a && b))
  for (const [a, b] of dirs) {
    const seen: PieceSymbol[] = [], at: Square[] = []
    for (let x = m.to.charCodeAt(0) + a, y = +m.to[1] + b; x > 96 && x < 105 && y > 0 && y < 9; x += a, y += b) {
      const p = g.get((String.fromCharCode(x) + y) as Square)
      if (!p) continue
      if (p.color === m.color || p.type === 'p') break
      seen.push(p.type); at.push((String.fromCharCode(x) + y) as Square)
      if (seen.length === 2) break
    }
    const [front, back] = seen
    if (back && VALUE[front] !== VALUE[back] && Math.max(VALUE[front], VALUE[back]) > VALUE[type]) return { front, back, at: [at[0], at[1]] }
  }
}

export type Tag = 'mate' | 'take' | 'fork' | 'pin' | 'skewer' | 'check' | 'discover'

/** Les cases strictement entre deux cases d'une même ligne ou diagonale. */
export function between(a: Square, b: Square): Square[] {
  const x = a.charCodeAt(0), y = +a[1], dx = b.charCodeAt(0) - x, dy = +b[1] - y, n = Math.max(Math.abs(dx), Math.abs(dy))
  return dx && dy && Math.abs(dx) !== Math.abs(dy) ? [] : Array.from({ length: Math.max(0, n - 1) }, (_, i) => (String.fromCharCode(x + Math.sign(dx) * (i + 1)) + (y + Math.sign(dy) * (i + 1))) as Square)
}
/** À la découverte : en partant, la pièce jouée ouvre la ligne d'une autre, qui attaque le roi ou gagne quelque chose. */
export function unveil(m: Move): { by: PieceSymbol; on: PieceSymbol; from: Square; to: Square } | undefined {
  const g = new Chess(m.after), men = g.board().flat().filter((p) => p !== null), free = pass(m.after)
  if (m.isKingsideCastle() || m.isQueensideCastle()) return
  const found = men.filter((p) => p.color === m.color && p.square !== m.to && 'brq'.includes(p.type)).flatMap((p) => men.filter((t) => t.color !== m.color && between(p.square, t.square).includes(m.from) && g.attackers(t.square, m.color).includes(p.square)
    && (t.type === 'k' || (!!free && t.type !== 'p' && exchange(free, t.square) >= 1))).map((t) => ({ by: p.type, on: t.type, from: p.square, to: t.square })))
  return found.sort((a, b) => (b.on === 'k' ? 99 : VALUE[b.on]) - (a.on === 'k' ? 99 : VALUE[a.on]))[0]
}
const twice = (g: Chess) => g.isCheck() && g.attackers(g.findPiece({ type: 'k', color: g.turn() })[0], other(g.turn())).length > 1
/** Le nom d'un mat classique. */
function mateName(m: Move, g: Chess): string | undefined {
  const foe = g.turn(), k = g.findPiece({ type: 'k', color: foe })[0], x = k.charCodeAt(0), y = +k[1], up = foe === 'w' ? 1 : -1
  const near = (dx: number, dy: number) => { const f = x + dx, r = y + dy; return f < 97 || f > 104 || r < 1 || r > 8 ? 'bord' : g.get((String.fromCharCode(f) + r) as Square) }
  const all = [-1, 0, 1].flatMap((a) => [-1, 0, 1].map((b) => [a, b])).filter(([a, b]) => a || b)
  const own = (p: ReturnType<typeof near>) => p === 'bord' || (!!p && p.color === foe)
  if (m.piece === 'n' && !m.promotion && all.every(([a, b]) => own(near(a, b)))) return 'Mat à l’étouffée'
  if ('rq'.includes(m.promotion ?? m.piece) && y === (foe === 'w' ? 1 : 8) && +m.to[1] === y && [-1, 0, 1].every((a) => { const p = near(a, up); return p === 'bord' || (!!p && p.color === foe && p.type === 'p') })) return 'Mat du couloir'
}
/** Les mécanismes d'un coup, par leur nom, du plus remarquable au plus simple. */
export function motifs(m: Move): string[] {
  const g = new Chess(m.after), out: string[] = [], mate = g.isCheckmate() ? mateName(m, g) : undefined, open = unveil(m)
  if (mate) out.push(mate)
  if (twice(g)) out.push('Échec double')
  else if (open?.on === 'k') out.push('Échec à la découverte')
  else if (open) out.push('Attaque à la découverte')
  if (!g.isCheckmate()) {
    if (fork(g, m).length) out.push('Fourchette')
    else { const r = ray(g, m); if (r) out.push(VALUE[r.back] > VALUE[r.front] ? 'Clouage' : 'Enfilade') }
  }
  if (m.promotion && m.promotion !== 'q') out.push('Sous-promotion')
  if (m.isEnPassant()) out.push('Prise en passant')
  return out
}
/** Décrit un coup avec des faits vérifiés sur le plateau. `me` : le joueur à qui l'on parle. */
export function describe(m: Move, me: Color, prev?: Move): { text: string; tag?: Tag } {
  const g = new Chess(m.after), mine = m.color === me, theirs = !mine
  const san = french(m.san), who = mine ? 'Tu joues' : 'L’adversaire joue'
  const open = unveil(m)
  if (g.isCheckmate()) {
    const name = mateName(m, g), how = twice(g) ? ', par un échec double' : open?.on === 'k' ? ', à la découverte' : name === 'Mat du couloir' ? ', par le mat du couloir' : name ? ', à l’étouffée' : ''
    return { text: `${who} ${san} : échec et mat${how}.`, tag: 'mate' }
  }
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
  if (open && !twice(g)) {
    bits.push(open.on === 'k' ? `découvre ${label(open.by, mine)}, qui met ${label('k', theirs)} en échec (un échec à la découverte)` : `découvre ${label(open.by, mine)}, qui attaque ${label(open.on, theirs)} (une attaque à la découverte)`)
    tag = 'discover'
  }
  if (g.isCheck() && (twice(g) || open?.on !== 'k') && f[0] !== 'k' && r?.front !== 'k') {
    bits.push(g.attackers(g.findPiece({ type: 'k', color: g.turn() })[0], m.color).length > 1 ? 'donne un échec double : deux pièces visent le roi' : `met ${label('k', theirs)} en échec`)
    tag ??= 'check'
  }
  if (m.isKingsideCastle() || m.isQueensideCastle()) bits.push('met le roi à l’abri (le roque)')
  return { text: `${who} ${san}${bits.length ? `. Ce coup ${bits.join(', et ')}` : ''}.`, tag }
}

/** Le but visible d'un coup, à l'infinitif, ou rien si ce n'est pas clair. */
export function purpose(m: Move): string | undefined {
  const g = new Chess(m.after), before = pass(m.before)
  if (m.isKingsideCastle() || m.isQueensideCastle()) return 'mettre ton roi à l’abri'
  if (m.captured) return `prendre ${label(m.captured, false)}`
  if (new Chess(m.before).isCheck()) return
  if (g.isCheck()) return 'mettre la pression sur le roi adverse avec un échec'
  if (before && m.piece !== 'p' && exchange(before, m.from) > 0) return `sauver ${label(m.piece, true)}, qui était attaqué${fem(m.piece) ? 'e' : ''}`
  const old = new Chess(m.before)
  const hit = g.board().flat().filter((p) => p && p.color !== m.color && VALUE[p.type] > VALUE[m.piece] && g.attackers(p.square, m.color).includes(m.to) && !old.attackers(p.square, m.color).length)[0]
  if (hit) return `attaquer ${label(hit.type, false)}`
  if ('nb'.includes(m.piece) && m.from[1] === (m.color === 'w' ? '1' : '8')) return `mettre ${label(m.piece, true)} en jeu`
  if (m.piece === 'p' && /[de][45]/.test(m.to)) return 'prendre de la place au centre'
}
/** Ce que le joueur voulait sans doute faire. */
export function intent(m: Move): string | undefined {
  const p = purpose(m)
  return p ? `Tu voulais sans doute ${p}.` : new Chess(m.before).isCheck() ? 'Tu devais répondre à l’échec.' : undefined
}

/** À quoi sert un bon coup qui ne prend rien : de quoi le retenir, avec des faits du plateau. `next` : mon coup suivant dans la suite du moteur. */
export function worth(m: Move, next?: Move): string | undefined {
  const p = purpose(m)
  if (p) return `Son but : ${p}.`
  const was = pass(m.before) ? new Chess(m.before) : undefined, free = pass(m.after), foe = other(m.color)
  if (!was) return m.piece === 'k' ? 'Il sort ton roi de l’échec, vers la case la plus sûre.' : 'Il pare l’échec au mieux.'
  // Ce qui était en prise et ne l'est plus.
  const danger = loose(pass(m.before)!)[0]
  if (danger && !loose(new Chess(m.after)).some((x) => x.square === danger.square)) return `Il protège ${label(danger.type, true)} en ${danger.square}, qui était en danger.`
  if (next?.captured) return `Il prépare ${french(next.san)}, qui prend ${label(next.captured, false)}.`
  if (free && 'rbqn'.includes(m.piece)) {
    const a = was.moves({ square: m.from, verbose: true }).length, b = free.moves({ square: m.to, verbose: true }).length
    if (m.piece === 'r' && !files(was, m.color)[m.to.charCodeAt(0) - 97]) return `Il place ta tour sur la colonne ${m.to[0]}, libre de tes pions : de là, elle voit loin.`
    if (b >= a + 2) return `Depuis ${m.to}, ${label(m.piece, true)} a ${b} coups possibles, contre ${a} avant.`
  }
  if (m.piece === 'p' && new Chess(m.after).board().flat().some((q) => q && q.color === foe && q.type !== 'p' && new Chess(m.after).attackers(q.square, m.color).includes(m.to))) return 'Ton pion chasse une pièce adverse.'
  if (m.piece === 'k') return 'Il met ton roi sur une case plus sûre ou plus active.'
  if (next && /[+#]/.test(next.san)) return `Il prépare ${french(next.san)}.`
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
  // Un cavalier contre un fou, c'est un échange égal : on ne parle que de ce qui reste.
  while ((n.b ?? 0) * (n.n ?? 0) < 0) { const s = Math.sign(n.b); n.b -= s; n.n += s }
  const list = (s: number) => (['q', 'r', 'b', 'n', 'p'] as const).filter((t) => (n[t] ?? 0) * s > 0).map((t) => {
    const k = Math.abs(n[t])
    return k > 1 ? `${k} ${NAME[t][0]}s` : `${fem(t) ? 'une' : 'un'} ${NAME[t][0]}`
  }).join(' et ')
  return { net, won: list(1), lost: list(-1) }
}

const files = (g: Chess, c: Color) => { const n = Array(8).fill(0); for (const p of g.board().flat()) if (p?.color === c && p.type === 'p') n[p.square.charCodeAt(0) - 97]++; return n as number[] }
/** Colonnes des pions isolés. */
const alone = (n: number[]) => n.flatMap((k, i) => (k && !n[i - 1] && !n[i + 1] ? [i] : []))
/** Pièces de `c` qui ne peuvent plus bouger librement parce que le roi ou la dame est derrière. */
function pinned(g: Chess, c: Color) {
  const out: { sq: Square; type: PieceSymbol; back: PieceSymbol }[] = [], foe = other(c)
  for (const p of g.board().flat()) {
    if (!p || p.color !== foe || !'brq'.includes(p.type)) continue
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      if (p.type === 'r' && a && b || p.type === 'b' && !(a && b)) continue
      let first: { sq: Square; type: PieceSymbol } | undefined
      for (let x = p.square.charCodeAt(0) + a, y = +p.square[1] + b; x > 96 && x < 105 && y > 0 && y < 9; x += a, y += b) {
        const q = g.get((String.fromCharCode(x) + y) as Square)
        if (!q) continue
        if (q.color === foe) break
        if (!first) { if (q.type === 'k') break; first = { sq: (String.fromCharCode(x) + y) as Square, type: q.type }; continue }
        if (q.type === 'k' || q.type === 'q' && VALUE[first.type] < 9 && p.type !== 'q') out.push({ ...first, back: q.type })
        break
      }
    }
  }
  return out
}
const shield = (g: Chess, c: Color) => {
  const k = g.findPiece({ type: 'k', color: c })[0], up = c === 'w' ? 1 : -1
  return g.board().flat().filter((p) => p && p.color === c && p.type === 'p' && Math.abs(p.square.charCodeAt(0) - k.charCodeAt(0)) < 2 && [1, 2].includes((+p.square[1] - +k[1]) * up)).length
}
/**
 * Ce que le coup joué abîme durablement, par rapport au bon coup : des faits visibles sur le plateau,
 * au bout de la suite calculée. Du plus grave au plus léger.
 */
export function harm(m: Move, punish: Move[], best: Move[]): string[] {
  const me = m.color, was = new Chess(m.before), now = new Chess(m.after), end = new Chess(punish.at(-1)?.after ?? m.after), alt = new Chess(best.at(-1)?.after ?? m.before)
  const out: string[] = [], letter = (i: number) => 'abcdefgh'[i]
  const wasPinned = new Set(pinned(was, me).map((p) => p.sq)), pin = pinned(now, me).concat(pinned(end, me)).find((p) => !wasPinned.has(p.sq) && !pinned(alt, me).some((q) => q.sq === p.sq))
  if (pin) out.push(`${label(pin.type, true)} en ${pin.sq} se retrouve cloué${fem(pin.type) ? 'e' : ''} : derrière, il y a ${label(pin.back, true)}`)
  const c0 = was.getCastlingRights(me), c1 = end.getCastlingRights(me), c2 = alt.getCastlingRights(me), safe = [...punish, m].some((x) => x.color === me && x.san.startsWith('O-O'))
  if ((c0.k || c0.q) && !c1.k && !c1.q && !safe && (c2.k || c2.q || best.some((x) => x.color === me && x.san.startsWith('O-O')))) out.push('ton roi ne peut plus roquer : il reste au centre, exposé aux échecs')
  const s = shield(was, me) - shield(end, me)
  if (s > 0 && shield(alt, me) > shield(end, me)) out.push('les pions qui protégeaient ton roi ont bougé, et l’adversaire a des lignes pour l’attaquer')
  const f0 = files(was, me), f1 = files(end, me), f2 = files(alt, me)
  const twin = f1.findIndex((n, i) => n > 1 && n > f0[i] && n > f2[i])
  if (twin >= 0) out.push(`tu te retrouves avec des pions doublés sur la colonne ${letter(twin)} : ils se gênent et ne peuvent plus se défendre entre eux`)
  const solo = alone(f1).find((i) => !alone(f0).includes(i) && !alone(f2).includes(i))
  if (solo !== undefined && twin < 0) out.push(`ton pion ${letter(solo)} devient isolé : plus aucun pion ne peut le défendre, et tes pièces devront s’en charger`)
  const n = +m.before.split(' ')[5]
  if (n <= 12 && !m.captured) {
    if (m.piece === 'q' && n <= 6) out.push('ta dame sort trop tôt : l’adversaire va la chasser en sortant ses pièces, et tu perdras des coups')
    else if ('nb'.includes(m.piece) && !['1', '8'].includes(m.from[1])) out.push(`tu bouges une deuxième fois ${label(m.piece, true)} pendant que d’autres pièces attendent encore de sortir`)
    else if (m.piece === 'p' && 'ah'.includes(m.from[0])) out.push('ce pion de bord n’aide ni ton centre, ni tes pièces, ni ton roi : l’adversaire gagne un coup de développement')
    if (m.piece === 'n' && 'ah'.includes(m.to[0])) out.push('au bord, ton cavalier contrôle moitié moins de cases qu’au centre')
  }
  const reach = (g: Chess, c: Color) => { const t = g.turn() === c ? g : pass(g.fen()); return t ? t.moves({ verbose: true }).filter((x) => x.piece === m.piece && x.piece !== 'p').length : 0 }
  if (!out.length && m.piece !== 'p' && m.piece !== 'k' && !was.isCheck() && !now.isCheck()) { const a = reach(was, me), b = reach(now, me); if (b < a - 2) out.push(`${label(m.piece, true)} contrôle moins de cases qu’avant : ${fem(m.piece) ? 'elle' : 'il'} devient passi${fem(m.piece) ? 've' : 'f'}`) }
  const hit = punish[0]
  if (!out.length && hit) {
    const p = purpose(hit)
    if (p && !hit.captured) out.push(`tu laisses à l’adversaire ${french(hit.san)}, qui lui permet de ${p.replace('ton roi', 'son roi').replace(/\bton /g, 'son ').replace(/\bta /g, 'sa ').replace('le roi adverse', 'ton roi').replace(/\ble (\w+) adverse/, 'ton $1').replace(/\bla (\w+) adverse/, 'ta $1')}`)
  }
  return out.slice(0, 2)
}
/** Indices : 1, où regarder. 2, le mécanisme. Le troisième montre le coup. */
export function clue(m: Move, n: number): string {
  const { tag } = describe(m, m.color), p = purpose(m), piece = label(m.piece, true)
  if (n === 1) return m.san.endsWith('#') ? 'Regarde le roi adverse : combien de cases lui reste-t-il ?' : /\+/.test(m.san) ? 'Commence par passer en revue tous tes échecs.'
    : m.captured ? 'Regarde bien tes prises possibles.' : new Chess(m.before).isCheck() ? 'Ton roi est en échec : fuir, bloquer ou prendre ?'
    : p?.startsWith('sauver') ? 'Une de tes pièces est en danger. Laquelle ?' : m.isKingsideCastle() || m.isQueensideCastle() ? 'Pense à la sécurité de ton roi.' : `Et si tu faisais travailler ${piece} ?`
  const idea = m.san.endsWith('#') ? 'Le roi adverse est enfermé : un seul échec bien placé suffit à mater.'
    : tag === 'fork' ? 'Le mécanisme : une fourchette. Cherche la case d’où une pièce en attaque deux.'
    : tag === 'pin' ? 'Le mécanisme : un clouage. Aligne-toi sur une pièce adverse qui en cache une plus importante.'
    : tag === 'discover' ? 'Le mécanisme : une découverte. Une pièce s’écarte et libère celle de derrière.'
    : tag === 'skewer' ? 'Le mécanisme : une enfilade. Attaque la grosse pièce, celle de derrière tombera.'
    : m.captured ? `Le mécanisme : compter. ${cap(label(m.captured, false))} n’est pas assez défendu${fem(m.captured) ? 'e' : ''}, ou sa prise ouvre une suite.`
    : /\+/.test(m.san) ? 'Le mécanisme : l’échec force la réponse, et la suite devient prévisible.'
    : p ? `L’idée : ${p}.` : 'L’idée : donner une meilleure case à ta pièce la moins active.'
  return `${idea} ${n === 2 ? `La pièce à jouer est ${piece}, en ${m.from}.` : ''}`.trim()
}
const cap = (s: string) => s[0].toUpperCase() + s.slice(1)
/** Pourquoi ce coup est la solution, avec ce qu'il prépare. */
export function reason(m: Move, next: Move | undefined, me: Color): string {
  const d = describe(m, me).text, forced = new Chess(m.after)
  if (m.san.endsWith('#') && twice(new Chess(m.after))) return `${d} Deux pièces visent le roi en même temps : en prendre une ou en bloquer une ne suffit pas.`
  if (m.san.endsWith('#')) return `${d} Le roi ne peut ni fuir, ni bloquer, ni prendre la pièce qui l’attaque.`
  const n = forced.moves().length
  const why = n === 1 ? ' L’adversaire n’a qu’une seule réponse possible.' : forced.isCheck() && n < 4 ? ` L’adversaire n’a que ${n} réponses.` : ''
  if (opens(m) && m.captured === undefined) return `${d} Attention, il ouvre un peu ton roi : ici ça tient, mais surveille les attaques de ce côté.`
  const idea = !/Ce coup/.test(d) && purpose(m) ? ` L’idée : ${purpose(m)}.` : ''
  return d + idea + why + (next && !why && m.captured === undefined && !idea && !/Ce coup/.test(d) ? ' C’est un coup de préparation : regarde ce qu’il menace au coup suivant.' : '')
}
/** Ce coup avance loin un pion qui protège le roi roqué, alors que la dame adverse est encore là. */
export function opens(m: Move): boolean {
  if (m.piece !== 'p' || (m.color === 'w' ? +m.to[1] : 9 - +m.to[1]) < 4) return false
  const all = new Chess(m.before).board().flat(), king = all.find((p) => p?.type === 'k' && p.color === m.color)!.square
  const file = (s: string) => s.charCodeAt(0) - 97, side = file(king)
  return king[1] === (m.color === 'w' ? '1' : '8') && side !== 3 && side !== 4 && Math.abs(file(m.from) - side) < 2 && all.some((p) => p?.type === 'q' && p.color !== m.color)
}
/** Le coup à conseiller : à force presque égale, celui qui garde le roi à l'abri plutôt que celui qui l'ouvre. */
export function safer(lines: Line[] | undefined, fen: string): Line | undefined {
  const [a, b] = lines ?? []
  if (!a || !b || !a.move || !b.move || !('cp' in a.score) || !('cp' in b.score) || a.score.cp - b.score.cp > 30) return a
  return opens(new Chess(fen).move(a.move)) && !opens(new Chess(fen).move(b.move)) ? b : a
}
