import type { Square } from 'chess.js'
import { between } from './facts'

/** Un endroit de l'échiquier nommé dans un texte : où il est écrit, quelles cases il désigne, et sa couleur. */
export type Zone = { at: number; end: number; squares: Square[]; key: string; tone: number; turn: 'w' | 'b' }
const TONES = 4, FILES = 'abcdefgh', RANKS = '12345678', sq = (f: string, r: string | number) => (f + r) as Square
const A = '(?<![\\p{L}\\d])', Z = '(?![\\p{L}\\d])', CASE = '([a-h])([1-8])'
/** Dans l'ordre : un carré « de a5 à d8 », une diagonale « b1-h7 », une colonne, une rangée, une case. Un coup comme « Fc4 » n'est pas une case. */
const SPOTS = new RegExp(`${A}de ${CASE} à ${CASE}${Z}|${A}${CASE}-${CASE}${Z}|${A}colonne ([a-h])${Z}|${A}(dernière|septième|sixième|quatrième) rangée${Z}|${A}${CASE}${Z}`, 'gu')

/** Ces deux rangées se comptent toujours du côté des Blancs. */
const ROWS: Record<string, number> = { sixième: 6, quatrième: 4 }

export function zones(text: string, turn: 'w' | 'b' = 'w'): Zone[] {
  const tones = new Map<string, number>()
  return [...text.matchAll(SPOTS)].map((m) => {
    const [, a, b, c, d, e, f, g, h, file, rank, i, j] = m
    const squares = a ? box(a, b, c, d) : e ? [sq(e, f), ...between(sq(e, f), sq(g, h)), sq(g, h)] : file ? [...RANKS].map((r) => sq(file, r)) : rank && ROWS[rank] ? [...FILES].map((x) => sq(x, ROWS[rank])) : rank ? [...FILES].map((x) => sq(x, (rank === 'dernière') === (turn === 'w') ? (turn === 'w' ? 8 : 2) : turn === 'w' ? 7 : 1)) : [sq(i, j)]
    const key = squares.join(); if (!tones.has(key)) tones.set(key, tones.size % TONES)
    return { at: m.index, end: m.index + m[0].length, squares, key, tone: tones.get(key)!, turn }
  })
}
function box(a: string, b: string, c: string, d: string) {
  const [x, y] = [FILES.indexOf(a), FILES.indexOf(c)].sort((p, q) => p - q), [u, v] = [+b, +d].sort((p, q) => p - q), out: Square[] = []
  for (let f = x; f <= y; f++) for (let r = u; r <= v; r++) out.push(sq(FILES[f], r))
  return out
}
/** La couleur de chaque case. Une case nommée seule passe devant la colonne qui la contient. */
export function paint(list: Zone[]): Map<Square, number> {
  return new Map([...list].sort((a, b) => b.squares.length - a.squares.length).flatMap((z) => z.squares.map((q) => [q, z.tone] as const)))
}
export const phrases = (t: string) => (t.match(/[^]+?(?:[.!?…]+(?=\s+[A-ZÀ-ÝŒ«])|$)/g) ?? [t]).map((x) => x.trim()).filter(Boolean)
/** Seulement ce qui se lit sans déplier « En savoir plus » : la suite donne parfois la réponse. */
export const shown = (t: string, turn: 'w' | 'b', keep = 3) => zones(phrases(t).slice(0, keep + 1).join(' '), turn)
