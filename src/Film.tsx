import { useArrows } from './touches'
import { Chess, type Move, type Square } from 'chess.js'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Alive } from './Board'
import { CATS, explain, isError, MECH, type Cause, type Explanation, type Verdict } from './coach'
import { Badge, Summary } from './Panneau'
import { lesson } from './double'
import { scores, type Trap } from './pieges'
import { today } from './player'
import { fem, label } from './facts'
import { moments } from './judge'
import { negate, win, type Line } from './levels'
import { Mini } from './Mini'
import type { Judged } from './progress'
import { french } from './rules'

type Key = { i: number; name: string; move: Move; verdict: Verdict; x?: Explanation }
const MISSED: Cause[] = ['missedMate', 'missedTake', 'missedTactic']
/** Trois moments, pas plus : le plus beau coup, l'erreur la plus chère, l'occasion manquée. */
export function three(all: Judged[], lines: (Line[] | undefined)[], me?: 'w' | 'b'): Key[] {
  const { best } = moments(all, me), bad = all.flatMap((y, i) => (y.verdict && (!me || y.move.color === me) && isError(y.verdict.cat) && lines[i]?.length && lines[i + 1]?.length ? [{ ...y, verdict: y.verdict, i, x: explain(y.move, lines[i]!, lines[i + 1]!, y.verdict) }] : [])).sort((a, b) => b.verdict.loss - a.verdict.loss)
  const lost = bad.find((y) => !MISSED.includes(y.x.cause)), missed = bad.find((y) => MISSED.includes(y.x.cause))
  return [best && { ...best, name: 'Ton meilleur coup' }, lost && { ...lost, name: 'L’erreur la plus chère' }, missed && { ...missed, name: 'L’occasion manquée' }].filter((y): y is Key => !!y).map((k) => (me ? k : { ...k, name: k.name.replace('Ton', 'Le') }))
}
export const causesOf = (all: Judged[], lines: (Line[] | undefined)[], me: 'w' | 'b') => all.flatMap((y, i) => (y.verdict && y.move.color === me && isError(y.verdict.cat) && lines[i]?.length && lines[i + 1]?.length ? [explain(y.move, lines[i]!, lines[i + 1]!, y.verdict).cause] : []))

/** Mes pièces qui vont tomber dans cette suite, là où elles sont au départ. */
export function victims(x: Explanation, me: 'w' | 'b'): Square[] {
  const g = new Chess(x.punish.fen), out: Square[] = []
  if (x.cause === 'mate') return [g.findPiece({ type: 'k', color: me })[0]!]
  x.punish.moves.forEach((m, n) => {
    if (m.color === me || !m.captured || m.captured === 'p') return
    let sq = m.to
    for (let i = n - 1; i >= 0; i--) if (x.punish.moves[i].color === me && x.punish.moves[i].to === sq) sq = x.punish.moves[i].from
    if (g.get(sq)?.color === me && !out.includes(sq)) out.push(sq)
  })
  return out.slice(0, 2)
}
const TIMES = ['', '', ' deux fois', ' trois fois', ' quatre fois']
/** Une seule phrase courte sur l'erreur. */
export function short(x: Explanation, me: 'w' | 'b'): string {
  const v = victims(x, me)[0], g = new Chess(x.punish.fen), p = v && g.get(v)
  if (x.cause === 'fork') return 'Une seule pièce en attaquait deux : la fourchette.'
  if (x.cause === 'pin') return 'Ta pièce était clouée : elle ne pouvait plus bouger.'
  if (x.cause === 'skewer') return 'Ta pièce s’écarte, et celle de derrière tombe : l’enfilade.'
  if (p && (x.cause === 'hanging' || x.cause === 'unsafe')) {
    const foe = g.attackers(v, me === 'w' ? 'b' : 'w').length, own = g.attackers(v, me).length, name = label(p.type, true)
    return `${name[0].toUpperCase()}${name.slice(1)} en ${v} était attaqué${fem(p.type) ? 'e' : ''}${foe > 1 ? TIMES[Math.min(4, foe)] : ''}${own ? '' : ', sans défense'}.`
  }
  return x.brief.replace(/^Attention, l/, 'L')
}

