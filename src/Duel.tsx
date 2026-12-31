import { Chess, type Move, type Square } from 'chess.js'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Board, Marks } from './Board'
import { Says } from './Coach'
import { coach } from './coachs'
import { Engine } from './engine'
import { better, GAMES, record, type Kind } from './catalogue'
import { eloOf, level, options } from './levels'
import { player } from './player'
import { answer } from './rival'
import type { Settings } from './settings'
import { play } from './sound'

const back = <a href="#jeux">Tous les jeux</a>
const shuffle = () => {
  const l = [...'rnbqkbnr'].map((x) => [Math.random(), x] as const).sort((a, b) => a[0] - b[0]).map((x) => x[1]).join('')
  return `${l}/pppppppp/8/8/8/8/PPPPPPPP/${l.toUpperCase()} w - - 0 1`
}
const STARTS: Record<string, () => string> = {
  pions: () => '4k3/pppppppp/8/8/8/8/PPPPPPPP/4K3 w - - 0 1',
  cavalerie: () => 'nn2k1nn/1pppppp1/8/8/8/8/1PPPPPP1/NN2K1NN w - - 0 1',
  melange: shuffle,
  sansdame: () => 'rnb1kbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
}

/** Une partie entière contre le coach, avec un départ inhabituel. */
export function Duel({ s, kind }: { s: Settings; kind: Kind }) {
  const [start, setStart] = useState(STARTS[kind]), [sans, setSans] = useState<string[]>([]), [failed, setFailed] = useState(false)
  const g = useMemo(() => { const g = new Chess(start); sans.forEach((m) => g.move(m)); return g }, [sans, start])
  const past = g.history({ verbose: true }) as Move[], last = past.at(-1), turn = g.turn() === 'w', who = coach().name
  const crowned = kind === 'pions' && last?.promotion ? last.color : undefined
  const won = crowned === 'w' || (g.isCheckmate() && !turn), lost = crowned === 'b' || (g.isCheckmate() && turn), over = won || lost || g.isGameOver()
  const engine = useRef<Engine>(undefined)
  useEffect(() => () => { engine.current?.quit(); engine.current = undefined }, [])
  const add = (m: string | { from: Square; to: Square; promotion?: string }) => {
    const x = new Chess(g.fen()).move(m)
    if (s.sound) play(/#/.test(x.san) ? 'end' : /\+/.test(x.san) ? 'check' : x.captured ? 'capture' : 'move')
    setSans([...sans, x.san])
  }
  useEffect(() => {
    if (turn || over) return
    const l = level(eloOf(player()?.elo ?? 500))
    let off = () => {}
    const t = setTimeout(() => {
      off = (engine.current ??= new Engine(() => setFailed(true))).ask({ fen: g.fen(), moves: [], go: l.go, options: options(l), done: (best, lines) => add(answer(l, best, lines, past, coach().taste)) })
    }, 350)
    return () => { clearTimeout(t); off() }
  }, [g]) // eslint-disable-line
  useEffect(() => { if (won) better(kind, record(kind) + 1) }, [won]) // eslint-disable-line
  const n = record(kind)
  return (
    <main className="play nobar">
      <Board fen={g.fen()} last={last} flipped={false} s={s} peek="all" own="w" onMove={turn && !over ? add : undefined} />
      <aside>
        <h1>{GAMES[kind].name}</h1>
        <Says quiet={!over && sans.length > 0} mood={won ? 'wow' : lost ? 'worry' : over ? 'calm' : 'happy'}><p role="status">{won ? 'Gagné ! Belle partie.' : lost ? 'Cette fois, c’est pour moi. On remet ça ?' : over ? 'Match nul. On ne s’est pas lâchés.' : sans.length ? (turn ? `À toi${g.isCheck() ? ' : ton roi est en échec' : ''}.` : `${who} réfléchit.`) : GAMES[kind].how}</p></Says>
        {failed && <p role="alert">Stockfish n’a pas pu démarrer. Recharge la page.</p>}
        <div className="row">
          {(over || sans.length > 1) && <button className={over ? 'main' : ''} onClick={() => { setStart(STARTS[kind]()); setSans([]) }}>{over ? 'Encore une partie' : 'Recommencer'}</button>}
          {!over && turn && sans.length > 1 && <button onClick={() => setSans(sans.slice(0, -2))}>Annuler le coup</button>}
        </div>
        {n > 0 && <p className="soft">{n} victoire{n > 1 && 's'} à ce jeu</p>}
        {back}
      </aside>
    </main>
  )
}

const xy = (i: number) => [i % 8, i >> 3]
const jump = (a: number, b: number) => { const [x, y] = xy(a), [u, v] = xy(b); return Math.abs((x - u) * (y - v)) === 2 }
const clash = (a: number, b: number) => { const [x, y] = xy(a), [u, v] = xy(b); return a !== b && (x === u || y === v || Math.abs(x - u) === Math.abs(y - v)) }
const name = (i: number) => 'abcdefgh'[i % 8] + (8 - (i >> 3))

/** Casse-têtes sur un échiquier vide : le tour du cavalier et les huit dames. */
export function Solo({ s, kind }: { s: Settings; kind: Kind }) {
  const tour = kind === 'tour', [path, setPath] = useState<number[]>([]), at = path.at(-1)
  const can = (i: number) => tour ? !path.includes(i) && (at === undefined || jump(at, i)) : path.includes(i) || path.length < 8
  const bad = tour ? [] : path.filter((a) => path.some((b) => clash(a, b)))
  const left = tour ? [...Array(64).keys()].filter(can).length : 0
  const done = tour ? path.length === 64 : path.length === 8 && !bad.length, stuck = tour && !done && path.length > 0 && !left
  const score = tour ? path.length : path.length - bad.length
  useEffect(() => { better(kind, score) }, [score]) // eslint-disable-line
  const tap = (i: number) => {
    if (!can(i) || done) return
    if (s.sound) play('move')
    setPath(!tour && path.includes(i) ? path.filter((x) => x !== i) : [...path, i])
  }
  return (
    <main className="play nobar">
      <div className={'board solo ' + s.mat}>{[...Array(64).keys()].map((i) => {
        const seen = path.includes(i), on = tour ? i === at : seen
        return <button key={i} aria-label={name(i) + (on ? (tour ? ', cavalier' : ', dame') : seen ? ', visitée' : '')} className={((i % 8) + (i >> 3)) % 2 ? 'dark' : ''} onClick={() => tap(i)}>
          {on ? <img className={bad.includes(i) ? 'bad' : ''} src={`/pieces/${s.pieces}/w${tour ? 'N' : 'Q'}.svg`} alt="" /> : seen ? <i>{path.indexOf(i) + 1}</i> : tour && at !== undefined && can(i) && <b />}
        </button>
      })}<Marks reset={kind} /></div>
      <aside>
        <h1>{GAMES[kind].name}</h1>
        <Says mood={done ? 'wow' : stuck || bad.length ? 'think' : 'calm'}><p role="status">{done ? 'Tu as réussi ! Très peu de joueurs vont jusqu’au bout.' : stuck ? 'Plus aucune case libre à portée. Annule quelques sauts : les coins se visitent tôt.' : bad.length ? 'Les dames marquées en rouge s’attaquent.' : path.length ? (tour ? 'Vise d’abord les cases qui ont le moins de sorties.' : 'Continue, aucune ne s’attaque.') : GAMES[kind].how}</p></Says>
        <p className="tally"><span>{tour ? 'Cases' : 'Dames'} <b>{path.length} / {tour ? 64 : 8}</b></span>{tour && record(kind) > 0 && <span>Record <b>{Math.max(record(kind), score)}</b></span>}</p>
        {path.length > 0 && <div className="row"><button onClick={() => setPath(path.slice(0, -1))}>Annuler</button><button onClick={() => setPath([])}>Recommencer</button></div>}
        {back}
      </aside>
    </main>
  )
}
