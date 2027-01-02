import { buzz } from './sound'
import { paint, type Zone } from './cases'
import { motif, pins, tied, type Spot } from './motif'
import { Chess, type Color, type Move, type PieceSymbol, type Square } from 'chess.js'
import { useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react'
import { Badge } from './Panneau'
import type { Cat } from './coach'
import { exchange, pass, VALUE } from './facts'
import type { Settings } from './settings'

type Piece = { id: number; k: string; sq: Square }
export type Alive = { prey?: Square[]; glow?: Square; feel?: boolean }
type Last = { from: Square; to: Square } | undefined
let nextId = 1

/** Garde la même identité à chaque pièce d'une position à l'autre, pour qu'elle glisse. */
function track(old: Piece[], g: Chess, last: Last) {
  const left = new Map(old.map((p) => [p.sq, p]))
  const cells = new Map(g.board().flat().flatMap((c) => (c ? [[c.square, c.color + c.type.toUpperCase()] as const] : [])))
  const pieces: Piece[] = []
  const put = (sq: Square, from?: Piece) => {
    pieces.push({ id: from?.id ?? nextId++, k: cells.get(sq)!, sq })
    cells.delete(sq)
    if (from) left.delete(from.sq)
  }
  const mover = last && left.get(last.from)
  if (mover && !cells.has(last.from) && cells.get(last.to)?.[0] === mover.k[0]) put(last.to, mover)
  for (const [sq, k] of [...cells]) if (left.get(sq)?.k === k) put(sq, left.get(sq))
  for (const [sq, k] of [...cells]) put(sq, [...left.values()].find((p) => p.k === k))
  return { pieces: pieces.sort((a, b) => a.id - b.id), ghosts: left.size === 1 ? [...left.values()] : [] }
}

/** Les cases qu'une pièce pourra peut-être atteindre au prochain tour. Une pièce à soi compte si l'adversaire peut la prendre : on prépare la reprise. */
export function reach(men: Map<Square, { type: PieceSymbol; color: Color }>, from: Square, g: Chess): Set<Square> {
  const p = men.get(from), out = new Set<Square>()
  if (!p) return out
  const x = from.charCodeAt(0) - 97, y = +from[1], foe = p.color === 'w' ? 'b' : 'w', name = (i: number, j: number) => ('abcdefgh'[i] + j) as Square
  /** Ajoute la case ; faux quand une pièce à soi arrête la route. */
  const add = (i: number, j: number) => {
    if (i < 0 || i > 7 || j < 1 || j > 8) return false
    const q = name(i, j), own = men.get(q)?.color === p.color
    if (!own || g.isAttacked(q, foe)) out.add(q)
    return !own
  }
  if (p.type === 'p') {
    const d = p.color === 'w' ? 1 : -1
    if (add(x, y + d) && y === (d > 0 ? 2 : 7)) add(x, y + 2 * d)
    add(x - 1, y + d); add(x + 1, y + d)
  } else if (p.type === 'n') for (const [a, b] of [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]]) add(x + a, y + b)
  else for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    if (p.type === 'r' && a && b || p.type === 'b' && !(a && b)) continue
    for (let n = 1; add(x + a * n, y + b * n) && p.type !== 'k'; n++);
  }
  if (p.type === 'k') { const c = g.getCastlingRights(p.color); if (c.k && x === 4) add(6, y); if (c.q && x === 4) add(2, y) }
  return out
}

const PROMO: [PieceSymbol, string][] = [['q', 'Dame'], ['n', 'Cavalier'], ['r', 'Tour'], ['b', 'Fou']]

