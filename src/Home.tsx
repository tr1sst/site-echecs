import { waiting } from './enquete'
import { Avatar } from './Avatar'
import { Brand } from './Brand'
import { Landing } from './Landing'
import { Chess } from 'chess.js'
import { useEffect, useState, type ReactNode } from 'react'
import { Games } from './Past'
import { cadence, signedIn } from './games'
import { useMe } from './Seat'
import { begin, running } from './history'
import { hasServer } from './lock'
import { Cell, Mini } from './Mini'
import { due } from './openings'
import { Board } from './Board'
import { Face } from './Reflet'
import { competes, daily, dailyName, daySteps, enter, flame, mirror, player, STARTS, today, type Player } from './player'
import { fetchAll, slips, type Puzzle } from './puzzles'
import { MAX, MIN } from './levels'
import { load, save, type Settings } from './settings'
import { plan } from './Seance'

export const Way = ({ href, k, dark, title, sub, onClick }: { href: string; k: string; dark?: boolean; title: string; sub: ReactNode; onClick?: () => void }) => (
  <a className="way" href={href} onClick={onClick}><Cell k={k} dark={dark} /><span><strong>{title}</strong><small>{sub}</small></span></a>
)
export const Fire = () => <svg className="fire" viewBox="0 0 24 24" aria-hidden><path d="M12.500 2c.6 3.600 5.900 5.700 5.900 11.600A6.500 6.500 0 0 1 12 20.500a6.500 6.500 0 0 1-6.500-6.800c0-2.700 1.400-4.400 2.600-5.900.4 1.500 1 2.300 1.900 2.800C9.700 7.300 10.200 4.300 12.500 2z" /></svg>

/** Les sept jours de la semaine, comme une rangée d'échiquier : une flamme par jour de visite. */
function Week() {
  const f = flame(), monday = (new Date().getDay() + 6) % 7
  return (
    <div className="week">
      <p><Fire /><b>{f.n}</b> jour{f.n > 1 && 's'}</p>
      <ol aria-hidden>{'LMMJVSD'.split('').map((d, i) => <li key={i} className={(i % 2 ? 'dark' : '') + (i === monday ? ' now' : '')}>{i <= monday && monday - i < f.n ? <Fire /> : d}</li>)}</ol>
    </div>
  )
}

/** Trois petites choses à faire aujourd'hui. Le problème du jour montre sa vraie position. */
function Today({ later }: { later: number }) {
  const [p, setP] = useState<Puzzle>(), d = daySteps(), pl = plan(), cold = waiting().length, at = p && new Chess(p.fen)
  useEffect(() => { fetchAll().then((l) => setP(daily(l)), () => {}) }, [])
  if (at) at.move(p!.moves[0])
  const steps = [
    [d.puzzle, '#problemes=jour', dailyName(), 'Le problème du jour'],
    [d.lesson, pl || !d.lesson ? '#seance' : later ? '#apprendre=revoir' : '#apprendre', 'Ta séance', pl?.at && pl.at < pl.items.length ? `Exercice ${pl.at + 1} sur ${pl.items.length}` : cold ? `${cold} position${cold > 1 ? 's' : ''} de tes enquêtes à revoir` : slips().length ? '10 minutes, faites avec tes erreurs' : '10 minutes, à ton niveau'],
    [d.game, '#double', 'Une partie', 'Jouée jusqu’au bout']] as const, n = steps.filter((x) => x[0]).length
  return (
    <section className="today">
      <div className="head"><h2>Ta journée</h2><span className="soft">{n === 3 ? 'Journée parfaite !' : `${n} sur 3`}</span></div>
      <ol>{steps.map(([ok, href, name, sub], i) => <li key={href + i} className={ok ? 'ok' : ''}><a href={href}><i aria-hidden>{ok && <svg viewBox="0 0 24 24"><path d="m5 13 5 5 9-11" /></svg>}</i><span><strong>{name}</strong><small>{ok ? 'Fait, bravo' : sub}</small></span>{i === 0 && at && <Mini fen={at.fen()} flipped={at.turn() === 'b'} />}</a></li>)}</ol>
      <a className="more" href="#bilan">Mon bilan de la semaine</a>
    </section>
  )
}

