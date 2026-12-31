import { Chess } from 'chess.js'
import { useEffect, useState, type ReactNode } from 'react'
import { Games } from './Past'
import { cadence, signedIn } from './games'
import { begin, running } from './history'
import { Icon } from './Icon'
import { hasServer } from './lock'
import { Cell, Mini } from './Mini'
import { due } from './openings'
import { Board } from './Board'
import { Face } from './Coach'
import { coach } from './coachs'
import { Art } from './Art'
import { Tile } from './Tile'
import { daily, daySteps, enter, flame, player, solvedToday, STARTS, today, type Player } from './player'
import { fetchAll, slips, type Puzzle } from './puzzles'
import { MAX, MIN } from './levels'
import { load, save, type Settings } from './settings'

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

/** La vraie position du jour. */
function Daily() {
  const [p, setP] = useState<Puzzle>()
  useEffect(() => { fetchAll().then((l) => setP(daily(l)), () => {}) }, [])
  const at = p && new Chess(p.fen)
  if (at) at.move(p!.moves[0])
  return (
    <a className="daily" href="#problemes=jour">
      {at ? <Mini fen={at.fen()} flipped={at.turn() === 'b'} /> : <span className="mini" />}
      <span><strong>Problème du jour</strong><small>{solvedToday() ? 'Résolu, bravo' : at ? `Aux ${at.turn() === 'w' ? 'Blancs' : 'Noirs'} de jouer` : ' '}</small></span>
    </a>
  )
}

/** Trois petites choses à faire aujourd'hui. */
function Today({ lesson }: { lesson: string }) {
  const d = daySteps(), steps = [[d.puzzle, '#problemes=jour', 'Le problème du jour'], [d.lesson, lesson, 'Une leçon ou une révision'], [d.game, '#jouer', 'Une partie jusqu’au bout']] as const, n = steps.filter((x) => x[0]).length
  return (
    <section className="today">
      <div className="head"><h2>Ta journée</h2><span className="soft">{n === 3 ? 'Journée parfaite !' : `${n} sur 3`}</span></div>
      <ol>{steps.map(([ok, href, name]) => <li key={name} className={ok ? 'ok' : ''}><a href={href}><i aria-hidden>{ok && <svg viewBox="0 0 24 24"><path d="m5 13 5 5 9-11" /></svg>}</i>{name}{ok && <span className="soft">fait</span>}</a></li>)}</ol>
    </section>
  )
}
/** Une position où tu t'es trompé en vraie partie : l'occasion de faire mieux. */
function Again() {
  const x = slips().at(-1)
  if (!x) return null
  const black = x.fen.split(' ')[1] === 'b'
  return <a className="way again" href="#problemes" onClick={() => save('filtre', { theme: 'revanche', level: 'mine' })}><Art name="encore" /><span><strong>Refais l’histoire</strong><small>Une de tes erreurs, avec les {black ? 'Noirs' : 'Blancs'}</small></span></a>
}

/** Un vrai échiquier dès l'arrivée : jouer un coup lance la partie. */
function Start({ s, me }: { s: Settings; me: Player }) {
  const game = running(), who = coach(), level = Math.max(MIN, Math.min(MAX, Math.round(me.elo / 50) * 50)), pace = load<{ base?: number; inc?: number }>('rythme', {}), rated = load('classee', false)
  const board = <Board fen={game?.fen ?? new Chess().fen()} flipped={game?.me === 'b' && game.vs} s={{ ...s, coords: false }} onMove={game ? undefined : (m) => begin(level, 'w', new Chess().move(m).san)} />
  return (
    <section className="start">
      {game ? <a className="resume" href="#jouer" aria-label="Reprendre ta partie">{board}</a> : board}
      <div>
        <div className="foe"><Face mood="happy" live /><span><strong>{game ? 'Ta partie t’attend' : 'Joue ton premier coup'}</strong><small>{game ? `Coup ${game.n}, ${game.vs ? `contre ${who.name}` : 'à deux'}` : `${who.name} te répond, à ${level} Elo.`}</small></span></div>
        {game ? <a className="button main big" href="#jouer">Reprendre</a> : <button className="main big" onClick={() => begin(level, load<'w' | 'b' | '?'>('couleur', 'w') === 'b' ? 'b' : 'w')}>Jouer contre {who.name}</button>}
        {!game && <p className="soft small">Partie {rated ? 'classée' : 'non classée'}. <a href="#coach">Changer les réglages</a></p>}
        {hasServer && <div className="quick">
          <a className="button" href="#en-ligne=vite"><Icon name="globe" /><span>En ligne<small>{cadence(pace.base ?? 600, pace.inc ?? 0)}, tout de suite</small></span></a>
          <a className="button" href="#amis"><Icon name="friend" /><span>Un ami<small>Pseudo ou lien</small></span></a>
        </div>}
      </div>
    </section>
  )
}

export function Home({ s }: { s: Settings }) {
  const [first, setFirst] = useState(!player())
  if (first) return <First onDone={() => setFirst(false)} />
  const me = player()!, later = due().length, h = new Date().getHours(), who = load('pseudo', ''), photo = load('photo', '')
  return (
    <main className="home">
      <header>
        {photo && <a href="#parametres" aria-label="Ta photo"><img className="mine" src={photo} alt="" /></a>}
        <h1>{h < 5 || h > 17 ? 'Bonsoir' : 'Bonjour'}{who && ` ${who}`}</h1>
        <Week />
        <a className="gear" href="#parametres" aria-label="Paramètres"><Icon name="gear" /></a>
      </header>
      <div className="board-home">
        <div className="main-col">
          <Start s={s} me={me} />
          <div className="tiles">
            <Tile href="#problemes" art={<Art name="problemes" />} title="Problèmes" sub="Trouve le bon coup" />
            <Tile href={later ? '#apprendre=revoir' : '#apprendre'} art={<Art name="apprendre" />} title="Apprendre" sub={later ? `${later} à revoir` : 'Une leçon courte'} />
          </div>
          <Again />
        </div>
        <div className="side-col">
          <Daily />
          <Today lesson={later ? '#apprendre=revoir' : '#apprendre'} />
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
      <p>C’est un point de départ. Tes premières parties le corrigent très vite.</p>
      <div className="ways">{STARTS.map((x, i) => (
        <button key={x.elo} className="way" onClick={() => { enter(x.elo); if (x.novice) setNovice(true); else onDone() }}><Cell k={'w' + x.piece} dark={i % 2 > 0} /><span><strong>{x.name.replace(/^\d+ : j/, 'J')}</strong><small>{/^\d/.test(x.name) ? `${x.elo} Elo` : `On part de ${x.elo} Elo`}</small></span></button>
      ))}</div>
    </main>
  )
}
