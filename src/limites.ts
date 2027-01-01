import { today } from './player'
import { load, save } from './settings'

/** Les limites du compte gratuit. Éteintes tant qu'InCheck Plus n'est pas en vente : VITE_PLUS=1 les allume. */
export const ON = import.meta.env?.VITE_PLUS === '1'
export const LIMITS = { explication: { n: 3, days: 1 }, probleme: { n: 5, days: 1 }, enquete: { n: 1, days: 1 }, double: { n: 1, days: 7 } }
export type Kind = keyof typeof LIMITS
export type Quota = Partial<Record<Kind, { at: number; ids: string[] }>>

/** Le jour, ou la semaine qui commence le lundi. */
export const period = (k: Kind, day = today()) => (LIMITS[k].days === 7 ? Math.floor((day + 3) / 7) : day)
const ids = (k: Kind) => { const q = load<Quota>('quota', {})[k]; return q?.at === period(k) ? q.ids : [] }
const free = (on: boolean) => !on || load('plus', 0) > Date.now()
export const left = (k: Kind, on = ON) => (free(on) ? Infinity : Math.max(0, LIMITS[k].n - ids(k).length))
/** Ce qui a déjà été ouvert le reste : revoir la même partie ne compte pas deux fois. */
export const may = (k: Kind, id: string, on = ON) => free(on) || ids(k).includes(id) || left(k, on) > 0
export const spend = (k: Kind, id: string, on = ON) => { if (!free(on) && !ids(k).includes(id)) save('quota', { ...load<Quota>('quota', {}), [k]: { at: period(k), ids: [...ids(k), id] } }) }
/** Deux appareils, un seul compte : ce qui a servi sur l'un compte aussi sur l'autre. */
export const quotas = (a: Quota, b: Quota): Quota => {
  const o: Quota = { ...b }
  for (const k of Object.keys(a) as Kind[]) { const x = a[k]!, y = b[k]; o[k] = !y || x.at > y.at ? x : x.at < y.at ? y : { at: x.at, ids: [...new Set([...y.ids, ...x.ids])] } }
  return o
}
