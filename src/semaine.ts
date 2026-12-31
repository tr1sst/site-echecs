import type { Entry } from './games'
import type { Day, Journal } from './merge'
import { replay } from './rules'

/** Lundi de la semaine d'un jour donné. Le jour 0, le 1er janvier 1970, était un jeudi. */
export const monday = (day: number) => day - ((day + 3) % 7)
/** Résultat pour toi : 1, ½, 0, ou rien si la partie n'a pas été finie ou n'était pas la tienne. */
export function scoreOf({ review: r }: Entry): 1 | 0.5 | 0 | undefined {
  if (!r.me || /arrêtée|annulée/.test(r.result)) return
  if (/as gagné/.test(r.result)) return 1
  if (/as perdu|as abandonné/.test(r.result)) return 0
  const won = /Les (Blancs|Noirs) (?:ont gagné|gagnent)/.exec(r.result)
  if (won) return (won[1] === 'Blancs') === (r.me === 'w') ? 1 : 0
  const g = replay(r.sans)
  return g.isCheckmate() ? (g.turn() === r.me ? 0 : 1) : 0.5
}
export type Week = { games: number; won: number; drawn: number; lost: number; solved: number; tried: number; lessons: number; active: boolean[]; elo?: [number, number]; worst?: string }
const local = (at: number) => Math.floor((at - new Date(at).getTimezoneOffset() * 60000) / 86400000)
export function week(j: Journal, games: Entry[], from: number): Week {
  const list = Array.from({ length: 7 }, (_, i) => j[from + i] as Day | undefined), sum = (k: 'p' | 'm' | 'l') => list.reduce((n, x) => n + (x?.[k] ?? 0), 0)
  const mine = games.filter((g) => g.at > 0 && local(g.at) >= from && local(g.at) < from + 7).map((g) => ({ d: local(g.at) - from, s: scoreOf(g) })).filter((x) => x.s !== undefined), count = (s: number) => mine.filter((x) => x.s === s).length
  const causes: Record<string, number> = {}
  for (const x of list) for (const [c, n] of Object.entries(x?.c ?? {})) if (c !== 'unclear') causes[c] = (causes[c] ?? 0) + n
  const elos = list.flatMap((x) => (x?.e ? [x.e] : [])), before = Object.keys(j).map(Number).filter((d) => d < from && j[d].e).sort((a, b) => b - a)[0]
  const solved = sum('p')
  return {
    games: mine.length, won: count(1), drawn: count(0.5), lost: count(0), solved, tried: solved + sum('m'), lessons: sum('l'),
    active: list.map((x, i) => !!x?.v || mine.some((g) => g.d === i)), elo: elos.length ? [before ? j[before].e! : elos[0], elos.at(-1)!] : undefined,
    worst: Object.entries(causes).sort((a, b) => b[1] - a[1])[0]?.[0],
  }
}
const s = (n: number) => (n > 1 ? 's' : '')
/** Un seul constat positif, et vrai : le plus fort que les chiffres permettent. */
export function best(w: Week, last: Week): string | undefined {
  const up = w.elo && w.elo[1] - w.elo[0]
  return up && up >= 15 ? `Ton double a gagné ${up} points, parce que toi aussi.`
    : w.solved >= 5 && w.solved / w.tried >= 0.7 ? `Tu as l’œil : ${w.solved} problèmes réussis sur ${w.tried}.`
    : w.games > 1 && w.won > w.lost ? `Tu as gagné plus de parties que tu n’en as perdu.`
    : w.active.filter(Boolean).length >= 5 ? `Tu es venu ${w.active.filter(Boolean).length} jours : la régularité, c’est ce qui fait le plus progresser.`
    : last.solved && w.solved > last.solved ? `Tu as réussi ${w.solved - last.solved} problème${s(w.solved - last.solved)} de plus que la semaine d’avant.`
    : w.lessons ? `Tu as pris le temps d’apprendre : ${w.lessons} leçon${s(w.lessons)} ou révision${s(w.lessons)}.`
    : w.won ? `Tu as gagné ${w.won} partie${s(w.won)}.`
    : w.solved ? `Tu as réussi ${w.solved} problème${s(w.solved)}.` : undefined
}
