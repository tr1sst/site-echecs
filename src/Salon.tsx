import { useEffect, useRef, useState } from 'react'
import { AllPowers, GAMES, How, type Kind } from './Jeux'
import { ask } from './server'
import { AllStorms } from './Orage'

/** Trouver un adversaire pour l'un des jeux. `quick` : la recherche démarre tout de suite, une fois. */
export function Salon({ kind, quick, onQuick, onGame }: { kind: Kind; quick?: boolean; onQuick: () => void; onGame: (id: string) => void }) {
  const [seeking, setSeeking] = useState(!!quick), [note, setNote] = useState(''), G = GAMES[kind], go = useRef(onGame); go.current = onGame
  useEffect(onQuick, []) // eslint-disable-line
  useEffect(() => {
    if (!seeking) return
    let on = true, t = 0
    const poll = async () => {
      try { const { id } = await ask('seek', { mode: kind }); if (id) return on ? go.current(id) : undefined; if (on) setNote('') } catch (e) { if (on) setNote((e as Error).message) }
      if (on) t = window.setTimeout(poll, 2500)
    }
    void poll()
    return () => { on = false; clearTimeout(t); void ask('unseek').catch(() => {}) }
  }, [seeking]) // eslint-disable-line
  const alone = <a className="button" href={`#${G.page}=double`}>Contre ton double</a>
  if (seeking) return (
    <section className="seeking">
      <p className="pace"><b>{G.pace.replace(' chacun', '').replace('minutes', 'min')}</b> {G.name}</p>
      <p role="status">Recherche d’un adversaire…</p>
      {note ? <p role="alert">{note}</p> : <p className="soft">Il faut qu’un autre joueur cherche en même temps. Sinon, invite un ami ou joue contre ton double.</p>}
      <div className="row"><button onClick={() => setSeeking(false)}>Annuler</button>{alone}</div>
      <How kind={kind} />
    </section>
  )
  return (
    <section>
      <How kind={kind} />
      {kind === 'pouvoirs' && <AllPowers />}{kind === 'tempete' && <AllStorms />}
      <p className="soft">{G.pace}. Rien n’est classé, ton Elo ne bouge pas.</p>
      <button className="main big" onClick={() => setSeeking(true)}>Trouver un adversaire</button>
      <div className="row"><button onClick={() => ask('invite', { mode: kind }).then((r) => onGame(r.id!), (e) => setNote(e.message))}>Inviter un ami</button>{alone}</div>
      {note && <p role="alert">{note}</p>}
    </section>
  )
}
