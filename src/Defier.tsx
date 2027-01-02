import { useEffect, useState, type ReactNode } from 'react'
import { Avatar } from './Avatar'
import { cadence, speed } from './games'
import { Icon } from './Icon'
import { GAMES, type Kind } from './Jeux'
import { habit, played, rates } from './rythme'
import { ask, friends, server, type Friend } from './server'
import { load, save } from './settings'
import { Rated, Switch, TimePick } from './TimePick'

type Pace = { base: number; inc: number; rated: boolean; color: 'w' | 'b' | '?' }
const STATE: Partial<Record<Friend['state'], string>> = { online: 'en ligne', playing: 'en partie', offline: 'hors ligne' }, ORDER = ['online', 'playing', 'offline'], LINK = 'lien'

/** Affronter un ami : qui, puis la partie, sur une seule page. `start` : l'ami ou le jeu déjà choisi, ou « lien ». */
export function Defier({ start, onGame }: { start?: string; onGame: (id: string) => void }) {
  const [list, setList] = useState<Friend[]>(), [faces, setFaces] = useState<Record<string, string | null>>({}), [note, setNote] = useState(''), [busy, setBusy] = useState(false)
  const [mode, setMode] = useState<'classic' | Kind>(() => (start && start in GAMES ? (start as Kind) : 'classic')), [pick, setPick] = useState(start && !(start in GAMES) ? start : undefined)
  const [c, setC] = useState<Pace>(() => ({ color: '?', ...load<Partial<Pace>>('rythme', {}), ...habit(), rated: rates() }))
  const change = (p: Partial<Pace>) => { const n = { ...c, ...p }; setC(n); save('rythme', n) }
  useEffect(() => {
    const read = () => { if (!document.hidden) friends().then((l) => { setList(l); setNote((n) => (n === LOST ? '' : n)) }, () => setNote(LOST)) }
    read(); const t = setInterval(read, 5000)
    return () => clearInterval(t)
  }, [])
  const pals = (list ?? []).filter((f) => STATE[f.state]).sort((a, b) => ORDER.indexOf(a.state) - ORDER.indexOf(b.state)), ids = pals.map((f) => f.id).sort().join()
  useEffect(() => { if (ids) void server!.from('profiles').select('id, avatar').in('id', ids.split(',')).then(({ data }) => { if (data) setFaces(Object.fromEntries(data.map((p) => [p.id, p.avatar]))) }) }, [ids])
  // Un seul ami en ligne : c'est sûrement lui.
  const here = pals.filter((f) => f.state === 'online'), who = pick ?? (here.length === 1 ? here[0].id : list && !pals.length ? LINK : undefined), foe = pals.find((f) => f.id === who), game = mode === 'classic' ? undefined : GAMES[mode]
  const send = () => {
    setNote(''); setBusy(true)
    ask(who === LINK ? 'invite' : 'challenge', { ...c, mode, friend: foe?.id }).then((r) => { played(c); onGame(r.id!) }, (e) => { setNote((e as Error).message); setBusy(false) })
  }
  const row = (id: string, face: ReactNode, name: string, sub: ReactNode) => <li key={id}><button type="button" role="radio" aria-checked={who === id} onClick={() => { setPick(id); setNote('') }}>{face}<span><strong>{name}</strong><small>{sub}</small></span></button></li>
  return (
    <div className="defi">
      <section>
        <div className="head"><h2>Contre qui ?</h2><a href="#amis">{pals.length ? 'Gérer mes amis' : 'Ajouter un ami'}</a></div>
        {!list ? <p className="soft">{note === LOST ? '' : 'Chargement…'}</p> : <ul className="rivaux" role="radiogroup" aria-label="Ton adversaire">
          {pals.map((f) => row(f.id, <span className={'pal ' + f.state}><Avatar src={faces[f.id]} name={f.pseudo} /></span>, f.pseudo, <>{f.elo} Elo, <i className={f.state}>{STATE[f.state]}</i></>))}
          {row(LINK, <span className="pal"><Icon name="send" /></span>, 'Quelqu’un d’autre', 'Avec un lien à lui envoyer')}
        </ul>}
      </section>
      <section className="reglage">
        <Switch label="Le jeu" value={mode} options={[['classic', 'Échecs'], ...(Object.keys(GAMES) as Kind[]).map((k): [string, string] => [k, GAMES[k].name])]} onPick={(v) => setMode(v as typeof mode)} />
        {game && <p className="soft">{game.lead} Jamais classé.</p>}
        <TimePick value={c} onPick={(p) => change(p!)} />
        {!game && <Rated on={c.rated} set={(rated) => change({ rated })} />}
        <Switch label="Ta couleur" value={c.color} options={[['w', 'Blancs'], ['?', 'Hasard'], ['b', 'Noirs']]} onPick={(v) => change({ color: v as Pace['color'] })} />
        {note && <p role="alert">{note}</p>}
        {foe?.state === 'playing' && <p className="soft">{foe.pseudo} joue déjà une partie. Attends qu’elle se termine pour lancer ton défi.</p>}
        {foe?.state === 'offline' && <p className="soft">{foe.pseudo} est hors ligne. Ton défi reste ouvert cinq minutes : préviens ton ami, ou envoie-lui le lien affiché juste après.</p>}
        <button className="main big" disabled={busy || !who || foe?.state === 'playing' || (who !== LINK && !foe)} onClick={send}>{who === LINK ? 'Créer le lien' : foe ? `Défier ${foe.pseudo}` : 'Choisis un ami'}<small>{game ? game.name : speed(c.base, c.inc)} {cadence(c.base, c.inc)}{!game && `, ${c.rated ? 'compétitive' : 'non compétitive'}`}</small></button>
      </section>
    </div>
  )
}
const LOST = 'Pas de réponse du serveur. Nouvel essai dans quelques secondes…'
