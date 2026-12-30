import { Chess } from 'chess.js'
import { useEffect, useState, type ReactNode } from 'react'
import { Games } from './Past'
import { signedIn } from './games'
import { clearOver, running } from './history'
import { Icon } from './Icon'
import { hasServer } from './lock'
import { Cell, Mini } from './Mini'
import { due } from './openings'
import { daily, enter, flame, player, solvedToday, STARTS, today } from './player'
import { goal } from './progress'
import { fetchAll, type Puzzle } from './puzzles'
import { load } from './settings'

export const Way = ({ href, k, dark, title, sub, onClick }: { href: string; k: string; dark?: boolean; title: string; sub: ReactNode; onClick?: () => void }) => (
  <a className="way" href={href} onClick={onClick}><Cell k={k} dark={dark} /><span><strong>{title}</strong><small>{sub}</small></span></a>
)
export const Fire = () => <svg className="fire" viewBox="0 0 24 24" aria-hidden><path d="M12.500 2c.6 3.600 5.900 5.700 5.900 11.600A6.500 6.500 0 0 1 12 20.500a6.500 6.500 0 0 1-6.500-6.800c0-2.700 1.400-4.400 2.600-5.900.4 1.500 1 2.300 1.900 2.800C9.700 7.300 10.200 4.300 12.500 2z" /></svg>

/** Les sept jours de la semaine, comme une rangée d'échiquier : une flamme par jour de visite. */
function Week() {
  const f = flame(), monday = (new Date().getDay() + 6) % 7
  return (
    <div className="week">
      <p><b>{f.n}</b> jour{f.n > 1 && 's'} de suite{f.best > f.n && <span className="soft">, record {f.best}</span>}</p>
      <ol aria-hidden>{'LMMJVSD'.split('').map((d, i) => <li key={i} className={(i % 2 ? 'dark' : '') + (i === monday ? ' now' : '')}>{i <= monday && monday - i < f.n ? <Fire /> : d}</li>)}</ol>
    </div>
  )
}

function Daily() {
  const [p, setP] = useState<Puzzle>()
  useEffect(() => { fetchAll().then((l) => setP(daily(l)), () => {}) }, [])
  const at = p && new Chess(p.fen), done = solvedToday()
  if (at) at.move(p!.moves[0])
  return (
    <a className="daily" href="#problemes=jour">
      {at ? <Mini fen={at.fen()} flipped={at.turn() === 'b'} /> : <span className="mini" />}
      <span><strong>Problème du jour</strong><small>{done ? 'Résolu. Le prochain arrive demain.' : at ? `Aux ${at.turn() === 'w' ? 'Blancs' : 'Noirs'} de jouer` : ' '}</small></span>
    </a>
  )
}

export function Home() {
  const [first, setFirst] = useState(!player())
  if (first) return <First onDone={() => setFirst(false)} />
  const me = player()!, game = running(), later = due().length, h = new Date().getHours(), who = load('pseudo', ''), g = goal()
  return (
    <main className="home">
      <header>
        <h1>{h < 5 || h > 17 ? 'Bonsoir' : 'Bonjour'}{who && ` ${who}`}</h1>
        <a className="gear" href="#parametres" aria-label="Paramètres"><Icon name="gear" /></a>
      </header>
      <div className="split">
        <div className="ways">
          {game && <a className="way" href="#jouer"><Mini fen={game.fen} flipped={game.me === 'b'} /><span><strong>Reprendre ta partie</strong><small>Coup {game.n}, {game.vs ? 'contre le coach' : 'à deux'}</small></span></a>}
          <Way href="#en-ligne" k="wQ" dark title="Jouer en ligne" sub={hasServer ? 'Bullet, blitz, rapide, classique' : 'Pas encore activé sur ce site'} />
          <Way href="#amis" k="wN" title="Jouer avec un ami" sub={hasServer ? 'Ajoute-le par son pseudo ou envoie-lui un lien' : 'Pas encore activé sur ce site'} />
          {!game && <Way href="#jouer" k="bR" dark title="Contre le coach" sub={`Il s’adapte à ton niveau, ${me.elo} Elo`} onClick={clearOver} />}
          {!game && <Way href="#jouer=deux" k="bP" title="À deux ici" sub="Chacun son tour sur cet écran" onClick={clearOver} />}
        </div>
        <Daily />
      </div>
      <div className="split low">
        <Week />
        <ul className="todo">
          <li>{g.achieved ? 'Défi du jour réussi. Un nouveau t’attend demain.' : <><strong>Défi du jour.</strong> {g.text}</>}</li>
          {later > 0 && <li><a href="#apprendre=revoir">{later} variante{later > 1 && 's'} à revoir aujourd’hui</a></li>}
          {me.start < 500 && !load<string[]>('leconsfinies', []).includes('regles-defi') && <li><a href="#regles">Continuer d’apprendre les règles</a></li>}
        </ul>
      </div>
      <Games key={today() + String(signedIn())} />
    </main>
  )
}

/** Première visite : un point de départ, corrigé très vite par les premières parties. */
function First({ onDone }: { onDone: () => void }) {
  const [novice, setNovice] = useState(false)
  if (novice) return (
    <main className="page">
      <h1>On commence par les règles ?</h1>
      <p>Chaque pièce, l’échec, le mat, le roque : tu joues les coups toi-même. Ensuite, un petit défi vérifie que tout est clair.</p>
      <div className="ways">
        <Way href="#regles" k="wP" title="Apprendre les règles" sub="Une dizaine de leçons très courtes" />
        <Way href="#regles=defi" k="wN" dark title="Relever le défi" sub="12 questions, si tu connais déjà" />
      </div>
      <button className="link" onClick={onDone}>Plus tard</button>
    </main>
  )
  return (
    <main className="page">
      <h1>Quel est ton niveau ?</h1>
      <p>C’est un point de départ. Tes premières parties le corrigent très vite.</p>
      <div className="ways">{STARTS.map((x, i) => (
        <button key={x.elo} className="way" onClick={() => { enter(x.elo); if (x.novice) setNovice(true); else onDone() }}><Cell k={'w' + x.piece} dark={i % 2 > 0} /><span><strong>{x.name.replace(/^\d+ : j/, 'J')}</strong><small>{/^\d/.test(x.name) ? `${x.elo} Elo` : `On part de ${x.elo} Elo`}</small></span></button>
      ))}</div>
    </main>
  )
}
