import { useEffect, useState } from 'react'
import { Avatar } from './Avatar'
import type { Pace } from './Clocks'
import type { Kind } from './Jeux'
import { played } from './rythme'
import { ask, friends, type Friend } from './server'

const STATE: Partial<Record<Friend['state'], string>> = { online: 'en ligne', playing: 'en partie', offline: 'hors ligne' }
/** Défier un ami à l'un des jeux, avec le temps choisi, ou inviter quelqu'un par un lien. */
export function Duel({ kind, time, onGame }: { kind: Kind; time: Pace; onGame: (id: string) => void }) {
  const [list, setList] = useState<Friend[]>(), [note, setNote] = useState('')
  useEffect(() => {
    const read = () => { if (!document.hidden) friends().then(setList, () => setList((l) => l ?? [])) }
    read(); const t = setInterval(read, 5000)
    return () => clearInterval(t)
  }, [])
  const go = (action: 'challenge' | 'invite', friend?: string) => { setNote(''); ask(action, { mode: kind, ...time, friend }).then((r) => { played(time); onGame(r.id!) }, (e) => setNote(e.message)) }
  const order = ['online', 'playing', 'offline'], pals = (list ?? []).filter((f) => STATE[f.state]).sort((a, b) => order.indexOf(a.state) - order.indexOf(b.state))
  return (
    <section className="pals duel">
      <h2>Défier un ami</h2>
      {note && <p role="alert">{note}</p>}
      {!list ? <p className="soft">Chargement…</p> : !pals.length ? <p className="soft">Tu n’as pas encore d’ami ici. <a href="#amis">Ajoute-en un</a>, ou envoie un lien.</p>
        : <ul className="friends">{pals.slice(0, 6).map((f) => (
          <li key={f.id}><span className={'pal ' + f.state}><Avatar name={f.pseudo} /></span><span><strong>{f.pseudo}</strong><small className={f.state}>{f.elo} Elo, {STATE[f.state]}</small></span>
            {f.state === 'online' && <button className="main" onClick={() => go('challenge', f.id)}>Défier</button>}</li>))}</ul>}
      {pals.length > 6 && <p><a href="#amis">Tous tes amis</a></p>}
      <button onClick={() => go('invite')}>Inviter quelqu’un par un lien</button>
    </section>
  )
}
