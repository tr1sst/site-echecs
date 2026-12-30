import { Chess, type Move, type Square } from 'chess.js'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Board } from './Board'
import { accuracy, ended, explain, judge, type Verdict } from './coach'
import { Badge, CoachCard, Explain, Goal, Summary, type Shown } from './CoachPanel'
import { Engine } from './engine'
import { keep, keepScore } from './history'
import { Steps } from './Steps'
import { EvalBar, type Eval } from './EvalBar'
import { choose, LEVELS, negate, options, type Line } from './levels'
import { hasServer } from './lock'
import type { Slip } from './puzzles'
import { record, streaks, type Judged } from './progress'
import { french, replay, status } from './rules'
import { Icon } from './Icon'
import { load, save, type Settings } from './settings'
import { play } from './sound'

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'
/** `level` absent : partie à deux sur le même écran. */
type Game = { level?: number; me: 'w' | 'b'; flip: boolean; helped?: boolean; id?: number }
type Notes = Record<string, Line[]>

const savedMoves = () => {
  const m = load<string[]>('partie', [])
  try { replay(m); return m } catch { return [] }
}

/** Une partie finie que l'on revoit, sans pouvoir la modifier. */
export type Review = { sans: string[]; me?: 'w' | 'b'; names: [string, string]; result: string; id?: string }

