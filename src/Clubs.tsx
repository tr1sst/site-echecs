import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { Avatar } from './Avatar'
import { Flag } from './Seat'
import { Name } from './Vie'
import { cadence, speed } from './games'
import { call, serverNow, type Profile } from './server'

type Face = { id: string; name: string; tag: string; color: number }
type War = { id: string; name: string; base: number; inc: number; starts_at: string; ends_at: string; host: Face | null; rival: Face | null; players: number }
type Score = { club: Face; points: number; players: number }
type Hall = { mine: Face | null; chief: boolean; month: Score[]; clubs: { club: Face; about: string; members: number }[]; wars: War[]; titles: { month: string; name: string; points: number; players: number }[] }
type Member = { id: string; pseudo: string; country: string; avatar: string | null; elo: number; chief: boolean; plus: boolean | null }
type Page = Face & { about: string; members: Member[]; titles: number; wars: War[] }
type Field = War & { club: string | null; open: boolean; waiting: boolean; points: number | null; played: number | null; game: string | null; here: number; clubs: Score[]; best: { pseudo: string; avatar: string | null; tag: string; color: number; points: number; games: number }[] }

const s = (n: number) => (n > 1 ? 's' : ''), num = (n: number) => String(+n).replace('.', ',')
const COLORS = ['#0b5f63', '#3a5fcd', '#7a4fb5', '#b02963', '#b3452b', '#8a6114', '#33703c', '#454d59']
export const Badge = ({ c }: { c: { tag: string; color: number } }) => <span className="ecusson" style={{ background: COLORS[c.color] }} aria-hidden>{c.tag}</span>
const day = (t: string) => new Date(t).toLocaleString('fr', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })
const left = (t: string) => { const d = Math.max(0, Date.parse(t) - serverNow()), h = Math.floor(d / 36e5), m = Math.floor(d / 6e4) % 60; return h > 23 ? day(t) : h ? `dans ${h} h ${String(m).padStart(2, '0')}` : `dans ${m} min ${String(Math.floor(d / 1000) % 60).padStart(2, '0')} s` }
const month = (d: string) => new Date(d + 'T12:00:00').toLocaleDateString('fr', { month: 'long', year: 'numeric' })
const When = ({ w }: { w: War }) => <>{Date.parse(w.ends_at) < serverNow() ? 'Terminé' : Date.parse(w.starts_at) < serverNow() ? 'En cours' : left(w.starts_at).replace(/^./, (x) => x.toUpperCase())}</>
const WarRow = ({ w }: { w: War }) => <li><a className="cup" href={`#clash=${w.id}`}><b>{cadence(w.base, w.inc)}</b><span><strong>{w.name}</strong><small><When w={w} />{w.rival && w.host ? `, ${w.host.tag} contre ${w.rival.tag}` : w.host ? ', ouvert à tous les clubs' : ', compte pour le mois'}</small></span></a></li>
const useList = <T,>(f: () => Promise<T>, every: number, key: unknown) => {
  const [x, setX] = useState<T>(), [note, setNote] = useState(''), fn = useRef(f); fn.current = f
  const read = useCallback(() => fn.current().then((r) => { setX(r); setNote('') }, (e) => setNote(e.message)), [])
  useEffect(() => { void read(); const t = setInterval(() => { if (!document.hidden) void read() }, every); return () => clearInterval(t) }, [read, every, key])
  return { x, note, setNote, read }
}

export function Clubs({ me, id, war, onGame }: { me: Profile; id?: string; war?: string; onGame: (id: string) => void }) {
  return war ? <Clash key={war} me={me} id={war} onGame={onGame} /> : id ? <Club key={id} me={me} id={id} /> : <Home />
}

