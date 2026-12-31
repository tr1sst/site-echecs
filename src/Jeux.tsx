import { Chess, type Move, type Square } from 'chess.js'
import { useEffect, useMemo, useRef, useState, type PointerEvent } from 'react'
import { Board } from './Board'
import { Says } from './Reflet'
import { exchange, loose, pass, VALUE } from './facts'
import { better, GAMES, LONG, QUICK, record, type Kind } from './catalogue'
import { Tile } from './Tile'
import { Art } from './Art'
import { fetchAll, mark, seen, unseen, type Puzzle } from './puzzles'
import type { Settings } from './settings'
import { play } from './sound'

const any = <T,>(l: T[]) => l[Math.floor(Math.random() * l.length)]
type Task = { fen: string; ask: string; last?: Move; targets?: Square[]; moves?: string[]; rating?: number; choices?: string[]; good?: number; hide?: boolean }
const EMPTY = '8/8/8/8/8/8/8/8 w - - 0 1', NAMES = { p: 'le pion', n: 'le cavalier', b: 'le fou', r: 'la tour', q: 'la dame', k: 'le roi' }
const sum = (g: Chess, c: string) => g.board().flat().reduce((n, p) => n + (p && p.color === c && p.type !== 'k' ? VALUE[p.type] : 0), 0)

/** L’onglet Jeux. */
export function Jeux() {
  const line = (k: Kind) => { const n = record(k); return <Tile key={k} href={`#jeu=${k}`} art={<Art name={k} />} title={GAMES[k].name} sub={GAMES[k].text} note={n > 0 ? ['pions', 'cavalerie', 'melange', 'sansdame'].includes(k) ? `${n} victoire${n > 1 ? 's' : ''}` : `Record : ${n}` : undefined} /> }
  return (
    <main className="page wide">
      <h1>Jeux</h1>
      <section><h2>Jeux rapides</h2><p className="soft">Une à trois minutes, et on recommence.</p><div className="tiles">{QUICK.map(line)}</div></section>
      <section><h2>Jeux plus longs</h2><p className="soft">Prends ton temps, il n’y a pas de chronomètre.</p><div className="tiles">{LONG.map(line)}</div></section>
    </main>
  )
}

