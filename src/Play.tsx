import type { Move } from 'chess.js'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Board } from './Board'
import { Engine } from './engine'
import { EvalBar, type Eval } from './EvalBar'
import { choose, LEVELS, negate, options } from './levels'
import { french, replay, status } from './rules'
import { load, save, type Settings } from './settings'
import { play } from './sound'

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'
/** `level` absent : partie à deux sur le même écran. */
type Game = { level?: number; me: 'w' | 'b'; flip: boolean }

const savedMoves = () => {
  const m = load<string[]>('partie', [])
  try { replay(m); return m } catch { return [] }
}

export function Play({ s, set }: { s: Settings; set: (p: Partial<Settings>) => void }) {
  const [sans, setSans] = useState<string[]>(savedMoves)
  const [game, setGame] = useState<Game | null>(() => load<Game | null>('adversaire', sans.length ? { me: 'w', flip: false } : null))
  const [ply, setPly] = useState(sans.length)
  const [sure, setSure] = useState(false)
  const [ev, setEv] = useState<Eval>()
  const [failed, setFailed] = useState(false)
  const engines = useRef<{ judge?: Engine; rival?: Engine }>({})
  const g = useMemo(() => replay(sans), [sans])
  const moves = useMemo(() => g.history({ verbose: true }) as Move[], [g])
  const st = status(g)
  const live = ply === sans.length
  const last = moves[ply - 1]
  const fen = last?.after ?? START
  const vs = game?.level !== undefined
  const thinking = vs && !st.over && g.turn() !== game.me
  const list = useRef<HTMLOListElement>(null)

  useEffect(() => save('partie', sans), [sans])
  useEffect(() => save('adversaire', game), [game])
  useEffect(() => () => { engines.current.judge?.quit(); engines.current.rival?.quit(); engines.current = {} }, [])
  useEffect(() => {
    const ol = list.current, el = ol?.querySelector<HTMLElement>('[aria-current]')
    if (ol && el) ol.scrollTop = el.offsetTop - ol.clientHeight / 2
  }, [ply])

  const engine = useCallback((k: 'judge' | 'rival') => (engines.current[k] ??= new Engine(() => setFailed(true))), [])
  const add = useCallback((m: Parameters<typeof g.move>[0]) => {
    const next = replay(sans), done = next.move(m)
    setSans([...sans, done.san])
    setPly((p) => (p === sans.length ? p + 1 : p))
    setSure(false)
    if (s.sound) play(status(next).over ? 'end' : next.isCheck() ? 'check' : done.captured ? 'capture' : 'move')
  }, [sans, s.sound])

  // Barre d'évaluation : la position affichée.
  useEffect(() => {
    if (s.bar === 'off' || !game) return
    const black = ply % 2 === 1
    if (live && st.over) return setEv({ fen, pv: [], score: g.isCheckmate() ? { mate: black ? 1 : -1 } : { cp: 0 } })
    return engine('judge').ask({
      moves: moves.slice(0, ply).map((m) => m.lan), go: 'depth 18 movetime 1500', options: [],
      info: (l) => l.depth >= 8 && setEv({ fen, pv: l.pv, score: black ? negate(l.score) : l.score }),
    })
  }, [fen, ply, live, s.bar, game === null]) // eslint-disable-line

  // Coup de l'ordinateur, après une courte pause pour laisser voir le nôtre.
  const addRef = useRef(add)
  addRef.current = add
  useEffect(() => {
    if (!thinking) return
    const level = LEVELS[game!.level!], t0 = performance.now()
    let timer = 0
    const stop = engine('rival').ask({
      moves: moves.map((m) => m.lan), go: level.go, options: options(level),
      done: (best, lines) => {
        const m = choose(level, best, lines)
        timer = window.setTimeout(() => addRef.current(m), Math.max(0, 600 - (performance.now() - t0)))
      },
    })
    return () => { stop(); clearTimeout(timer) }
  }, [thinking, sans]) // eslint-disable-line

  const cut = (n: number) => { setSans(sans.slice(0, n)); setPly(n); setSure(false) }
  const undo = () => {
    let n = sans.length - 1
    while (vs && n > 0 && (n % 2 ? 'b' : 'w') !== game.me) n--
    cut(n)
  }
  const turn = live ? g.turn() : ply % 2 ? 'b' : 'w'
  const flipped = vs ? (game.me === 'b') !== game.flip : s.side === 'turn' ? turn === 'b' : s.side === 'b'
  const text = !live ? `Coup ${ply} sur ${sans.length}` : vs && !st.over ? (thinking ? 'L’ordinateur réfléchit' : `À vous de jouer${g.isCheck() ? ' : échec au roi' : ''}`) : st.text

  return (
    <main className={'play' + (s.bar === 'off' ? ' nobar' : '')}>
      {s.bar !== 'off' && <EvalBar ev={game ? ev : undefined} ended={live && g.isCheckmate()} flipped={flipped} s={s} set={set} />}
      <Board fen={fen} last={last} flipped={flipped} s={s} onMove={game && live && !st.over && !thinking ? add : undefined} />
      <aside>
        {!game ? <Setup onStart={(x) => { setEv(undefined); setGame(x) }} /> : (
          <>
            <div>
              <p className="status" role="status">{text}</p>
              {vs && <p className="soft">Niveau {LEVELS[game.level!].name}</p>}
            </div>
            {failed && <p role="alert">Stockfish n’a pas pu démarrer. Rechargez la page ou essayez un navigateur plus récent.</p>}
            {sans.length > 0 && (
              <>
                <ol className="moves" ref={list}>
                  {sans.map((m, i) => (
                    <li key={i}>
                      {i % 2 === 0 && <span>{i / 2 + 1}.</span>}
                      <button aria-current={i === ply - 1 || undefined} onClick={() => setPly(i + 1)}>{french(m)}</button>
                    </li>
                  ))}
                </ol>
                <div className="row">
                  <button aria-label="Coup précédent" disabled={!ply} onClick={() => setPly(ply - 1)}>←</button>
                  <button aria-label="Coup suivant" disabled={live} onClick={() => setPly(ply + 1)}>→</button>
                  {!live && <button onClick={() => setPly(sans.length)}>Revenir à la partie</button>}
                </div>
              </>
            )}
            <div className="row">
              {sans.length > (vs && game.me === 'b' ? 1 : 0) && live && <button onClick={undo}>Annuler le coup</button>}
              <button onClick={() => (vs ? setGame({ ...game, flip: !game.flip }) : set({ side: flipped ? 'w' : 'b' }))}>Retourner</button>
              <button className={sure || st.over ? 'main' : ''} onBlur={() => setSure(false)}
                onClick={() => (sure || st.over || !sans.length ? (cut(0), setGame(null)) : setSure(true))}>
                {sure ? 'Effacer cette partie ?' : 'Nouvelle partie'}
              </button>
            </div>
          </>
        )}
      </aside>
    </main>
  )
}