function Home() {
  const { x, note } = useList(() => call<Hall>('club_home'), 30_000, 0), [find, setFind] = useState(''), [open, setOpen] = useState(false)
  if (!x) return <p className={note ? '' : 'soft'} role={note ? 'alert' : undefined}>{note || 'Chargement…'}</p>
  const seen = x.clubs.filter((c) => (c.club.name + c.club.tag).toLowerCase().includes(find.trim().toLowerCase()))
  return (
    <section>
      {x.mine ? <a className="way" href={`#clubs=${x.mine.id}`}><Badge c={x.mine} /><span><strong>{x.mine.name}</strong><small>Mon club</small></span></a> : <p>Rejoins un club ou crée le tien, puis affronte les autres ensemble.</p>}
      <div className="prix"><strong>Le premier club du mois gagne 3 mois d’InCheck Plus</strong><p>Pour tous les membres qui ont joué au moins un duel officiel pour lui. C’est gratuit, et ça ne se joue que sur l’échiquier.</p><p className="row"><a href="#reglement">Le règlement</a><a href="#plus">Ce que contient Plus</a></p></div>
      <h2>Classement du mois</h2>
      {x.month.length ? <ol className="people ranks">{x.month.map((c, i) => <li key={c.club.id} className={c.club.id === x.mine?.id ? 'moi' : ''}><b>{i + 1}</b><Badge c={c.club} /><span><a href={`#clubs=${c.club.id}`}><strong>{c.club.name}</strong></a><small>{c.players} joueur{s(c.players)}</small></span><em>{num(c.points)} pt{s(c.points)}</em></li>)}</ol> : <p className="soft">Aucun point marqué ce mois-ci. Tout est encore possible.</p>}
      <h2>Tournois entre clubs</h2>
      <ul className="cups">{x.wars.map((w) => <WarRow key={w.id} w={w} />)}</ul>
      <p className="soft">Les tournois officiels ont lieu le mercredi et le dimanche à 18 h, heure de Paris.</p>
      {!x.mine && (open ? <Shape onDone={(id) => { location.hash = `clubs=${id}` }} /> : <button className="main" onClick={() => setOpen(true)}>Créer mon club</button>)}
      <h2>Tous les clubs</h2>
      {x.clubs.length > 8 && <label className="field">Chercher un club<input type="search" value={find} onChange={(e) => setFind(e.target.value)} /></label>}
      {seen.length ? <ul className="people">{seen.map((c) => <li key={c.club.id}><Badge c={c.club} /><span><a href={`#clubs=${c.club.id}`}><strong>{c.club.name}</strong></a>{c.about && <small>{c.about}</small>}</span><em>{c.members} membre{s(c.members)}</em></li>)}</ul> : <p className="soft">{x.clubs.length ? 'Aucun club ne porte ce nom.' : 'Aucun club pour le moment : crée le premier.'}</p>}
      {x.titles.length > 0 && <><h2>Clubs champions</h2><ul className="people">{x.titles.map((t) => <li key={t.month}><span><strong>{t.name}</strong><small>{month(t.month)}</small></span><em>{num(t.points)} pts</em></li>)}</ul></>}
    </section>
  )
}

/** Créer ou modifier un club. */
function Shape({ old, onDone }: { old?: Page; onDone: (id: string) => void }) {
  const [color, setColor] = useState(old?.color ?? 0), [tag, setTag] = useState(old?.tag ?? ''), [note, setNote] = useState('')
  const send = (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); const f = new FormData(e.currentTarget); call<string>('club_save', { p_name: f.get('name'), p_tag: tag, p_about: f.get('about'), p_color: color }).then(onDone, (x) => setNote(x.message)) }
  return (
    <form onSubmit={send}>
      <label className="field">Nom du club<input name="name" required minLength={3} maxLength={24} defaultValue={old?.name} /></label>
      <label className="field">Sigle, 2 à 4 lettres<input required minLength={2} maxLength={4} pattern="[A-Za-z0-9]{2,4}" title="2 à 4 lettres sans accent ou chiffres" value={tag} onChange={(e) => setTag(e.target.value.toUpperCase())} /></label>
      <label className="field">Une phrase pour le présenter (facultatif)<input name="about" maxLength={140} defaultValue={old?.about} /></label>
      <div className="row teintes" role="group" aria-label="Couleur de l’écusson">{COLORS.map((c, i) => <button type="button" key={c} aria-label={`Couleur ${i + 1}`} aria-pressed={i === color} style={{ background: c }} onClick={() => setColor(i)} />)}<Badge c={{ tag: tag || '?', color }} /></div>
      {note && <p role="alert">{note}</p>}
      <button className="main">{old ? 'Enregistrer' : 'Créer le club'}</button>
    </form>
  )
}

