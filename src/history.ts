import type { Pace } from './Clocks'
import { replay, status } from './rules'
import { load, save } from './settings'

/** Une partie jouée ici, contre l'ordinateur ou à deux. `level` : Elo de l'ordinateur (un numéro de 0 à 6 dans les plus anciennes). */
export type Saved = { id: number; sans: string[]; me?: 'w' | 'b'; level?: number; result: string; helped?: boolean; /** `double`, `ordinateur`, ou l'ancien coach. */ who?: string }
export const past = () => load<Saved[]>('historique', [])
export const keep = (g: Saved) => save('historique', [g, ...past().filter((x) => x.id !== g.id)].sort((a, b) => b.id - a.id).slice(0, 200))

/** La partie laissée en cours sur cet écran, s'il y en a une. */
export function running() {
  const sans = load<string[]>('partie', []), a = load<{ level?: number; bot?: boolean; me: 'w' | 'b'; lost?: 'w' | 'b'; drawn?: boolean } | null>('adversaire', null)
  if (!sans.length || !a || a.lost || a.drawn) return
  try { const g = replay(sans); return status(g).over ? undefined : { fen: g.fen(), me: a.me, vs: a.level !== undefined, bot: !!a.bot, n: Math.ceil(sans.length / 2) } } catch { return }
}
/** Une partie déjà finie ne bloque pas l'écran de jeu. */
export function clearOver() { if (!running()) { save('partie', []); save('adversaire', null) } }
/** Lance tout de suite une partie contre ton double, avec les derniers réglages choisis. */
export function begin(level: number, me: 'w' | 'b', first?: string) {
  save('partie', first ? [first] : []); save('analyses', {})
  save('adversaire', { level, me, flip: false, id: Date.now(), time: load<Pace | null>('cadence', null) ?? undefined, rated: false })
  location.hash = 'jouer'
}
