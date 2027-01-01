import { Chess, type Move } from 'chess.js'
import { causeOf, MECH, type Cause } from './coach'
import { past } from './history'
import { negate, win, type Line } from './levels'
import type { Journal } from './merge'
import { print } from './names'
import { journal, mirror, today } from './player'
import { replay } from './rules'
import { load } from './settings'

/** Ton double : un adversaire fabriqué avec tes parties. Il a ton niveau, joue tes ouvertures et refait tes fautes. */
export type Lines = { sans: string[]; me: 'w' | 'b'; day: number; id?: string; /** Ses fautes ont été relevées. */ seen?: boolean }
/** Nombre de parties à partir duquel il te ressemble vraiment. */
export const ENOUGH = 20
const AGO = 28, HALF = 14
const dayOf = (t: number) => Math.floor((t - new Date(t).getTimezoneOffset() * 60000) / 86400000)

/** Mes parties, de la plus récente à la plus ancienne : celles jouées ici, et le début de celles en ligne. */
export const mine = (): Lines[] => [...past().flatMap((p) => (p.me && p.sans.length > 3 ? [{ sans: p.sans, me: p.me, day: dayOf(p.id), seen: true }] : [])), ...load<Lines[]>('meslignes', []).map((x) => ({ ...x, seen: load<string[]>('comptees', []).includes(x.id!) }))].sort((a, b) => b.day - a.day)

/** Ce qu'il fait de travers quand on ne te connaît pas encore : les fautes les plus courantes. */
const COMMON: [Cause, number][] = [['hanging', 3], ['fork', 2], ['missedTake', 2], ['unsafe', 2], ['missedTactic', 1], ['tactic', 1]]
const usual = (elo: number) => (elo < 600 ? 6 : elo < 1000 ? 4 : elo < 1500 ? 2.5 : elo < 2000 ? 1.5 : 0.8)

/** Fautes par partie, de chaque sorte. Les plus récentes pèsent plus : une faute corrigée s'efface toute seule. */
export function habits(j: Journal, games: number[], now: number): Partial<Record<Cause, number>> {
  const fade = (d: number) => (d > now ? 0 : 0.5 ** ((now - d) / HALF)), n = 2 + games.reduce((s, d) => s + fade(d), 0), out: Partial<Record<Cause, number>> = {}
  for (const d in j) for (const c in j[d].c) if (c !== 'unclear' && c in MECH && fade(+d)) out[c as Cause] = (out[c as Cause] ?? 0) + (j[d].c![c] * fade(+d)) / n
  return out
}

export type Twin = { elo: number; games: Lines[]; known: number; rate: number; flaws: [Cause, number][]; top?: Cause }
/** Quel toi : il y a un mois, aujourd'hui, ou en mieux (200 Elo de plus, moitié moins de fautes et plus ton point faible). */
export type When = 'mois' | 'demain'
export function twin(when?: When): Twin {
  const month = when === 'mois', better = when === 'demain'
  const j = journal(), now = today() - (month ? AGO : 0), all = mine(), then = all.filter((g) => g.day <= now), games = then.length ? then : all
  const back = Object.keys(j).map(Number).filter((d) => d <= now && j[d].e).sort((a, b) => b - a)[0]
  const elo = ((month && j[back]?.e) || mirror()) + (better ? 200 : 0), h = habits(j, then.filter((g) => g.seen).map((g) => g.day), now), sum = Object.values(h).reduce((a, b) => a + b, 0)
  const k = sum ? Math.min(1, then.length / ENOUGH) : 0, base = COMMON.reduce((s, [, n]) => s + n, 0), w = new Map<Cause, number>()
  for (const [c, n] of COMMON) w.set(c, (n / base) * (1 - k))
  for (const c in h) w.set(c as Cause, (w.get(c as Cause) ?? 0) + (h[c as Cause]! / sum) * k)
  const own = Object.entries(h).sort((a, b) => b[1] - a[1])[0]
  return { elo, games, known: then.length, rate: (sum * k + usual(elo) * (1 - k)) * (better ? 0.5 : 1), flaws: [...w].filter(([c, n]) => n > 0 && !(better && c === own?.[0])).sort((a, b) => b[1] - a[1]), top: own && own[1] >= 0.25 ? (own[0] as Cause) : undefined }
}
/** « Toi d'il y a un mois » n'existe que si le site te suivait déjà. Sinon : le jour où il arrivera. */
export function monthAgo(): { ready: boolean; from: number } {
  const first = Math.min(today(), ...Object.entries(journal()).filter(([, d]) => d.e).map(([d]) => +d))
  return { ready: first <= today() - AGO, from: first + AGO }
}

