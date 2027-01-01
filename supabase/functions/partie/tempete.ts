import { Chess, type Color, type Move, type PieceSymbol, type Square } from 'npm:chess.js@1.4.0'

/** La Tempête : de vrais échecs, mais tous les 7 coups l'échiquier change, pour les deux joueurs à la fois. On sait toujours ce qui arrive.
 *  Le même code sert sur le site et sur le serveur. Une tempête ne met jamais un roi en échec : la pièce qui le ferait reste où elle est. */
export const STORMS = {
  bolt: { name: 'Foudre', text: 'Tout ce qui se trouve sur les deux cases visées disparaît, sauf un roi.' },
  tide: { name: 'Marée haute', text: 'Tous les pions avancent d’une case, si la place est libre.' },
  ebb: { name: 'Marée basse', text: 'Tous les pions reculent d’une case, si la place est libre.' },
  morph: { name: 'Carnaval', text: 'Les cavaliers deviennent des fous, et les fous des cavaliers.' },
  spin: { name: 'Tourbillon', text: 'Les quatre cases du centre tournent d’un quart de tour.' },
  east: { name: 'Vent d’est', text: 'Au milieu de l’échiquier, tout glisse d’une case vers la colonne a.' },
  west: { name: 'Vent d’ouest', text: 'Au milieu de l’échiquier, tout glisse d’une case vers la colonne h.' },
  crown: { name: 'Coup de chance', text: 'Dans chaque camp, le pion le plus avancé devient un cavalier.' },
  thrones: { name: 'Coup d’État', text: 'Chaque roi échange sa place avec sa dame.' },
  home: { name: 'Retour au port', text: 'Les cavaliers et les fous rentrent à leur case de départ, si elle est libre.' },
  help: { name: 'Renforts', text: 'Chaque camp qui a perdu un pion en retrouve un, sur la case visée.' },
} satisfies Record<string, { name: string; text: string }>
export type Weather = keyof typeof STORMS
/** Ce qui arrive : la tempête, et les cases visées quand il y en a. */
export type Forecast = { k: Weather; at: Square[] }
export type Storm = {
  seed: number; fen: string; /** Coups joués, les deux camps ensemble. */ n: number; lost: Record<Color, PieceSymbol[]>
  /** Un coup, ou une tempête avec l'échiquier juste avant elle. */
  log: { by?: Color; san?: string; from?: Square; to?: Square; storm?: Weather; before?: string }[]; seen: Record<string, number>; over?: { winner: Color | null; reason: string }
}
export type Play = { t: 'move'; from: Square; to: Square; promotion?: string }
/** Un nombre impair : une fois sur deux, c'est aux Blancs de jouer après la tempête, une fois sur deux aux Noirs. */
export const EVERY = 7
const START = new Chess().fen(), load = (fen: string) => new Chess(fen, { skipValidation: true })
export const calm = (seed: number): Storm => ({ seed, fen: START, n: 0, lost: { w: [], b: [] }, log: [], seen: {} })

const file = (q: Square) => q.charCodeAt(0) - 97, rank = (q: Square) => +q[1], name = (x: number, y: number) => (x >= 0 && x < 8 && y > 0 && y < 9 ? 'abcdefgh'[x] + y : undefined) as Square | undefined
const SQUARES = Array.from({ length: 64 }, (_, i) => name(i % 8, (i >> 3) + 1)!)
function dice(seed: number) {
  let a = seed | 0
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
}
/** La tempête numéro `i` : toutes passent une fois avant de revenir, la foudre deux fois. */
export function forecast(seed: number, i: number): Forecast {
  const l: Weather[] = [...(Object.keys(STORMS) as Weather[]), 'bolt'], r = dice(seed + Math.floor(i / l.length) * 7919)
  for (let j = l.length - 1; j > 0; j--) { const n = Math.floor(r() * (j + 1)); [l[j], l[n]] = [l[n], l[j]] }
  const k = l[i % l.length], d = dice(seed + i * 104729), x = Math.floor(d() * 8), y = 3 + Math.floor(d() * 2)
  return { k, at: k === 'bolt' ? [name(1 + (x % 6), y)!, name(1 + (x % 6), 9 - y)!] : k === 'help' ? [name(x, 2)!, name(x, 7)!] : k === 'spin' ? ['d4', 'd5', 'e5', 'e4'] : [] }
}
/** La prochaine tempête, et dans combien de coups elle tombe. */
export const coming = (s: Storm) => ({ ...forecast(s.seed, Math.floor(s.n / EVERY)), left: EVERY - (s.n % EVERY) })

