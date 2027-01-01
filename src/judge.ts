import { Chess, type Move } from 'chess.js'
import { useEffect, useMemo, useState } from 'react'
import { ended, isError, judge } from './coach'
import { Engine } from './engine'
import type { Line } from './levels'
import { player } from './player'
import { openings, print, type Book } from './names'
import type { Judged } from './progress'
import { replay } from './rules'

/** Analyse rapide d'une partie finie, pour le menu de fin. */
/** Ce que l'écran de fin a déjà calculé : le bilan repart de là au lieu de tout refaire. */
export const done = new Map<string, Line[]>()

export function useJudged(sans: string[], on: boolean) {
  const moves = useMemo(() => (on ? (replay(sans).history({ verbose: true }) as Move[]) : []), [sans, on])
  const [lines, setLines] = useState<Line[][]>([]), [book, setBook] = useState<Book>()
  useEffect(() => {
    if (!moves.length) return
    let stop = false
    if (!done.has(moves[0].lan)) done.clear() // une autre partie
    const fens = [moves[0].before, ...moves.map((m) => m.after)], out: Line[][] = [], e = new Engine(() => { stop = true })
    void openings().then((b) => !stop && setBook(b))
    const next = () => {
      if (stop || out.length === fens.length) return
      const g = new Chess(fens[out.length]), key = moves.slice(0, out.length).map((m) => m.lan).join(' '), push = (l: Line[]) => { if (!stop) { done.set(key, l); out.push(l); setLines([...out]); next() } }
      if (g.isGameOver()) return push(ended(g))
      const known = done.get(key); if (known) return push(known)
      e.ask({ fen: g.fen(), moves: [], go: 'depth 14 movetime 250', options: ['setoption name MultiPV value 2'], done: (_, l) => push(l.map((x) => ({ ...x, pv: x.pv.slice(0, 14) }))) })
    }
    next()
    return () => { stop = true; e.quit() }
  }, [moves])
  return useMemo(() => {
    const out: Judged[] = []
    if (book) moves.forEach((move, i) => {
      const prev = out[i - 1]
      out.push({ move, verdict: lines[i]?.length && lines[i + 1]?.length ? judge(move, lines[i], lines[i + 1], prev?.verdict && { move: prev.move, verdict: prev.verdict }, book.has(print(move.after)), player()?.elo) : undefined })
    })
    return out
  }, [moves, lines, book])
}

/** Le plus beau coup d'un joueur, et son plus gros accroc. Numéros des coups dans la partie. */
export function moments(all: Judged[], me?: 'w' | 'b') {
  const mine = all.flatMap((x, i) => (x.verdict && (!me || x.move.color === me) ? [{ ...x, i, verdict: x.verdict }] : []))
  const shine = (x: (typeof mine)[number]) => ({ brilliant: 100, great: 80, best: 40, excellent: 25, good: 10, book: 1, inaccuracy: 0, missed: 0, mistake: 0, blunder: 0 })[x.verdict.cat]
    + (x.move.san.endsWith('#') ? 70 : x.move.san.endsWith('+') ? 8 : 0) + ({ q: 30, r: 20, b: 12, n: 12, p: 2, k: 0 }[x.move.captured ?? 'k'] ?? 0) * (isError(x.verdict.cat) ? 0 : 1) + x.i / 1000
  const best = [...mine].filter((x) => !isError(x.verdict.cat)).sort((a, b) => shine(b) - shine(a))[0]
  const worst = [...mine].filter((x) => isError(x.verdict.cat)).sort((a, b) => b.verdict.loss - a.verdict.loss)[0]
  return { best, worst }
}
