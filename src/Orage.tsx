import { Chess, type Square } from 'chess.js'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Board } from './Board'
import type { Zone } from './cases'
import { french } from './rules'
import type { Settings } from './settings'
import { buzz, play } from './sound'
import { coming, EVERY, forecast, STORMS, strike, type Play, type Storm, type Weather } from './tempete'

const SIGNS: Record<Weather, string> = {
  bolt: 'M13 2 5 14h6l-1 8 9-13h-6z', tide: 'M3 20c3-3 6-3 9 0s6 3 9 0M12 15V3M7 8l5-5 5 5', ebb: 'M3 20c3-3 6-3 9 0s6 3 9 0M12 3v12M7 10l5 5 5-5',
  morph: 'M4 5c5 2 11 2 16 0 1 8-2 14-8 15C6 19 3 13 4 5zM8 11h2M14 11h2M9 15c2 1.500 4 1.500 6 0', spin: 'M12 12a2 2 0 1 1 2 2c-3 1-6-1-6-4s3-5 6-5 7 3 7 7-4 8-8 8-8-3-9-7', east: 'M21 8H6M10 4 6 8l4 4M21 16H10M14 12l-4 4 4 4', west: 'M3 8h15M14 4l4 4-4 4M3 16h11M10 12l4 4-4 4',
  crown: 'M12 3l2.600 6 6.400.500-4.900 4.200 1.500 6.300L12 16.700 6.400 20l1.500-6.300L3 9.500 9.400 9z', thrones: 'M3 17V7l4 4 3-6 3 6 4-4v10zM20 9v10H7', home: 'M12 9a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5zM12 9v12M8 12h8M4 14c0 4 4 7 8 7s8-3 8-7', help: 'M12 4v16M4 12h16',
}
const Cloud = ({ k }: { k: Weather }) => <svg className="icon" viewBox="0 0 24 24" aria-hidden><path d={SIGNS[k]} /></svg>
export const AllStorms = () => <details className="allpowers"><summary>Voir les {Object.keys(STORMS).length} tempêtes</summary><ul>{(Object.keys(STORMS) as Weather[]).map((k) => <li key={k}><Cloud k={k} /><span><strong>{STORMS[k].name}</strong><small>{STORMS[k].text}</small></span></li>)}</ul></details>
const zone = (squares: Square[], tone: number): Zone => ({ at: 0, end: 0, squares, key: tone + squares.join(), tone, turn: 'w' })
const HUSH = 1200

/** L'échiquier de la Tempête, avec la météo au-dessus. Sert contre ton double comme en ligne. */
export function StormArena({ s, game, me, active, top, bottom, onAct, flipped, status, over, children }: {
  s: Settings; game: Storm; me: 'w' | 'b'; active: boolean; top: ReactNode; bottom: ReactNode; flipped: boolean; onAct: (a: Play) => void; status?: string; over?: ReactNode; children: ReactNode
}) {
  const n = game.log.length, last = game.log.at(-1), [shown, setShown] = useState(n), [look, setLook] = useState(false), heard = useRef(n)
  // D'abord l'annonce, sur l'échiquier d'avant. Puis la tempête le change.
  const hush = !!last?.storm && shown !== n, next = coming(game), then = forecast(game.seed, Math.floor(game.n / EVERY) + 1)
  useEffect(() => {
    setLook(false)
    if (heard.current === n) return
    const fresh = game.log.slice(heard.current), m = fresh.filter((x) => x.san).at(-1); heard.current = n
    if (m && s.sound) play(/#/.test(m.san!) || game.over ? 'end' : /\+/.test(m.san!) ? 'check' : /x/.test(m.san!) ? 'capture' : 'move')
    if (!last?.storm) return setShown(n)
    const t = setTimeout(() => { setShown(n); if (s.sound) play('capture'); if (s.buzz) buzz('capture') }, HUSH)
    return () => clearTimeout(t)
  }, [n]) // eslint-disable-line
  const ahead = useMemo(() => strike(game.fen, next, game.lost).fen, [game]) // eslint-disable-line
  const fen = hush ? last!.before! : look ? ahead : game.fen, chess = new Chess(fen, { skipValidation: true }), turn = game.fen.split(' ')[1], mine = active && turn === me && !hush && !look
  const changed = useMemo(() => {
    if (!last?.storm) return []
    const a = new Chess(last.before!, { skipValidation: true }), b = new Chess(game.fen, { skipValidation: true }), id = (g: Chess, q: Square) => { const p = g.get(q); return p ? p.color + p.type : '' }
    return Array.from({ length: 64 }, (_, i) => ('abcdefgh'[i % 8] + ((i >> 3) + 1)) as Square).filter((q) => id(a, q) !== id(b, q))
  }, [game]) // eslint-disable-line
  const marks = [...(hush ? [] : [zone(next.at, 0)]), ...(!hush && !look && changed.length ? [zone(changed, 1)] : [])], move = game.log.filter((x) => x.from).at(-1)
  const turns: Storm['log'][] = []
  for (const x of game.log) if (x.storm) turns.at(-1)?.push(x); else turns.push([x])
  const when = next.left === 1 ? 'Au prochain coup' : `Dans ${next.left} coups`
  return <>
    <div className="table">
      {top}
      <section className={'meteo' + (next.left <= 2 ? ' soon' : '')} aria-label="Prochaine tempête">
        <Cloud k={next.k} /><div><strong>{STORMS[next.k].name}</strong><small>{STORMS[next.k].text}</small></div>
        <div className="delay"><b>{when}</b><span aria-hidden>{Array.from({ length: EVERY }, (_, i) => <i key={i} className={i < EVERY - next.left ? 'on' : ''} />)}</span></div>
        {active && <button aria-pressed={look} disabled={hush} title="Voir ce qu’elle ferait maintenant" onClick={() => setLook(!look)}>{look ? 'Retour' : 'Voir'}</button>}
      </section>
      <Board fen={fen} last={move && { from: move.from!, to: move.to! }} flipped={flipped} s={s} zones={marks} own={active && !hush && !look && (turn === me || next.left > 1) ? me : undefined} peek={active && !hush && !look ? 'all' : undefined}
        onMove={mine ? (m) => onAct({ t: 'move', from: m.from, to: m.to, promotion: m.promotion }) : undefined} />
      {hush && <div className="lecture pouvoir orage" role="status"><b>{STORMS[last!.storm!].name}</b><span>{STORMS[last!.storm!].text}</span></div>}
      {!hush && last?.storm && heard.current === n && shown === n && <div key={n} className="eclair" aria-hidden />}
      {bottom}
    </div>
    <aside>
      <p className="status" role="status">{status ?? (look ? (ahead === game.fen ? 'Elle ne changerait rien' : 'Aperçu : rien n’est joué') : hush ? 'La tempête tombe…' : turn === me ? `À toi de jouer${chess.isCheck() ? ' : échec au roi' : ''}` : 'À ton adversaire')}{active && !look && <small>Ensuite : {STORMS[then.k].name}</small>}</p>
      {over}
      {n > 0 && <ol className="moves">{turns.map((l, i) => <li key={i} className={l.length > 1 ? 'power' : ''}>{i % 2 === 0 && <span>{i / 2 + 1}.</span>}<button tabIndex={-1}>{l.map((x) => (x.storm ? STORMS[x.storm].name : french(x.san!))).join(', ')}</button></li>)}</ol>}
      {children}
    </aside>
  </>
}