type Man = { type: PieceSymbol; color: Color }
/** Un morceau de tempête : ce qui quitte une case, et ce qui arrive sur une autre. */
type Gust = { off: Square[]; on: [Square, Man][]; took?: Man }
function gusts(g: Chess, f: Forecast, lost: Storm['lost']): Gust[] {
  const men = SQUARES.flatMap((q) => { const p = g.get(q); return p ? [{ q, type: p.type, color: p.color }] : [] }), man = (p: Man): Man => ({ type: p.type, color: p.color }), go = (p: (typeof men)[number], t: Square): Gust => ({ off: [p.q], on: [[t, man(p)]] })
  const camps = ['w', 'b'] as const
  switch (f.k) {
    case 'bolt': return men.filter((p) => f.at.includes(p.q) && p.type !== 'k').map((p) => ({ off: [p.q], on: [], took: man(p) }))
    case 'tide': case 'ebb': {
      const l = men.filter((p) => p.type === 'p').flatMap((p) => { const y = rank(p.q) + ((p.color === 'w') === (f.k === 'tide') ? 1 : -1), t = name(file(p.q), y); return t && y > 1 && y < 8 && !g.get(t) ? [{ p, t }] : [] })
      // Deux pions qui visent la même case se bloquent.
      return l.filter((x) => l.filter((y) => y.t === x.t).length === 1).map((x) => go(x.p, x.t))
    }
    case 'morph': return men.filter((p) => 'nb'.includes(p.type)).map((p) => ({ off: [p.q], on: [[p.q, { type: p.type === 'n' ? 'b' : 'n', color: p.color }]] }))
    case 'spin': { const on = f.at.flatMap((q, i): [Square, Man][] => { const p = g.get(q); return p ? [[f.at[(i + 1) % 4], man(p)]] : [] }); return on.length ? [{ off: f.at, on }] : [] }
    case 'east': case 'west': return [3, 4, 5, 6].flatMap((y) => {
      const d = f.k === 'west' ? 1 : -1, out: Gust = { off: [], on: [] }, stuck = new Set<Square>()
      for (let i = 0; i < 8; i++) {
        const q = name(d > 0 ? 7 - i : i, y)!, p = g.get(q), t = name(file(q) + d, y); if (!p) continue
        if (!t || stuck.has(t)) stuck.add(q); else { out.off.push(q); out.on.push([t, man(p)]) }
      }
      return out.off.length ? [out] : []
    })
    case 'crown': return camps.flatMap((c) => { const p = men.filter((p) => p.type === 'p' && p.color === c).sort((a, b) => (c === 'w' ? rank(b.q) - rank(a.q) : rank(a.q) - rank(b.q)) || file(a.q) - file(b.q))[0]; return p ? [{ off: [p.q], on: [[p.q, { type: 'n', color: c }]] as [Square, Man][] }] : [] })
    case 'thrones': return camps.flatMap((c) => { const k = men.find((p) => p.type === 'k' && p.color === c)!, q = men.find((p) => p.type === 'q' && p.color === c); return q ? [{ off: [k.q, q.q], on: [[q.q, man(k)], [k.q, man(q)]] as [Square, Man][] }] : [] })
    case 'home': {
      const taken = new Set<Square>()
      return men.filter((p) => 'nb'.includes(p.type)).flatMap((p) => {
        const l = [...(p.type === 'n' ? 'bg' : 'cf')].map((x) => (x + (p.color === 'w' ? 1 : 8)) as Square); if (l.includes(p.q)) return []
        const t = l.sort((a, b) => Math.abs(file(a) - file(p.q)) - Math.abs(file(b) - file(p.q))).find((x) => !g.get(x) && !taken.has(x)); if (!t) return []
        taken.add(t); return [go(p, t)]
      })
    }
    case 'help': return camps.flatMap((c, i) => (lost[c].includes('p') && !g.get(f.at[i]) ? [{ off: [], on: [[f.at[i], { type: 'p', color: c }]] as [Square, Man][] }] : []))
  }
}
/** L'échiquier après ces rafales, ou rien si un roi se retrouve en échec, si plus rien ne peut jouer ou si la position n'existe pas aux échecs. */
function settle(fen: string, l: Gust[]): string | undefined {
  const g = load(fen), f = fen.split(' '), by = f[1] as Color, foe: Color = by === 'w' ? 'b' : 'w', was = g.isCheck()
  for (const x of l) for (const q of x.off) g.remove(q)
  for (const x of l) for (const [q, p] of x.on) { if (g.get(q)) return; g.put(p, q) }
  const king = (c: Color) => g.findPiece({ type: 'k', color: c })[0]
  if (!king('w') || !king('b') || g.isAttacked(king(foe), by) || (!was && g.isAttacked(king(by), foe))) return
  for (const c of ['w', 'b']) { const own = g.board().flat().filter((p) => p?.color === c), n = (t: PieceSymbol) => own.filter((p) => p!.type === t).length; if (n('p') + Math.max(0, n('q') - 1) + Math.max(0, n('r') - 2) + Math.max(0, n('b') - 2) + Math.max(0, n('n') - 2) > 8) return }
  const is = (q: string, t: PieceSymbol, c: Color) => { const p = g.get(q as Square); return p?.type === t && p.color === c }
  const rights = [...f[2]].filter((x) => { const c = x < 'a' ? 'w' : 'b', r = c === 'w' ? 1 : 8; return x !== '-' && is('e' + r, 'k', c) && is((x.toLowerCase() === 'k' ? 'h' : 'a') + r, 'r', c) }).join('')
  const out = [g.fen().split(' ')[0], by, rights || '-', '-', f[4], f[5]].join(' ')
  return load(out).moves().length ? out : undefined
}
/** Ce que ferait cette tempête maintenant. Si elle ne peut pas passer en entier, chaque morceau permis passe quand même. */
export function strike(fen: string, f: Forecast, lost: Storm['lost']): { fen: string; took: Man[]; back: Color[] } {
  const all = gusts(load(fen), f, lost); let l = all, out = settle(fen, all)
  if (!out) { l = []; for (const x of all) if (settle(fen, [...l, x])) l.push(x); out = settle(fen, l) ?? fen }
  return { fen: out, took: l.flatMap((x) => (x.took ? [x.took] : [])), back: f.k === 'help' ? l.map((x) => x.on[0][1].color) : [] }
}