type Frame = { fen: string; last?: Move; alive?: Alive; ms: number }
/** Ce que l'échiquier rejoue : le coup, la pièce en prise, la punition. Puis on revient à la position de départ. */
export function frames(move: Move, x: Explanation): Frame[] {
  if (MISSED.includes(x.cause)) return [{ fen: move.before, ms: 900 }, { fen: move.after, last: move, ms: 1500 }, { fen: move.before, ms: 0 }]
  const me = move.color, pun = x.punish.moves, end = pun.findIndex((m) => m.color !== me && (m.captured && m.captured !== 'p' || m.san.endsWith('#'))), seen = pun.slice(0, end < 0 ? Math.min(1, pun.length) : Math.min(end + 1, 5))
  return [{ fen: move.before, ms: 700 }, { fen: move.after, last: move, alive: { prey: victims(x, me) }, ms: 2100 }, ...seen.map((m, i) => ({ fen: m.after, last: m, ms: i === seen.length - 1 ? 1700 : 1100 })), { fen: move.before, ms: 0 }]
}

/** Une scène en cours sur l'échiquier. `quiz` : c'est à toi de trouver mieux. */
export type Scene = { i: number; x: Explanation; at: number; quiz?: 'no' | 'yes' | 'told'; tried?: Move }
/** Fait avancer la scène toute seule, et dit quoi montrer. */
export function useScene(scene: Scene | undefined, set: (s?: Scene) => void, move?: Move) {
  const list = useMemo(() => (scene && move ? frames(move, scene.x) : []), [scene?.i, move])
  const f = scene && list[Math.min(scene.at, list.length - 1)], done = !!scene && scene.at >= list.length - 1
  useEffect(() => {
    if (!scene || done || !f) return
    const id = setTimeout(() => set({ ...scene, at: scene.at + 1 }), f.ms)
    return () => clearTimeout(id)
  }, [scene, done]) // eslint-disable-line
  useEffect(() => {
    if (scene?.quiz !== 'no') return
    const id = setTimeout(() => set({ ...scene, tried: undefined }), 900)
    return () => clearTimeout(id)
  }, [scene?.tried, scene?.quiz]) // eslint-disable-line
  if (!scene || !f) return
  const best = scene.x.best.moves[0], shown = scene.quiz === 'told' ? best : scene.tried
  if (done && shown) return { fen: shown.after, last: shown, alive: scene.quiz === 'no' ? undefined : { glow: shown.to }, done, open: false }
  return { ...f, done, open: done }
}

export function Stage({ scene, move, me, set, onExplain, onNext }: { scene: Scene; move: Move; me: 'w' | 'b'; set: (s?: Scene) => void; onExplain: () => void; onNext?: () => void }) {
  const total = frames(move, scene.x).length, done = scene.at >= total - 1, best = scene.x.best.moves[0], over = scene.quiz === 'yes' || scene.quiz === 'told'
  useArrows((by) => { const at = Math.max(0, Math.min(total - 1, scene.at + by)); if (at !== scene.at) set({ ...scene, at, quiz: undefined, tried: undefined }) })
  return (
    <section className="scene" aria-live="polite">
      <p className="verdict bad"><span>{Math.floor(scene.i / 2) + 1}. {french(move.san)}</span></p>
      <p className="phrase">{short(scene.x, me)}</p>
      <p className="turn-of" role="status">{!done ? 'Regarde l’échiquier.' : scene.quiz === 'yes' ? (scene.tried?.lan === best?.lan ? `C’est ça ! ${french(best.san)}.` : `Oui, ça marche. Le plus fort était ${french(best.san)}.`) : scene.quiz === 'told' ? `Le bon coup : ${french(best.san)}.` : scene.quiz === 'no' ? 'Pas encore. Essaie autre chose.' : <><b>À toi.</b> Trouve mieux.</>}</p>
      <div className="row">
        {done && !over && best && <button onClick={() => set({ ...scene, quiz: 'told', tried: undefined })}>Voir le bon coup</button>}
        {over && onNext && <button className="main" onClick={onNext}>Moment suivant</button>}
        {done && <button onClick={() => set({ ...scene, at: 0, quiz: undefined, tried: undefined })}>Revoir</button>}
        <button onClick={onExplain}>Expliquer</button>
        <button onClick={() => set()}>Fermer</button>
      </div>
    </section>
  )
}

