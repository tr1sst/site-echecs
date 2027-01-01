import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { Avatar } from './Avatar'
import { played } from './rythme'
import { ask, friendAdd, friendRemove, friends, server, watch, type Friend } from './server'

const STATE = { online: 'En ligne', playing: 'En partie', offline: 'Hors ligne', sent: '', received: '' }
const GROUPS: [Friend['state'], string][] = [['received', 'Demandes reçues'], ['online', 'En ligne'], ['playing', 'En partie'], ['offline', 'Hors ligne'], ['sent', 'Demandes envoyées']]
const bare = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

/** Tous les amis, rangés par état. `settings` : la partie proposée quand on défie quelqu'un. */
export function Friends({ pace, onGame, settings }: { pace: { base: number; inc: number; rated: boolean; color: string; mode: string }; onGame: (id: string) => void; settings: ReactNode }) {
  const [list, setList] = useState<Friend[]>(), [failed, setFailed] = useState(false), [faces, setFaces] = useState<Record<string, string | null>>({}), [live, setLive] = useState<Record<string, string>>({})
  const [pseudo, setPseudo] = useState(''), [find, setFind] = useState(''), [note, setNote] = useState(''), [sure, setSure] = useState('')
  const read = useCallback(() => friends().then((l) => { setList(l); setFailed(false) }, () => setFailed(true)), [])
  useEffect(() => { void read(); const t = setInterval(() => { if (!document.hidden) void read() }, 5000); return () => clearInterval(t) }, [read])
  const ids = (list ?? []).map((f) => f.id).sort().join(), busy = (list ?? []).filter((f) => f.state === 'playing').map((f) => f.id).sort().join()
  useEffect(() => { if (ids) void server!.from('profiles').select('id, avatar').in('id', ids.split(',')).then(({ data }) => { if (data) setFaces(Object.fromEntries(data.map((p) => [p.id, p.avatar]))) }) }, [ids])
  // Seules les parties compétitives sont visibles des autres : le bouton « Regarder » n'apparaît que pour elles.
  useEffect(() => { if (busy) watch().then((r) => setLive(Object.fromEntries((r?.games ?? []).filter((g) => g.status === 'active').flatMap((g) => [g.white, g.black].flatMap((p) => (p ? [[p.pseudo, g.id]] : []))))), () => {}); else setLive({}) }, [busy])
  const act = (p: Promise<unknown>, ok = '') => { setSure(''); setNote(''); p.then(() => { setNote(ok); return read() }, (e) => setNote(e.message)) }
  const add = (e: FormEvent) => { e.preventDefault(); setNote(''); friendAdd(pseudo).then((r) => { setPseudo(''); setNote(r === 'friends' ? 'Vous êtes maintenant amis.' : 'Demande envoyée.'); return read() }, (e) => setNote(e.message)) }
  const seen = (list ?? []).filter((f) => bare(f.pseudo).includes(bare(find.trim()))), pals = (list ?? []).filter((f) => f.state !== 'sent' && f.state !== 'received').length
  return (
    <>
      <form onSubmit={add}><label className="field">Ajouter un ami par son pseudo<span className="row"><input value={pseudo} maxLength={16} required autoCapitalize="none" autoComplete="off" onChange={(e) => setPseudo(e.target.value)} /><button className="main">Ajouter</button></span></label></form>
      {note && <p role="status">{note}</p>}
      {failed && <p role="alert">Pas de réponse du serveur. Nouvel essai dans quelques secondes…</p>}
      {!list ? !failed && <p className="soft">Chargement…</p> : !list.length ? <p className="soft">Tu n’as pas encore d’ami ici. Ajoute quelqu’un par son pseudo, ou envoie-lui un lien d’invitation.</p> : <>
        {pals > 7 && <label className="field">Chercher parmi tes {pals} amis<input type="search" value={find} onChange={(e) => setFind(e.target.value)} /></label>}
        {!seen.length && <p className="soft">Aucun ami ne porte ce nom.</p>}
        {GROUPS.map(([state, name]) => { const l = seen.filter((f) => f.state === state); return l.length > 0 && (
          <section key={state} className="pals"><h2>{name} <span className="soft">{l.length}</span></h2>
            <ul className="friends">{l.map((f) => (
              <li key={f.id}>
                <span className={'pal ' + f.state}><Avatar src={faces[f.id]} name={f.pseudo} /></span>
                <span><strong>{f.pseudo}</strong> <img className="flag" src={`/flags/${f.country}.svg`} alt="" /><small className={f.state}>{f.elo} Elo{f.state !== 'received' && f.state !== 'sent' && `, ${STATE[f.state].toLowerCase()}`}</small></span>
                {f.state === 'received' ? <><button className="main" onClick={() => act(friendAdd(f.pseudo), `${f.pseudo} est maintenant ton ami.`)}>Accepter</button><button onClick={() => act(friendRemove(f.id))}>Refuser</button></>
                  : f.state === 'sent' ? <button onClick={() => act(friendRemove(f.id))}>Annuler</button> : <>
                    {f.state === 'online' && <button className="main" onClick={() => ask('challenge', { friend: f.id, ...pace }).then((r) => { played(pace); onGame(r.id!) }, (e) => setNote(e.message))}>Défier</button>}
                    {f.state === 'playing' && live[f.pseudo] && <a className="button" href={`#regarder=${live[f.pseudo]}`}>Regarder</a>}
                    <button className="quiet" aria-label={`Retirer ${f.pseudo}`} title="Retirer" onBlur={() => setSure('')} onClick={() => (sure === f.id ? act(friendRemove(f.id)) : setSure(f.id))}>{sure === f.id ? 'Retirer ?' : '×'}</button>
                  </>}
              </li>
            ))}</ul>
          </section>) })}
      </>}
      {settings}
    </>
  )
}
