import { Chess, type Square } from 'chess.js'
import { useState } from 'react'
import { Board } from './Board'
import { Brand } from './Brand'
import { Icon } from './Icon'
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
          <p>Aux échecs, on progresse quand on comprend ses coups. Sur InCheck, ton adversaire, c’est toi : ton double a ton niveau, joue tes ouvertures et te tend des pièges là où tu te trompes. Bats-le, et vous montez tous les deux.</p>
          <div className="row"><button className="main big" onClick={onStart}>Commencer gratuitement</button>{hasServer && <a href="#en-ligne">J’ai déjà un compte</a>}</div>
          <p className="soft">Sans publicité. Aucun compte nécessaire pour jouer contre ton double.</p>
        </div>
        <div className="try">
          <p className="phrase" role="status">{last ? 'Échec et mat ! Ses propres pions enferment son roi.' : miss > 1 ? 'Regarde ta tour : la dernière rangée est sans défense.' : miss ? 'Pas encore : son roi s’en sort. Essaie un autre coup.' : 'À toi : les Blancs font mat en un coup.'}</p>
          <Board fen={last?.after ?? FEN} last={last} flipped={false} s={{ ...s, coords: false }} onMove={last ? undefined : go} alive={{ glow: last?.to ?? (miss > 1 ? 'd1' : undefined), feel: true }} badge={last ? { sq: last.to, cat: 'great' } : undefined} />
        </div>
      </div>
      <section className="points">
        <div><Icon name="twin" /><h2>Ton double</h2><p>Un adversaire fabriqué avec tes parties. Tu oublies les fourchettes ? Il t’en tend. Évite-les, et il passe à ton défaut suivant. Il te ressemble vraiment après une vingtaine de parties.</p></div>
        <div><Icon name="board" /><h2>L’échiquier vivant</h2><p>Ton roi tremble quand il est en échec, une case risquée chauffe, un bon coup s’allume. Tu vois, sans lire de longues phrases.</p></div>
        <div><Icon name="play" /><h2>Le bilan de ta partie</h2><p>Trois moments à revoir, pas plus. L’échiquier rejoue l’erreur, puis c’est à toi de trouver mieux.</p></div>
      </section>
      <p className="soft">Et aussi : des problèmes, des leçons, et de vrais adversaires en ligne, où toute aide est coupée.</p>
      <p className="row">À lire : <a href="/regles">les règles</a><a href="/lecons">les leçons</a><a href="/ouvertures">les ouvertures</a><a href="/parties-celebres">les parties célèbres</a></p>
      <footer><button className="main" onClick={onStart}>Commencer</button><a className="soft" href="/licences.txt" target="_blank" rel="noreferrer">Mentions légales</a></footer>
    </main>
  )
}