export function Jeu({ s, kind }: { s: Settings; kind: Kind }) {
  const G = GAMES[kind], lives = kind === 'sprint' || kind === 'survie', solve = lives || kind === 'mat', [list, setList] = useState<Puzzle[]>(), [failed, setFailed] = useState(false)
  const [state, setState] = useState<'ready' | 'on' | 'over'>('ready')
  const [left, setLeft] = useState<number>(G.time), [score, setScore] = useState(0), [miss, setMiss] = useState(0), [task, setTask] = useState<Task>(), [flash, setFlash] = useState<{ ok: boolean; q?: Square }>(), [best, setBest] = useState(() => record(kind))
  const end = useRef(0), busy = useRef(false)
  useEffect(() => { if (kind !== 'cases') fetchAll().then(setList, () => setFailed(true)) }, [kind])

  const make = (n: number): Task => {
    if (kind === 'cases') { const q = (any([...'abcdefgh']) + any([...'12345678'])) as Square; return { fen: new Chess().fen(), ask: q, targets: [q] } }
    if (solve) {
      const goal = 700 + n * (kind === 'survie' ? 60 : 45), pool = kind === 'mat' ? list!.filter((x) => x.themes.includes('1') && x.moves.length === 2) : list!
      const near = pool.filter((x) => Math.abs(x.rating! - goal) < (kind === 'mat' ? 250 : 90)), p = any(unseen(near.length ? near : pool, seen('vusjeux'))), g = new Chess(p.fen), last = g.move(p.moves[0])
      mark(p.id, 'vusjeux')
      return { fen: g.fen(), last, ask: `Aux ${g.turn() === 'w' ? 'Blancs' : 'Noirs'} de jouer`, moves: p.moves.slice(1), rating: p.rating }
    }
    for (;;) {
      const p = any(list!), g = new Chess(p.fen); g.move(p.moves[0])
      if (kind === 'echec') {
        if (g.isCheck() || !g.moves().some((m) => /[+#]/.test(m))) continue
        return { fen: g.fen(), ask: `Les ${g.turn() === 'w' ? 'Blancs' : 'Noirs'} donnent échec` }
      }
      if (kind === 'balance') {
        const d = sum(g, 'w') - sum(g, 'b'), good = d > 0 ? 0 : d < 0 ? 2 : 1
        if (good !== Math.floor(Math.random() * 3)) continue
        return { fen: g.fen(), ask: 'Qui a le plus de matériel ?', choices: ['Les Blancs', 'Égalité', 'Les Noirs'], good }
      }
      if (kind === 'memoire') {
        const men = g.board().flat().filter((x) => x !== null), kept = men.filter((x) => x.type === 'k'), rest = men.filter((x) => x.type !== 'k').sort(() => Math.random() - .5)
        const want = rest.find((x) => rest.filter((y) => y.type === x.type && y.color === x.color).length === 1)
        if (!want) continue
        const few = [...kept, want, ...rest.filter((x) => x !== want)].slice(0, Math.min(4 + Math.floor(n / 2), 10)), b = new Chess(EMPTY, { skipValidation: true })
        few.forEach((x) => b.put(x, x.square))
        const word = NAMES[want.type]
        return { fen: b.fen(), ask: `Où était ${word} ${want.color === 'w' ? 'blanc' : 'noir'}${word.startsWith('la') ? (want.color === 'w' ? 'he' : 'e') : ''} ?`, targets: [want.square] }
      }
      if (g.isCheck()) continue
      const side = Math.random() < .5 ? g : pass(g.fen())
      // Les pions en prise comptent aussi, si on touche l'un d'eux.
      const found = side ? loose(side) : []
      if (found.length !== 1) continue
      const foe = side!.turn() === 'w' ? 'b' : 'w', pawns = side!.board().flat().flatMap((x) => (x && x.color === foe && x.type === 'p' && exchange(side!, x.square) > 0 ? [x.square] : []))
      return { fen: g.fen(), ask: `Quelle pièce ${foe === 'w' ? 'blanche' : 'noire'} est en prise ?`, targets: [found[0].square, ...pawns] }
    }
  }
  const start = () => { setScore(0); setMiss(0); setLeft(G.time); setTask(make(0)); setFlash(undefined); busy.current = false; end.current = Date.now() + (G.time || 1e9) * 1000; setState('on') }
  useEffect(() => {
    if (state !== 'on') return
    const t = setInterval(() => { const x = Math.max(0, Math.ceil((end.current - Date.now()) / 1000)); setLeft(x); if (!x) setState('over') }, 200)
    return () => clearInterval(t)
  }, [state])
  useEffect(() => { if (miss >= 3 && lives) setState('over') }, [miss, kind])
  useEffect(() => { if (state === 'over' && score > best) { better(kind, score); setBest(score) } }, [state]) // eslint-disable-line
  const settle = (ok: boolean, q?: Square) => {
    if (s.sound) play(ok ? 'move' : 'capture')
    busy.current = true
    setFlash({ ok, q: ok ? undefined : q })
    if (ok) setScore((n) => n + 1); else setMiss((n) => n + 1)
    setTimeout(() => { busy.current = false; setFlash(undefined); setTask(make(score + +ok)) }, ok ? (kind === 'cases' ? 90 : 250) : 900)
  }
  // Mémoire : la position se cache au bout de trois secondes.
  const [hidden, setHidden] = useState(false)
  useEffect(() => {
    if (kind !== 'memoire' || !task) return
    setHidden(false)
    const t = setTimeout(() => setHidden(true), 3000)
    return () => clearTimeout(t)
  }, [task?.fen, kind]) // eslint-disable-line
  const blank = kind === 'memoire' && hidden && !flash && state === 'on'
  const flipped = (solve || kind === 'echec') && task?.fen.split(' ')[1] === 'b'
  const tap = (e: PointerEvent) => {
    if (!task?.targets || state !== 'on' || busy.current || (kind === 'memoire' && !hidden)) return
    const r = e.currentTarget.getBoundingClientRect(), x = Math.floor(((e.clientX - r.left) / r.width) * 8), y = Math.floor(((e.clientY - r.top) / r.height) * 8), q = ('abcdefgh'[x] + (8 - y)) as Square
    if (kind === 'lynx' && !new Chess(task.fen).get(q)) return
    settle(task.targets.includes(q), task.targets[0])
  }
  const onMove = (m: { from: Square; to: Square; promotion?: string }) => {
    const g = new Chess(task!.fen), done = g.move(m)
    if (kind === 'echec') { if (/[+#]/.test(done.san)) setTask({ ...task!, fen: g.fen(), last: done }); return settle(/[+#]/.test(done.san)) }
    const [want, reply, ...rest] = task!.moves!
    if (done.lan !== want && !done.san.endsWith('#')) return settle(false, want.slice(2, 4) as Square)
    if (!reply || done.san.endsWith('#')) { setTask({ ...task!, fen: g.fen(), last: done, moves: [] }); return settle(true) }
    const last = g.move(reply)
    setTask({ ...task!, fen: g.fen(), last, moves: rest })
  }
  const board = useMemo(() => (kind === 'cases' ? { ...s, coords: false } : s), [s, kind])
  return (
    <main className="play nobar">
      <div className={'arena' + (flash ? (flash.ok ? ' ok' : ' ko') : '')} onPointerDown={tap}>
        <Board fen={blank ? EMPTY : task?.fen ?? new Chess().fen()} last={task?.last} flipped={flipped} s={board} hint={flash?.q} onMove={(solve || kind === 'echec') && state === 'on' && !flash ? onMove : undefined} />
      </div>
      <aside>
        <h1>{G.name}</h1>
        {state === 'on' ? <>
          {G.time > 0 && <p className="clocks"><time className={'on' + (left <= 10 ? ' low' : '')}>{Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}</time></p>}
          <p className="status big-ask">{kind === 'memoire' && !blank && !flash ? 'Retiens bien…' : task?.ask}</p>
          {task?.choices && <div className="row three">{task.choices.map((c, i) => <button key={c} className={flash && i === task.good ? 'main' : ''} onClick={() => { if (!busy.current) settle(i === task.good) }}>{c}</button>)}</div>}
          <p className="tally"><span>Réussis <b>{score}</b></span>{lives ? <span>Erreurs <b>{miss} / 3</b></span> : miss > 0 && <span>Ratés <b>{miss}</b></span>}{task?.rating && <span>Problème <b>{task.rating}</b></span>}</p>
        </> : <>
          <Says mood={state === 'over' ? (score >= best && score > 0 ? 'wow' : 'happy') : 'calm'}><p>{state === 'over' ? `${score} réussi${score > 1 ? 's' : ''}${score >= best && score > 0 ? ' : ton record !' : `. Ton record est ${best}.`}` : G.how}</p></Says>
          {failed ? <p role="alert">Les positions n’ont pas pu être chargées. Recharge la page.</p> : <button className="main big" disabled={kind !== 'cases' && !list} onClick={start}>{state === 'over' ? 'Encore une fois' : 'C’est parti'}</button>}
          {state === 'ready' && best > 0 && <p className="soft">Ton record : {best}</p>}
        </>}
        <a href="#jeux">Tous les jeux</a>
      </aside>
    </main>
  )
}
