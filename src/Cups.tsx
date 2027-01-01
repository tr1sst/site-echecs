import { useEffect, useRef, useState } from 'react'
import { cadence, speed } from './games'
import { call, serverNow, type Profile } from './server'
import { Avatar } from './Avatar'
import { Flag } from './Seat'

type Cup = { id: string; name: string; base: number; inc: number; starts_at: string; ends_at: string; status: 'open' | 'over' | 'off'; players: number; champion: string | null; joined: boolean }
type Row = { rank: number; pseudo: string; avatar: string | null; country: string; elo: number; points: number; games: number; me: boolean }
type Field = Cup & { points: number; played: number; game: string | null; here: number; duels: number; board: Row[] }
export type CupList = { next: Cup[]; past: Cup[] }

/** Le tournoi dont on vient : on y cherche tout de suite le duel suivant. */
let again = ''
export const nextDuel = (id: string) => { again = id }

const s = (n: number) => (n > 1 ? 's' : '')
const started = (c: Cup) => Date.parse(c.starts_at) <= serverNow(), ended = (c: Cup) => Date.parse(c.ends_at) <= serverNow()
const count = (t: string) => { const d = Math.max(0, Date.parse(t) - serverNow()); return d >= 3_600_000 ? '1 h' : `${Math.floor(d / 60_000)} min ${String(Math.floor(d / 1000) % 60).padStart(2, '0')} s` }
const when = (t: string) => {
  if (Date.parse(t) - serverNow() < 3_600_000) return `Dans ${count(t)}`
  const at = new Date(t), today = new Date().toDateString() === at.toDateString()
  return `${today ? 'Aujourd’hui' : at.toLocaleDateString('fr', { weekday: 'long' }).replace(/^./, (x) => x.toUpperCase())} à ${at.toLocaleTimeString('fr', { hour: '2-digit', minute: '2-digit' })}`
}
const long = (c: Cup) => { const m = Math.round((Date.parse(c.ends_at) - Date.parse(c.starts_at)) / 60_000); return m === 60 ? '1 heure' : `${m} min` }
const crowd = (c: Cup) => c.players > 0 && (started(c) ? `${c.players} joueur${s(c.players)}` : `${c.players} attendu${s(c.players)}`)
const useClock = () => { const [, tick] = useState(0); useEffect(() => { const t = setInterval(() => tick((n) => n + 1), 1000); return () => clearInterval(t) }, []) }

export function Cups({ id, onGame }: { me: Profile; id?: string; onGame: (id: string) => void }) {
  return id ? <One key={id} id={id} onGame={onGame} /> : <List />
}

function List() {
  const [list, setList] = useState<CupList>()
  const [note, setNote] = useState('')
  const [open, setOpen] = useState(false)
  const [pace, setPace] = useState([180, 2]), [wait, setWait] = useState(10), [time, setTime] = useState(60)
  useClock()
  useEffect(() => {
    let on = true, t = 0
    const f = async () => { try { const r = await call<CupList>('cup_list'); if (on) { setList(r); setNote('') } } catch (e) { if (on) setNote((e as Error).message) } if (on) t = window.setTimeout(f, 15_000) }
    void f()
    return () => { on = false; clearTimeout(t) }
  }, [])
  const row = (c: Cup) => <li key={c.id}><a className="cup" href={`#tournois=${c.id}`}><b>{cadence(c.base, c.inc)}</b><span><strong>{c.name}</strong><small>{c.status === 'over' ? `Gagné par ${c.champion ?? 'un joueur parti'}` : ended(c) ? 'Derniers duels' : started(c) ? `En cours, encore ${count(c.ends_at)}` : when(c.starts_at)}</small></span><em>{crowd(c)}</em></a></li>
  return (
    <section>
      <p>Pendant une heure, tu joues quand tu veux et autant que tu veux. Chaque duel fait monter ton score.</p>
      {note && <p role="alert">{note}</p>}
      {!list && !note && <p className="soft">Chargement…</p>}
      {list && <ul className="cups">{list.next.map(row)}</ul>}
      {!open ? <button onClick={() => setOpen(true)}>Créer mon tournoi</button> : (
        <div className="creer">
          <p className="soft">Temps par joueur</p>
          <div className="cases">{[[60, 0], [180, 2], [300, 0], [600, 0]].map(([b, i]) => <button key={b} aria-pressed={pace[0] === b} onClick={() => setPace([b, i])}>{cadence(b, i)}</button>)}</div>
          <p className="soft">Départ dans</p>
          <div className="cases">{[5, 10, 30, 60].map((m) => <button key={m} aria-pressed={wait === m} onClick={() => setWait(m)}>{m} min</button>)}</div>
          <p className="soft">Durée</p>
          <div className="cases">{[30, 60].map((m) => <button key={m} aria-pressed={time === m} onClick={() => setTime(m)}>{m === 60 ? '1 heure' : `${m} min`}</button>)}</div>
          <button className="main big" onClick={() => call<string>('cup_new', { p_base: pace[0], p_inc: pace[1], p_wait: wait, p_long: time }).then((id) => { location.hash = `tournois=${id}` }, (e) => setNote(e.message))}>Créer le tournoi</button>
        </div>
      )}
      {!!list?.past.length && <><h2>Derniers vainqueurs</h2><ul className="cups">{list.past.map(row)}</ul></>}
    </section>
  )
}