const W = 640, H = 190, T = 12, B = 12
const say = (w: number, me?: 'w' | 'b') => { const d = Math.abs(w - 0.5), who = me ? (w >= 0.5 ? 'tu es' : 'ton adversaire est') : `les ${w >= 0.5 ? 'Blancs' : 'Noirs'} sont`; return d < 0.06 ? 'équilibre' : `${who} ${d < 0.16 ? 'un peu mieux' : d < 0.34 ? 'nettement mieux' : 'en position de gagner'}` }
/** Le film de la partie : qui menait, coup après coup. Un point sur chaque moment important. */
function Curve({ all, lines, me, at, onGo }: { all: Judged[]; lines: (Line[] | undefined)[]; me?: 'w' | 'b'; at: number; onGo: (ply: number) => void }) {
  const [on, setOn] = useState<number>(), n = all.length
  const v = lines.map((l, k) => { if (!l?.length) return; const s = win(k % 2 ? negate(l[0].score) : l[0].score); return me === 'b' ? 1 - s : s })
  const x = (k: number) => 8 + (k / Math.max(1, n)) * (W - 16), y = (w: number) => T + (1 - w) * (H - T - B), known = v.flatMap((w, k) => (w === undefined ? [] : [[k, w] as const])), cur = on ?? at
  const marks = all.flatMap((m, i) => (m.verdict && v[i + 1] !== undefined && (['brilliant', 'great'].includes(m.verdict.cat) || (isError(m.verdict.cat) && m.verdict.loss >= 0.12)) ? [{ i, cat: m.verdict.cat, w: isError(m.verdict.cat) ? m.verdict.loss : 1 }] : [])).sort((a, b) => b.w - a.w).slice(0, 8)
  const near = (e: React.PointerEvent | React.MouseEvent) => { const r = e.currentTarget.getBoundingClientRect(); return Math.max(0, Math.min(n, Math.round((((e.clientX - r.left) / r.width) * W - 8) / (W - 16) * n))) }
  // Près d'un point, on l'attrape.
  const snap = (k: number) => marks.filter((m) => Math.abs(x(m.i + 1) - x(k)) < 14).sort((a, b) => Math.abs(a.i + 1 - k) - Math.abs(b.i + 1 - k))[0]?.i + 1 || k
  const m = cur ? all[cur - 1] : undefined
  return (
    <figure className="film">
      <div onPointerLeave={() => setOn(undefined)} onPointerMove={(e) => setOn(snap(near(e)))} onClick={(e) => { setOn(undefined); onGo(snap(near(e))) }}>
        <span className="lead-of">{me ? 'Tu mènes' : 'Les Blancs mènent'}</span><span className="lead-of">{me ? 'Ton adversaire mène' : 'Les Noirs mènent'}</span>
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`La courbe de la partie, en ${Math.ceil(n / 2)} coups et ${marks.length} moments importants`}>
          <line x1="8" x2={W - 8} y1={y(.5)} y2={y(.5)} className="mid" />
          <line x1={x(cur)} x2={x(cur)} y1={T} y2={H - B} className="now-at" />
          <polyline points={known.map(([k, w]) => `${x(k)},${y(w)}`).join(' ')} />
          {marks.map((p) => <circle key={p.i} cx={x(p.i + 1)} cy={y(v[p.i + 1]!)} r="8" fill={CATS[p.cat].color} />)}
        </svg>
        {on !== undefined && v[on] !== undefined && <span className="tip" style={{ left: `${Math.max(24, Math.min(76, (x(on) / W) * 100))}%` }}>{m ? <b>{Math.ceil(on / 2)}. {french(m.move.san)}</b> : <b>Départ</b>} {say(v[on]!, me)}</span>}
      </div>
    </figure>
  )
}