function Setup({ onStart }: { onStart: (g: Game) => void }) {
  const [c, setC] = useState(() => load('choix', { vs: true, level: 0, me: 'w' as 'w' | 'b' | '?' }))
  const pick = (p: Partial<typeof c>) => setC({ ...c, ...p })
  const start = () => {
    save('choix', c)
    onStart({ level: c.vs ? c.level : undefined, me: c.me === '?' ? (Math.random() < 0.5 ? 'w' : 'b') : c.me, flip: false })
  }
  return (
    <div>
      <fieldset>
        <legend>Adversaire</legend>
        <div className="row">
          <button aria-pressed={c.vs} onClick={() => pick({ vs: true })}>Ordinateur</button>
          <button aria-pressed={!c.vs} onClick={() => pick({ vs: false })}>À deux ici</button>
        </div>
      </fieldset>
      {c.vs && (
        <>
          <fieldset>
            <legend>Niveau : <strong>{LEVELS[c.level].name}</strong></legend>
            <input type="range" min={0} max={LEVELS.length - 1} value={c.level} aria-label="Niveau" aria-valuetext={LEVELS[c.level].name}
              onChange={(e) => pick({ level: +e.target.value })} />
          </fieldset>
          <fieldset>
            <legend>Votre couleur</legend>
            <div className="row">
              {([['w', 'Blancs'], ['b', 'Noirs'], ['?', 'Hasard']] as const).map(([v, n]) => <button key={v} aria-pressed={c.me === v} onClick={() => pick({ me: v })}>{n}</button>)}
            </div>
          </fieldset>
        </>
      )}
      <button className="main" onClick={start}>Commencer</button>
    </div>
  )
}
