import { quotas } from './limites'

/** Ce qui suit le joueur d'un appareil à l'autre, et comment réunir deux versions sans rien perdre. */
type Row = { id?: unknown; fen?: string; at?: number }
type Obj = Record<string, number>
const union = <T,>(a: T[], b: T[], key: (x: T) => unknown, max: number) => { const m = new Map(b.map((x) => [key(x), x])); for (const x of a) { m.delete(key(x)); m.set(key(x), x) } return [...m.values()].slice(-max) }
const words = (a: string[], b: string[]) => union(a, b, (x) => x, 4000)
const top = (a: number, b: number) => Math.max(a, b)
const tops = (a: Obj, b: Obj) => { const o = { ...b }; for (const k in a) o[k] = Math.max(a[k], b[k] ?? -Infinity); return o }
const recent = (a: Row[], b: Row[], by: (x: Row) => number) => union(a, b, (x) => x.id, 1e5).sort((x, y) => by(y) - by(x)).slice(0, 200)

type Flame = { day: number; n: number; best: number }
/** Deux séries qui se touchent n'en font qu'une : jouer hier sur le téléphone et aujourd'hui ici, c'est deux jours de suite. */
export function flames(a: Flame, b: Flame): Flame {
  const [x, y] = a.day >= b.day ? [a, b] : [b, a], start = Math.min(x.day - x.n + 1, y.n && y.day >= x.day - x.n ? y.day - y.n + 1 : Infinity), n = x.n ? x.day - start + 1 : 0
  return { day: x.day, n, best: Math.max(a.best, b.best, n) }
}
export type Day = { v?: number; p?: number; m?: number; l?: number; e?: number; c?: Obj }
export type Journal = Record<string, Day>
/** Pour un même jour, on garde le plus grand compte de chaque appareil. */
export function days(a: Journal, b: Journal): Journal {
  const o: Journal = { ...b }
  for (const d in a) { const { c, ...x } = a[d], { c: k, ...y } = b[d] ?? {}; o[d] = { ...tops(x as Obj, y as Obj), ...(a[d].e ? { e: a[d].e } : {}), ...(c || k ? { c: tops(c ?? {}, k ?? {}) } : {}) } }
  return o
}
type Solved = { score: number; streak: number; best: number; solved: string[] }
/* eslint-disable @typescript-eslint/no-explicit-any */
/** Un simple choix : il n'y a rien à réunir, le dernier fait ici l'emporte. */
export const same = (a: any) => a
/** Chaque clé, et sa façon de réunir : `a` vient de cet appareil, `b` du compte. */
export const RULES: Record<string, (a: any, b: any) => any> = {
  comptees: words, double: (a, b) => (a && b ? (a.games >= b.games ? a : b) : a ?? b),
  joueur: (a, b) => (a && b ? (a.games >= b.games ? a : b) : a ?? b), flamme: flames, journal: days,
  problemes: (a: Solved, b: Solved) => ({ ...(a.solved.length >= b.solved.length ? a : b), best: top(a.best, b.best), solved: words(a.solved, b.solved) }),
  progres: (a, b) => ({ ...(a.day >= b.day ? a : b), days: top(a.days, b.days), streak: top(a.streak, b.streak) }),
  leconsfinies: words, vus: words, vusjeux: words, lecons: (a, b) => union(a, b, (x: Row) => x.id, 500), erreurs: (a, b) => union(a, b, (x: Row) => x.fen, 50),
  historique: (a, b) => recent(a, b, (x) => Number(x.id)), favoris: (a, b) => recent(a, b, (x) => x.at ?? 0),
  revisions: (a, b) => { const o = { ...b }; for (const k in a) if (!b[k] || a[k].due >= b[k].due) o[k] = a[k]; return o },
  faiblesses: tops, croisees: tops, jeux: tops, defi: top, jour: top, joue: top, appris: top,
  pieges: (a, b) => { const o = { ...b }; for (const k in a) if (!b[k] || a[k].n >= b[k].n) o[k] = a[k]; return o },
  quota: quotas,
  enquete: (a, b) => { const o = { ...b }; for (const k in a) if (!b[k] || a[k].at >= b[k].at) o[k] = a[k]; return o }, 'enquetes-vues': words,
  trophees: (a: Obj, b: Obj) => { const o = { ...b }; for (const k in a) o[k] = Math.min(a[k], b[k] ?? Infinity); return o },
  seance: (a, b) => (a && b ? (a.day > b.day || (a.day === b.day && a.at >= b.at) ? a : b) : a ?? b),
  reglages: same, filtre: same, couleur: same, cadence: same, rythme: same, recents: same, camp: same, habitude: same, photo: same,
}
export const together = (key: string, a: unknown, b: unknown) => { try { return RULES[key](a, b) } catch { return a ?? b } }