function Club({ me, id }: { me: Profile; id: string }) {
  const { x, note, setNote, read } = useList(() => call<Page | null>('club_page', { c: id }), 30_000, id), [mode, setMode] = useState<'edit' | 'war'>(), [sure, setSure] = useState(''), [told, setTold] = useState(false)
  const own = useList(() => call<Hall>('club_home'), 120_000, 0)
  if (x === undefined) return <p className={note ? '' : 'soft'} role={note ? 'alert' : undefined}>{note || 'Chargement…'}</p>
  if (!x) return <><p>Ce club n’existe plus.</p><a href="#clubs">Tous les clubs</a></>
  const mine = x.members.find((m) => m.id === me.id), act = (p: Promise<unknown>, then?: () => void) => { setSure(''); p.then(() => { void own.read(); if (then) then(); else void read() }, (e) => setNote(e.message)) }
  return (
    <section>
      <a href="#clubs">Tous les clubs</a>
      <div className="blason"><Badge c={x} /><div><h2>{x.name}</h2><p className="soft">{x.members.length} membre{s(x.members.length)}{x.titles > 0 && `, ${x.titles} fois champion du mois`}</p></div></div>
      {x.about && <p>{x.about}</p>}
      {note && <p role="alert">{note}</p>}
      <div className="row">
        {!mine && !own.x?.mine && own.x && <button className="main" onClick={() => act(call('club_join', { c: id }))}>Rejoindre ce club</button>}
        {mine?.chief && <><button className="main" aria-expanded={mode === 'war'} onClick={() => setMode(mode === 'war' ? undefined : 'war')}>Organiser un tournoi</button><button aria-expanded={mode === 'edit'} onClick={() => setMode(mode === 'edit' ? undefined : 'edit')}>Modifier</button></>}
        {mine && <button onBlur={() => setSure('')} onClick={() => (sure === 'go' ? act(call('club_leave'), () => { location.hash = 'clubs' }) : setSure('go'))}>{sure === 'go' ? (x.members.length === 1 ? 'Partir et supprimer le club ?' : 'Vraiment partir ?') : 'Quitter'}</button>}
        {!mine && !told && <button className="link" onClick={() => act(call('report_send', { p_reason: 'nom', p_club: id }), () => setTold(true))}>Signaler ce nom</button>}{told && <span className="soft">Merci, une personne va regarder.</span>}
      </div>
      {!mine && own.x?.mine && <p className="soft">Tu es déjà dans {own.x.mine.name}. Quitte-le pour rejoindre celui-ci.</p>}
      {mode === 'edit' && <Shape old={x} onDone={() => { setMode(undefined); void read() }} />}
      {mode === 'war' && <Plan clubs={own.x?.clubs.map((c) => c.club).filter((c) => c.id !== id) ?? []} />}
      <h2>Membres</h2>
      <ul className="people">{x.members.map((m) => <li key={m.id}><Avatar src={m.avatar} name={m.pseudo} /><span><Name p={m} plus={!!m.plus} /> <Flag c={m.country} /><small>{m.elo} Elo{m.chief && ', chef'}</small></span>
        {mine?.chief && !m.chief && <div className="row"><button onClick={() => act(call('club_chief', { other: m.id }))}>Nommer chef</button><button onBlur={() => setSure('')} onClick={() => (sure === m.id ? act(call('club_leave', { other: m.id })) : setSure(m.id))}>{sure === m.id ? 'Exclure ?' : 'Exclure'}</button></div>}</li>)}</ul>
      {x.wars.length > 0 && <><h2>Derniers tournois</h2><ul className="cups">{x.wars.map((w) => <WarRow key={w.id} w={w} />)}</ul></>}
    </section>
  )
}

