import { Chess, type Square } from 'chess.js'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Board } from './Board'
import { CALM, mayCast, moves, offer, POWERS, ready, ROUNDS, turnOf, ways, type Action, type Power, type State } from './pouvoirs'
import { french } from './rules'
import type { Settings } from './settings'
import { buzz, play } from './sound'

const SIGNS: Record<Power, string> = {
  double: 'M4 6l7 6-7 6M12 6l7 6-7 6', swap: 'M4 8h15l-4-4M20 16H5l4 4', warp: 'M12 3a9 9 0 1 0 9 9M12 8a4 4 0 1 0 4 4M15 9l6-6M21 8V3h-5', back: 'M9 14 4 9l5-5M4 9h9a6 6 0 0 1 0 12h-3',
  ghost: 'M5 21V11a7 7 0 0 1 14 0v10l-3.500-3-3.500 3-3.500-3zM9.500 11v.5M14.500 11v.5', hop: 'M6 20v-9h10M12 6l5 5-5 5', shield: 'M12 3l8 3v6c0 5-3.500 8-8 9.500C7.500 20 4 17 4 12V6z',
  freeze: 'M12 2v20M3.500 7l17 10M20.500 7l-17 10M9 4l3 3 3-3M9 20l3-3 3 3', knight: 'M7 20h11M8 20c0-5 5-6 4-10l-4 3-3-2 5-6V3l3 2c4 1 5 5 5 9v6', turn: 'M6 21V4M6 4.500c4-2.500 7 2.500 12 0v9c-5 2.500-8-2.500-12 0',
  charge: 'M12 21V4M5 11l7-7 7 7M5 18l7-7 7 7', recall: 'M4 4v16M20 12H8M13 6l-6 6 6 6',
  mirror: 'M12 3v18M8 7l-5 10h5zM16 7l5 10h-5z', push: 'M3 8h11a3 3 0 1 0-3-3M3 12h15a3 3 0 1 1-3 3M3 16h7a2.500 2.500 0 1 1-2.500 2.500', morph: 'M4 12a8 8 0 0 1 14-5M20 12a8 8 0 0 1-14 5M18 3v4h-4M6 21v-4h4',
  lure: 'M16 4v10a5 5 0 0 1-10 0v-3l3 3M16 4h.5', stride: 'M12 3v4M10 5h4M7 20h10M8 20c-3-5-4-11 4-11s7 6 4 11', pawn: 'M9 20h10M10 20c2-3 2-5 2-7h4c0 2 0 4 2 7M14 5a3 3 0 1 0 0 6 3 3 0 0 0 0-6M5 5v6M2 8h6',
}
export const Sign = ({ k }: { k: Power }) => <svg className="icon" viewBox="0 0 24 24" aria-hidden><path d={SIGNS[k]} /></svg>

/** Ce qui vient de se passer, dit de la même façon aux deux joueurs. */
const DONE: Record<Power, string> = {
  double: 'Deux coups d’affilée, sans prendre.', swap: 'Deux pièces du même camp changent de place.', warp: 'Une pièce saute sur une case vide de sa moitié.', back: 'Un cavalier ou un fou perdu revient chez lui.',
  ghost: 'Une pièce en traverse une autre de son camp.', hop: 'Une pièce bouge comme un cavalier.', shield: 'Une pièce ne peut pas être prise au prochain coup.', freeze: 'Une pièce ne peut pas bouger au prochain coup.',
  knight: 'Un pion devient un cavalier.', turn: 'Un pion change de camp.', charge: 'Un pion avance jusqu’à trois cases d’un coup.', recall: 'Une pièce est renvoyée à sa case de départ.',
  mirror: 'Une pièce passe de l’autre côté de l’échiquier.', push: 'Une pièce adverse recule d’une case.', morph: 'Un cavalier devient un fou, ou un fou un cavalier.', lure: 'Un pion adverse avance d’une case.', stride: 'Le roi saute jusqu’à deux cases plus loin.', pawn: 'Un pion perdu revient sur sa rangée de départ.',
}