/** Joue un coup, puis la tempête si c'est son heure. L'état reçu n'est jamais modifié. */
export function act(before: Storm, by: Color, a: Play): Storm {
  const no = (m: string): never => { throw Error(m) }, s = structuredClone(before)
  if (s.over) no('La partie est finie.')
  if (s.fen.split(' ')[1] !== by) no('Ce n’est pas ton tour.')
  const m: Move = load(s.fen).moves({ verbose: true }).find((x) => x.from === a.from && x.to === a.to && (x.promotion ?? '') === (x.promotion ? a.promotion ?? '' : '')) ?? no('Ce coup n’est pas permis.')
  if (m.captured) s.lost[by === 'w' ? 'b' : 'w'].push(m.captured)
  const next = coming(s); s.fen = m.after; s.n++; s.log.push({ by, san: m.san, from: m.from, to: m.to })
  let g = load(s.fen)
  if (!g.moves().length) { s.over = g.isCheck() ? { winner: by, reason: 'mate' } : { winner: null, reason: 'stalemate' }; return s }
  if (next.left === 1) {
    const x = strike(s.fen, next, s.lost)
    s.log.push({ storm: next.k, before: s.fen }); s.fen = x.fen
    for (const p of x.took) s.lost[p.color].push(p.type)
    for (const c of x.back) s.lost[c].splice(s.lost[c].indexOf('p'), 1)
    g = load(s.fen)
  }
  const key = s.fen.split(' ').slice(0, 4).join(' '); s.seen[key] = (s.seen[key] ?? 0) + 1
  if (s.seen[key] > 2) s.over = { winner: null, reason: 'repetition' }
  else if (+s.fen.split(' ')[4] >= 100) s.over = { winner: null, reason: 'fifty' }
  else if (g.isInsufficientMaterial()) s.over = { winner: null, reason: 'material' }
  return s
}