/** Son coup d'ouverture : un des tiens dans la même position, les plus récents d'abord. */
export function opening(t: Pick<Twin, 'games'>, sans: string[], random = Math.random) {
  if (sans.length >= 16) return
  const side = sans.length % 2 ? 'b' : 'w', here = print(replay(sans).fen()), w = new Map<string, number>()
  let k = 1
  for (const g of t.games) {
    if (g.me !== side) continue
    const at = new Chess()
    for (let i = 0; i < Math.min(16, g.sans.length); i++) {
      if (at.turn() === side && print(at.fen()) === here) { w.set(g.sans[i], (w.get(g.sans[i]) ?? 0) + k); break }
      try { at.move(g.sans[i]) } catch { break }
    }
    k *= 0.93
  }
  let r = random() * [...w.values()].reduce((a, b) => a + b, 0)
  return [...w].find(([, n]) => (r -= n) < 0)?.[0]
}

/** À ce coup, va-t-il se tromper ? Environ autant de fois par partie que toi. */
export const slips = (t: Pick<Twin, 'rate'>, n: number, random = Math.random) => n >= 6 && random() < Math.min(0.3, t.rate / 30)
/** Une faute qui te ressemble, parmi tous les coups possibles. Rien si la position ne s'y prête pas. */
export function flawed(fen: string, lines: Line[], flaws: [Cause, number][], random = Math.random): string | undefined {
  const top = lines[0]; if (!top) return
  const g = new Chess(fen), all = new Map((g.moves({ verbose: true }) as Move[]).map((m) => [m.lan, m])), kinds = new Map<Cause, [string, number][]>()
  // Une douzaine de coups tirés au hasard suffit : tout examiner figerait l'écran.
  const bad = lines.map((l) => ({ l, m: all.get(l.move), loss: win(top.score) - win(l.score), at: random() })).filter((x) => x.m && x.loss >= 0.08 && x.loss <= 0.6 && x.l.pv.length > 1).sort((a, b) => a.at - b.at).slice(0, 12)
  for (const { l, m, loss } of bad) {
    const { cause } = causeOf(m!, [top], [{ ...l, move: l.pv[1], pv: l.pv.slice(1), score: negate(l.score) }], l)
    kinds.set(cause, [...(kinds.get(cause) ?? []), [l.move, Math.exp(-loss * 4)]])
  }
  const pick = <T,>(list: [T, number][]) => { let r = random() * list.reduce((s, [, n]) => s + n, 0); return list.find(([, n]) => (r -= n) < 0)?.[0] }
  const cause = pick(flaws.filter(([c]) => kinds.has(c)))
  return cause && pick(kinds.get(cause)!)
}

/** Ce que cette partie change chez lui. `causes` : mes fautes de la partie. */
export function lesson(causes: Cause[], plies: number, t = twin()): string {
  const real: Cause[] = causes.filter((c) => c !== 'unclear'), often = real.sort((a, b) => real.filter((x) => x === b).length - real.filter((x) => x === a).length)[0]
  if (t.top && plies >= 30 && !real.includes(t.top)) return `${cap(MECH[t.top].weak)} : ta faute habituelle n’est pas revenue. Ton double y fait maintenant plus attention.`
  if (often) return `Il a noté ${MECH[often].weak}. ${LAID.includes(often) ? 'Il essaiera de t’y reprendre : à toi de le voir venir.' : 'Il laissera passer les mêmes occasions : à toi de ne plus le faire.'}`
  return 'Il a retenu tes coups. Il jouera tes ouvertures encore plus comme toi.'
}
const LAID: Cause[] = ['fork', 'pin', 'skewer', 'hanging', 'unsafe', 'tactic', 'mate']
const cap = (t: string) => t[0].toUpperCase() + t.slice(1)
