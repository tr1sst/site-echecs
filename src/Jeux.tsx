import { Chess, type Move, type Square } from 'chess.js'
import { useEffect, useMemo, useRef, useState, type PointerEvent } from 'react'
import { Board } from './Board'
import { Says } from './Coach'
import { exchange, loose, pass } from './facts'
import { fetchAll, type Puzzle } from './puzzles'
import { load, save, type Settings } from './settings'
import { play } from './sound'

export const GAMES = {
  sprint: { name: 'Sprint', piece: 'wR', text: '3 minutes, 3 erreurs, des problèmes de plus en plus durs', time: 180, how: 'Résous le plus de problèmes possible. Ils durcissent à chaque réussite. Trois erreurs, et c’est fini.' },
  lynx: { name: 'Œil de lynx', piece: 'bN', text: 'Repère la pièce en prise avant tout le monde', time: 60, how: 'Une pièce du camp indiqué peut être gagnée. Touche-la. C’est le réflexe qui évite le plus de gaffes.' },
  cases: { name: 'Les cases', piece: 'wB', text: '30 secondes pour connaître l’échiquier par cœur', time: 30, how: 'Touche la case demandée, sans les coordonnées pour t’aider.' },
}
type Kind = keyof typeof GAMES
export const record = (k: Kind) => load<Record<string, number>>('jeux', {})[k] ?? 0
const any = <T,>(l: T[]) => l[Math.floor(Math.random() * l.length)]
type Task = { fen: string; ask: string; last?: Move; targets?: Square[]; moves?: string[]; rating?: number }