/** Les pièges de ton double : combien il en a tendu, combien tu en as évité, et de quoi rejouer les autres. */
export function Snares({ aim, list, lines, all, helped, onScene }: { aim: Cause; list: (Trap & { fell: boolean })[]; lines: (Line[] | undefined)[]; all: Judged[]; helped: boolean; onScene: (i: number, x: Explanation) => void }) {
  const ok = list.filter((t) => !t.fell).length, n = list.length, lost = list.filter((t) => t.fell && all[t.n]?.verdict && lines[t.n]?.length && lines[t.n + 1]?.length), cured = (Object.entries(scores()) as [Cause, { done?: number }][]).filter(([c, x]) => x.done === today() && list.some((t) => t.cause === c))
  const names = [...new Set(list.map((t) => MECH[t.cause].name.toLowerCase()))]
  return (
    <div className="learned snares"><h3>{n ? `${n} piège${n > 1 ? 's' : ''} tendu${n > 1 ? 's' : ''}, ${ok} évité${ok > 1 ? 's' : ''}` : 'Aucun piège cette fois'}</h3>
      <p>{!n ? `Il visait ${MECH[aim].weak}, mais la partie ne lui en a pas laissé l’occasion.` : `Il misait sur : ${names.join(', ')}.${ok === n ? ' Aucun n’a marché sur toi.' : ''}`}</p>
      {lost.map((t) => <button key={t.n} onClick={() => onScene(t.n, explain(all[t.n].move, lines[t.n]!, lines[t.n + 1]!, all[t.n].verdict!))}>Rejouer le piège du coup {Math.floor(t.n / 2) + 1}</button>)}
      {cured.map(([c]) => <p key={c}><strong>{MECH[c].name} : corrigé.</strong> Il passe à un autre défaut, et reviendra vérifier dans trois semaines.</p>)}
      {n > 0 && helped && <p className="soft">Avec un indice ou un coup repris, ça ne compte pas dans tes progrès.</p>}</div>
  )
}

/** Le bilan d'une partie : le film, trois moments, ce que ton double apprend. Tout le reste est replié. */
export function Film({ all, lines, me, names, news, helped, at, scene, onScene, onGo, learns, snares, inquiry, offer, results, children, plain }: { /** Les explications du jour sont faites : l'analyse reste, sans les mots. */ plain?: boolean;
  all: Judged[]; lines: (Line[] | undefined)[]; me?: 'w' | 'b'; names: [string, string]; news: string[]; helped: boolean; at: number
  scene?: ReactNode; onScene: (i: number, x: Explanation) => void; onGo: (ply: number) => void; learns?: ReactNode; snares?: ReactNode; /** L'enquête en cours : elle cache le bilan. */ inquiry?: ReactNode; /** L'enquête proposée, pas commencée. */ offer?: { n: number; go: () => void }; results?: ReactNode; children?: ReactNode
}) {
  const [wide, setWide] = useState(false)
  const ready = all.filter((x) => x.verdict).length, done = ready === all.length, keys = useMemo(() => (done ? three(all, lines, me) : []), [done, all, me]) // eslint-disable-line
  const learned = useMemo(() => (done && learns && me ? lesson(causesOf(all, lines, me), all.length) : ''), [done]) // eslint-disable-line
  if (inquiry) return <section className="review">{inquiry}</section>
  return (
    <section className="review">
      <Curve all={all} lines={lines} me={me} at={at} onGo={onGo} />
      {!done && <div className="prep"><p className="soft">Ton bilan se prépare…</p><progress max={all.length} value={ready} aria-label="Préparation du bilan" /></div>}
      {scene ?? children}
      {done && !scene && <>
        {offer && <button className="seek" onClick={offer.go}>Mener l’enquête<small>{offer.n > 1 ? `${offer.n} moments à retrouver` : 'Un moment à retrouver'} par toi-même</small></button>}
        {results ?? <ul className="keys">{keys.map((k) => <li key={k.name}><button onClick={() => (k.x ? onScene(k.i, k.x) : onGo(k.i + 1))}>
          <Mini fen={k.x ? k.move.before : k.move.after} flipped={(me ?? k.move.color) === 'b'} /><span><strong>{k.name}</strong><span><Badge cat={k.verdict.cat} />{Math.floor(k.i / 2) + 1}. {french(k.move.san)}</span><small>{k.x && !plain ? 'Revois-le, puis trouve mieux' : CATS[k.verdict.cat].name}</small></span></button></li>)}</ul>}
        {plain && <p className="soft">Tes 3 parties expliquées du jour sont faites. L’analyse de Stockfish reste complète. <a href="#plus">Sans limite avec InCheck Plus</a></p>}
        {snares}
        {learned && <div className="learned"><h3>Ton double apprend</h3><p>{learned}</p>{learns !== true && learns}</div>}
        <details className="all-of" onToggle={(e) => setWide(e.currentTarget.open)}><summary>Tout le détail</summary>{wide && <Summary all={all} lines={lines} me={me} names={names} news={news} helped={helped} onGo={onGo} />}</details>
      </>}
    </section>
  )
}
