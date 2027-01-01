import type { Move } from 'chess.js'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Board } from './Board'
import { flagged, useClocks, type Pace } from './Clocks'
import { Engine } from './engine'
import { Icon } from './Icon'
import { level, options } from './levels'
import { mirror, playedToday } from './player'
import { DOUBLE, Face } from './Reflet'
import { answer } from './rival'
import { french, replay, status } from './rules'
import { Seat, useMe } from './Seat'
import type { Settings } from './settings'
import { play } from './sound'
import { Bar } from './Tools'
import { How } from './Jeux'
import { habit, played } from './rythme'
import { TimePick } from './TimePick'

/** L'entraînement à la télépathie : ton double, sans pendule. Il attend ta prédiction, puis joue. Lui aussi essaie de te lire. */
export function TeleSolo({ s }: { s: Settings }) {
  const [sans, setSans] = useState<string[]>([]), [me, setMe] = useState<'w' | 'b'>('w'), [on, setOn] = useState(false), [failed, setFailed] = useState(false)
  const [reads, setReads] = useState<number[]>([]), [guess, setGuess] = useState<{ n: number; from: string; to: string }>(), [flash, setFlash] = useState<{ n: number; mine: boolean }>()
  const [plan, setPlan] = useState<{ n: number; move: string }>(), [quit, setQuit] = useState(false)
  const [time, setTime] = useState<Pace | undefined>(habit), [game, setGame] = useState<{ id: number; time?: Pace }>({ id: 0 }), [late, setLate] = useState<'w' | 'b' | null>()
  const g = useMemo(() => replay(sans), [sans]), moves = useMemo(() => g.history({ verbose: true }) as Move[], [g]), st = status(g), n = sans.length, engine = useRef<Engine>(undefined), self = useMe()
  const over = st.over || quit || late !== undefined, his = on && !over && g.turn() !== me, last = moves.at(-1), forced = g.moves().length === 1
  useEffect(() => () => { engine.current?.quit(); engine.current = undefined }, [])
  // Seule ma pendule tourne : lui attend ma prédiction, son temps ne voudrait rien dire.
  const clock = useClocks(game.id, game.time, n, on && !over && !his && !failed, (c) => { setLate(flagged(g.fen(), c).winner); playedToday() }, 'pendule-tele')
  // Son coup, ou sa prédiction du mien : même réflexion, il ne sait rien de ce que je fais.
  useEffect(() => {
    if (!on || over) return
    const l = level(mirror())
    return (engine.current ??= new Engine(() => setFailed(true))).ask({ moves: moves.map((m) => m.lan), go: l.go, options: options(l), done: (best, lines) => setPlan({ n, move: answer(l, best, lines, moves) }) })
  }, [on, n, over]) // eslint-disable-line
  useEffect(() => { if (flash) { const t = setTimeout(() => setFlash(undefined), 1700); return () => clearTimeout(t) } }, [flash])
  const add = (m: Parameters<typeof g.move>[0], by: 'moi' | 'lui') => {
    const next = replay(sans), done = next.move(m), seen = by === 'lui' ? guess : plan?.n === n ? { n, from: plan.move.slice(0, 2), to: plan.move.slice(2, 4) } : undefined
    const hit = !forced && seen?.n === n && seen.from === done.from && seen.to === done.to
    setSans([...sans, done.san]); setGuess(undefined)
    if (hit && by === 'lui') clock?.gain(me, 5000)
    if (hit) { setReads([...reads, n]); setFlash({ n, mine: by === 'lui' }) }
    if (s.sound) play(status(next).over ? 'end' : next.isCheck() ? 'check' : done.captured ? 'capture' : 'move')
    if (status(next).over) playedToday()
  }
  // Il joue dès que ma prédiction est faite. Un coup forcé part tout seul.
  const [skip, setSkip] = useState(-1), ready = his && plan?.n === n && (guess?.n === n || skip === n || forced)
  useEffect(() => { if (ready) { const t = setTimeout(() => add(plan!.move, 'lui'), 550); return () => clearTimeout(t) } }, [ready]) // eslint-disable-line
  const start = () => { setMe(Math.random() < 0.5 ? 'w' : 'b'); setSans([]); setReads([]); setGuess(undefined); setPlan(undefined); setSkip(-1); setQuit(false); setLate(undefined); setGame({ id: Date.now(), time }); played(time); setOn(true) }
  if (!on) return (
    <main className="page"><h1>Télépathie contre ton double</h1>
      {failed ? <p role="alert">Ton double n’a pas pu démarrer. Recharge la page.</p> : <><p className="soft">Ici, il attend ta prédiction avant de jouer : seule ta pendule tourne. Rien n’est classé.</p><TimePick free value={time} onPick={setTime} /><div className="row"><button className="main big" onClick={start}>C’est parti</button><a className="button" href="#telepathie">Jouer en ligne</a></div></>}
      <How kind="tele" />
    </main>
  )
  const mine = reads.filter((x) => (x % 2 ? 'b' : 'w') !== me).length, theirs = reads.length - mine, foe = me === 'w' ? 'b' : 'w'
  return (
    <main className="play nobar online game seats">
      <Bar title="Télépathie" sub="Entraînement" />
      <div className="table">
        <Seat s={s} side={foe} moves={moves} name={DOUBLE} face={<Face />} sub={n ? `${theirs} lu${theirs > 1 ? 's' : ''}` : undefined} />
        <Board fen={g.fen()} last={last} flipped={me === 'b'} s={s} peek="all" own={over ? undefined : me} hold={forced ? 0 : 2000} arrow={his && guess?.n === n ? { from: guess.from as Move['from'], to: guess.to as Move['to'], bad: false } : undefined}
          onMove={over ? undefined : his ? (forced ? undefined : (m) => setGuess({ n, ...m })) : (m) => add(m, 'moi')} />
        {flash && <div key={flash.n} className={'lecture' + (flash.mine ? '' : ' subi')} role="status"><b>{flash.mine ? 'Lu !' : 'Il t’a lu'}</b></div>}
        <Seat s={s} side={me} time={clock?.(me)} moves={moves} name={self.name} flag={self.flag} sub={n ? `${mine} lu${mine > 1 ? 's' : ''}` : undefined} />
      </div>
      <aside>
        {failed ? <p role="alert">Ton double n’a pas pu démarrer. Recharge la page.</p> : over ? <><p className="status" role="status">{quit ? 'Partie arrêtée.' : late ? 'Ton temps est écoulé.' : late === null ? 'Temps écoulé, mais il n’a plus de quoi mater : partie nulle.' : g.isCheckmate() ? (g.turn() === me ? 'Ton double a gagné.' : 'Tu as gagné !') : 'Partie nulle.'}</p>
            <p>{mine === theirs ? `Vous vous êtes lus autant l’un que l’autre : ${mine} coup${mine > 1 ? 's' : ''} chacun.` : mine > theirs ? `Tu l’as mieux lu : ${mine} coup${mine > 1 ? 's' : ''} contre ${theirs}.` : `Il t’a mieux lu : ${theirs} coup${theirs > 1 ? 's' : ''} contre ${mine}.`}</p>
            <button className="main big" onClick={start}>Recommencer</button></>
          : <><p className="status" role="status">{his ? (forced ? 'Il n’a qu’un coup possible.' : guess?.n === n ? 'Voyons voir…' : 'Que va-t-il jouer ?') : n ? `À toi de jouer${g.isCheck() ? ' : échec au roi' : ''}` : 'À toi. Sois imprévisible.'}</p>
            {his && !forced && guess?.n !== n && <><p>Joue son coup à sa place, sur l’échiquier.</p><div className="row"><button onClick={() => setSkip(n)}>Je ne sais pas</button></div></>}</>}
        {n > 0 && <ol className="moves">{sans.map((m, i) => <li key={i}>{i % 2 === 0 && <span>{i / 2 + 1}.</span>}<button className={reads.includes(i) ? 'devine' : ''} tabIndex={-1} title={reads.includes(i) ? 'Coup deviné' : undefined}>{french(m)}</button></li>)}</ol>}
        <div className="tools">{!over && <button onClick={() => setQuit(true)}><Icon name="flag" />Arrêter</button>}<a className="button" href="#telepathie">Jouer en ligne</a></div>
      </aside>
    </main>
  )
}
