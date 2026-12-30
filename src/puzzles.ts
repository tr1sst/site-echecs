import { player } from './player'
import { load, save } from './settings'

/** `start` : nombre de coups joués par l'adversaire avant que le joueur ne cherche. */
export type Puzzle = { id: string; fen: string; moves: string[]; rating?: number; themes: string; start: 0 | 1 }
export type Slip = { fen: string; played: string; best: string }

type Theme = { name: string; text: string; fen: string; moves: string }
/** Définitions, et un exemple jouable pour chaque thème (vérifiés par les tests). */
export const THEMES: Record<string, Theme> = {
  1: { name: 'Mat en 1', text: 'Un seul coup suffit : le roi est attaqué et n’a plus aucune issue.', fen: '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1', moves: 'd1d8' },
  2: { name: 'Mat en 2', text: 'Un premier coup enferme le roi, le second fait mat, quelle que soit la réponse.', fen: '4k3/8/R7/1R6/8/8/8/6K1 w - - 0 1', moves: 'b5b7 e8d8 a6a8' },
  3: { name: 'Mat en 3', text: 'Trois coups pour mater. Commence par les échecs : ils laissent peu de réponses.', fen: '8/8/2k5/6R1/7R/8/8/K7 w - - 0 1', moves: 'h4h6 c6c7 g5g7 c7c8 h6h8' },
  f: { name: 'Fourchette', text: 'Une pièce en attaque deux à la fois. L’adversaire ne peut en sauver qu’une.', fen: 'r3k3/8/8/3N4/8/8/8/4K3 w - - 0 1', moves: 'd5c7 e8d7 c7a8' },
  c: { name: 'Clouage', text: 'Une pièce ne peut pas bouger sans exposer une pièce plus importante derrière elle.', fen: '4k3/8/2n5/8/3P4/8/8/4KB2 w - - 0 1', moves: 'f1b5 e8d7 d4d5 d7d6 d5c6' },
  e: { name: 'Enfilade', text: 'La pièce importante est devant. Elle doit partir, et on prend celle de derrière.', fen: '8/8/8/3k3q/8/8/8/R5K1 w - - 0 1', moves: 'a1a5 d5e4 a5h5' },
  d: { name: 'Attaque à la découverte', text: 'Une pièce se déplace et libère l’attaque d’une autre, placée derrière elle.', fen: '3q2k1/5ppp/8/3B4/8/8/5PPP/3R2K1 w - - 0 1', moves: 'd5f7 g8f7 d1d8' },
  x: { name: 'Échec double', text: 'Deux pièces donnent échec en même temps. Le roi est obligé de bouger.', fen: '4k3/8/8/1q6/4N3/8/8/4R1K1 w - - 0 1', moves: 'e4d6 e8d7 d6b5' },
  v: { name: 'Déviation', text: 'On force une pièce à quitter la case d’où elle défendait quelque chose.', fen: '3qk3/5p2/8/8/8/1B6/8/3QK3 w - - 0 1', moves: 'b3f7 e8f7 d1d8' },
  s: { name: 'Surcharge', text: 'Une pièce doit défendre deux choses à la fois. Quand elle en protège une, l’autre tombe.', fen: '2r3k1/5ppp/8/8/8/2n5/2R2PPP/3R2K1 w - - 0 1', moves: 'c2c3 c8c3 d1d8' },
  r: { name: 'Élimination du défenseur', text: 'On capture la pièce qui en protégeait une autre, puis on prend celle-ci.', fen: '6k1/6pp/5n2/3b2B1/8/8/6PP/3R2K1 w - - 0 1', moves: 'g5f6 g7f6 d1d5' },
}
export const LEVELS = { mine: 'Mon niveau', easy: 'Facile', medium: 'Moyen', hard: 'Difficile' }
export type Filter = { theme: string; level: keyof typeof LEVELS }

export const parse = (l: string): Puzzle => {
  const [id, fen, moves, rating, themes] = l.split('|')
  return { id, fen: fen + ' 0 1', moves: moves.split(' '), rating: +rating, themes, start: 1 }
}
let all: Promise<Puzzle[]> | undefined
export const fetchAll = () => (all ??= fetch('/puzzles.txt').then((r) => { if (!r.ok) throw Error(); return r.text() }).then((t) => t.trim().split('\n').map(parse)).catch((e) => { all = undefined; throw e }))

export const slips = () => load<Slip[]>('erreurs', [])
export type Record_ = { score: number; streak: number; best: number; solved: string[] }
export const results = (): Record_ => load('problemes', { score: Math.max(600, player()?.start ?? 1000), streak: 0, best: 0, solved: [] })

/** Met à jour le score (formule Elo) et la série. Un indice ne fait ni gagner ni perdre. */
export function settle(r: Record_, p: Puzzle, how: 'win' | 'helped' | 'miss'): Record_ {
  const solved = how === 'miss' ? r.solved : [...new Set([...r.solved, p.id])]
  if (how === 'helped' || !p.rating) return { ...r, solved }
  const expected = 1 / (1 + 10 ** ((p.rating - r.score) / 400))
  const streak = how === 'win' ? r.streak + 1 : 0
  return { solved, streak, best: Math.max(r.best, streak), score: Math.max(400, Math.round(r.score + 32 * ((how === 'win' ? 1 : 0) - expected))) }
}

/** Tout ce qui a déjà été montré, du plus ancien au plus récent : on ne le repropose pas en revenant. */
export const seen = (key = 'vus') => load<string[]>(key, [])
export const mark = (id: string, key = 'vus') => save(key, [...seen(key).filter((x) => x !== id), id].slice(-4000))
/** Les jamais vus, ou à défaut ceux vus il y a le plus longtemps. */
export function unseen<T extends { id: string }>(l: T[], saw: string[], n = 15) {
  const at = new Map(saw.map((x, i) => [x, i])), fresh = l.filter((x) => !at.has(x.id))
  return fresh.length ? fresh : [...l].sort((a, b) => at.get(a.id)! - at.get(b.id)!).slice(0, n)
}

export function choose(list: Puzzle[], f: Filter, r: Record_, not?: string, random = Math.random, saw: string[] = []): Puzzle | undefined {
  if (f.theme === 'revanche') {
    const s = slips().map((x) => ({ ...x, id: x.fen })), pool = unseen(s.length > 1 ? s.filter((x) => x.fen !== not) : s, saw, 1), x = pool[Math.floor(random() * pool.length)]
    return x && { id: x.fen, fen: x.fen, moves: [x.best], themes: '', start: 0 }
  }
  const fit = list.filter((p) => (f.theme === 'all' || p.themes.includes(f.theme)) && p.id !== not &&
    (f.level === 'mine' || (f.level === 'easy' ? p.rating! < 1200 : f.level === 'hard' ? p.rating! >= 1700 : p.rating! >= 1200 && p.rating! < 1700)))
  const done = new Set(r.solved), fresh = fit.filter((p) => !done.has(p.id))
  let pool = unseen(fresh.length ? fresh : fit, saw)
  if (f.level === 'mine') pool = [...pool].sort((a, b) => Math.abs(a.rating! - r.score) - Math.abs(b.rating! - r.score)).slice(0, 15)
  return pool[Math.floor(random() * pool.length)]
}
export const forget = (fen: string) => save('erreurs', slips().filter((x) => x.fen !== fen))
