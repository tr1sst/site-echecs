import { Chess } from 'chess.js'
import { useEffect, useRef, useState } from 'react'
import { weather, type Ask } from './adversaire'
import { flagged, useClocks, type Pace } from './Clocks'
import { Engine } from './engine'
import { How } from './Jeux'
import { mirror, playedToday } from './player'
import { DOUBLE, Face } from './Reflet'
import { Seat, useMe } from './Seat'
import { load, save, type Settings } from './settings'
import { AllStorms, StormArena } from './Orage'
import { act, calm, type Play, type Storm } from './tempete'
import { habit, played } from './rythme'
import { TimePick } from './TimePick'
import { Bar, Tools } from './Tools'

type Game = { state: Storm; me: 'w' | 'b'; quit?: boolean; id?: number; time?: Pace }
const WHY: Record<string, string> = { stalemate: 'il ne reste aucun coup possible', repetition: 'même position trois fois', fifty: '50 coups sans prise', material: 'plus assez de pièces pour mater', 'time-draw': 'temps écoulé, mais plus assez de pièces pour mater' }

/** La Tempête contre ton double. La partie se garde sur cet appareil : on peut la reprendre. */
export function TempeteSolo({ s }: { s: Settings }) {
  const [game, setGame] = useState<Game | null>(() => { const g = load<Game | null>('tempete', null); return g && !g.state.over && !g.quit ? g : null }), [failed, setFailed] = useState(false), [flip, setFlip] = useState(false)
  const engine = useRef<Engine>(undefined), self = useMe()
  useEffect(() => () => { engine.current?.quit(); engine.current = undefined }, [])
  useEffect(() => { if (game) save('tempete', game) }, [game])
  const state = game?.state, me = game?.me ?? 'w', bot = me === 'w' ? 'b' : 'w', over = !!state?.over || !!game?.quit
  useEffect(() => { if (state?.over) playedToday() }, [state?.over])
  const go = (a: Play, by: 'w' | 'b') => setGame((g) => { if (!g) return g; try { return { ...g, state: act(g.state, by, a) } } catch { return g } })
  useEffect(() => {
    if (!state || over || state.fen.split(' ')[1] !== bot) return
    let on = true, stop = () => {}, t = 0
    const think: Ask = (fen, line, options) => new Promise((ok) => { if (on) stop = (engine.current ??= new Engine(() => setFailed(true))).ask({ fen, moves: [], go: line, options, done: (_, lines) => on && ok(lines) }) })
    const from = Date.now(), least = state.log.at(-1)?.storm ? 2600 : 900
    // S'il se trompe de chemin, il joue un coup permis : la partie ne reste jamais bloquée.
    void weather(state, mirror(), think).catch((): Play => { const m = new Chess(state.fen).moves({ verbose: true })[0]; return { t: 'move', from: m.from, to: m.to, promotion: m.promotion } })
      .then((a) => { if (on) t = window.setTimeout(() => go(a, bot), Math.max(0, least - (Date.now() - from))) })
    return () => { on = false; clearTimeout(t); stop() }
  }, [state, over]) // eslint-disable-line
  const [time, setTime] = useState<Pace | undefined>(habit)
  const clock = useClocks(game?.id ?? 0, game?.time, state?.n ?? 0, !!state && !over && !failed, (lost) => setGame((g) => g && { ...g, state: { ...g.state, over: flagged(g.state.fen, lost) } }), 'pendule-tempete')
  const start = () => { setFlip(false); played(time); setGame({ id: Date.now(), time, state: calm(Math.floor(Math.random() * 2 ** 31)), me: Math.random() < 0.5 ? 'w' : 'b' }) }
  if (!game || !state) return (
    <main className="page"><h1>Tempête contre ton double</h1>
      <p className="soft">Rien n’est classé.</p>
      <TimePick free value={time} onPick={setTime} />
      <div className="row"><button className="main big" onClick={start}>C’est parti</button><a className="button" href="#tempete">Jouer en ligne</a></div>
      <How kind="tempete" /><AllStorms />
    </main>
  )
  const flipped = (me === 'b') !== flip, w = state.over?.winner, timed = state.over?.reason === 'time'
  const seat = (c: 'w' | 'b') => (c === me ? <Seat s={s} side={c} time={clock?.(c)} name={self.name} flag={self.flag} /> : <Seat s={s} side={c} time={clock?.(c)} name={DOUBLE} face={<Face />} />)
  return (
    <main className="play nobar online game seats arene tempete">
      <Bar title="Tempête" sub="Contre ton double" />
      <StormArena s={s} game={state} me={me} active={!over && !failed} flipped={flipped} top={seat(flipped ? 'w' : 'b')} bottom={seat(flipped ? 'b' : 'w')} onAct={(a) => go(a, me)}
        status={over ? (game.quit ? 'Partie arrêtée.' : w === me ? (timed ? 'Tu as gagné au temps !' : 'Tu as gagné par échec et mat !') : w ? (timed ? 'Ton double a gagné au temps.' : 'Ton double a gagné par échec et mat.') : `Partie nulle : ${WHY[state.over!.reason]}.`) : failed ? 'Ton double n’a pas pu démarrer. Recharge la page.' : undefined}
        over={over && <button className="main big" onClick={start}>Rejouer</button>}>
        {!over && <Tools start={state.log.length < 2} onQuit={() => setGame({ ...game, quit: true })} />}
        <div className="tools"><button onClick={() => setFlip(!flip)}>Tourner</button><a className="button" href="#jeux">Tous les jeux</a></div>
      </StormArena>
    </main>
  )
}
