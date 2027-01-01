import { Chess, type Move, type Square } from 'chess.js'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Board } from './Board'
import { Says } from './Reflet'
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
  melange: shuffle,
}

/** Une partie entière contre ton double, avec un départ inhabituel. */
export function Duel({ s, kind }: { s: Settings; kind: Kind }) {
  const [start, setStart] = useState(STARTS[kind]), [sans, setSans] = useState<string[]>([]), [failed, setFailed] = useState(false)
  const g = useMemo(() => { const g = new Chess(start); sans.forEach((m) => g.move(m)); return g }, [sans, start])
  const past = g.history({ verbose: true }) as Move[], last = past.at(-1), turn = g.turn() === 'w', who = 'Ton double'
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
      off = (engine.current ??= new Engine(() => setFailed(true))).ask({ fen: g.fen(), moves: [], go: l.go, options: options(l), done: (best, lines) => add(answer(l, best, lines, past)) })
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
