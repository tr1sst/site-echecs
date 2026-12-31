import { useCallback, useEffect, useState } from 'react'
import { Avatar } from './Avatar'
import { Mini } from './Mini'
import { Name } from './Vie'
import { replay } from './rules'
import { ask, friends, serverNow, slows, type Friend, type Slow } from './server'

/** Temps restant d'une partie lente : « 2 j 4 h », « 5 h 12 », « 8 min ». */
export const span = (ms: number) => { const m = Math.max(0, Math.floor(ms / 60_000)), h = Math.floor(m / 60); return h >= 48 ? `${Math.floor(h / 24)} j ${h % 24} h` : h ? `${h} h ${String(m % 60).padStart(2, '0')}` : `${m} min` }

/** Les parties à un coup par jour. */
export function Slows({ onGame }: { onGame: (id: string) => void }) {
  const [list, setList] = useState<Slow[]>(), [note, setNote] = useState(''), [days, setDays] = useState(1), [pals, setPals] = useState<Friend[]>([]), [friend, setFriend] = useState(''), [busy, setBusy] = useState(false)
  const read = useCallback(() => slows().then((l) => { setList(l); setNote('') }, (e) => setNote(e.message)), [])
  useEffect(() => { void read(); const t = setInterval(() => { if (!document.hidden) void read() }, 15_000); return () => clearInterval(t) }, [read])
  useEffect(() => { friends().then((l) => setPals(l.filter((f) => f.state !== 'sent' && f.state !== 'received')), () => {}) }, [])
  const act = (p: Promise<{ id?: string }>, open?: boolean) => { setNote(''); setBusy(true); p.then((r) => (open && r.id ? onGame(r.id) : read()), (e) => setNote(e.message)).finally(() => setBusy(false)) }
  const live = (list ?? []).filter((g) => g.status === 'active').sort((a, b) => +b.mine - +a.mine), got = (list ?? []).filter((g) => g.received), sent = (list ?? []).filter((g) => g.status === 'waiting' && !g.received)
  const row = (g: Slow) => <li key={g.id}><a className="slow" href={`#lentes=${g.id}`} onClick={(e) => { e.preventDefault(); onGame(g.id) }}><Mini fen={replay(g.moves).fen()} flipped={g.me === 'b'} /><span>{g.foe ? <Name p={g.foe} /> : <strong>Compte supprimé</strong>}<small className={g.mine ? 'mine' : ''}>{g.mine ? 'À toi de jouer' : 'À ton adversaire'}</small><small>Encore {span(g.days * 864e5 - (serverNow() - Date.parse(g.last_at)))}</small></span></a></li>
  return (
    <section>
      <p>Un coup de temps en temps, quand tu veux. Si tu as activé les rappels, ton téléphone te prévient quand c’est à toi.</p>
      {note && <p role="alert">{note}</p>}
      {got.length > 0 && <><h2>On te propose</h2><ul className="people">{got.map((g) => <li key={g.id}><Avatar src={g.foe?.avatar} name={g.foe?.pseudo ?? '?'} /><span>{g.foe && <Name p={g.foe} />}<small>{g.days} jour{g.days > 1 && 's'} par coup</small></span><div className="row"><button className="main" disabled={busy} onClick={() => act(ask('join', { id: g.id }), true)}>Accepter</button><button disabled={busy} onClick={() => act(ask('decline', { id: g.id }))}>Refuser</button></div></li>)}</ul></>}
      {!list ? !note && <p className="soft">Chargement…</p> : live.length > 0 ? <><h2>Mes parties</h2><ul className="slows">{live.map(row)}</ul></> : !got.length && <p className="soft">Aucune partie lente en cours.</p>}
      {sent.length > 0 && <><h2>En attente</h2><ul className="people">{sent.map((g) => <li key={g.id}><span><strong>{g.invited ? pals.find((f) => f.id === g.invited)?.pseudo ?? 'Ton ami' : 'Le premier joueur disponible'}</strong><small>{g.days} jour{g.days > 1 && 's'} par coup. La partie apparaîtra ici.</small></span><button disabled={busy} onClick={() => act(ask('cancel', { id: g.id }))}>Annuler</button></li>)}</ul></>}
      <h2>Nouvelle partie lente</h2>
      <div className="row" role="group" aria-label="Temps par coup">{[1, 3].map((d) => <button key={d} aria-pressed={days === d} onClick={() => setDays(d)}>{d} jour{d > 1 && 's'} par coup</button>)}</div>
      <label className="field">Contre<select value={friend} onChange={(e) => setFriend(e.target.value)}><option value="">Un joueur au hasard</option>{pals.map((f) => <option key={f.id} value={f.id}>{f.pseudo}</option>)}</select></label>
      <button className="main big" disabled={busy} onClick={() => act(ask('slow', { days, friend: friend || undefined }))}>{friend ? 'Proposer la partie' : 'Trouver un adversaire'}</button>
      <p className="soft">L’Elo ne bouge pas. L’ordinateur reste interdit : la position de ces parties ne peut pas être analysée ici avant la fin.</p>
    </section>
  )
}
