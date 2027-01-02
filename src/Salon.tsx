import { useEffect, useRef, useState } from 'react'
import { cadence } from './games'
import { AllPowers, GAMES, How, type Kind } from './Jeux'
import { AllStorms } from './Orage'
import { habit, played } from './rythme'
import { ask } from './server'
import { TimePick } from './TimePick'

/** Jouer en ligne à l'un des jeux : choisir son temps, trouver un adversaire ou défier un ami. `quick` : la recherche démarre tout de suite, une fois. */
export function Salon({ kind, quick, onQuick, onGame }: { kind: Kind; quick?: boolean; onQuick: () => void; onGame: (id: string) => void }) {
  const [seeking, setSeeking] = useState(!!quick), [note, setNote] = useState(''), [time, setTime] = useState(habit), G = GAMES[kind], go = useRef(onGame); go.current = onGame
  useEffect(onQuick, []) // eslint-disable-line
  useEffect(() => {
    if (!seeking) return
    let on = true, t = 0
    const from = Date.now()
    played(time)
    const poll = async () => {
      try { const { id } = await ask('seek', { mode: kind, ...time }); if (id) return on ? go.current(id) : undefined; if (on) setNote('') } catch (e) { if (on) setNote((e as Error).message) }
      if (on) t = window.setTimeout(poll, Date.now() - from < 20_000 ? 1200 : 2500)
    }
    void poll()
    return () => { on = false; clearTimeout(t); void ask('unseek').catch(() => {}) }
  }, [seeking]) // eslint-disable-line
  const alone = <a className="button" href={`#${G.page}=double`}>Contre ton double</a>
  if (seeking) return (
    <section className="seeking">
      <p className="pace"><b>{cadence(time.base, time.inc)}</b> {G.name}</p>
      <p role="status">Recherche d’un adversaire…</p>
      {note ? <p role="alert">{note}</p> : <p className="soft">Il faut qu’un autre joueur cherche le même temps au même moment. Sinon, défie un ami ou joue contre ton double.</p>}
      <div className="row"><button onClick={() => setSeeking(false)}>Annuler</button>{alone}</div>
      <How kind={kind} />
    </section>
  )
  return (
    <section>
      <p className="soft">{G.lead} Rien n’est classé, ton Elo ne bouge pas.</p>
      <TimePick value={time} onPick={(p) => setTime(p!)} />
      <button className="main big" onClick={() => setSeeking(true)}>Trouver un adversaire</button>
      <div className="row"><a className="button" href={`#defier=${kind}`} onClick={() => played(time)}>Affronter un ami</a>{alone}</div>
      <details className="rules"><summary>Comment on joue</summary><How kind={kind} /></details>
      {kind === 'pouvoirs' && <AllPowers />}{kind === 'tempete' && <AllStorms />}
    </section>
  )
}
