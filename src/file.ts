import { useEffect, useState } from 'react'
import { call } from './server'

/** La file d'attente du jeu en ligne. Le serveur donne les places ; ici, on garde la sienne. */
type Spot = { in: boolean; place?: number; /** Une place s'est libérée pendant que le joueur était ailleurs sur le site. */ ready?: boolean }
let spot: Spot = { in: true }, here = 0, timer = 0, until = 0, busy = false
const ears = new Set<(s: Spot) => void>()
const tell = (s: Spot) => { spot = s; for (const f of ears) f(s) }
async function turn() {
  clearTimeout(timer)
  if (busy) return
  busy = true
  try {
    const r = await call<Spot>('gate_enter'), came = r.in && !spot.in && !here
    if (came) until = Date.now() + 120_000
    tell({ ...r, ready: r.in && (came || (!!spot.ready && !here)) })
  } catch { /* sans réponse, on garde la dernière connue */ }
  busy = false
  // Ailleurs sur le site, on n'interroge le serveur que si l'on attend, ou deux minutes après avoir eu sa place.
  if (here || !spot.in || Date.now() < until) timer = window.setTimeout(turn, spot.in ? 30_000 : (spot.place ?? 0) > 20 ? 10_000 : 5_000)
  else if (spot.ready) tell({ in: true })
}
export const leaveLine = () => { clearTimeout(timer); until = 0; tell({ in: true }); void call('gate_leave').catch(() => {}) }
/** `on` : le joueur est sur une page de jeu en ligne. */
export function useGate(on: boolean) {
  const [s, set] = useState(spot)
  useEffect(() => { ears.add(set); set(spot); return () => { ears.delete(set) } }, [])
  useEffect(() => { if (!on) return; here++; if (spot.ready) tell({ in: true }); void turn(); return () => { here-- } }, [on])
  return s
}
