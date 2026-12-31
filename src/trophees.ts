import type { Entry } from './games'
import type { IconName } from './Icon'
import { done } from './lessons'
import { load, save } from './settings'
import { scoreOf } from './semaine'

/** Tout ce qui sert à décider d'un trophée. */
export type Facts = { games: number; mates: string[]; quick: number; online: number; beaten: number; flame: number; solved: number; row: number; lessons: number; perfect: number; quiz: number }
export type Trophy = { id: string; name: string; how: string; metal: 0 | 1 | 2; mark: IconName | string; at: (f: Facts) => number; goal: number }
const day = () => Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 86400000)
/** Rangés par famille. `at` : où en est le joueur, sur `goal`. */
export const TROPHIES: { name: string; list: Trophy[] }[] = [
  { name: 'En partie', list: [
    { id: 'mat', name: 'Premier mat', how: 'Mets un adversaire échec et mat', metal: 0, mark: 'knight', at: (f) => f.mates.length, goal: 1 },
    { id: 'galop', name: 'Mat au galop', how: 'Donne le mat avec un cavalier', metal: 1, mark: 'knight', at: (f) => +f.mates.some((m) => m[0] === 'N'), goal: 1 },
    { id: 'geant', name: 'Petit géant', how: 'Donne le mat avec un pion', metal: 2, mark: 'flag', at: (f) => +f.mates.some((m) => /^[a-h]/.test(m)), goal: 1 },
    { id: 'eclair', name: 'Éclair', how: 'Donne le mat en 15 coups ou moins', metal: 1, mark: 'skip', at: (f) => +(f.quick <= 15), goal: 1 },
    { id: 'duel', name: 'Premier duel', how: 'Gagne une partie en ligne', metal: 0, mark: 'globe', at: (f) => f.online, goal: 1 },
    { id: 'coach1000', name: 'Élève doué', how: 'Bats ton double ou l’ordinateur à 1000 Elo, sans aide', metal: 0, mark: 'twin', at: (f) => +(f.beaten >= 1000), goal: 1 },
    { id: 'coach1500', name: 'Bras de fer', how: 'Bats ton double ou l’ordinateur à 1500 Elo, sans aide', metal: 1, mark: 'twin', at: (f) => +(f.beaten >= 1500), goal: 1 },
    { id: 'coach2000', name: 'Le maître s’incline', how: 'Bats ton double ou l’ordinateur à 2000 Elo, sans aide', metal: 2, mark: 'twin', at: (f) => +(f.beaten >= 2000), goal: 1 },
    { id: 'parties10', name: 'Lancé', how: 'Finis 10 parties', metal: 0, mark: '10', at: (f) => f.games, goal: 10 },
    { id: 'parties100', name: 'Centurion', how: 'Finis 100 parties', metal: 2, mark: '100', at: (f) => f.games, goal: 100 }] },
  { name: 'Au fil des jours', list: [
    { id: 'flamme3', name: 'Étincelle', how: 'Viens 3 jours de suite', metal: 0, mark: '3', at: (f) => f.flame, goal: 3 },
    { id: 'flamme7', name: 'Belle semaine', how: 'Viens 7 jours de suite', metal: 1, mark: '7', at: (f) => f.flame, goal: 7 },
    { id: 'flamme30', name: 'Feu sacré', how: 'Viens 30 jours de suite', metal: 2, mark: '30', at: (f) => f.flame, goal: 30 },
    { id: 'parfaite', name: 'Journée parfaite', how: 'Le problème du jour, une leçon et une partie le même jour', metal: 1, mark: 'home', at: (f) => f.perfect, goal: 3 }] },
  { name: 'Exercices et leçons', list: [
    { id: 'problemes25', name: 'Bon œil', how: 'Résous 25 problèmes', metal: 0, mark: '25', at: (f) => f.solved, goal: 25 },
    { id: 'problemes100', name: 'Œil de lynx', how: 'Résous 100 problèmes', metal: 1, mark: '100', at: (f) => f.solved, goal: 100 },
    { id: 'problemes500', name: 'Visionnaire', how: 'Résous 500 problèmes', metal: 2, mark: '500', at: (f) => f.solved, goal: 500 },
    { id: 'serie10', name: 'Sans faute', how: 'Résous 10 problèmes d’affilée', metal: 1, mark: 'puzzle', at: (f) => f.row, goal: 10 },
    { id: 'lecons5', name: 'Curieux', how: 'Termine 5 leçons', metal: 0, mark: 'book', at: (f) => f.lessons, goal: 5 },
    { id: 'lecons20', name: 'Savant', how: 'Termine 20 leçons', metal: 2, mark: 'book', at: (f) => f.lessons, goal: 20 },
    { id: 'arbitre', name: 'Arbitre', how: 'Réussis les 12 questions du défi des règles', metal: 1, mark: 'rules', at: (f) => f.quiz, goal: 12 }] },
]
export const ALL = TROPHIES.flatMap((g) => g.list)

export function facts(games: Entry[]): Facts {
  const own = games.filter((g) => g.review.me && scoreOf(g) !== undefined), won = own.filter((g) => scoreOf(g) === 1), mates = won.filter((g) => g.review.sans.at(-1)?.endsWith('#')), online = (g: Entry) => g.kind.startsWith('En ligne'), t = day()
  return {
    games: own.length, mates: mates.map((g) => g.review.sans.at(-1)!), quick: Math.min(Infinity, ...mates.map((g) => Math.ceil(g.review.sans.length / 2))), online: won.filter(online).length,
    // Les parties d'avant ne disent pas s'il y a eu de l'aide : elles ne comptent pas ici.
    beaten: Math.max(0, ...won.filter((g) => !online(g) && g.helped === false).map((g) => g.foe ?? 0)),
    flame: load('flamme', { best: 0 }).best, solved: load('problemes', { solved: [] as string[] }).solved.length, row: load('problemes', { best: 0 }).best, lessons: done().length,
    perfect: ['jour', 'appris', 'joue'].filter((k) => load(k, 0) === t).length, quiz: load('defi', 0),
  }
}
export const won = () => load<Record<string, number>>('trophees', {})
/** Remet les trophées mérités, une seule fois chacun, et prévient l'écran. */
export function award(games: Entry[]) {
  const have = won(), f = facts(games), fresh = ALL.filter((t) => !have[t.id] && t.at(f) >= t.goal)
  if (!fresh.length) return
  save('trophees', { ...have, ...Object.fromEntries(fresh.map((t) => [t.id, day()])) })
  dispatchEvent(new CustomEvent('trophee', { detail: fresh }))
}