export function Board({ only, aim, wards, facing, fen, last, flipped, s, onMove: move, veil, badge, arrow, hint, peek, warn, own, hold = 0, alive, teach, zones }: {
  /** Le jeu des pouvoirs : les seuls coups permis, les cases à toucher pour un pouvoir, et les pièces gelées ou protégées. */
  only?: Move[]; aim?: { at: Square[]; done: Square[]; onPick: (q: Square) => void }; wards?: { sq: Square; kind: 'gel' | 'garde' }[]
  /** À l'aveugle : toutes les pièces deviennent des jetons, ou disparaissent. */
  veil?: 'jetons' | 'vide'
  /** Les cases dont parle le texte d'à côté, chacune avec sa couleur. */
  zones?: Zone[]
  /** À l'entraînement seulement, jamais en partie : montre le motif que crée ce coup, et ce qui retient une pièce clouée qu'on touche. `all` : aussi les clouages déjà là. */
  teach?: { move?: Move; all?: boolean }
  /** Pièces dont on peut regarder les coups sans pouvoir les jouer : un camp, ou toutes. */
  peek?: 'w' | 'b' | 'all'; warn?: Square[]
  /** L'échiquier vivant : `prey` montre après coup ce qui était en prise, ce qui s'allume est un bon coup. `feel` : les cases risquées chauffent quand on tient une pièce. */
  alive?: Alive
  /** Le camp du joueur : ses coups peuvent être préparés pendant le tour adverse. */
  own?: 'w' | 'b'
  /** Le temps, en ms, avant que parte un coup préparé. En Télépathie, il laisse à l'adversaire de quoi le deviner. */
  hold?: number
  /** Posé à plat : les pièces noires regardent le joueur d'en face. */
  facing?: boolean
  fen: string; last?: Last; flipped: boolean; s: Settings
  badge?: { sq: Square; cat: Cat }; arrow?: { from: Square; to: Square; bad: boolean }; hint?: Square
  onMove?: (m: { from: Square; to: Square; promotion?: PieceSymbol }) => void
}) {
  const g = useMemo(() => new Chess(fen, { skipValidation: true }), [fen])
  const onMove = move && ((m: Parameters<typeof move>[0]) => { if (s.buzz) buzz(g.get(m.to) ? 'capture' : 'move'); move(m) })
  const [seen, setSeen] = useState(() => ({ fen, ...track([], g, undefined) }))
  const [sel, setSel] = useState<Square>()
  const [drag, setDrag] = useState<{ again: boolean; over?: Square }>()
  // La position du doigt change sans repasser par React : le glissement reste fluide.
  const pos = useRef({ x: 0, y: 0 }), heldEl = useRef<HTMLDivElement>(null)
  const [snap, setSnap] = useState<Square>() // pièce lâchée à la main : pas d'animation en plus
  // Flèches et cases dessinées au clic droit.
  const [arrows, setArrows] = useState<{ from: Square; to: Square }[]>([])
  const [reds, setReds] = useState<Square[]>([])
  const [draw, setDraw] = useState<{ from: Square; to?: Square }>()
  const mouse = useRef(false)
  const [promo, setPromo] = useState<{ from: Square; to: Square }>()
  const [cur, setCur] = useState({ x: 4, y: 6 })
  /** Coups préparés pendant le tour adverse, dans l'ordre. Ils restent sur cet écran : l'adversaire n'en sait rien. */
  const [ahead, setAhead] = useState<{ from: Square; to: Square }[]>([]), now = useRef({ ahead, onMove })
  now.current = { ahead, onMove }
  if (seen.fen !== fen) {
    setSeen({ fen, ...track(seen.pieces, g, last) })
    // Une pièce choisie pendant le tour adverse le reste, si elle est toujours là.
    const kept = sel && onMove && g.get(sel)?.color === g.turn() && last?.to !== sel ? sel : undefined
    setSel(kept); setDrag(undefined); setPromo(undefined); setArrows([]); setReds([])
    if (snap && snap !== last?.to) setSnap(undefined)
  }

  const at = (x: number, y: number) => ('abcdefgh'[flipped ? 7 - x : x] + (flipped ? y + 1 : 8 - y)) as Square
  const xy = (q: Square) => {
    const f = q.charCodeAt(0) - 97, r = +q[1]
    return flipped ? { x: 7 - f, y: r - 1 } : { x: f, y: 8 - r }
  }
  const place = (x: number, y: number): CSSProperties => ({ transform: `translate(${x * 100}%,${y * 100}%)` })
  const src = (k: string) => `/pieces/${s.pieces}/${k}.svg`
  const mine = (q: Square) => !!onMove && g.get(q)?.color === g.turn()
  const visible = (q: Square) => { const c = g.get(q)?.color; return !!c && (mine(q) || peek === 'all' || peek === c) }
  const targets = useMemo(() => new Map((!sel || !mine(sel) ? [] : only ? only.filter((m) => m.from === sel) : g.moves({ square: sel, verbose: true })).map((m: Move) => [m.to, m])), [g, sel, !onMove, only]) // eslint-disable-line
  /** Cases où la pièce tenue serait prise à perte. */
  const heat = useMemo(() => new Set(!alive?.feel ? [] : [...targets.values()].filter((m) => {
    if (m.piece === 'k') return false
    const after = new Chess(m.after)
    return !after.isGameOver() && after.attackers(m.to, after.turn()).length > 0 && exchange(after, m.to) > (m.captured ? VALUE[m.captured] : 0)
  }).map((m) => m.to)), [targets, !alive?.feel]) // eslint-disable-line
  /** Les coups d'une pièce que l'on regarde seulement : ce qu'elle ferait si c'était son tour. */
  const looks = useMemo(() => {
    if (!sel || mine(sel) || (own && g.turn() !== own && g.get(sel)?.color === own)) return new Set<Square>()
    const at = g.get(sel)?.color === g.turn() ? g : pass(fen)
    return new Set((at?.moves({ square: sel, verbose: true }) ?? []).map((m: Move) => m.to))
  }, [g, sel, !onMove]) // eslint-disable-line
  const early = !!own && g.turn() !== own && !g.isGameOver()
  /** L'échiquier tel qu'il serait après les coups préparés, et la case où dessiner chaque pièce. */
  const { men, moved } = useMemo(() => {
    const men = new Map(g.board().flat().flatMap((p) => (p ? [[p.square, { type: p.type, color: p.color, at: p.square }] as const] : []))), moved = new Map<Square, Square | null>()
    for (const m of ahead) {
      const p = men.get(m.from), hit = men.get(m.to); if (!p) break
      if (hit) moved.set(hit.at, null)
      men.delete(m.from); men.set(m.to, p); moved.set(p.at, m.to)
    }
    return { men, moved }
  }, [g, ahead])
  const ready = (q: Square) => early && men.get(q)?.color === own
  const soon = useMemo(() => (sel && ready(sel) ? reach(men, sel, g) : new Set<Square>()), [sel, men, early]) // eslint-disable-line
  const plan = (to: Square) => { setAhead([...ahead, { from: sel!, to }]); setSel(undefined); setDrag(undefined) }
  const painted = useMemo(() => paint(zones ?? []), [zones?.map((z) => z.key).join(' ')]) // eslint-disable-line
  const spots = useMemo(() => (!teach ? [] : sel ? [tied(g, sel)].filter((x) => !!x) : teach.move ? [motif(teach.move)].filter((x) => !!x) : teach.all ? pins(g) : []), [g, sel, teach?.move, !teach, teach?.all])
  const stuck = spots.find((x) => x.name === 'Clouage')?.to
  const king = g.isCheck() ? g.findPiece({ type: 'k', color: g.turn() })[0] : undefined
  const mated = g.isCheckmate()

  // Le premier coup préparé part dès que c'est à toi. S'il n'est plus possible, tout est annulé.
  useEffect(() => {
    if (!ahead.length) return
    if (!own || g.isGameOver()) return setAhead([])
    if (!onMove || g.turn() !== own) return
    const [m, ...rest] = ahead
    if (!(only ?? g.moves({ verbose: true })).some((x) => x.from === m.from && x.to === m.to)) return setAhead([])
    const send = () => {
      if (now.current.ahead[0] !== m) return // annulé entre-temps
      setAhead(rest); setSel(undefined); setSnap(m.to)
      now.current.onMove?.({ ...m, promotion: g.get(m.from)?.type === 'p' && /[18]/.test(m.to) ? 'q' : undefined })
    }
    if (!hold) return send()
    const t = setTimeout(send, hold)
    return () => clearTimeout(t)
  }, [fen, !onMove, own]) // eslint-disable-line
  const go = (to: Square) => {
    const m = targets.get(to)!
    if (m.promotion) { setPromo({ from: sel!, to }); setDrag(undefined) }
    else { setSel(undefined); onMove!({ from: sel!, to }) }
  }
  const press = (q: Square) => {
    if (aim) { if (aim.at.includes(q)) aim.onPick(q); return }
    if (targets.has(q)) return go(q)
    if (soon.has(q)) return plan(q)
    if (ahead.length && !ready(q) && !mine(q)) { setAhead([]); setSel(undefined); return }
    setSel((ready(q) || visible(q)) && q !== sel ? q : undefined)
  }
  const point = (e: PointerEvent) => {
    const r = e.currentTarget.getBoundingClientRect()
    return { x: ((e.clientX - r.left) / r.width) * 8, y: ((e.clientY - r.top) / r.height) * 8 }
  }
  const square = (p: { x: number; y: number }) =>
    p.x >= 0 && p.y >= 0 && p.x < 8 && p.y < 8 ? at(Math.floor(p.x), Math.floor(p.y)) : undefined

  const down = (e: PointerEvent) => {
    mouse.current = true
    if (e.button === 2 || (e.button === 0 && e.ctrlKey)) {
      const q = square(point(e))
      if (ahead.length) { setAhead([]); setSel(undefined); return }
      if (q) { e.currentTarget.setPointerCapture(e.pointerId); setDraw({ from: q }); setSel(undefined); setDrag(undefined) }
      return
    }
    if (!e.button && (arrows.length || reds.length)) { setArrows([]); setReds([]) }
    if ((!onMove && !peek && !aim) || promo || e.button || !e.isPrimary) return
    // À son tour, toucher l'échiquier reprend la main sur un coup préparé pas encore parti.
    if (ahead.length && !early) setAhead([])
    const p = point(e), q = square(p)
    if (!q) return
    if (aim) return press(q)
    if (targets.has(q) || soon.has(q) || !(mine(q) || ready(q))) { setSnap(undefined); return press(q) }
    e.currentTarget.setPointerCapture(e.pointerId)
    pos.current = p
    setDrag({ again: sel === q })
    setSel(q)
  }
  const slide = (e: PointerEvent) => {
    if (!drag && !draw) return
    const p = point(e), q = square(p)
    if (draw) { if (q !== draw.to) setDraw({ ...draw, to: q }); return }
    pos.current = p
    if (heldEl.current) heldEl.current.style.transform = place(p.x - 0.5, p.y - 0.5).transform as string
    if (q !== drag!.over) setDrag({ ...drag!, over: q })
  }
  const up = (e: PointerEvent) => {
    const q = square(point(e))
    if (draw) {
      const { from } = draw
      setDraw(undefined)
      if (q === from) setReds((r) => (r.includes(q) ? r.filter((x) => x !== q) : [...r, q]))
      else if (q) setArrows((a) => (a.some((x) => x.from === from && x.to === q) ? a.filter((x) => x.from !== from || x.to !== q) : [...a, { from, to: q }]))
      return
    }
    if (!drag) return
    setDrag(undefined)
    if (q && targets.has(q)) { setSnap(q); go(q) }
    else if (q && soon.has(q)) plan(q)
    else if (q === sel && drag.again) setSel(undefined)
  }
  const key = (e: KeyboardEvent) => {
    if (e.key === 'Escape') { setPromo(undefined); setSel(undefined); setAhead([]) }
    if ((!onMove && !aim) || promo || e.target !== e.currentTarget) return
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]
    const clamp = (n: number) => Math.max(0, Math.min(7, n))
    // Après un clic, les flèches servent à revoir les coups, pas à déplacer le curseur.
    if (d && mouse.current) return
    if (d) setCur((c) => ({ x: clamp(c.x + d[0]), y: clamp(c.y + d[1]) }))
    else if (e.key === 'Enter' || e.key === ' ') press(at(cur.x, cur.y))
    else return
    e.preventDefault()
  }
  const pp = promo && xy(promo.to)
  const hover = drag?.over

  return (
    <div className={'board ' + s.mat + (veil ? ' voile ' + veil : '') + (facing ? ' facing' + (g.turn() === 'b' ? ' far-turn' : '') : '') + (aim ? ' live aiming' : onMove ? ' live' : early ? ' live early' : peek ? ' look' : '')} tabIndex={onMove || aim ? 0 : undefined} role="group"
      aria-label={onMove || aim ? `Échiquier. Flèches pour se déplacer, Entrée pour choisir. Case ${at(cur.x, cur.y)}.` : 'Aperçu de l’échiquier'}
      style={{ '--sl': s.light, '--sd': s.dark, '--dur': s.speed + 'ms' } as CSSProperties}
      onPointerDown={down} onContextMenu={(e) => e.preventDefault()} onBlur={() => { mouse.current = false }} onPointerMove={slide} onPointerUp={up}
      onPointerCancel={() => { setDrag(undefined); setDraw(undefined) }} onKeyDown={key}>
      {Array.from({ length: 64 }, (_, i) => {
        const x = i % 8, y = i >> 3, q = at(x, y)
        const c = ['sq', (x + y) % 2 ? 'd' : 'l']
        if (q === last?.from || q === last?.to || q === sel) c.push('hl')
        if (targets.has(q)) c.push(targets.get(q)!.captured ? 'take' : 'dot')
        if (looks.has(q)) c.push(g.get(q) ? 'see take' : 'see dot')
        if (warn?.includes(q)) c.push('warn')
        if (heat.has(q)) c.push('heat')
        if (q === alive?.glow) c.push('lit')
        if (ahead.some((m) => m.from === q || m.to === q)) c.push('ahead')
        if (soon.has(q)) c.push(men.get(q) ? 'see take' : 'see dot')
        if (q === hover && targets.has(q)) c.push('over')
        if (reds.includes(q)) c.push('red')
        if (painted.has(q)) c.push('zone z' + painted.get(q))
        if (q === hint) c.push('hint')
        if (aim?.at.includes(q)) c.push('aim')
        if (aim?.done.includes(q)) c.push('hl')
        if (q === king) c.push('check')
        if (x === cur.x && y === cur.y) c.push('cur')
        return (
          <div key={i} className={c.join(' ')} data-sq={q} style={sel && (targets.has(q) || looks.has(q) || soon.has(q)) ? { '--far': Math.hypot(x - xy(sel).x, y - xy(sel).y) } as CSSProperties : undefined}>
            {s.coords && x === 0 && <span className="rank">{q[1]}</span>}
            {s.coords && y === 7 && <span className="file">{q[0]}</span>}
          </div>
        )
      })}
      <div className="grain" aria-hidden />
      {last && !snap && s.speed > 0 && [1, 2, 3].map((i) => {
        const p = seen.pieces.find((p) => p.sq === last.to), a = xy(last.from), b = xy(last.to)
        return p && <div key={fen + i} className={'pc trail t' + i} style={{ ...place(b.x, b.y), '--from': place(a.x, a.y).transform } as CSSProperties} aria-hidden><img src={src(p.k)} alt="" /></div>
      })}
      {seen.ghosts.map((p) => {
        const { x, y } = xy(p.sq)
        return <div key={'g' + p.id} className="pc ghost" style={place(x, y)}><img src={src(p.k)} alt="" /></div>
      })}
      {seen.pieces.map((p) => {
        const sq = moved.has(p.sq) ? moved.get(p.sq) : p.sq
        if (!sq) return null
        const held = drag && sq === sel, { x, y } = held ? { x: pos.current.x - 0.5, y: pos.current.y - 0.5 } : xy(sq)
        return (
          <div key={p.id} ref={held ? heldEl : undefined} style={place(x, y)} data-c={veil && p.k[0]}
            className={'pc' + (held ? ' held' : p.sq === snap || sq !== p.sq ? ' snap' : '') + (p.sq === last?.to ? ' top' : '') + (sq === sel ? ' lift' : '') + (alive?.prey?.includes(p.sq) ? ' prey' : '') + (p.sq === stuck && !held ? ' tied' : '') + (p.sq !== king ? '' : mated ? ' mated' : sq === sel ? '' : ' tremble')}>
            <img src={src(p.k)} alt="" draggable={false} />
          </div>
        )
      })}
      {s.effect !== 'aucun' && s.speed > 0 && !veil && last && seen.ghosts.length > 0 && <div key={'fx' + fen} className={'pc fx ' + s.effect} style={place(xy(last.to).x, xy(last.to).y)} aria-hidden>{s.effect === 'onde' ? <><i /><i /></> : <svg viewBox="-50 -50 100 100">{Array.from({ length: 14 }, (_, i) => <circle key={i} r={i % 3 ? 4 : 6} style={{ '--a': `${i * 25.7}deg`, '--r': `${46 + (i % 4) * 12}px` } as CSSProperties} />)}</svg>}</div>}
      {wards?.map((w) => <div key={w.kind} className={'pc ward ' + w.kind} style={place(xy(w.sq).x, xy(w.sq).y)} aria-hidden />)}
      {arrow && <Arrow a={xy(arrow.from)} b={xy(arrow.to)} kind={arrow.bad ? 'bad' : ''} />}
      {[...arrows, ...(draw?.to && draw.to !== draw.from ? [{ from: draw.from, to: draw.to }] : [])].map((a, i) => <Arrow key={i} a={xy(a.from)} b={xy(a.to)} kind="mine" />)}
      {spots.map((x) => <Spotlight key={fen + x.from + x.to + (sel ?? '')} x={x} xy={xy} />)}
      {badge?.cat === 'brilliant' && <div key={'eclat' + badge.sq} className="pc glow" style={place(xy(badge.sq).x, xy(badge.sq).y)} aria-hidden><i /><svg viewBox="-50 -50 100 100">{Array.from({ length: 12 }, (_, i) => <path key={i} d="M0-24V-46" transform={`rotate(${i * 30})`} />)}</svg></div>}
      {badge && <div key={badge.sq + badge.cat} className="pc mark" style={place(xy(badge.sq).x, xy(badge.sq).y)}><Badge cat={badge.cat} /></div>}
      {promo && pp && (
        <div className="promo" onPointerDown={(e) => { e.stopPropagation(); if (e.target === e.currentTarget) { setPromo(undefined); setSel(undefined) } }}>
          <div role="dialog" aria-label="Choisir la promotion" style={{ left: pp.x * 12.5 + '%', [pp.y ? 'bottom' : 'top']: 0 }}>
            {PROMO.map(([t, n], i) => (
              <button key={t} autoFocus={!i} aria-label={n} title={n} onClick={() => onMove!({ ...promo, promotion: t })}>
                <img src={src(g.turn() + t.toUpperCase())} alt="" />
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

type XY = { x: number; y: number }
/** Un motif qui se dessine, puis s'efface : le rayon part de l'attaquant, les pièces visées sont cerclées. */
function Spotlight({ x, xy }: { x: Spot; xy: (q: Square) => XY }) {
  const a = xy(x.from), b = xy(x.to), c = x.then && xy(x.then), mid = (p: XY) => `${p.x + .5} ${p.y + .5}`, low = b.y < 1
  return (
    <div className="spot" aria-hidden>
      <svg viewBox="0 0 8 8">
        <path pathLength="1" d={`M${mid(a)}L${mid(b)}`} />
        {c && <path className="on" pathLength="1" d={`M${mid(x.line ? b : a)}L${mid(c)}`} />}
        {[b, ...(c ? [c] : [])].map((p, i) => <circle key={i} className={i ? 'second' : ''} cx={p.x + .5} cy={p.y + .5} r=".44" />)}
      </svg>
      <span className={low ? 'low' : ''} style={{ left: `${Math.min(84, Math.max(16, (b.x + .5) * 12.5))}%`, top: `${(low ? b.y + 1.04 : b.y - .04) * 12.5}%` }}>{x.name}</span>
    </div>
  )
}
/** Flèches et cases au clic droit pour les échiquiers à part (éditeur, casse-têtes). `reset` : tout ce qui les efface en changeant. */
export function Marks({ reset }: { reset: unknown }) {
  const box = useRef<HTMLDivElement>(null), from = useRef<XY>(undefined), [list, setList] = useState<{ a: XY; b: XY }[]>([])
  useEffect(() => setList([]), [reset])
  useEffect(() => {
    const el = box.current!.parentElement!
    const at = (e: globalThis.PointerEvent) => { const r = el.getBoundingClientRect(), x = Math.floor(((e.clientX - r.left) / r.width) * 8), y = Math.floor(((e.clientY - r.top) / r.height) * 8); return x >= 0 && y >= 0 && x < 8 && y < 8 ? { x, y } : undefined }
    const down = (e: globalThis.PointerEvent) => { if (e.button === 2) from.current = at(e); else if (!e.button) setList([]) }
    const up = (e: globalThis.PointerEvent) => {
      const a = from.current, b = at(e); from.current = undefined
      if (e.button !== 2 || !a || !b) return
      const same = (m: { a: XY; b: XY }) => m.a.x === a.x && m.a.y === a.y && m.b.x === b.x && m.b.y === b.y
      setList((l) => (l.some(same) ? l.filter((m) => !same(m)) : [...l, { a, b }]))
    }
    const menu = (e: Event) => e.preventDefault()
    el.addEventListener('pointerdown', down); addEventListener('pointerup', up); el.addEventListener('contextmenu', menu)
    return () => { el.removeEventListener('pointerdown', down); removeEventListener('pointerup', up); el.removeEventListener('contextmenu', menu) }
  }, [])
  return <div ref={box} className="marks" aria-hidden>{list.map(({ a, b }, i) => (a.x === b.x && a.y === b.y ? <i key={i} style={{ left: a.x * 12.5 + '%', top: a.y * 12.5 + '%' }} /> : <Arrow key={i} a={a} b={b} kind="mine" />))}</div>
}

function Arrow({ a, b, kind }: { a: XY; b: XY; kind: string }) {
  const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), ux = dx / d, uy = dy / d
  const p = (along: number, side: number) => `${a.x + 0.5 + ux * along - uy * side},${a.y + 0.5 + uy * along + ux * side}`
  const n = d - 0.4
  // Le cavalier va de deux cases, puis d'une : sa flèche fait le même chemin.
  if (Math.abs(dx * dy) === 2) {
    const long = Math.abs(dx) === 2 ? { x: b.x, y: a.y } : { x: a.x, y: b.y }, c = { x: long.x + .5, y: long.y + .5 }, e = { x: b.x + .5, y: b.y + .5 }
    const s = { x: a.x + .5, y: a.y + .5 }, u = { x: Math.sign(c.x - s.x), y: Math.sign(c.y - s.y) }, v = { x: e.x - c.x, y: e.y - c.y }
    const w = { x: e.x - v.x * .4, y: e.y - v.y * .4 }
    return (
      <svg className={'arrow ' + kind} viewBox="0 0 8 8" aria-hidden>
        <path className="path" d={`M${s.x + u.x * .3} ${s.y + u.y * .3}L${c.x} ${c.y}L${w.x} ${w.y}`} />
        <polygon points={`${e.x},${e.y} ${w.x + v.y * .24},${w.y + v.x * .24} ${w.x - v.y * .24},${w.y - v.x * .24}`} />
      </svg>
    )
  }
  return (
    <svg className={'arrow ' + kind} viewBox="0 0 8 8" aria-hidden>
      <polygon points={[p(0.3, 0.09), p(n, 0.09), p(n, 0.24), p(d, 0), p(n, -0.24), p(n, -0.09), p(0.3, -0.09)].join(' ')} />
    </svg>
  )
}
