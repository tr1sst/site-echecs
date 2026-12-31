import { Avatar } from './Avatar'
import { Brand } from './Brand'
import { Landing } from './Landing'
import { Chess } from 'chess.js'
import { useEffect, useState, type ReactNode } from 'react'
import { Games } from './Past'
import { cadence, signedIn } from './games'
import { useMe } from './Seat'
import { begin, clearOver, running } from './history'
import { Icon } from './Icon'
import { hasServer } from './lock'
import { Cell, Mini } from './Mini'
import { due } from './openings'
import { Board } from './Board'
import { Face } from './Reflet'
import { Art } from './Art'
import { Tile } from './Tile'
import { competes, daily, dailyName, daySteps, enter, flame, mirror, player, solvedToday, STARTS, today, type Player } from './player'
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

/** La vraie position du jour. */
function Daily() {
  const [p, setP] = useState<Puzzle>()
  useEffect(() => { fetchAll().then((l) => setP(daily(l)), () => {}) }, [])
  const at = p && new Chess(p.fen)
  if (at) at.move(p!.moves[0])
  return (
    <a className="daily" href="#problemes=jour">
      {at ? <Mini fen={at.fen()} flipped={at.turn() === 'b'} /> : <span className="mini" />}
      <span><small>Problème du jour</small><strong>{dailyName()}</strong><small>{solvedToday() ? 'Résolu, bravo' : at ? `Aux ${at.turn() === 'w' ? 'Blancs' : 'Noirs'} de jouer` : ' '}</small></span>
    </a>
  )
}

/** Trois petites choses à faire aujourd'hui. */
function Today({ lesson }: { lesson: string }) {
  const d = daySteps(), steps = [[d.puzzle, '#problemes=jour', 'Le problème du jour'], [d.lesson, plan() || !d.lesson ? '#seance' : lesson, 'Ta séance ou une leçon'], [d.game, '#jouer', 'Une partie jusqu’au bout']] as const, n = steps.filter((x) => x[0]).length
  return (
    <section className="today">
      <div className="head"><h2>Ta journée</h2><span className="soft">{n === 3 ? 'Journée parfaite !' : `${n} sur 3`}</span></div>
      <ol>{steps.map(([ok, href, name]) => <li key={name} className={ok ? 'ok' : ''}><a href={href}><i aria-hidden>{ok && <svg viewBox="0 0 24 24"><path d="m5 13 5 5 9-11" /></svg>}</i>{name}{ok && <span className="soft">fait</span>}</a></li>)}</ol>
      <a className="more" href="#bilan">Mon bilan de la semaine</a>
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

/** La séance de dix minutes, tant qu'elle n'est pas finie. */
function Coached() {
  const p = plan(), done = !!p && p.at >= p.items.length
  if (done) return <Again />
  return <a className="way again" href="#seance"><Art name="apprendre" /><span><strong>Ta séance du jour</strong><small>{p?.at ? `Exercice ${p.at + 1} sur ${p.items.length}` : slips().length ? '10 minutes, faites avec tes erreurs' : '10 minutes, à ton niveau'}</small></span></a>
}

const QUICK = [[180, 0], [600, 0], [60, 0]]
/** Un vrai échiquier dès l'arrivée, et de quoi jouer en un clic. */
function Start({ s, me }: { s: Settings; me: Player }) {
  const rated = competes(), game = running(), level = Math.max(MIN, Math.min(MAX, Math.round(mirror() / 50) * 50)), self = useMe()
  const [pace, setPace] = useState(() => ({ base: 600, inc: 0, rated: true, ...load<{ base?: number; inc?: number; rated?: boolean }>('rythme', {}) }))
  const chips = QUICK.some(([b, i]) => b === pace.base && i === pace.inc) ? QUICK : [[pace.base, pace.inc], ...QUICK.slice(0, 2)]
  const board = <Board fen={game?.fen ?? new Chess().fen()} flipped={game?.me === 'b' && game.vs} s={{ ...s, coords: false }} onMove={game ? undefined : (m) => begin(level, 'w', new Chess().move(m).san)} />
  return (
    <section className="start">
      {game ? <a className="resume" href="#jouer" aria-label="Reprendre ta partie">{board}</a> : board}
      <div className="panel">
        <div className="foe"><Face live /><span><strong>{game ? 'Ta partie t’attend' : self.name === 'Toi' ? 'On joue ?' : `On joue, ${self.name} ?`}</strong><small>{game ? `Coup ${game.n}, ${game.bot ? 'contre l’ordinateur' : game.vs ? 'contre ton double' : 'face à face'}` : 'Joue un coup, ton double te répond.'}</small></span></div>
        {game && <a className="button main big" href="#jouer">Reprendre</a>}
        {hasServer && <div className="online">
          <h2>Jouer en ligne</h2>
          <div className="chips" role="group" aria-label="Temps par joueur">{chips.map(([base, inc]) => <button key={base + '+' + inc} aria-pressed={pace.base === base && pace.inc === inc} onClick={() => { const n = { ...load('rythme', {}), ...pace, base, inc }; setPace(n); save('rythme', n) }}>{inc ? cadence(base, inc) : `${base === 30 ? '½' : base / 60} min`}</button>)}</div>
          <a className={'button big' + (game ? '' : ' main')} href="#en-ligne=vite" onClick={() => save('rythme', { ...load('rythme', {}), base: pace.base, inc: pace.inc, rated })}>Commencer la partie <small>({rated ? 'compétitive' : 'non compétitive'})</small></a>
          {!signedIn() && <p className="soft fine">Il te faut un compte gratuit pour jouer en ligne.</p>}
        </div>}
        <div className="choices">
          <a href="#double"><Icon name="twin" color="#0b9c94" />Contre ton double<small>{level}</small></a>
          <a href="#ordinateur"><Icon name="bot" color="#3f74f2" />Contre l’ordinateur</a>
          {hasServer && <a href="#telepathie"><Icon name="eye" color="#7a4fe0" />Télépathie</a>}
          {hasServer && <a href="#amis"><Icon name="friend" color="#dd4f86" />Avec un ami</a>}
          <a href="#jouer=deux" onClick={clearOver}><Icon name="duo" color="#1c97a4" />Face à face</a>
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
          <div className="tiles">
            <Tile href="#problemes" art={<Art name="problemes" />} title="Problèmes" sub="Trouve le bon coup" />
            <Tile href={later ? '#apprendre=revoir' : '#apprendre'} art={<Art name="apprendre" />} title="Apprendre" sub={later ? `${later} à revoir` : 'Une leçon courte'} />
          </div>
          <Coached />
        </div>
        <div className="side-col">
          <header><Week /><a className="gear mug" href="#profil" aria-label="Mon profil"><Avatar src={who.photo} name={who.name} /></a><a className="gear" href="#parametres" aria-label="Paramètres"><Icon name="gear" /></a></header>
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
      <p>C’est un point de départ. Tes premières parties en ligne le corrigent très vite.</p>
      {hasServer && !signedIn() && <p><a href="#en-ligne">J’ai déjà un compte</a></p>}
      <div className="ways">{STARTS.map((x, i) => (
        <button key={x.elo} className="way" onClick={() => { enter(x.elo); if (x.novice) setNovice(true); else onDone() }}><Cell k={'w' + x.piece} dark={i % 2 > 0} /><span><strong>{x.name.replace(/^\d+ : j/, 'J')}</strong><small>{/^\d/.test(x.name) ? `${x.elo} Elo` : `On part de ${x.elo} Elo`}</small></span></button>
      ))}</div>
    </main>
  )
}
