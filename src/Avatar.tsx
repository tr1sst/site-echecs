import { useEffect, useState } from 'react'
import { ask } from './server'

/** Photo de profil, ou l'initiale du pseudo. */
export const Avatar = ({ src, name }: { src?: string | null; name: string }) => <span className="avatar" aria-hidden>{src ? <img src={src} alt="" /> : name[0]?.toUpperCase()}</span>

type Pending = { id: string; image: string; p: { pseudo: string } }
/** Page de l'administrateur : une photo n'est publique qu'après son accord. */
export function Moderate() {
  const [list, setList] = useState<Pending[]>(), [note, setNote] = useState(''), [sure, setSure] = useState('')
  const read = () => void ask<{ list: Pending[] }>('photos').then((r) => setList(r.list), (e) => setNote(e.message))
  useEffect(read, [])
  const act = (x: Pending, verdict: string) => { setSure(''); setNote(''); void ask('photo', { player: x.id, image: x.image, verdict }).then(read, (e) => { setNote(e.message); read() }) }
  return (
    <section>
      {note && <p role="alert">{note}</p>}
      {list && !list.length && <p>Aucune photo à vérifier.</p>}
      <ul className="people check">{list?.map((x) => <li key={x.id}><img src={x.image} alt={`Photo de ${x.p.pseudo}`} /><span><strong>{x.p.pseudo}</strong><span className="row"><button className="main" onClick={() => act(x, 'ok')}>Accepter</button><button onClick={() => act(x, 'no')}>Refuser</button>
        <button onBlur={() => setSure('')} onClick={() => (sure === x.id ? act(x, 'ban') : setSure(x.id))}>{sure === x.id ? 'Bannir ce joueur ?' : 'Refuser et bannir'}</button></span></span></li>)}</ul>
    </section>
  )
}
