import type { Day, Journal } from './merge'
import { load, save } from './settings'

/** Jour local, en nombre entier. */
export const today = () => Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 86400000)

/** Choix proposés à la première visite. Le classement de départ n'est que provisoire. */
export const STARTS = [
  { elo: 300, name: 'Je n’ai jamais joué', piece: 'P', novice: true },
  { elo: 400, name: 'Je connais juste les règles', piece: 'N', novice: true },
  { elo: 500, name: '500 : je joue de temps en temps', piece: 'B' },
  { elo: 1000, name: '1000 : je joue régulièrement', piece: 'R' },
  { elo: 1500, name: '1500 : je joue en club ou beaucoup en ligne', piece: 'Q' },
  { elo: 2000, name: '2000 : je suis un joueur confirmé', piece: 'K' },
]
/** Classement contre l'ordinateur. `last` : dernière partie comptée. */
export type Player = { start: number; elo: number; games: number; last?: number; delta?: number }
export const player = () => load<Player | null>('joueur', null)
export const enter = (start: number) => save('joueur', { start, elo: start, games: 0 } satisfies Player)

/** Les premières parties pèsent très lourd : on atteint vite son vrai niveau. Même barème que le serveur. */
export const weight = (games: number) => (games < 3 ? 240 : games < 6 ? 160 : games < 10 ? 80 : games < 20 ? 40 : 20)
export function settleGame(p: Player, id: number, foe: number, score: 0 | 0.5 | 1): Player {
  if (p.last === id) return p
  const elo = Math.max(100, Math.round(p.elo + weight(p.games) * (score - 1 / (1 + 10 ** ((foe - p.elo) / 400)))))
  return { ...p, elo, games: p.games + 1, last: id, delta: elo - p.elo }
}

/** Le niveau de ton double : il part du tien, puis suit tes résultats contre lui. */
export const mirror = () => load<Player | null>('double', null)?.elo ?? player()?.elo ?? 500
export function settleMirror(id: number, foe: number, score: 0 | 0.5 | 1) {
  const p = load<Player | null>('double', null) ?? { start: mirror(), elo: mirror(), games: 0 }, next = settleGame(p, id, foe, score)
  if (next === p) return
  save('double', next); note('v', 0)
  return [p.elo, next.elo] as const
}

/** Flamme : un jour de plus à chaque jour de visite, retour à un dès qu'un jour manque. */
export type Flame = { day: number; n: number; best: number }
export const flame = () => load<Flame>('flamme', { day: 0, n: 0, best: 0 })
export function burn(f: Flame, day: number): Flame {
  if (f.day === day) return f
  const n = f.day === day - 1 ? f.n + 1 : 1
  return { day, n, best: Math.max(f.best, n) }
}
export function visit() { const f = flame(), n = burn(f, today()); if (n !== f) save('flamme', n); note('v', 0); return n }

/** Ce qui est fait chaque jour, pour le bilan de la semaine : p problèmes réussis, m ratés, l leçons, c erreurs, e classement. */
export const journal = () => load<Journal>('journal', {})
export function note(k: 'v' | 'p' | 'm' | 'l', by = 1, cause?: string) {
  const j = journal(), d = today(), x: Day = { ...j[d], v: 1 }
  if (by) x[k] = (x[k] ?? 0) + by
  if (cause) x.c = { ...x.c, [cause]: (x.c?.[cause] ?? 0) + 1 }
  if (player()) x.e = mirror()
  save('journal', Object.fromEntries(Object.entries({ ...j, [d]: x }).filter(([k]) => +k > d - 70)))
}

/** Erreurs qui reviennent : le coach s'en souvient d'une partie à l'autre. */
export type Weak = Record<string, number>
export const weak = () => load<Weak>('faiblesses', {})
export function stumble(cause: string) { const w = weak(); w[cause] = (w[cause] ?? 0) + 1; save('faiblesses', w); note('v', 0, cause); return w[cause] }
export const weakest = () => Object.entries(weak()).filter(([k, n]) => k !== 'unclear' && n > 1).sort((a, b) => b[1] - a[1])[0]?.[0]

/** Problème du jour : le même pour tout le monde, choisi par la date. */
export const daily = <T extends { rating?: number }>(list: T[], day = today()) => {
  const fit = list.filter((p) => p.rating! >= 900 && p.rating! <= 1500)
  return fit[(Math.imul(day, 2654435761) >>> 0) % fit.length]
}
/** Les trois étapes du jour : une partie, une leçon, le problème du jour. */
export const playedToday = () => save('joue', today())
export const learnedToday = () => { save('appris', today()); note('l') }
export const daySteps = () => ({ game: load('joue', 0) === today(), lesson: load('appris', 0) === today(), puzzle: solvedToday() })
export const solvedToday = () => load('jour', 0) === today()
export const solveToday = () => save('jour', today())

/** Un nom différent chaque jour, pendant plus de trois ans. Il ne donne aucun indice sur la solution. */
const FIRST = ['Le secret', 'La promesse', 'L’énigme', 'Le murmure', 'Le rendez-vous', 'La lettre', 'Le vertige', 'La ruse', 'Le serment', 'L’éclipse', 'Le mirage', 'La dernière danse', 'Le réveil', 'La traversée', 'L’orage', 'Le silence', 'La parade', 'Le duel', 'L’étincelle', 'La tempête', 'Le coup de théâtre', 'La nuit blanche', 'Le grand saut', 'L’embuscade', 'La clé', 'Le labyrinthe', 'L’héritage', 'La revanche', 'Le passage', 'La flamme', 'L’audace', 'Le pari']
const THEN = ['du vieux château', 'de Samarcande', 'du café de la Régence', 'des quatre vents', 'de minuit', 'du jardin d’hiver', 'de Saint-Pétersbourg', 'du dernier train', 'des neiges', 'du phare', 'de Venise', 'du bout du monde', 'des deux royaumes', 'du vieux maître', 'de la salle des miroirs', 'du port de Riga', 'des étoiles', 'du sablier', 'de Grenade', 'du marchand', 'de la forêt noire', 'du premier matin', 'des sept collines', 'de l’horloger', 'du théâtre vide', 'de Reykjavik', 'du pont de pierre', 'des bibliothécaires', 'de La Havane', 'du voyageur', 'de la mer Baltique', 'des ombres', 'du grand hôtel', 'de Bagdad', 'du cartographe', 'de l’île perdue', 'des lanternes']
export const dailyName = (day = today()) => `${FIRST[(day * 5) % FIRST.length]} ${THEN[(day * 11) % THEN.length]}`

/** L'habitude du joueur, en compétitif ou non : ses derniers choix comptent. */
export const competes = () => load('habitude', 0) > 0
export const lean = (rated: boolean) => save('habitude', Math.max(-2, Math.min(2, load('habitude', 0) + (rated ? 1 : -1))))
