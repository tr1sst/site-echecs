import { Chess, type Square } from 'chess.js'
import { useState } from 'react'
import { Board } from './Board'
import { Brand } from './Brand'
import { COLOR, Face } from './Coach'
import { COACHS } from './coachs'
import { hasServer } from './lock'
import type { Settings } from './settings'
import { play } from './sound'

const FEN = '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1'
/** Première visite : on comprend le site en jouant un coup. */
export function Landing({ s, onStart }: { s: Settings; onStart: () => void }) {
  const [last, setLast] = useState<{ from: Square; to: Square; after: string }>(), [miss, setMiss] = useState(0)
  const go = (m: { from: Square; to: Square; promotion?: string }) => {
    const x = new Chess(FEN).move(m), ok = x.san.endsWith('#')
    if (s.sound) play(ok ? 'end' : 'move')
    if (ok) setLast(x); else setMiss(miss + 1)
  }
  return (
    <main className="landing">
      <Brand />
      <div className="pitch">
        <div className="words">
          <h1>Joue. Comprends. Progresse.</h1>
          <p>Aux échecs, on progresse quand on comprend ses coups. Sur InCheck, un coach t’explique chacun des tiens, en français.</p>
          <div className="row"><button className="main big" onClick={onStart}>Commencer gratuitement</button>{hasServer && <a href="#en-ligne">J’ai déjà un compte</a>}</div>
          <p className="soft">Sans publicité. Aucun compte nécessaire pour jouer contre un coach.</p>
        </div>
        <div className="try">
          <div className="hint-of"><Face mood={last ? 'happy' : miss ? 'worry' : 'calm'} who="marcel" live /><p className="bubble" role="status">{last ? 'Échec et mat ! Ses propres pions enferment son roi.' : miss > 1 ? 'Regarde ta tour : la dernière rangée est sans défense.' : miss ? 'Pas encore : son roi s’en sort. Essaie un autre coup.' : 'À toi : les Blancs font mat en un coup.'}</p></div>
          <Board fen={last?.after ?? FEN} last={last} flipped={false} s={{ ...s, coords: false }} onMove={last ? undefined : go} hint={miss > 1 && !last ? 'd1' : undefined} badge={last ? { sq: last.to, cat: 'great' } : undefined} />
        </div>
      </div>
      <section className="team"><h2>Choisis qui t’accompagne</h2><ul>{COACHS.map((c) => <li key={c.id} style={{ background: COLOR[c.id] }}><span><img src={`/coachs/${c.id}-corps.webp`} alt="" /><img src={`/coachs/${c.id}-tete.webp`} alt="" /></span><strong>{c.name}</strong></li>)}</ul></section>
      <section className="points">
        <div><h2>Un coach qui explique</h2><p>Il te dit pourquoi un coup est bon ou risqué, et il se souvient des erreurs qui reviennent.</p></div>
        <div><h2>De quoi t’entraîner</h2><p>Un problème par jour, des leçons courtes, des ouvertures et des petits jeux.</p></div>
        <div><h2>De vrais adversaires</h2><p>Joue en ligne, défie tes amis ou entre dans un tournoi. L’aide de l’ordinateur y est coupée.</p></div>
      </section>
      <footer><button className="main" onClick={onStart}>Commencer</button><a className="soft" href="/licences.txt" target="_blank" rel="noreferrer">Mentions légales</a></footer>
    </main>
  )
}