export function Play({ s, set, review, onClose }: { s: Settings; set: (p: Partial<Settings>) => void; review?: Review; onClose?: () => void }) {
  const [sans, setSans] = useState<string[]>(() => review?.sans ?? savedMoves())
  const [game, setGame] = useState<Game | null>(() => review ? { me: review.me ?? 'w', flip: false } : load<Game | null>('adversaire', sans.length ? { me: 'w', flip: false } : null))
  const [ply, setPly] = useState(sans.length)
  const [sure, setSure] = useState(false)
  const [notes, setNotes] = useState<Notes>(() => (review ? {} : load('analyses', {})))
  const [stream, setStream] = useState<Eval>()
  const [book, setBook] = useState<Set<string>>()
  const [shown, setShown] = useState<Shown>()
  const [hint, setHint] = useState({ key: '', n: 0 })
  const [news, setNews] = useState<string[]>([])
  const [failed, setFailed] = useState(false)
  const [reply, setReply] = useState<{ n: number; move: string }>()
  const engines = useRef<{ judge?: Engine; rival?: Engine }>({})
  const g = useMemo(() => replay(sans), [sans])
  const moves = useMemo(() => g.history({ verbose: true }) as Move[], [g])
  const st = review ? { over: true, text: review.result } : status(g)
  const live = ply === sans.length
  const last = moves[ply - 1]
  const fen = last?.after ?? START
  /** Le coach suit un seul joueur : contre l'ordinateur, ou dans une de mes parties en ligne. */
  const vs = !!game && (game.level !== undefined || !!review?.me)
  const thinking = vs && !st.over && g.turn() !== game.me
  const list = useRef<HTMLOListElement>(null)

  useEffect(() => { if (!review) save('partie', sans) }, [sans, review])
  useEffect(() => { if (!review) save('adversaire', game) }, [game, review])
  useEffect(() => {
    const known = new Set<string>()
    fetch('/openings.txt').then((r) => (r.ok ? r.text() : '')).catch(() => '').then((t) => {
      for (const l of t.split('\n')) l.split(' ').reduce((a, m) => { const k = a ? a + ' ' + m : m; known.add(k); return k }, '')
      setBook(known)
    })
  }, [])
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
    setNews([])
    if (s.sound) play(status(next).over ? 'end' : next.isCheck() ? 'check' : done.captured ? 'capture' : 'move')
  }, [sans, s.sound])

  // Analyse : d'abord la position affichée, puis celles qui manquent encore au coach.
  const keys = useMemo(() => [''].concat(moves.map((_, i) => moves.slice(0, i + 1).map((m) => m.lan).join(' '))), [moves])
  const hints = hint.key === fen ? hint.n : 0
  const wanted = !game || (s.bar === 'off' && !s.coach && !hints) ? -1
    : s.coach && ply && !notes[keys[ply - 1]] ? ply - 1 : !notes[keys[ply]] ? ply : s.coach ? keys.findLastIndex((k) => !notes[k]) : -1
  const target = wanted < 0 ? undefined : keys[wanted]
  useEffect(() => {
    if (target === undefined) return
    const at = wanted ? moves[wanted - 1].after : START, keep = (l: Line[]) => setNotes((n) => ({ ...n, [target]: l }))
    const g = new Chess(at)
    if (g.isGameOver() || (!review && wanted === sans.length && st.over)) return keep(ended(g))
    return engine('judge').ask({
      moves: target ? target.split(' ') : [], go: 'depth 15 movetime 500', options: ['setoption name MultiPV value 2'],
      info: (l) => l.depth >= 8 && setStream({ fen: at, pv: l.pv, score: wanted % 2 ? negate(l.score) : l.score }),
      done: (_, lines) => keep(lines.map((l) => ({ ...l, pv: l.pv.slice(0, 14) }))),
    })
  }, [target]) // eslint-disable-line
  useEffect(() => { if (!review) save('analyses', Object.fromEntries(keys.filter((k) => notes[k]).map((k) => [k, notes[k]]))) }, [notes, keys, review])

  // Pendant le calcul, la barre garde la dernière position évaluée.
  const settled = notes[keys[ply]]?.[0]
  const fresh = settled ? { fen, pv: settled.pv, score: ply % 2 ? negate(settled.score) : settled.score } : stream?.fen === fen ? stream : undefined
  const lastEv = useRef<Eval>(undefined)
  if (fresh) lastEv.current = fresh
  const ev = fresh ?? lastEv.current

  // Un verdict ne change plus une fois rendu : on le garde en mémoire.
  const cache = useRef(new Map<string, Verdict>())
  const judged = useMemo(() => {
    const out: Judged[] = []
    moves.forEach((move, i) => {
      const k = keys[i + 1], pre = notes[keys[i]], post = notes[k], prev = out[i - 1]
      let verdict = pre && post && cache.current.get(k)
      if (!verdict && book && pre && post && (!prev || prev.verdict)) {
        verdict = judge(move, pre, post, prev && { move: prev.move, verdict: prev.verdict! }, book.has(sans.slice(0, i + 1).join(' ')))
        cache.current.set(k, verdict)
      }
      out.push({ move, verdict })
    })
    return out
  }, [moves, keys, notes, book, sans])

  // Progrès du joueur et erreurs à revoir, seulement contre l'ordinateur.
  const noted = useRef(new Set<string>())
  useEffect(() => {
    if (!s.coach || !vs) return
    const mine = judged.filter((x) => x.move.color === game.me)
    if (!game.helped && mine.some((x) => x.verdict)) {
      const n = record(mine, st.over)
      if (n.length) setNews((o) => [...o, ...n])
    }
    judged.forEach(({ move, verdict }, i) => {
      if (move.color !== game.me || !verdict || verdict.loss <= 0.1 || noted.current.has(keys[i + 1])) return
      noted.current.add(keys[i + 1])
      const slips = load<Slip[]>('erreurs', []).filter((x) => x.fen !== move.before)
      save('erreurs', [...slips, { fen: move.before, played: move.lan, best: notes[keys[i]][0].move }].slice(-50))
    })
  }, [judged, vs, s.coach]) // eslint-disable-line

  // Coup de l'ordinateur, après une courte pause pour laisser voir le nôtre.
  const addRef = useRef(add)
  addRef.current = add
  useEffect(() => {
    if (!thinking) return
    const level = LEVELS[game!.level!], n = sans.length
    setReply(undefined)
    const stop = engine('rival').ask({
      moves: moves.map((m) => m.lan), go: level.go, options: options(level),
      done: (best, lines) => {
        setReply({ n, move: choose(level, best, lines) })
      },
    })
    return stop
  }, [thinking, sans]) // eslint-disable-line
  // Il attend que la note de notre coup soit affichée, mais jamais plus d'une seconde et demie.
  const noteReady = !s.coach || !sans.length || !!judged.at(-1)?.verdict
  useEffect(() => {
    if (!thinking || reply?.n !== sans.length) return
    const id = setTimeout(() => addRef.current(reply.move), noteReady ? 350 : 1500)
    return () => clearTimeout(id)
  }, [reply, noteReady, thinking]) // eslint-disable-line

  // Garde les parties finies, et la précision une fois l'analyse complète.
  useEffect(() => {
    if (!game || !sans.length || !st.over) return
    if (!review) keep({ id: game.id ?? 0, sans, me: game.level === undefined ? undefined : game.me, level: game.level, result: st.text })
    const mine = judged.filter((x) => x.move.color === game.me)
    if (vs && judged.every((x) => x.verdict)) keepScore(review?.id ?? game.id ?? 0, accuracy(mine.map((x) => x.verdict!)))
  }, [st.over, sans, judged]) // eslint-disable-line

  const cut = (n: number) => { setSans(sans.slice(0, n)); setPly(n); setSure(false); setShown(undefined); setNews([]); setGame(game && { ...game, helped: true }) }
  const undo = () => {
    let n = sans.length - 1
    while (vs && n > 0 && (n % 2 ? 'b' : 'w') !== game.me) n--
    cut(n)
  }
  const turn = live ? g.turn() : ply % 2 ? 'b' : 'w'
  const mineAt = shownPly(ply, vs, game?.me, moves.length)
  const seen = s.coach && game && mineAt ? judged[mineAt - 1] : undefined
  const over = live && st.over
  const track = shown?.x[shown.track]
  const next = track?.moves[shown!.step]
  const tip = vs && live && !st.over && !thinking && hints ? notes[keys[ply]]?.[0].move : undefined
  const flipped = vs || review ? (game!.me === 'b') !== game!.flip : s.side === 'turn' ? turn === 'b' : s.side === 'b'
  const text = !live ? `Coup ${ply} sur ${sans.length}` : vs && !st.over ? (thinking ? 'L’ordinateur réfléchit' : `À toi de jouer${g.isCheck() ? ' : échec au roi' : ''}`) : st.text

  return (
    <main className={'play' + (s.bar === 'off' ? ' nobar' : '')}>
      {s.bar !== 'off' && <EvalBar ev={game && !shown ? ev : undefined} ended={live && g.isCheckmate()} flipped={flipped} s={s} set={set} />}
      {track ? (
        <Board fen={shown!.step ? track.moves[shown!.step - 1].after : track.fen} flipped={flipped} s={s}
          last={shown!.step ? track.moves[shown!.step - 1] : shown!.track === 'punish' ? moves[mineAt - 1] : undefined}
          arrow={next && { from: next.from, to: next.to, bad: shown!.track === 'punish' }} />
      ) : (
        <Board fen={fen} last={last} flipped={flipped} s={s} onMove={game && live && !st.over && !thinking ? add : undefined}
          hint={tip?.slice(0, 2) as Square | undefined}
          arrow={tip && hints > 1 ? { from: tip.slice(0, 2) as Square, to: tip.slice(2, 4) as Square, bad: false } : undefined}
          badge={seen?.verdict && (mineAt === ply || last?.to !== seen.move.to) ? { sq: seen.move.to, cat: seen.verdict.cat } : undefined} />
      )}
      <aside>
        {!game ? <Setup coach={s.coach} onStart={(x) => { setNotes({}); setStream(undefined); setGame(x) }} /> : shown ? (
          <Explain shown={shown} set={setShown} onReplay={review ? undefined : () => cut(mineAt - 1)} onClose={() => { setShown(undefined); setPly(sans.length) }} />
        ) : (
          <>
            <div>
              <p className="status" role="status">{text}</p>
              {game.level !== undefined && <p className="soft">Niveau {LEVELS[game.level].name}</p>}
            </div>
            {failed && <p role="alert">Stockfish n’a pas pu démarrer. Recharge la page ou essaie un navigateur plus récent.</p>}
            {over && s.coach && sans.length > 0 ? (
              <Summary all={judged} lines={keys.map((k) => notes[k])} me={vs ? game.me : undefined} helped={!!game.helped} news={news}
                names={review ? review.names : vs ? (game.me === 'w' ? ['Toi', 'Ordinateur'] : ['Ordinateur', 'Toi']) : ['Blancs', 'Noirs']} />
            ) : seen && (
              <CoachCard move={seen.move} verdict={seen.verdict} n={mineAt} news={news}
                streak={streaks(judged.slice(0, mineAt).filter((x) => x.move.color === seen.move.color)).now}
                onExplain={() => setShown({ x: explain(seen.move, notes[keys[mineAt - 1]], notes[keys[mineAt]], seen.verdict!), track: 'punish', step: 0 })} />
            )}
            {sans.length > 0 && (
              <>
                <ol className="moves" ref={list}>
                  {sans.map((m, i) => (
                    <li key={i}>
                      {i % 2 === 0 && <span>{i / 2 + 1}.</span>}
                      <button aria-current={i === ply - 1 || undefined} onClick={() => setPly(i + 1)}>{french(m)}{s.coach && mark(judged[i])}</button>
                    </li>
                  ))}
                </ol>
                <Steps at={ply} end={sans.length} go={setPly} />
              </>
            )}
            <div className="row">
              {!review && sans.length > (vs && game.me === 'b' ? 1 : 0) && live && <button onClick={undo}>Annuler le coup</button>}
              {vs && live && !st.over && !thinking && hints < 2 && (
                <button onClick={() => { setHint({ key: fen, n: hints + 1 }); setGame({ ...game, helped: true }) }}>Indice</button>
              )}
              <button onClick={() => (vs || review ? setGame({ ...game, flip: !game.flip }) : set({ side: flipped ? 'w' : 'b' }))}>Retourner</button>
              {st.over && sans.length > 0 && <a className="button" href={`#libre=${encodeURIComponent(fen)}`}>Explorer cette position</a>}
              {review ? <button onClick={onClose}>Autres parties</button> : <button className={sure || st.over ? 'main' : ''} onBlur={() => setSure(false)}
                onClick={() => (sure || st.over || !sans.length ? (!st.over && sans.length > 3 && keep({ id: game.id ?? 0, sans, me: vs ? game.me : undefined, level: game.level, result: 'Partie arrêtée en cours de route.' }), cut(0), setGame(null)) : setSure(true))}>
                {sure ? 'Effacer cette partie ?' : 'Nouvelle partie'}
              </button>}
            </div>
          </>
        )}
      </aside>
    </main>
  )
}