const PACES = [[60, 0], [180, 0], [300, 0], [600, 0], [900, 10]] as const
/** Un vrai échiquier dès l'arrivée, et de quoi jouer en un clic. */
function Start({ s, me }: { s: Settings; me: Player }) {
  const rated = competes(), game = running(), level = Math.max(MIN, Math.min(MAX, Math.round(mirror() / 50) * 50)), self = useMe()
  const [pace, setPace] = useState(() => ({ base: 600, inc: 0, ...load<{ base?: number; inc?: number }>('rythme', {}) })), live = hasServer && signedIn()
  const known = PACES.some(([b, i]) => b === pace.base && i === pace.inc), chips = known ? PACES : [[pace.base, pace.inc] as const, ...PACES.slice(1)]
  const pick = (base: number, inc: number) => { setPace({ ...pace, base, inc }); save('rythme', { ...load('rythme', {}), base, inc }) }
  const double = () => { save('cadence', { base: pace.base, inc: pace.inc }); begin(level, Math.random() < .5 ? 'w' : 'b') }
  const board = <Board fen={game?.fen ?? new Chess().fen()} flipped={game?.me === 'b' && game.vs} s={{ ...s, coords: false }} onMove={game ? undefined : (m) => begin(level, 'w', new Chess().move(m).san)} />
  return (
    <section className="start">
      {game ? <a className="resume" href="#jouer" aria-label="Reprendre ta partie">{board}</a> : board}
      <div className="panel">
        <div className="foe"><Face live /><span><strong>{game ? 'Ta partie t’attend' : self.name === 'Toi' ? 'On joue ?' : `On joue, ${self.name} ?`}</strong><small>{game ? `Coup ${game.n}, ${game.bot ? 'contre l’ordinateur' : game.vs ? 'contre ton double' : 'face à face'}` : 'Joue un coup, ton double te répond.'}</small></span></div>
        <div className="online">
          {!game && <div className="paces" role="group" aria-label="Temps par joueur">{chips.map(([b, i]) => <button key={b + '+' + i} aria-pressed={b === pace.base && i === pace.inc} onClick={() => pick(b, i)}>{b === 30 ? '½' : String(b / 60).replace('.', ',')}+{i}</button>)}<a className="button" href="#en-ligne">Autre</a></div>}
          <div className="playbar">{game ? <a className="button main big" href="#jouer">Reprendre</a>
            : live ? <a className="button main big" href="#en-ligne=vite" onClick={() => save('rythme', { ...load('rythme', {}), ...pace, rated })}>Jouer en ligne <small>{cadence(pace.base, pace.inc)}, {rated ? 'compétitive' : 'non compétitive'}</small></a>
            : <button className="main big" onClick={double}>Jouer <small>{cadence(pace.base, pace.inc)}, contre ton double</small></button>}</div>
          {!game && live && <button className="ways-in" onClick={double}>Contre ton double</button>}
          {(game || !live) && <button className="ways-in" onClick={() => dispatchEvent(new CustomEvent('menu', { detail: 'jouer' }))}>Choisir un autre mode</button>}
        </div>
      </div>
    </section>
  )
}

export function Home({ s }: { s: Settings }) {
  const [first, setFirst] = useState(!player()), [hello, setHello] = useState(!signedIn()), who = useMe()
  if (first && hello) return <Landing s={s} onStart={() => { setHello(false); scrollTo(0, 0) }} />
  if (first) return <First onDone={() => setFirst(false)} />
  const me = player()!, later = due().length
  return (
    <main className="home">
      <Brand /><h1 className="hush">Accueil</h1>
      <div className="board-home">
        <div className="main-col">
          <Start s={s} me={me} />
        </div>
        <div className="side-col">
          <header><Week /><a className="gear mug" href="#profil" aria-label="Mon profil"><Avatar src={who.photo} name={who.name} /></a></header>
          <Today later={later} />
        </div>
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
      <p>C’est un point de départ. Tes premières parties en ligne le corrigent très vite.</p>
      {hasServer && !signedIn() && <p><a href="#en-ligne">J’ai déjà un compte</a></p>}
      <div className="ways">{STARTS.map((x, i) => (
        <button key={x.elo} className="way" onClick={() => { enter(x.elo); if (x.novice) setNovice(true); else onDone() }}><Cell k={'w' + x.piece} dark={i % 2 > 0} /><span><strong>{x.name.replace(/^\d+ : j/, 'J')}</strong><small>{/^\d/.test(x.name) ? `${x.elo} Elo` : `On part de ${x.elo} Elo`}</small></span></button>
      ))}</div>
    </main>
  )
}
