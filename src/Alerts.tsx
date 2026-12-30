import { useEffect, useState } from 'react'
import { cadence } from './games'
import { locked } from './lock'
import { ask, challenge, friends, type Challenge, type Friend } from './server'

/** Sur toutes les pages : signale qu'on est là, et affiche les défis et demandes d'amis. */
export default function Alerts({ page }: { page: string }) {
  const [duel, setDuel] = useState<Challenge>()
  const [asks, setAsks] = useState<Friend[]>([])
  const [later, setLater] = useState<string[]>([])
  useEffect(() => {
    let on = true, timer = 0
    const loop = async () => {
      try {
        const [f, c] = await Promise.all([friends(), challenge()])
        if (on) { setAsks(f.filter((x) => x.state === 'received')); setDuel(c) }
      } catch { /* hors connexion : on réessaie au prochain tour */ }
      if (on) timer = window.setTimeout(loop, 8000)
    }
    void loop()
    return () => { on = false; clearTimeout(timer) }
  }, [])
  if (locked()) return null
  if (duel && !later.includes(duel.id)) {
    const close = () => setLater([...later, duel.id])
    return (
      <div className="alert" role="alert"><p><strong>{duel.pseudo}</strong> te défie en {cadence(duel.base, duel.inc)}{duel.rated === false && ', en amical'}.</p>
        <div className="row"><a className="button main" href={`#invitation=${duel.id}`} onClick={close}>Accepter</a><button onClick={() => { close(); void ask('decline', { id: duel.id }).catch(() => {}) }}>Refuser</button></div></div>
    )
  }
  const f = asks.find((x) => !later.includes(x.id))
  if (!f || page.startsWith('#amis')) return null
  return (
    <div className="alert" role="status"><p><strong>{f.pseudo}</strong> veut être ton ami.</p>
      <div className="row"><a className="button main" href="#amis">Voir</a><button onClick={() => setLater([...later, f.id])}>Plus tard</button></div></div>
  )
}
