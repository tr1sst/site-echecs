import { useCallback, useEffect, useRef, useState } from 'react'
import { cadence, speed } from './games'
import { ask, serverNow, type Profile } from './server'
import { Avatar } from './Avatar'

type Cup = { id: string; key?: string | null; name: string; base: number; inc: number; starts_at: string; status: 'open' | 'live' | 'over' | 'off'; round: number; winner: string | null; players: number; champion?: string; joined?: boolean }
type Entrant = { player: string; losses: number; place: number | null; pseudo: string; country: string; elo: number; avatar: string | null }
type Duel = { id: string; white: string | null; black: string | null; round: number; status: string; winner: 'w' | 'b' | null }

const when = (t: string) => {
  const d = Date.parse(t) - serverNow()
  if (d <= 0) return 'Ça commence'
  if (d < 3_600_000) return `Dans ${Math.floor(d / 60_000)} min ${String(Math.floor(d / 1000) % 60).padStart(2, '0')} s`
  const at = new Date(t), today = new Date().toDateString() === at.toDateString()
  return `${today ? 'Aujourd’hui' : at.toLocaleDateString('fr', { weekday: 'long' })} à ${at.toLocaleTimeString('fr', { hour: '2-digit', minute: '2-digit' })}`
}

export function Cups({ me, id, onGame }: { me: Profile; id?: string; onGame: (id: string) => void }) {
  return id ? <One key={id} me={me} id={id} onGame={onGame} /> : <List />
}

function List() {
  const [list, setList] = useState<Cup[]>()
  const [note, setNote] = useState('')
  const [open, setOpen] = useState(false)
  const [pace, setPace] = useState([180, 2]), [wait, setWait] = useState(10)
  useEffect(() => {
    let on = true, t = 0
    const f = async () => { try { const r = await ask<{ list: Cup[] }>('cups'); if (on) { setList(r.list); setNote('') } } catch (e) { if (on) setNote((e as Error).message) } if (on) t = window.setTimeout(f, 15_000) }
    void f()
    return () => { on = false; clearTimeout(t) }
  }, [])
  const row = (c: Cup) => <li key={c.id}><a className="cup" href={`#tournois=${c.id}`}><b>{cadence(c.base, c.inc)}</b><span><strong>{c.name}</strong><small>{c.status === 'over' ? `Gagné par ${c.champion ?? 'un joueur parti'}` : c.status === 'live' ? `En cours, tour ${c.round}` : when(c.starts_at)}{c.joined && c.status === 'open' && ', tu es inscrit'}</small></span><em>{c.players} joueur{c.players > 1 && 's'}</em></a></li>
  const now = list?.filter((c) => c.status !== 'over'), old = list?.filter((c) => c.status === 'over')
  return (
    <section>
      <p>Deux défaites et c’est fini : si tu perds une fois, tu continues dans le tableau de repêchage. La taille s’adapte au nombre de présents.</p>
      {note && <p role="alert">{note}</p>}
      {!list && !note && <p className="soft">Chargement…</p>}
      {now && <ul className="cups">{now.map(row)}</ul>}
      {!open ? <button onClick={() => setOpen(true)}>Créer mon tournoi</button> : (
        <div className="custom">
          <div className="row three six">{[[60, 0], [180, 2], [300, 0], [600, 0]].map(([b, i]) => <button key={b} aria-pressed={pace[0] === b} onClick={() => setPace([b, i])}>{cadence(b, i)}</button>)}</div>
          <div className="row three six">{[5, 10, 30, 60].map((m) => <button key={m} aria-pressed={wait === m} onClick={() => setWait(m)}>{m} min</button>)}</div>
          <button className="main big" onClick={() => ask('cup-new', { base: pace[0], inc: pace[1], wait }).then((r) => { location.hash = `tournois=${r.id}` }, (e) => setNote(e.message))}>Créer, départ dans {wait} min</button>
        </div>
      )}
      {!!old?.length && <><h2>Derniers vainqueurs</h2><ul className="cups">{old.map(row)}</ul></>}
    </section>
  )
}

