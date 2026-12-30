import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { ask, friendAdd, friendRemove, friends, type Friend } from './server'

const STATE = { online: 'En ligne', playing: 'En partie', offline: 'Hors ligne', sent: 'Demande envoyée', received: 'Veut être ton ami' }
const RANK = { received: 0, online: 1, playing: 2, offline: 3, sent: 4 }

/** Liste d'amis : demandes, présence et défis. */
export function Friends({ pace, onGame }: { pace: { base: number; inc: number; rated: boolean; color: string }; onGame: (id: string) => void }) {
  const [list, setList] = useState<Friend[]>()
  const [pseudo, setPseudo] = useState('')
  const [note, setNote] = useState('')
  const [sure, setSure] = useState('')
  const read = useCallback(() => friends().then(setList, () => setList((l) => l ?? [])), [])
  useEffect(() => { void read(); const t = setInterval(read, 5000); return () => clearInterval(t) }, [read])
  const act = (p: Promise<unknown>, ok = '') => { setSure(''); setNote(''); p.then(() => { setNote(ok); return read() }, (e) => setNote(e.message)) }
  const add = (e: FormEvent) => { e.preventDefault(); act(friendAdd(pseudo).then((r) => { setPseudo(''); setNote(r === 'friends' ? 'Vous êtes maintenant amis.' : 'Demande envoyée.') }).then(read)) }
  return (
    <section>
      <h2>Tes amis</h2>
      <form onSubmit={add}><label className="field">Ajouter un ami par son pseudo<span className="row"><input value={pseudo} maxLength={16} required autoCapitalize="none" autoComplete="off" onChange={(e) => setPseudo(e.target.value)} /><button>Ajouter</button></span></label></form>
      {note && <p role="status">{note}</p>}
      {list && !list.length && <p className="soft">Personne pour l’instant. Demande son pseudo à un ami, ou invite-le par lien.</p>}
      {!!list?.length && <ul className="friends">{[...list].sort((x, y) => RANK[x.state] - RANK[y.state]).map((f) => (
        <li key={f.id}>
          <img className="flag" src={`/flags/${f.country}.svg`} alt="" />
          <span><strong>{f.pseudo}</strong> <span className="soft">{f.elo}</span><small className={f.state}>{STATE[f.state]}</small></span>
          {f.state === 'received' ? <><button className="main" onClick={() => act(friendAdd(f.pseudo))}>Accepter</button><button onClick={() => act(friendRemove(f.id))}>Refuser</button></>
            : f.state === 'sent' ? <button onClick={() => act(friendRemove(f.id))}>Annuler</button> : <>
              {f.state === 'online' && <button className="main" onClick={() => ask('challenge', { friend: f.id, ...pace }).then((r) => onGame(r.id!), (e) => setNote(e.message))}>Défier</button>}
              <button className="quiet" aria-label={`Retirer ${f.pseudo}`} title="Retirer" onBlur={() => setSure('')} onClick={() => (sure === f.id ? act(friendRemove(f.id)) : setSure(f.id))}>{sure === f.id ? 'Retirer ?' : '×'}</button>
            </>}
        </li>
      ))}</ul>}
    </section>
  )
}
