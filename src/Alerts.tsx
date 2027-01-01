import { useEffect, useState } from 'react'
import { cadence } from './games'
import { locked } from './lock'
import { load, save } from './settings'
import type { CupList } from './Cups'
import { leaveLine, useGate } from './file'
import { ask, call, challenge, friends, readPlus, serverNow, slows, type Challenge, type Friend } from './server'

/** Sur toutes les pages : signale qu'on est là, et affiche les défis et demandes d'amis. */
export default function Alerts({ page }: { page: string }) {
  const [duel, setDuel] = useState<Challenge>()
  const [asks, setAsks] = useState<Friend[]>([])
  const [later, setLater] = useState<string[]>([])
  useEffect(() => { void readPlus().catch(() => {}) }, [])
  // Un tournoi où je suis inscrit et qui commence bientôt : on prévient, où que l'on soit sur le site.
  const [cup, setCup] = useState<{ id: string; name: string }>()
  useEffect(() => {
    let on = true
    const f = () => { if (!document.hidden && !locked()) call<CupList>('cup_list').then((r) => on && setCup(r.next.find((c) => c.joined && Date.parse(c.ends_at) > serverNow() && Date.parse(c.starts_at) - serverNow() < 240_000 && Date.parse(c.starts_at) - serverNow() > -300_000)), () => {}) }
    f()
    const t = setInterval(f, 60_000)
    return () => { on = false; clearInterval(t) }
  }, [])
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
  // Une partie lente où c'est mon tour : une seule fois par coup.
  const [turn, setTurn] = useState<{ key: string; id: string; foe: string }>()
  useEffect(() => {
    let on = true
    const f = () => { if (!document.hidden && !locked()) slows().then((l) => { const g = l.find((x) => x.mine || x.received); if (on) setTurn(g && { key: g.id + g.moves.length, id: g.id, foe: `${g.received ? '?' : ''}${g.foe?.pseudo ?? 'Ton adversaire'}` }) }, () => {}) }
    f()
    const t = setInterval(f, 60_000)
    return () => { on = false; clearInterval(t) }
  }, [])
  const spot = useGate(false)
  if (locked()) return null
  if (duel && !later.includes(duel.id)) {
    const close = () => setLater([...later, duel.id])
    return (
      <div className="alert" role="alert"><p><strong>{duel.pseudo}</strong> te défie {duel.mode === 'tele' ? 'en télépathie, ' : duel.mode === 'pouvoirs' ? 'aux pouvoirs, ' : duel.mode === 'tempete' ? 'à la Tempête, ' : ''}en {cadence(duel.base, duel.inc)}{duel.rated === false && (duel.mode ?? 'classic') === 'classic' && ', en amical'}.</p>
        <div className="row"><a className="button main" href={`#invitation=${duel.id}`} onClick={close}>Accepter</a><button onClick={() => { close(); void ask('decline', { id: duel.id }).catch(() => {}) }}>Refuser</button></div></div>
    )
  }
  if (spot.ready) return (
    <div className="alert" role="alert"><p><strong>Ta place en ligne est libre.</strong> Elle est gardée deux minutes.</p>
      <div className="row"><a className="button main" href="#en-ligne">Y aller</a><button onClick={leaveLine}>Laisser ma place</button></div></div>
  )
  if (cup && !page.startsWith('#tournois') && !later.includes(cup.id)) return (
    <div className="alert" role="status"><p><strong>{cup.name}</strong> commence. Tu viens jouer ?</p>
      <div className="row"><a className="button main" href={`#tournois=${cup.id}`}>Y aller</a><button onClick={() => setLater([...later, cup.id])}>Plus tard</button></div></div>
  )
  if (turn && !page.startsWith('#lentes') && !load<string[]>('vulent', []).includes(turn.key) && !later.includes(turn.key)) {
    const close = () => { save('vulent', [...load<string[]>('vulent', []), turn.key].slice(-30)); setLater([...later, turn.key]) }, asked = turn.foe[0] === '?'
    return (
      <div className="alert" role="status"><p>{asked ? <><strong>{turn.foe.slice(1)}</strong> te propose une partie lente.</> : <>À toi de jouer contre <strong>{turn.foe}</strong>, dans votre partie lente.</>}</p>
        <div className="row"><a className="button main" href={asked ? '#lentes' : `#lentes=${turn.id}`} onClick={close}>{asked ? 'Voir' : 'Jouer'}</a><button onClick={close}>Plus tard</button></div></div>
    )
  }
  const f = asks.find((x) => !later.includes(x.id))
  if (!f || page.startsWith('#amis')) return null
  return (
    <div className="alert" role="status"><p><strong>{f.pseudo}</strong> veut être ton ami.</p>
      <div className="row"><a className="button main" href="#amis">Voir</a><button onClick={() => setLater([...later, f.id])}>Plus tard</button></div></div>
  )
}
