import { competes } from './player'
import { load, save } from './settings'

type Pace = { base: number; inc: number }
const same = (a: Pace, b: Pace) => a.base === b.base && a.inc === b.inc
/** Les derniers temps joués, le plus récent d'abord. Les mêmes dans tous les modes : en ligne, contre ton double, dans les jeux. */
export function recents(): Pace[] {
  const l = load<Pace[] | null>('recents', null); if (l?.length) return l
  // Avant la première partie notée : ce qu'il avait déjà choisi ailleurs.
  const old = [load<Partial<Pace>>('rythme', {}), load<Partial<Pace> | null>('cadence', null) ?? {}].filter((p): p is Pace => !!p.base && p.inc !== undefined).map(({ base, inc }) => ({ base, inc }))
  return old.filter((p, i) => old.findIndex((x) => same(x, p)) === i)
}
/** À noter au moment où une partie commence. */
export const played = (p?: Pace) => { if (p) save('recents', [{ base: p.base, inc: p.inc }, ...recents().filter((x) => !same(x, p))].slice(0, 3)) }
/** Le temps proposé d'office : le dernier joué. */
export const habit = (): Pace => recents()[0] ?? { base: 600, inc: 0 }
/** Compétitive ou non : son dernier choix, sinon son habitude. */
export const rates = () => load<{ rated?: boolean }>('rythme', {}).rated ?? competes()