/** Les pouvoirs d'un joueur : prêts, déjà servis, ou encore à venir. */
function Row({ s, c, on, busy, onPick }: { s: State; c: 'w' | 'b'; on?: Power; busy?: boolean; onPick?: (k: Power) => void }) {
  const [look, setLook] = useState<Power>()
  useEffect(() => { if (look) { const t = setTimeout(() => setLook(undefined), 4000); return () => clearTimeout(t) } }, [look])
  return (
    <div className={'powers' + (onPick ? ' mine' : '')}>
      {ROUNDS[c].map((n, i) => {
        const k = s.picks[c][i]
        if (!k) return <span key={i} className="slot">{n ? <>{onPick ? 'Après ' : ''}{n} coups</> : 'Au choix'}</span>
        const used = s.used[c].includes(k)
        return <button key={i} className={'slot' + (used ? ' used' : '')} aria-pressed={on === k} disabled={!!onPick && !!busy && !used} title={POWERS[k].text} aria-label={`${POWERS[k].name}${used ? ', déjà utilisé' : ''}. ${POWERS[k].text}`} onClick={() => (onPick && !used ? onPick(k) : setLook(look === k ? undefined : k))}><Sign k={k} /><span>{POWERS[k].name}</span></button>
      })}
      {look && <p className="look" role="status"><strong>{POWERS[look].name}</strong> {POWERS[look].text}</p>}
    </div>
  )
}