/** Le coup que le coach commente : le dernier du joueur, au plus tard celui affiché. */
function shownPly(ply: number, vs: boolean, me: 'w' | 'b' | undefined, n: number) {
  const p = vs && (ply % 2 ? 'w' : 'b') !== me ? ply - 1 : ply
  return p > 0 && p <= n ? p : 0
}
function mark({ verdict }: Judged) {
  return verdict ? <Badge cat={verdict.cat} /> : null
}

function Setup({ coach, onStart }: { coach: boolean; onStart: (g: Game) => void }) {
  const [c, setC] = useState(() => load('choix', { vs: true, level: 0, me: 'w' as 'w' | 'b' | '?' }))
  const pick = (p: Partial<typeof c>) => setC({ ...c, ...p })
  const start = () => {
    save('choix', c)
    onStart({ level: c.vs ? c.level : undefined, me: c.me === '?' ? (Math.random() < 0.5 ? 'w' : 'b') : c.me, flip: false, id: Date.now() })
  }
  return (
    <div>
      <fieldset>
        <legend>Jouer aux échecs</legend>
        <div className="cards">
          {hasServer && <a className="card" href="#en-ligne"><Icon name="globe" /><span><strong>En ligne</strong><small>Un adversaire de ton niveau</small></span></a>}
          {hasServer && <a className="card" href="#amis"><Icon name="friend" /><span><strong>Avec un ami</strong><small>Défie quelqu’un de ta liste</small></span></a>}
          <button className="card" aria-pressed={c.vs} onClick={() => pick({ vs: true })}><Icon name="bot" /><span><strong>Contre l’ordinateur</strong><small>7 niveaux, avec ton coach</small></span></button>
          <button className="card" aria-pressed={!c.vs} onClick={() => pick({ vs: false })}><Icon name="duo" /><span><strong>À deux ici</strong><small>Chacun son tour sur cet écran</small></span></button>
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
            <legend>Ta couleur</legend>
            <div className="row">
              {([['w', 'Blancs'], ['b', 'Noirs'], ['?', 'Hasard']] as const).map(([v, n]) => <button key={v} aria-pressed={c.me === v} onClick={() => pick({ me: v })}>{n}</button>)}
            </div>
          </fieldset>
        </>
      )}
      <button className="main big" onClick={start}>Commencer</button>
      {coach && c.vs && <Goal />}
    </div>
  )
}
