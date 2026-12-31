import { useEffect, useRef, useState } from 'react'
import { Avatar } from './Avatar'
import { Name } from './Vie'
import { Flag } from './Seat'
import { ask, call, type Profile } from './server'

type Rank = { pseudo: string; country: string; avatar: string | null; n: number; games: number; plus: boolean | null }
type Ranks = { elo: Rank[]; reads: Rank[]; me: { elo: number; games: number; reads: number } }
const s = (n: number) => (n > 1 ? 's' : '')

export const HOW = ['Pendant que l’adversaire réfléchit, joue à sa place le coup que tu devines.', 'S’il le joue vraiment : tu l’as lu, et tu gagnes 5 secondes.', 'Lui aussi essaie de te lire. Surprends-le.']
export const How = () => <ol className="how">{HOW.map((t) => <li key={t}>{t}</li>)}</ol>

/** La recherche d'un adversaire en télépathie, avec les règles et les deux classements. */
export function Tele({ me, onGame }: { me: Profile; onGame: (id: string) => void }) {
  const [seeking, setSeeking] = useState(false), [note, setNote] = useState(''), [ranks, setRanks] = useState<Ranks>(), [tab, setTab] = useState<'elo' | 'reads'>('elo')
  const go = useRef(onGame); go.current = onGame
  useEffect(() => { call<Ranks>('tele_ranks').then(setRanks, () => {}) }, [])
  useEffect(() => {
    if (!seeking) return
    let on = true, t = 0
    const poll = async () => {
      try { const { id } = await ask('seek', { mode: 'tele' }); if (id) return on ? go.current(id) : undefined; if (on) setNote('') } catch (e) { if (on) setNote((e as Error).message) }
      if (on) t = window.setTimeout(poll, 2500)
    }
    void poll()
    return () => { on = false; clearTimeout(t); void ask('unseek').catch(() => {}) }
  }, [seeking])
  if (seeking) return (
    <section className="seeking">
      <p className="pace"><b>5 min</b> Télépathie</p>
      <p role="status">Recherche d’un adversaire de ton niveau…</p>
      {note ? <p role="alert">{note}</p> : <p className="soft">Il faut qu’un autre joueur cherche en même temps. Sinon, invite un ami ou entraîne-toi contre ton double.</p>}
      <div className="row"><button onClick={() => setSeeking(false)}>Annuler</button><a className="button" href="#telepathie=double">M’entraîner</a></div>
    </section>
  )
  const list = ranks?.[tab], mine = ranks?.me
  return (
    <section>
      <How />
      <p className="soft">5 minutes chacun, une minute gagnée au plus. Un coup forcé ne rapporte rien. Ton Elo habituel ne bouge pas.</p>
      <button className="main big" onClick={() => setSeeking(true)}>Trouver un adversaire</button>
      <div className="row"><button onClick={() => ask('invite', { mode: 'tele', rated: false }).then((r) => onGame(r.id!), (e) => setNote(e.message))}>Inviter un ami</button><a className="button" href="#telepathie=double">M’entraîner contre ton double</a></div>
      {note && <p role="alert">{note}</p>}
      {mine && <p className="tally"><span>Elo Télépathie <b>{mine.elo}</b></span>{mine.games > 0 && <span>Coups lus par partie <b>{(mine.reads / mine.games).toFixed(1).replace('.', ',')}</b></span>}</p>}
      <div className="tabs"><button aria-pressed={tab === 'elo'} onClick={() => setTab('elo')}>Classement</button><button aria-pressed={tab === 'reads'} onClick={() => setTab('reads')}>Meilleurs lecteurs</button></div>
      {list && !list.length && <p className="soft">{tab === 'elo' ? 'Personne n’est encore classé : il faut 3 parties. La première place est à prendre.' : 'Il faut 10 parties pour entrer dans ce classement. Personne n’y est encore.'}</p>}
      {!!list?.length && <ol className="people ranks">{list.map((p, i) => <li key={p.pseudo} className={p.pseudo === me.pseudo ? 'moi' : ''}><b>{i + 1}</b><Avatar src={p.avatar} name={p.pseudo} /><span><Name p={p} plus={!!p.plus} /> <Flag c={p.country} /><small>{p.games} partie{s(p.games)}</small></span><em>{tab === 'elo' ? p.n : `${String(p.n).replace('.', ',')} par partie`}</em></li>)}</ol>}
    </section>
  )
}
