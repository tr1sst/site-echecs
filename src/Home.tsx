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
import { daily, dailyName, daySteps, enter, flame, mirror, player, STARTS, today } from './player'
import { fetchAll, slips, type Puzzle } from './puzzles'
import { MAX, MIN } from './levels'
import { played, rates, recents } from './rythme'
import { Icon, type IconName } from './Icon'
import { load, save, type Settings } from './settings'
import { plan } from './Seance'
import { Visite } from './Visite'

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

const USUAL = [{ base: 600, inc: 0 }, { base: 180, inc: 0 }, { base: 60, inc: 0 }]
const minutes = (base: number, inc: number) => (inc ? cadence(base, inc) : `${base === 30 ? '½' : String(base / 60).replace('.', ',')} min`)
/** Les façons de jouer. La première dépend du compte : régler sa partie, ou se connecter. */
const WAYS: [string, string, IconName, string][] = [['#double', 'Contre ton double', 'twin', '#3f74f2'], ['#ordinateur', 'Contre l’ordinateur', 'bot', '#1c97a4'], ['#defier', 'Affronter un ami', 'friend', '#e08a1e'], ['#jeux', 'Les autres jeux', 'play', '#7c5be6']]
/** L'accueil : ses derniers temps, un bouton pour commencer, puis toutes les façons de jouer. Sur ordinateur, un vrai échiquier à côté. */
function Start({ s }: { s: Settings }) {
  const rated = rates(), game = running(), level = Math.max(MIN, Math.min(MAX, Math.round(mirror() / 50) * 50)), live = hasServer && signedIn()
  const [times] = useState(() => [...recents(), ...USUAL].filter((p, i, l) => l.findIndex((x) => x.base === p.base && x.inc === p.inc) === i).slice(0, 3)), [pace, setPace] = useState(times[0])
  const double = () => { begin(level, Math.random() < .5 ? 'w' : 'b') }
  const board = <Board fen={game?.fen ?? new Chess().fen()} flipped={game?.me === 'b' && game.vs} s={{ ...s, coords: false }} onMove={game ? undefined : (m) => begin(level, 'w', new Chess().move(m).san)} />
  const ways = [live ? ['#en-ligne', 'Régler ma partie', 'gear', '#dd4f86'] as const : ['#en-ligne', 'En ligne', 'globe', '#dd4f86'] as const, ...WAYS]
  return (
    <section className={'start' + (game ? ' going' : '')}>
      {game ? <a className="resume" href="#jouer" aria-label="Reprendre ta partie">{board}</a> : board}
      <div className="panel">
        <div className="lancer">
          <h2>{game ? 'Ta partie t’attend' : live ? 'Jouer en ligne' : 'Jouer'}</h2>
          {game ? <p className="soft">Coup {game.n}, {game.bot ? 'contre l’ordinateur' : game.vs ? 'contre ton double' : 'face à face'}</p>
            : !live ? <p className="soft">Une partie tranquille, sans pendule</p> : <div className="durees" role="group" aria-label="Temps par joueur">{times.map((p) => <button key={p.base + '+' + p.inc} aria-pressed={p === pace} onClick={() => setPace(p)}>{minutes(p.base, p.inc)}</button>)}</div>}
          {game ? <a className="button main big" href="#jouer">Reprendre</a>
            : live ? <a className="button main big" href="#en-ligne=vite" onClick={() => { played(pace); save('rythme', { ...load('rythme', {}), rated }) }}>Commencer la partie<small>{rated ? 'Compétitive' : 'Non compétitive'}</small></a>
            : <button className="main big" onClick={double}>Commencer la partie<small>Contre ton double</small></button>}
        </div>
        <div className="facons" role="group" aria-label="Façons de jouer">{ways.map(([href, name, icon, color]) => <a key={href} href={href}><Icon name={icon} color={color} />{name}</a>)}</div>
      </div>
    </section>
  )
}

export function Home({ s }: { s: Settings }) {
  const [first, setFirst] = useState(!player()), [hello, setHello] = useState(!signedIn()), who = useMe(), [tour, setTour] = useState(() => load('visite', false))
  // Vue une fois : quitter la présentation en route, c'est la passer.
  useEffect(() => { if (tour && !first) save('visite', false) }, [tour, first])
  if (first && hello) return <Landing s={s} onStart={() => { setHello(false); scrollTo(0, 0) }} />
  if (first) return <First onDone={() => { setFirst(false); setTour(true) }} />
  if (tour) return <Visite s={s} onDone={() => { setTour(false); scrollTo(0, 0) }} />
  const later = due().length
  return (
    <main className="home">
      <Brand /><h1 className="hush">Accueil</h1>
      <div className="board-home">
        <div className="main-col">
          <Start s={s} />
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
        <button key={x.elo} className="way" onClick={() => { enter(x.elo); save('visite', true); if (x.novice) setNovice(true); else onDone() }}><Cell k={'w' + x.piece} dark={i % 2 > 0} /><span><strong>{x.name.replace(/^\d+ : j/, 'J')}</strong><small>{/^\d/.test(x.name) ? `${x.elo} Elo` : `On part de ${x.elo} Elo`}</small></span></button>
      ))}</div>
    </main>
  )
}