function One({ me, id, onGame }: { me: Profile; id: string; onGame: (id: string) => void }) {
  const [x, setX] = useState<{ cup: Cup; players: Entrant[]; games: Duel[] }>()
  const [note, setNote] = useState(''), [, tick] = useState(0), [copied, setCopied] = useState(false)
  const go = useRef(onGame)
  go.current = onGame
  const read = useCallback(async () => {
    try {
      const r = await ask<{ cup: Cup; players: Entrant[]; games: Duel[] }>('cup', { id })
      setX(r); setNote('')
      const mine = r.games.find((g) => g.status === 'active' && (g.white === me.id || g.black === me.id))
      if (mine) go.current(mine.id)
    } catch (e) { setNote((e as Error).message) }
  }, [id, me.id])
  useEffect(() => { void read(); const t = setInterval(read, 4000), c = setInterval(() => tick((n) => n + 1), 1000); return () => { clearInterval(t); clearInterval(c) } }, [read])
  if (!x) return <p className={note ? '' : 'soft'} role={note ? 'alert' : undefined}>{note || 'Chargement…'}</p>
  const { cup, players, games } = x, mine = players.find((p) => p.player === me.id), who = (p: string | null) => players.find((y) => y.player === p)?.pseudo ?? 'Joueur parti'
  const act = (a: string) => ask(a, { id }).then(read, (e) => setNote(e.message))
  const alive = players.filter((p) => p.losses < 2), out = players.filter((p) => p.losses > 1).sort((a, b) => (a.place ?? 99) - (b.place ?? 99))
  // Défaites de chacun avant un tour donné : le tour dit alors dans quel tableau il jouait.
  const lossesBefore = (p: string | null, r: number) => games.filter((g) => g.round < r && g.status === 'over' && (g.winner === 'w' ? g.black : g.white) === p).length
  const table = (g: Duel) => { const a = lossesBefore(g.white, g.round), b = lossesBefore(g.black, g.round), left = players.filter((p) => lossesBefore(p.player, g.round) < 2).length; return left === 2 ? 'Finale' : a + b === 0 ? 'Tableau principal' : 'Repêchage' }
  const rounds = [...new Set(games.map((g) => g.round))].sort((a, b) => b - a)
  const Man = ({ p }: { p: Entrant }) => <li><Avatar src={p.avatar} name={p.pseudo} /><span><strong>{p.pseudo}</strong> <span className="soft">{p.elo}</span></span>{p.place && <em>{p.place === 1 ? 'Vainqueur' : `${p.place}e`}</em>}</li>
  return (
    <section>
      <a href="#tournois">Tous les tournois</a>
      <div><h2>{cup.name}</h2><p className="soft">{speed(cup.base, cup.inc)} {cadence(cup.base, cup.inc)}, {players.length} joueur{players.length > 1 && 's'}</p></div>
      <p className="status" role="status">{cup.status === 'open' ? when(cup.starts_at) : cup.status === 'off' ? 'Annulé : il fallait au moins deux joueurs présents.' : cup.status === 'over' ? `${who(cup.winner)} remporte le tournoi !` : !mine ? `Tour ${cup.round}, encore ${alive.length} joueurs` : mine.losses > 1 ? `Tu finis ${mine.place}e. Bien joué !` : 'Ton prochain duel arrive, reste ici.'}</p>
      {cup.status === 'open' && cup.key && new Date(cup.starts_at).getUTCMinutes() > 0 && <p>Le tournoi d’avant se termine. On attend ses joueurs, puis ça part.</p>}
      {note && <p role="alert">{note}</p>}
      {cup.status === 'open' && <>
        <div className="row">{mine ? <button onClick={() => act('cup-leave')}>Me désinscrire</button> : <button className="main" onClick={() => act('cup-join')}>M’inscrire</button>}
          <button onClick={() => navigator.clipboard.writeText(location.href).then(() => setCopied(true), () => {})}>{copied ? 'Lien copié' : 'Inviter par lien'}</button></div>
        <p className="soft">{mine ? 'Garde cette page ouverte au moment du départ, sinon ta place est libérée.' : 'Il faut avoir cette page ouverte au départ pour jouer.'} En cas de nulle, le joueur avec les Noirs passe. Ton Elo ne bouge pas.</p>
      </>}
      {rounds.map((r) => (
        <div key={r} className="round"><h2>Tour {r}</h2>
          {['Finale', 'Tableau principal', 'Repêchage'].map((t) => { const list = games.filter((g) => g.round === r && table(g) === t); return list.length > 0 && (
            <div key={t}><p className="soft">{t}</p><ul className="duels">{list.map((g) => { const won = g.status !== 'over' ? '' : g.winner ?? 'b'; return <li key={g.id}><span className={won === 'w' ? 'won' : ''}>{who(g.white)}</span><i>{won ? '' : 'en cours'}</i><span className={won === 'b' ? 'won' : ''}>{who(g.black)}</span></li> })}</ul></div>) })}
        </div>
      ))}
      {players.length > 0 && <><h2>Joueurs</h2><ul className="people">{[...alive.sort((a, b) => a.losses - b.losses || b.elo - a.elo), ...out].map((p) => <Man key={p.player} p={p} />)}</ul></>}
    </section>
  )
}
