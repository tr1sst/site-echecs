import { Chess, type Move } from 'chess.js'
import { isError, type Verdict } from './coach'
import { moments } from './judge'
import { win, type Line } from './levels'
import { GAPS } from './openings'
import { today } from './player'
import type { Judged } from './progress'
import { load, save } from './settings'

/** L'enquête : après la partie, on cherche soi-même avant de voir la réponse. */
export type Case = { i: number; move: Move; verdict: Verdict; good: boolean }
const gap = (l: Line[]) => (l[1] ? win(l[0].score) - win(l[1].score) : 0)
/** Trois moments au plus, dans l'ordre de la partie. Un bon coup s'y cache parfois : on ne sait donc pas d'avance que c'est une erreur. */
export function cases(all: Judged[], lines: (Line[] | undefined)[], me: 'w' | 'b'): Case[] {
  const fit = all.flatMap(({ move, verdict }, i): Case[] => (verdict && move.color === me && lines[i]?.[0]?.move && lines[i + 1]?.[0]?.move && new Chess(move.before).moves().length > 3 ? [{ i, move, verdict, good: !isError(verdict.cat) }] : []))
  const bad: Case[] = [], shown = moments(all, me).best?.i
  // Deux erreurs collées racontent la même histoire : on n'en garde qu'une.
  for (const c of fit.filter((c) => !c.good && c.verdict.loss >= 0.08).sort((a, b) => b.verdict.loss - a.verdict.loss)) if (bad.length < 3 && bad.every((b) => Math.abs(b.i - c.i) > 3)) bad.push(c)
  if (!bad.length) return []
  // Le bon coup : il fallait le trouver, et l'écran de fin ne l'a pas déjà montré.
  const good = fit.filter((c) => c.good && c.i >= 8 && c.i !== shown && c.verdict.loss <= 0.02 && gap(lines[c.i]!) >= 0.08 && bad.slice(0, 2).every((b) => Math.abs(b.i - c.i) > 1)).sort((a, b) => gap(lines[b.i]!) - gap(lines[a.i]!))[0]
  return [...bad.slice(0, good ? 2 : 3), ...(good ? [good] : [])].sort((a, b) => a.i - b.i)
}

/** Ce coup vaut-il le meilleur ? `undefined` : il faut demander à Stockfish. */
export function known(m: Move, lines: Line[]): boolean | undefined {
  if (m.lan === lines[0].move || m.san.endsWith('#')) return true
  const l = lines.find((x) => x.move === m.lan)
  if (l) return near(lines[0], l.score)
  return new Chess(m.after).isGameOver() ? near(lines[0], { cp: 0 }) : undefined
}
export const near = (top: Line, score: Line['score']) => win(top.score) - win(score) <= 0.05

/** Les positions ratées reviennent dans la séance : trois jours après, puis de plus en plus tard. */
export type Cold = { played: string; best: string; box: number; due: number; at: number }
export type Colds = Record<string, Cold>
const NEVER = 1e6, FIRST = 1
export const colds = () => load<Colds>('enquete', {})
export const reopen = (fen: string, played: string, best: string, now = today()) => save('enquete', Object.fromEntries([...Object.entries(colds()).filter(([k]) => k !== fen), [fen, { played, best, box: FIRST, due: now + GAPS[FIRST], at: now }]].slice(-200)))
export const waiting = (now = today()) => Object.entries(colds()).filter(([, c]) => c.due <= now).sort((a, b) => a[1].due - b[1].due).map(([fen]) => fen)
export function recall(fen: string, clean: boolean, now = today()) {
  const all = colds(), c = all[fen]; if (!c || c.due > now) return
  const box = clean ? c.box + 1 : 0
  save('enquete', { ...all, [fen]: { ...c, box, due: box >= GAPS.length ? NEVER : now + GAPS[box], at: now } })
}
/** Les parties dont l'enquête est faite, ou passée : on ne la repropose pas. */
export const closed = (id: string) => load<string[]>('enquetes-vues', []).includes(id)
export const close = (id: string) => { if (!closed(id)) save('enquetes-vues', [...load<string[]>('enquetes-vues', []), id].slice(-400)) }