export function Jeu({ s, kind }: { s: Settings; kind: Kind }) {
  const G = GAMES[kind], [list, setList] = useState<Puzzle[]>(), [failed, setFailed] = useState(false)
  const [state, setState] = useState<'ready' | 'on' | 'over'>('ready')
  const [left, setLeft] = useState(G.time), [score, setScore] = useState(0), [miss, setMiss] = useState(0), [task, setTask] = useState<Task>(), [flash, setFlash] = useState<{ ok: boolean; q?: Square }>(), [best, setBest] = useState(() => record(kind))
  const end = useRef(0), busy = useRef(false)
  useEffect(() => { if (kind !== 'cases') fetchAll().then(setList, () => setFailed(true)) }, [kind])

  const make = (n: number): Task => {
    if (kind === 'cases') { const q = (any([...'abcdefgh']) + any([...'12345678'])) as Square; return { fen: new Chess().fen(), ask: q, targets: [q] } }
    if (kind === 'sprint') {
      const goal = 700 + n * 45, p = any(list!.filter((x) => Math.abs(x.rating! - goal) < 90)) ?? any(list!), g = new Chess(p.fen), last = g.move(p.moves[0])
      return { fen: g.fen(), last, ask: `Aux ${g.turn() === 'w' ? 'Blancs' : 'Noirs'} de jouer`, moves: p.moves.slice(1), rating: p.rating }
    }
    for (;;) {
      const p = any(list!), g = new Chess(p.fen); g.move(p.moves[0])
      if (g.isCheck()) continue
      const side = Math.random() < .5 ? g : pass(g.fen())
      // Les pions en prise comptent aussi, si on touche l'un d'eux.
      const found = side ? loose(side) : []
      if (found.length !== 1) continue
      const foe = side!.turn() === 'w' ? 'b' : 'w', pawns = side!.board().flat().flatMap((x) => (x && x.color === foe && x.type === 'p' && exchange(side!, x.square) > 0 ? [x.square] : []))
      return { fen: g.fen(), ask: `Quelle pièce ${foe === 'w' ? 'blanche' : 'noire'} est en prise ?`, targets: [found[0].square, ...pawns] }
    }
  }
  const start = () => { setScore(0); setMiss(0); setLeft(G.time); setTask(make(0)); setFlash(undefined); busy.current = false; end.current = Date.now() + G.time * 1000; setState('on') }
  useEffect(() => {
    if (state !== 'on') return
    const t = setInterval(() => { const x = Math.max(0, Math.ceil((end.current - Date.now()) / 1000)); setLeft(x); if (!x) setState('over') }, 200)
    return () => clearInterval(t)
  }, [state])
  useEffect(() => { if (miss >= 3 && kind === 'sprint') setState('over') }, [miss, kind])
  useEffect(() => { if (state === 'over' && score > best) { save('jeux', { ...load('jeux', {}), [kind]: score }); setBest(score) } }, [state]) // eslint-disable-line
  const settle = (ok: boolean, q?: Square) => {
    if (s.sound) play(ok ? 'move' : 'capture')
    busy.current = true
    setFlash({ ok, q: ok ? undefined : q })
    if (ok) setScore((n) => n + 1); else setMiss((n) => n + 1)
    setTimeout(() => { busy.current = false; setFlash(undefined); setTask(make(score + +ok)) }, ok ? (kind === 'cases' ? 90 : 250) : 900)
  }
  const flipped = kind === 'sprint' && task?.fen.split(' ')[1] === 'b'
  const tap = (e: PointerEvent) => {
    if (!task?.targets || state !== 'on' || busy.current) return
    const r = e.currentTarget.getBoundingClientRect(), x = Math.floor(((e.clientX - r.left) / r.width) * 8), y = Math.floor(((e.clientY - r.top) / r.height) * 8), q = ('abcdefgh'[x] + (8 - y)) as Square
    if (kind === 'lynx' && !new Chess(task.fen).get(q)) return
    settle(task.targets.includes(q), task.targets[0])
  }
  const onMove = (m: { from: Square; to: Square; promotion?: string }) => {
    const g = new Chess(task!.fen), done = g.move(m), [want, reply, ...rest] = task!.moves!
    if (done.lan !== want && !done.san.endsWith('#')) return settle(false, want.slice(2, 4) as Square)
    if (!reply || done.san.endsWith('#')) { setTask({ ...task!, fen: g.fen(), last: done, moves: [] }); return settle(true) }
    const last = g.move(reply)
    setTask({ ...task!, fen: g.fen(), last, moves: rest })
  }
  const board = useMemo(() => (kind === 'cases' ? { ...s, coords: false } : s), [s, kind])
  return (
    <main className="play nobar">
      <div className={'arena' + (flash ? (flash.ok ? ' ok' : ' ko') : '')} onPointerDown={tap}>
        <Board fen={task?.fen ?? new Chess().fen()} last={task?.last} flipped={flipped} s={board} hint={flash?.q} onMove={kind === 'sprint' && state === 'on' && !flash ? onMove : undefined} />
      </div>
      <aside>
        <h1>{G.name}</h1>
        {state === 'on' ? <>
          <p className="clocks"><time className={'on' + (left <= 10 ? ' low' : '')}>{Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}</time></p>
          <p className="status big-ask">{task?.ask}</p>
          <p className="tally"><span>Réussis <b>{score}</b></span>{kind === 'sprint' ? <span>Erreurs <b>{miss} / 3</b></span> : miss > 0 && <span>Ratés <b>{miss}</b></span>}{task?.rating && <span>Problème <b>{task.rating}</b></span>}</p>
        </> : <>
          <Says mood={state === 'over' ? (score >= best && score > 0 ? 'wow' : 'happy') : 'calm'}><p>{state === 'over' ? `${score} réussi${score > 1 ? 's' : ''}${score >= best && score > 0 ? ' : ton record !' : `. Ton record est ${best}.`}` : G.how}</p></Says>
          {failed ? <p role="alert">Les positions n’ont pas pu être chargées. Recharge la page.</p> : <button className="main big" disabled={kind !== 'cases' && !list} onClick={start}>{state === 'over' ? 'Encore une fois' : 'C’est parti'}</button>}
          {state === 'ready' && best > 0 && <p className="soft">Ton record : {best}</p>}
        </>}
        <a href="#accueil">Retour à l’accueil</a>
      </aside>
    </main>
  )
}