/** Un tournoi : on entre, on enchaîne les duels, on fait une pause, et le classement bouge en direct. */
function One({ id, onGame }: { id: string; onGame: (id: string) => void }) {
  const [x, setX] = useState<Field | null>(), [note, setNote] = useState(''), [copied, setCopied] = useState(false)
  const [want, setWant] = useState(() => again === id), wanting = useRef(want), go = useRef(onGame), read = useRef(() => {})
  wanting.current = want; go.current = onGame
  useClock()
  const live = !!x && started(x) && !ended(x)
  useEffect(() => {
    again = ''
    let on = true, t = 0
    const f = async () => {
      clearTimeout(t)
      try { const r = await call<Field | null>('cup_page', { p_cup: id, ...(wanting.current ? { p_wait: true } : {}) }); if (on) { setX(r); setNote(''); if (r?.game) go.current(r.game) } }
      catch (e) { if (on) { setNote((e as Error).message); setWant(false) } }
      if (on) { clearTimeout(t); t = window.setTimeout(f, wanting.current && live ? 3000 : 8000) }
    }
    read.current = () => void f()
    void f()
    return () => { on = false; clearTimeout(t) }
  }, [id, want, live])
  useEffect(() => () => { if (wanting.current) void call('cup_page', { p_cup: id, p_wait: false }).catch(() => {}) }, [id])
  if (x === undefined) return <p className={note ? '' : 'soft'} role={note ? 'alert' : undefined}>{note || 'Chargement…'}</p>
  if (!x) return <><p>Ce tournoi n’existe plus.</p><a href="#tournois">Tous les tournois</a></>
  const over = ended(x), mine = x.board.find((r) => r.me), ahead = mine && x.board.find((r) => r.rank === mine.rank - 1)
  const notify = (on: boolean) => void call('cup_call', { p_cup: id, p_on: on }).then(() => read.current(), (e) => setNote(e.message))
  const pause = () => { setWant(false); void call('cup_page', { p_cup: id, p_wait: false }).catch(() => {}) }
  return (
    <section>
      <a href="#tournois">Tous les tournois</a>
      <div><h2>{x.name}</h2><p className="soft">{speed(x.base, x.inc)} {cadence(x.base, x.inc)}, {long(x)}{x.players > 0 && `, ${crowd(x)}`}</p></div>
      <p className="status" role="status">{x.status === 'over' ? `${x.champion ?? 'Un joueur parti'} remporte le tournoi !` : x.status === 'off' ? 'Terminé, sans aucun duel.' : over ? 'Les derniers duels se terminent.' : live ? `Encore ${count(x.ends_at)}` : when(x.starts_at)}</p>
      {note && <p role="alert">{note}</p>}
      {mine && <p className="tally"><span>Place <b>{mine.rank}</b></span><span>Points <b>{mine.points}</b></span><span>Duels <b>{mine.games}</b></span></p>}
      {live && ahead && <p>{ahead.points === mine!.points ? `Tu es à égalité avec ${ahead.pseudo}.` : `${ahead.points - mine!.points} point${s(ahead.points - mine!.points)} de retard sur ${ahead.pseudo}.`}</p>}
      {live && (want
        ? <div className="row"><p role="status">{x.here > 0 ? 'On te cherche un adversaire…' : x.duels > 0 ? 'Les autres finissent leur duel. Le tien arrive ensuite.' : 'Pour l’instant, tu es seul à attendre.'}</p><button onClick={pause}>Faire une pause</button></div>
        : <button className="main big" onClick={() => { setNote(''); setWant(true) }}>{x.played ? 'Duel suivant' : 'Jouer'}</button>)}
      {!over && <div className="row">
        {!live && <button className={x.joined ? undefined : 'main'} onClick={() => notify(!x.joined)}>{x.joined ? 'Ne plus me prévenir' : 'Me prévenir au départ'}</button>}
        <button onClick={() => navigator.clipboard.writeText(location.href).then(() => setCopied(true), () => {})}>{copied ? 'Lien copié' : 'Inviter par lien'}</button>
      </div>}
      {!over && <p className="soft">{!live && 'Pas d’inscription : viens quand tu veux pendant le tournoi. '}Victoire : 3 points. Nulle : 2. Défaite : 1. Avant 10 coups, une nulle vaut 1 et une défaite 0. Tu peux faire une pause et revenir. Ton Elo ne bouge pas.</p>}
      {x.board.length > 0 && <><h2>Classement</h2><ol className="people ranks">{x.board.map((p) => <li key={p.pseudo} className={p.me ? 'moi' : ''}><b>{p.rank}</b><Avatar src={p.avatar} name={p.pseudo} /><span><strong>{p.pseudo}</strong> <Flag c={p.country} /><small>{p.games} duel{s(p.games)}</small></span><em>{p.points} pt{s(p.points)}</em></li>)}</ol></>}
    </section>
  )
}
