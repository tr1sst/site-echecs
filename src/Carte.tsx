import { Chess, type PieceSymbol, type Square } from 'chess.js'
import { useMemo, useState } from 'react'
import { Mini } from './Mini'
import { slips, type Slip } from './puzzles'
import { french } from './rules'
import { hasPlus } from './settings'

const NAMES: Record<PieceSymbol, [string, string]> = { p: ['tes pions', 'pions'], n: ['tes cavaliers', 'cavaliers'], b: ['tes fous', 'fous'], r: ['tes tours', 'tours'], q: ['ta dame', 'dame'], k: ['ton roi', 'roi'] }
type Seen = Slip & { piece: PieceSymbol; to: Square; should: Square; side: 'w' | 'b'; said: [string, string] }
/** Chaque erreur gardée, vue du côté du joueur : la pièce, où elle est allée, où il fallait jouer. */
export function readSlips(list: Slip[]): Seen[] {
  return list.flatMap((x) => {
    try {
      const g = new Chess(x.fen), go = (m: string) => new Chess(x.fen).move({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] }), a = go(x.played), b = go(x.best)
      return [{ ...x, piece: a.piece, to: a.to, should: b.to, side: g.turn(), said: [french(a.san), french(b.san)] as [string, string] }]
    } catch { return [] }
  })
}

/** La carte des erreurs (InCheck Plus) : où l'on se trompe, et où étaient les bons coups. */
export function Carte() {
  const all = useMemo(() => readSlips(slips()).reverse(), []), [view, setView] = useState<'to' | 'should'>('to'), [pick, setPick] = useState<Square>()
  if (!hasPlus()) return (
    <main className="page"><h1>La carte de tes erreurs</h1>
      <p>Les cases où tu te trompes le plus souvent, et celles où le bon coup t’attendait. Elle se dessine avec tes propres parties.</p>
      <p>Elle fait partie d’<strong className="dore">InCheck Plus</strong>.</p>
      <div className="row"><a className="button main" href="#plus">Voir InCheck Plus</a><a className="button" href="#problemes">Rejouer mes erreurs, gratuit</a></div></main>
  )
  if (all.length < 3) return <main className="page"><h1>La carte de tes erreurs</h1><p>{all.length ? `${all.length} erreur relevée pour l’instant.` : 'Aucune erreur relevée pour l’instant.'} Il en faut au moins trois pour dessiner la carte : joue quelques parties contre ton double ou l’ordinateur.</p><a className="button main" href="#double">Jouer</a></main>
  // Vue de mon côté : avec les Noirs, l'échiquier est retourné, pour que « devant mon roi » reste au même endroit.
  const turn = (q: Square, side: 'w' | 'b') => (side === 'w' ? q : ('hgfedcba'[q.charCodeAt(0) - 97] + (9 - +q[1]))) as Square
  const count = new Map<Square, number>(); for (const x of all) { const q = turn(x[view], x.side); count.set(q, (count.get(q) ?? 0) + 1) }
  const max = Math.max(...count.values()), pieces = (Object.keys(NAMES) as PieceSymbol[]).map((k) => [k, all.filter((x) => x.piece === k).length] as const).filter(([, n]) => n).sort((a, b) => b[1] - a[1])
  const own = all.filter((x) => +turn(x.to, x.side)[1] <= 4).length, shown = pick ? all.filter((x) => turn(x[view], x.side) === pick) : []
  return (
    <main className="page wide carte"><h1>La carte de tes erreurs</h1>
      <p className="soft">Tes {all.length} dernières erreurs, toujours vues de ton côté de l’échiquier. Touche une case pour voir lesquelles.</p>
      <div className="tabs"><button aria-pressed={view === 'to'} onClick={() => { setView('to'); setPick(undefined) }}>Où tu te trompes</button><button aria-pressed={view === 'should'} onClick={() => { setView('should'); setPick(undefined) }}>Où était le bon coup</button></div>
      <div className="halves">
        <div className={'chaleur ' + view} role="group" aria-label="Carte">{Array.from({ length: 64 }, (_, i) => {
          const q = ('abcdefgh'[i % 8] + (8 - (i >> 3))) as Square, n = count.get(q) ?? 0
          return <button key={q} className={(i + (i >> 3)) % 2 ? 'd' : 'l'} disabled={!n} aria-pressed={pick === q} aria-label={`${n} erreur${n > 1 ? 's' : ''}`} style={{ '--n': n / max } as React.CSSProperties} onClick={() => setPick(pick === q ? undefined : q)}>{n || ''}</button>
        })}</div>
        <div>{pick ? <><h2>{shown.length} position{shown.length > 1 && 's'}</h2>
          <ul className="fautes">{shown.slice(0, 6).map((x) => <li key={x.fen}><a href={`#analyse=${encodeURIComponent(x.fen)}`}><Mini fen={x.fen} flipped={x.side === 'b'} /><span><strong>Tu as joué {x.said[0]}</strong><small>Mieux : {x.said[1]}</small></span></a></li>)}</ul></>
          : <><h2>Ce qu’elle dit de toi</h2>
            <ul className="lit"><li>{'qk'.includes(pieces[0][0]) ? 'C’est ' : 'Ce sont '}<strong>{NAMES[pieces[0][0]][0]}</strong> qui te {'qk'.includes(pieces[0][0]) ? 'coûte' : 'coûtent'} le plus : {pieces[0][1]} erreur{pieces[0][1] > 1 && 's'} sur {all.length}.</li>
              <li>{own * 2 >= all.length ? 'Tu te trompes surtout dans ton propre camp : avant de jouer, regarde ce que l’adversaire menace.' : 'Tu te trompes surtout dans le camp adverse : avant d’attaquer, compte qui défend la case.'}</li></ul>
            <h2>Pièce par pièce</h2><ul className="barres">{pieces.map(([k, n]) => <li key={k}><span>{NAMES[k][1]}</span><i style={{ width: `${(n / pieces[0][1]) * 60}%` }} /><b>{n}</b></li>)}</ul>
            <a className="button main" href="#problemes">Rejouer mes erreurs</a></>}</div>
      </div>
    </main>
  )
}
