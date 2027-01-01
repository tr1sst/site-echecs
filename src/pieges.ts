import { Chess, type Move } from 'chess.js'
import { causeOf, type Cause } from './coach'
import type { Twin } from './double'
import { negate, win, type Line } from './levels'
import { today } from './player'
import { natural } from './rival'
import { load, save } from './settings'

/** Les pièges de ton double : il cherche des positions où ta faute habituelle est tentante. À toi de ne pas la faire. */
export type Trap = { /** Numéro de mon coup, juste après son piège. */ n: number; cause: Cause; /** Les coups qui tombent dedans. */ bad: string[] }
/** Ce qu'on peut provoquer. Les occasions manquées (« missed… ») demandent au contraire qu'il se trompe. */
const LAID: Cause[] = ['fork', 'pin', 'skewer', 'hanging', 'unsafe', 'tactic', 'mate']
export const MOST = 4, NEED = 3, REST = 21
const GAP = 6
type Score = { n: number; ok: number; run: number; done?: number }
export type Traps = Partial<Record<Cause, Score>>
export const scores = () => load<Traps>('pieges', {})

/** Ce qu'il vise, dans l'ordre : ta faute la plus fréquente d'abord, sauf si elle est corrigée depuis moins de trois semaines. L'échiquier vivant montre déjà les cases dangereuses : pas de piège là-dessus. */
export function aims(t: Pick<Twin, 'flaws'>, living: boolean, s = scores(), now = today()): Cause[] {
  return t.flaws.map(([c]) => c).filter((c) => LAID.includes(c) && !(living && c === 'unsafe') && (!s[c]?.done || now - s[c]!.done! >= REST))
}
/** Est-ce le moment d'essayer ? Pas dans l'ouverture, pas deux pièges collés, pas plus de quatre. */
export const ready = (traps: Trap[], n: number) => n >= 8 && traps.length < MOST && n - (traps.at(-1)?.n ?? -99) >= GAP
/** Ses coups qui restent bons : il ne se sacrifie pas pour tendre un piège. */
export function offers(lines: Line[], random = Math.random) {
  const top = lines[0]; if (!top || 'mate' in top.score) return []
  return lines.filter((l) => win(top.score) - win(l.score) <= 0.1).slice(0, 18).map((l) => ({ l, at: random() })).sort((a, b) => a.at - b.at).slice(0, 7).map((x) => x.l.move)
}
/** En dessous, le piège est trop gros ou trop rare pour qu'on puisse y tomber. */
const LURE = 0.045
export type Snare = { move: string; cause: Cause; bad: string[]; lure: number }
/** Après son coup : mes réponses tentantes qui sont des fautes, par sorte de faute, et à quel point elles attirent. */
export function snares(move: Move, lines: Line[], past: Move[]): Snare[] {
  const top = lines[0], after = new Chess(move.after)
  // Une position déjà gagnée ou perdue n'apprend rien. En échec, le choix est trop forcé.
  if (!top || win(top.score) < 0.2 || win(top.score) > 0.9 || after.isCheck() || lines.length < 8) return []
  const all = new Map((after.moves({ verbose: true }) as Move[]).map((m) => [m.lan, m])), seen = [...past, move], out = new Map<Cause, Snare>()
  const pull = lines.flatMap((l) => { const m = all.get(l.move); return m ? [{ l, m, w: Math.exp(natural(m, after, seen, 'none', true)) }] : [] }), sum = pull.reduce((s, x) => s + x.w, 0)
  for (const { l, m, w } of pull.filter(({ l }) => win(top.score) - win(l.score) >= 0.14 && l.pv.length > 1).sort((a, b) => b.w - a.w).slice(0, 12)) {
    const { cause } = causeOf(m, [top], [{ ...l, move: l.pv[1], pv: l.pv.slice(1), score: negate(l.score) }], l), x = out.get(cause) ?? { move: move.lan, cause, bad: [], lure: 0 }
    out.set(cause, { ...x, bad: [...x.bad, l.move], lure: x.lure + w / sum })
  }
  return [...out.values()].filter((x) => x.lure >= LURE)
}
/** Son choix : ta faute habituelle si c'est possible. Une autre de tes fautes seulement s'il attend depuis longtemps. */
export function pickSnare(list: Snare[], aim: Cause[], traps: Trap[], n: number): Snare | undefined {
  const wait = n - (traps.at(-1)?.n ?? 2), can = aim.slice(0, wait >= 12 ? 5 : 1)
  return list.filter((x) => can.includes(x.cause)).sort((a, b) => can.indexOf(a.cause) - can.indexOf(b.cause) || b.lure - a.lure)[0]
}

/** Chaque piège de la partie : évité ou non. `wrong` : ce coup est-il vraiment une erreur, après une analyse plus longue ? */
export const fates = (traps: Trap[], moves: Move[], wrong: (i: number) => boolean) => traps.flatMap((t) => (moves[t.n] ? [{ ...t, fell: t.bad.includes(moves[t.n].lan) && wrong(t.n) }] : []))
/** Trois parties de suite sans tomber dedans : ce défaut est corrigé, il passe au suivant. Il revient vérifier trois semaines plus tard. */
export function settle(cause: Cause, fell: boolean[], now = today()): Score | undefined {
  if (!fell.length) return
  const all = scores(), o = all[cause] ?? { n: 0, ok: 0, run: 0 }, clean = !fell.includes(true), back = o.done !== undefined
  const run = clean ? (back ? 0 : o.run) + 1 : 0, x: Score = { n: o.n + fell.length, ok: o.ok + fell.filter((f) => !f).length, run, ...(run >= NEED || (back && clean) ? { done: now } : {}) }
  save('pieges', { ...all, [cause]: x })
  return x
}
