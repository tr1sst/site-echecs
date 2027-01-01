import { Chess } from 'chess.js'
import { useEffect, useRef, useState } from 'react'
import { Moderate } from './Avatar'
import { Badge } from './Clubs'
import { Gifts } from './Gifts'
import { Engine } from './engine'
import type { Line } from './levels'
import { call } from './server'

type Suspect = { id: string; pseudo: string; elo: number; games: number; won: number | null; hoped: number | null; reports: number; reasons: string[]; ids: string[]; rising: boolean; steady: boolean; checked: number; hard: number | null; found: number | null; normal: number | null; above: boolean; machine: boolean; paused_until: string | null }
type List = { players: Suspect[]; clubs: { club: { id: string; name: string; tag: string; color: number }; about: string; hidden: boolean; reports: number }[]; checks: { done: number; wait: number; fail: number } }
type Past = { id: string; moves: string[]; side: 'w' | 'b' }
const REASONS: Record<string, string> = { triche: 'triche', comportement: 'comportement', nom: 'pseudo' }

const points = (l: Line) => ('cp' in l.score ? l.score.cp : 9999)
/** Compare les coups du joueur au premier choix du moteur. Les ouvertures et les coups évidents ne comptent pas. */
function Compare({ id }: { id: string }) {
  const [text, setText] = useState(''), engine = useRef<Engine>(undefined)
  useEffect(() => () => engine.current?.quit(), [])
  const run = async () => {
    setText('Lecture des parties…')
    try {
      const games = await call<Past[]>('review_games', { p_player: id })
      const spots = games.flatMap((g) => { const c = new Chess(), out: { fen: string; lan: string }[] = []; for (const [i, m] of g.moves.entries()) { const fen = c.fen(), n = c.moves().length, d = c.move(m); if (i >= 12 && d.color === g.side && n > 5) out.push({ fen, lan: d.lan }) } return out }).slice(0, 150)
      if (!spots.length) return setText('Pas assez de coups à comparer.')
      engine.current ??= new Engine(() => setText('Le moteur n’a pas pu démarrer.'))
      let same = 0, seen = 0
      for (const [i, x] of spots.entries()) {
        const r = await new Promise<{ best: string; hard: boolean }>((ok) => engine.current!.ask({ fen: x.fen, moves: [], go: 'depth 12', options: ['setoption name MultiPV value 2', 'setoption name UCI_LimitStrength value false', 'setoption name Skill Level value 20'], done: (best, l) => ok({ best, hard: !!l[1] && Math.abs(points(l[0]) - points(l[1])) < 200 }) }))
        if (r.hard) { seen++; if (r.best === x.lan) same++ }
        setText(`Comparaison : ${i + 1} coups sur ${spots.length}…`)
      }
      setText(`Sur ${seen} positions difficiles, il a joué ${same} fois le premier choix du moteur. Un très bon joueur le trouve environ une fois sur deux : c’est un signe, jamais une preuve.`)
    } catch (e) { setText((e as Error).message) }
  }
  return <><button disabled={/…$/.test(text)} onClick={() => void run()}>Comparer au moteur</button>{text && <p className="soft" role="status">{text}</p>}</>
}

/** La page de l'administrateur : photos, joueurs et clubs signalés. Le robot a déjà protégé les autres joueurs ; ici, on tranche. */
export function Review() {
  const [l, setL] = useState<List>(), [note, setNote] = useState(''), [sure, setSure] = useState('')
  const read = () => void call<List>('watchlist').then(setL, (e) => setNote(e.message))
  useEffect(read, [])
  const act = (args: object) => { setSure(''); setNote(''); void call('verdict', args).then(read, (e) => setNote(e.message)) }
  return (
    <>
      <Gifts />
      <h2>Fair-play</h2>
      <p className="soft">Le robot compare à Stockfish les parties qui comptent, dès qu’elles se terminent. Il met en pause le classement des joueurs très suspects, refuse les noms grossiers et masque les clubs signalés par trois joueurs. Rien ne presse : tu gardes le dernier mot.</p>
      {l?.checks && <p>Ces sept derniers jours : {l.checks.done} {l.checks.done > 1 ? 'parties contrôlées' : 'partie contrôlée'}{l.checks.wait > 0 && `, ${l.checks.wait} en attente`}{l.checks.fail > 0 && `, ${l.checks.fail} sans réponse du moteur`}.</p>}
      <h2>Photos</h2><Moderate />
      <h2>Joueurs</h2>
      {note && <p role="alert">{note}</p>}
      {l && !l.players.length && <p>Aucun joueur signalé ni suspect.</p>}
      <ul className="people check">{l?.players.map((x) => <li key={x.id}><span><strong>{x.pseudo}, {x.elo} Elo</strong>
        {x.paused_until && <span>Mis en pause par le robot jusqu’au {new Date(x.paused_until).toLocaleDateString('fr', { day: 'numeric', month: 'long' })}.</span>}
        {x.reports > 0 && <span>Signalé {x.reports} fois ({x.reasons.map((r) => REASONS[r] ?? r).join(', ')}).</span>}
        {x.rising && <span>{x.won} points en {x.games} parties, alors que son Elo en prévoyait {x.hoped}.</span>}
        {x.machine && <span><strong>Il joue presque comme un ordinateur, à un niveau qu’un humain ne tient pas sur plusieurs parties.</strong></span>}
        {!x.machine && x.above && <span>Il joue bien mieux que les humains de son niveau. C’est peut-être un fort joueur qui débute ici.</span>}
        {!!x.hard && <span>Sur {x.hard} positions difficiles, il a joué {x.found} fois le premier choix du moteur. À son niveau, on attend environ {x.normal}.</span>}
        {x.steady && <span>Il met presque toujours le même temps à jouer.</span>}
        {x.ids.length > 0 && <span className="row small">{x.ids.map((g, i) => <a key={g} href={'#regarder=' + g}>Partie {i + 1}</a>)}</span>}
        <Compare id={x.id} />
        <span className="row"><button onClick={() => act({ p_ban: false, p_player: x.id })}>Rien à signaler</button><button onBlur={() => setSure('')} onClick={() => (sure === x.id ? act({ p_ban: true, p_player: x.id }) : setSure(x.id))}>{sure === x.id ? 'Confirmer le bannissement' : 'Bannir'}</button></span></span></li>)}</ul>
      {!!l?.clubs.length && <><h2>Clubs signalés</h2><ul className="people check">{l.clubs.map(({ club: c, about, hidden, reports }) => <li key={c.id}><Badge c={c} /><span><strong>{c.name}</strong><span>{about}</span><span className="soft">Signalé {reports} fois{hidden && ', nom masqué par le robot'}</span><span className="row"><button onClick={() => act({ p_ban: false, p_club: c.id })}>Garder</button><button onBlur={() => setSure('')} onClick={() => (sure === c.id ? act({ p_ban: true, p_club: c.id }) : setSure(c.id))}>{sure === c.id ? 'Confirmer la suppression' : 'Supprimer le club'}</button></span></span></li>)}</ul></>}
    </>
  )
}