/** L'échiquier, les pouvoirs des deux joueurs et la liste des coups. Sert contre ton double comme en ligne. */
export function Arena({ s, game, me, active, top, bottom, onAct, flipped, status, over, children }: {
  s: Settings; game: State; me: 'w' | 'b'; active: boolean; top: ReactNode; bottom: ReactNode; flipped: boolean; onAct: (a: Action) => void; status?: string; over?: ReactNode; children: ReactNode
}) {
  const foe = me === 'w' ? 'b' : 'w', mine = active && turnOf(game) === me && ready(game), choose = active ? offer(game, me) : undefined
  const [cast, setCast] = useState<{ k: Power; at: Square[] }>(), [note, setNote] = useState(''), n = game.log.length
  useEffect(() => { setCast(undefined); setNote('') }, [n, game.picks[me].length]) // eslint-disable-line
  const all = useMemo(() => (cast ? ways(game, cast.k).flatMap((w) => (cast.k === 'swap' ? [w, [w[1], w[0]]] : [w])) : []), [cast?.k, game]) // eslint-disable-line
  const next = cast && all.filter((w) => cast.at.every((q, i) => w[i] === q)), legal = useMemo(() => moves(game), [game])
  const start = (k: Power) => {
    setNote('')
    if (cast?.k === k) return setCast(undefined)
    if (game.n[me] < CALM[me]) return setNote(`${POWERS[k].text} Les pouvoirs s’ouvrent après ${CALM[me]} coups.`)
    if (!mine) return setNote(`${POWERS[k].text} Attends ton tour.`)
    if (!mayCast(game, me)) return setNote(choose ? 'Choisis d’abord ton nouveau pouvoir.' : 'Un seul pouvoir par tour.')
    if (!ways(game, k).length) return setNote(`${POWERS[k].text} Rien à faire avec lui pour l’instant.`)
    setCast({ k, at: [] })
  }
  const aim = (q: Square) => {
    const at = [...cast!.at, q]
    if (at.length < POWERS[cast!.k].steps.length) return setCast({ k: cast!.k, at })
    const w = all.find((x) => x.join() === at.join())!
    setCast(undefined); onAct({ t: 'power', k: cast!.k, at: cast!.k === 'swap' ? [...w].sort((a, b) => +a[1] - +b[1] || a.charCodeAt(0) - b.charCodeAt(0)) : w })
  }
  // Le nom du pouvoir passe en grand sur l'échiquier, pour qu'aucun des deux ne le rate.
  const last = game.log.at(-1), [flash, setFlash] = useState<{ n: number; k: Power; mine: boolean }>(), heard = useRef(n)
  useEffect(() => {
    if (heard.current === n) return
    const fresh = game.log.slice(heard.current); heard.current = n
    const p = fresh.find((x) => x.k); if (p) setFlash({ n, k: p.k!, mine: p.by === me })
    const x = fresh.at(-1); if (!x) return
    if (s.sound) play(game.over || /#/.test(x.san ?? '') ? 'end' : /\+/.test(x.san ?? '') ? 'check' : x.k || /x/.test(x.san ?? '') ? 'capture' : 'move')
    if (p && p.by !== me && s.buzz) buzz('capture')
  }, [n]) // eslint-disable-line
  useEffect(() => { if (flash) { const t = setTimeout(() => setFlash(undefined), flash.mine ? 1400 : 2800); return () => clearTimeout(t) } }, [flash])
  const moved = last?.from && last.to ? { from: last.from, to: last.to } : undefined, step = cast && POWERS[cast.k].steps[cast.at.length], check = new Chess(game.fen, { skipValidation: true }).isCheck()
  const wards = [...(game.guard ? [{ sq: game.guard.sq, kind: 'garde' as const }] : []), ...(game.ice ? [{ sq: game.ice.sq, kind: 'gel' as const }] : [])]
  // Un tour par case : un gel, un bouclier ou un renvoi se lit avec le coup qui le suit.
  const turns: State['log'][] = []
  for (const [i, x] of game.log.entries()) { const before = game.log[i - 1]; if (before?.by === x.by) turns.at(-1)!.push(x); else turns.push([x]) }
  return <>
    <div className="table">
      {top}<Row s={game} c={flipped === (me === 'b') ? foe : me} />
      <Board fen={game.fen} last={moved} flipped={flipped} s={s} only={legal} own={active && !(mine && choose) ? me : undefined} wards={wards} peek={active ? 'all' : undefined}
        aim={cast && { at: [...new Set(next!.map((w) => w[cast.at.length]))], done: cast.at, onPick: aim }} onMove={mine && !choose && !cast ? (m) => onAct({ t: 'move', from: m.from, to: m.to, promotion: m.promotion }) : undefined} />
      {flash && <div key={flash.n} className={'lecture pouvoir' + (flash.mine ? ' bref' : ' subi')} role="status"><b>{POWERS[flash.k].name}</b><span>{DONE[flash.k]}</span></div>}
      {bottom}<Row s={game} c={flipped === (me === 'b') ? me : foe} on={cast?.k} busy={!active} onPick={flipped === (me === 'b') ? start : undefined} />
    </div>
    <aside>
      {choose ? (
        <section className="pick" aria-label="Choisis un pouvoir">
          <h2>{game.picks[me].length ? 'Un nouveau pouvoir' : 'Ton premier pouvoir'}</h2>
          {choose.map((k) => <button key={k} onClick={() => onAct({ t: 'pick', k })}><Sign k={k} /><span><strong>{POWERS[k].name}</strong><small>{POWERS[k].text}</small></span></button>)}
        </section>
      ) : <p className="status" role="status">{status ?? (cast ? step : !ready(game) ? 'Ton adversaire choisit son pouvoir.' : mine ? `À toi de jouer${check ? ' : échec au roi' : ''}` : 'À ton adversaire')}</p>}
      {cast && <><p>{POWERS[cast.k].text}</p><div className="row"><button onClick={() => setCast(undefined)}>Garder ce pouvoir</button></div></>}
      {note && <p role="status">{note}</p>}
      {over}
      {n > 0 && <ol className="moves">{turns.map((l, i) => <li key={i} className={l.some((x) => x.k) ? 'power' : ''}>{i % 2 === 0 && <span>{i / 2 + 1}.</span>}<button tabIndex={-1}>{l.map((x) => (x.k ? POWERS[x.k].name : french(x.san!))).join(', ')}</button></li>)}</ol>}
      {children}
    </aside>
  </>
}