/** Un chef prépare un tournoi. */
function Plan({ clubs }: { clubs: Face[] }) {
  const [pace, setPace] = useState([180, 2]), [wait, setWait] = useState(60), [long, setLong] = useState(60), [rival, setRival] = useState(''), [note, setNote] = useState('')
  return (
    <div className="custom">
      <label className="field">Contre<select value={rival} onChange={(e) => setRival(e.target.value)}><option value="">Tous les clubs qui veulent venir</option>{clubs.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
      <div className="row" role="group" aria-label="Cadence">{[[60, 0], [180, 2], [300, 0], [600, 0]].map(([b, i]) => <button key={b} aria-pressed={pace[0] === b} onClick={() => setPace([b, i])}>{cadence(b, i)}</button>)}</div>
      <div className="row" role="group" aria-label="Départ">{([[10, '10 min'], [60, '1 heure'], [1440, 'Demain'], [4320, 'Dans 3 jours']] as const).map(([m, n]) => <button key={m} aria-pressed={wait === m} onClick={() => setWait(m)}>{n}</button>)}</div>
      <div className="row" role="group" aria-label="Durée">{[30, 60, 90].map((m) => <button key={m} aria-pressed={long === m} onClick={() => setLong(m)}>Dure {m} min</button>)}</div>
      {note && <p role="alert">{note}</p>}
      <button className="main big" onClick={() => call<string>('war_new', { p_base: pace[0], p_inc: pace[1], p_wait: wait, p_long: long, p_rival: rival || null }).then((id) => { location.hash = `clash=${id}` }, (e) => setNote(e.message))}>Créer le tournoi</button>
      <p className="soft">Seuls les tournois officiels comptent pour le classement du mois : personne ne peut s’inventer des points.</p>
    </div>
  )
}

function Clash({ me, id, onGame }: { me: Profile; id: string; onGame: (id: string) => void }) {
  const [want, setWant] = useState(false), [, tick] = useState(0), [copied, setCopied] = useState(false), go = useRef(onGame); go.current = onGame
  const wanting = useRef(false); wanting.current = want
  const { x, note, setNote, read } = useList(() => call<Field | null>('war_page', { p_war: id, ...(wanting.current ? { p_wait: true } : {}) }), want ? 3000 : 8000, want)
  useEffect(() => { const t = setInterval(() => tick((n) => n + 1), 1000); return () => clearInterval(t) }, [])
  useEffect(() => { if (x?.game) go.current(x.game) }, [x?.game])
  useEffect(() => () => { if (wanting.current) void call('war_page', { p_war: id, p_wait: false }).catch(() => {}) }, [id])
  if (x === undefined) return <p className={note ? '' : 'soft'} role={note ? 'alert' : undefined}>{note || 'Chargement…'}</p>
  if (!x) return <><p>Ce tournoi n’existe plus.</p><a href="#clubs">Les clubs</a></>
  const now = serverNow(), over = now > Date.parse(x.ends_at), live = !over && now > Date.parse(x.starts_at)
  const stop = () => { setWant(false); void call('war_page', { p_war: id, p_wait: false }).then(read, () => {}) }
  return (
    <section>
      <a href="#clubs">Les clubs</a>
      <div><h2>{x.name}</h2><p className="soft">{speed(x.base, x.inc)} {cadence(x.base, x.inc)}, {x.host && x.rival ? `${x.host.name} contre ${x.rival.name}` : x.host ? 'ouvert à tous les clubs' : 'officiel : compte pour le mois'}</p></div>
      <p className="status" role="status">{over ? (x.clubs.length ? `${x.clubs[0].club.name} remporte le tournoi !` : 'Terminé, sans aucun duel.') : live ? `En cours, fin ${left(x.ends_at)}` : `Départ ${left(x.starts_at)}`}</p>
      {note && <p role="alert">{note}</p>}
      {live && (!x.club ? <p>Il faut être dans un club pour jouer. <a href="#clubs">Choisir un club</a></p> : !x.open ? <p>Ce tournoi est réservé à deux clubs. Tu peux le suivre ici.</p>
        : want ? <div className="row"><p role="status">On te cherche un adversaire d’un autre club… {x.here < 2 && 'Pour l’instant, tu es seul à attendre.'}</p><button onClick={stop}>Faire une pause</button></div>
        : <button className="main big" onClick={() => { setNote(''); setWant(true) }}>{x.played ? 'Jouer un autre duel' : 'Jouer pour mon club'}</button>)}
      {x.played ? <p className="tally"><span>Mes points <b>{num(x.points ?? 0)}</b></span><span>Mes duels <b>{x.played}</b></span></p> : null}
      {!over && <><button onClick={() => navigator.clipboard.writeText(location.href).then(() => setCopied(true), () => {})}>{copied ? 'Lien copié' : 'Inviter par lien'}</button>
        <p className="soft">Joue autant de duels que tu veux. Victoire : 1 point. Nulle : un demi. On additionne les 5 meilleurs joueurs de chaque club : un petit club peut battre un grand. Ton Elo ne bouge pas.</p></>}
      {x.clubs.length > 0 && <><h2>Clubs</h2><ol className="people ranks">{x.clubs.map((c, i) => <li key={c.club.id} className={c.club.id === x.club ? 'moi' : ''}><b>{i + 1}</b><Badge c={c.club} /><span><a href={`#clubs=${c.club.id}`}><strong>{c.club.name}</strong></a><small>{c.players} joueur{s(c.players)}</small></span><em>{num(c.points)} pt{s(c.points)}</em></li>)}</ol></>}
      {x.best.length > 0 && <><h2>Joueurs</h2><ol className="people ranks">{x.best.map((p, i) => <li key={p.pseudo} className={p.pseudo === me.pseudo ? 'moi' : ''}><b>{i + 1}</b><Avatar src={p.avatar} name={p.pseudo} /><span><strong>{p.pseudo}</strong><small>{p.tag}, {p.games} duel{s(p.games)}</small></span><em>{num(p.points)} pt{s(p.points)}</em></li>)}</ol></>}
    </section>
  )
}
