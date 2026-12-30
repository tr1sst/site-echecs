import type { Move } from 'chess.js'
import { accuracy, isError, type Cat, type Verdict } from './coach'
import { load, save } from './settings'

export type Judged = { move: Move; verdict?: Verdict }
const good = (c: Cat) => !isError(c)

/** Bons coups d'affilée : série en cours, et plus longue de la partie. */
export function streaks(mine: Judged[]) {
  let now = 0, top = 0
  for (const { verdict } of mine) if (verdict) { now = good(verdict.cat) ? now + 1 : 0; top = Math.max(top, now) }
  return { now, top }
}

type Goal = { text: string; done: (mine: Judged[], over: boolean) => boolean }
const known = (mine: Judged[]) => mine.flatMap((x) => (x.verdict ? [x.verdict] : []))
export const GOALS: Goal[] = [
  { text: 'Joue 5 bons coups de suite.', done: (m) => streaks(m).top >= 5 },
  { text: 'Roque avant ton 10e coup.', done: (m) => m.slice(0, 9).some((x) => x.move.san.startsWith('O-O')) },
  { text: 'Trouve 5 fois le meilleur coup dans une partie.', done: (m) => known(m).filter((v) => ['best', 'great', 'brilliant'].includes(v.cat)).length >= 5 },
  { text: 'Joue 12 coups d’affilée sans gaffe.', done: (m) => { let n = 0; return m.some((x) => (n = !x.verdict || x.verdict.cat === 'blunder' ? 0 : n + 1) >= 12) } },
  { text: 'Finis une partie d’au moins 10 coups avec 70 de précision.', done: (m, over) => over && m.length >= 10 && known(m).length === m.length && accuracy(known(m)) >= 70 },
]
const today = () => Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 86400000)
export type Progress = { day: number; days: number; streak: number; accuracy: number }
export const progress = (): Progress => load('progres', { day: 0, days: 0, streak: 0, accuracy: 0 })
export const goal = () => ({ ...GOALS[today() % GOALS.length], achieved: progress().day === today() })

/** Enregistre les progrès et renvoie les nouveautés à fêter. */
export function record(mine: Judged[], over: boolean): string[] {
  const p = progress(), news: string[] = [], v = known(mine)
  if (p.day !== today() && goal().done(mine, over)) { p.day = today(); p.days++; news.push(`Défi du jour réussi ! ${p.days > 1 ? `${p.days} défis à ton actif.` : 'C’est ton premier.'}`) }
  if (over && v.length === mine.length) {
    const top = streaks(mine).top, a = accuracy(v)
    if (top > p.streak) { if (top >= 3) news.push(`Record : ${top} bons coups de suite.`); p.streak = top }
    if (mine.length >= 10 && a > p.accuracy) { news.push(`Record de précision : ${a}.`); p.accuracy = a }
  }
  save('progres', p)
  return news
}
