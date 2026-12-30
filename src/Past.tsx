import { useMemo, useState } from 'react'
import { scores } from './history'
import { star, stars, useGames, type Entry } from './games'
import { Mini } from './Mini'
import { replay } from './rules'

const day = (t: number) => new Date(t).toLocaleDateString('fr', { day: 'numeric', month: 'long' })
function Row({ x, note, kept, onStar }: { x: Entry; note?: number; kept: boolean; onStar: () => void }) {
  const fen = useMemo(() => replay(x.review.sans).fen(), [x.review.sans])
  return (
    <li>
      <a href={`#analyse=${x.id}`}>
        <Mini fen={fen} flipped={x.review.me === 'b'} />
        <span><strong>{x.names[0]} – {x.names[1]}</strong><span>{x.review.result}</span><span className="soft">{x.kind}{x.at > 0 && `, le ${day(x.at)}`}</span></span>
        {note !== undefined && <b title="Ta précision">{note}</b>}
      </a>
      <button className="star" aria-pressed={kept} aria-label={kept ? 'Retirer des favoris' : 'Ajouter aux favoris'} title={kept ? 'Retirer des favoris' : 'Ajouter aux favoris'} onClick={onStar}>
        <svg viewBox="0 0 24 24" aria-hidden><path d="m12 3.500 2.600 5.400 5.900.8-4.300 4.100 1 5.900-5.200-2.800-5.200 2.800 1-5.900L3.500 9.700l5.900-.8z" /></svg>
      </button>
    </li>
  )
}

/** Toutes les parties, à dérouler. Un clic ouvre le bilan avec le coach. */
export function Games() {
  const { list, ready, failed } = useGames()
  const [only, setOnly] = useState(false)
  const [n, setN] = useState(10)
  const [, redraw] = useState(0)
  const kept = new Set(stars().map((x) => x.id)), notes = scores(), shown = only ? list.filter((x) => kept.has(x.id)) : list
  return (
    <section className="past">
      <div className="head"><h2>Tes parties</h2>
        {list.length > 0 && <div className="tabs"><button aria-pressed={!only} onClick={() => setOnly(false)}>Toutes</button><button aria-pressed={only} onClick={() => setOnly(true)}>Favoris</button></div>}
      </div>
      {failed && <p role="alert">Tes parties en ligne n’ont pas pu être chargées. Recharge la page.</p>}
      {shown.length ? <ul className="games">{shown.slice(0, n).map((x) => <Row key={x.id} x={x} note={notes[x.id]} kept={kept.has(x.id)} onStar={() => { star(x); redraw((k) => k + 1) }} />)}</ul>
        : ready && <p className="soft">{only ? 'Touche l’étoile d’une partie pour la garder ici.' : 'Termine une partie : elle apparaîtra ici, prête à être revue avec le coach.'}</p>}
      {shown.length > n && <button onClick={() => setN(n + 20)}>Voir plus de parties</button>}
    </section>
  )
}
