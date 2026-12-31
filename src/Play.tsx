import { Chess, type Move, type Square } from 'chess.js'
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Board } from './Board'
import { ended, explain, isError, judge, type Verdict } from './coach'
import { Badge, CoachCard, Explain, Goal, Summary, trackOf, Welcome, type Shown } from './CoachPanel'
import { Engine } from './engine'
import { keep } from './history'
import { Steps } from './Steps'
import { Tools } from './Tools'
import { EvalBar, Factors, type Eval } from './EvalBar'
import { Clocks, PACES, type Pace } from './Clocks'
import { End } from './End'
import { coach, COACHS, habit, line, named as coachOf } from './coachs'
import { Face, Says, Talk, Mute, Written } from './Coach'
import { hush, prepare, speak, voiced } from './voice'
import { Icon } from './Icon'
import { OPENINGS } from './openings'
import { Free } from './Free'
import { answer } from './rival'
import { clue, reason, remind } from './facts'
import { eloOf, level, MAX, MIN, negate, options, type Line } from './levels'
import { named, openings, print, type Book } from './names'
import { flame, playedToday, player, settleGame, stumble } from './player'
import type { Slip } from './puzzles'
import { record, streaks, type Judged } from './progress'
import { french, replay, status } from './rules'
import { load, save, type Settings } from './settings'
import { play } from './sound'

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'
/** `level` : Elo de l'ordinateur. Absent : partie à deux sur le même écran. */
type Game = { level?: number; me: 'w' | 'b'; flip: boolean; helped?: boolean; id?: number; time?: Pace; lost?: 'w' | 'b'; quit?: boolean
  /** Classée : l'Elo change, et le coach n'aide pas. */
  rated?: boolean }
type Notes = Record<string, Line[]>

const savedMoves = () => {
  const m = load<string[]>('partie', [])
  try { replay(m); return m } catch { return [] }
}

/** Une partie finie que l'on revoit, sans pouvoir la modifier. */
export type Review = { sans: string[]; me?: 'w' | 'b'; names: [string, string]; result: string; id?: string }

export function Play({ s, set, review, onClose, extra, two, pick }: { s: Settings; set: (p: Partial<Settings>) => void; review?: Review; onClose?: () => void; extra?: ReactNode; two?: boolean; pick?: boolean }) {
  const [sans, setSans] = useState<string[]>(() => review?.sans ?? savedMoves())
  const [game, setGame] = useState<Game | null>(() => review ? { me: review.me ?? 'w', flip: false } : load<Game | null>('adversaire', sans.length ? { me: 'w', flip: false } : null))
  const [ply, setPly] = useState(sans.length)
  
  const [notes, setNotes] = useState<Notes>(() => (review ? {} : load('analyses', {})))
  const [stream, setStream] = useState<Eval>()
  const [book, setBook] = useState<Book>()
  const [shown, setShown] = useState<Shown>()
  const [hint, setHint] = useState({ key: '', n: 0 })
  const [news, setNews] = useState<string[]>([])
  const [failed, setFailed] = useState(false)
  const [reply, setReply] = useState<{ n: number; move: string }>()
  const engines = useRef<{ judge?: Engine; rival?: Engine }>({})
  const g = useMemo(() => replay(sans), [sans])
  const moves = useMemo(() => g.history({ verbose: true }) as Move[], [g])
  // Au temps : perdu, sauf si l'adversaire n'a plus que son roi.
  const bare = !!game?.lost && !game.quit && g.board().flat().filter((p) => p && p.color !== game.lost).length === 1
  const st = review ? { over: true, text: review.result } : game?.quit && game.lost ? { over: true, text: game.level !== undefined ? 'Tu as abandonné.' : `Les ${game.lost === 'w' ? 'Blancs' : 'Noirs'} ont abandonné.` } : game?.lost ? { over: true, text: bare ? 'Temps écoulé, mais il ne reste qu’un roi : partie nulle.' : `Temps écoulé. Les ${game.lost === 'w' ? 'Noirs' : 'Blancs'} ont gagné.` } : status(g)
  /** Suite essayée par le joueur, à côté de la partie. */
  const [trial, setTrial] = useState<{ fen: string; first?: { from: Square; to: Square; promotion?: string } }>()
  const who = coach().name
  const [closed, setClosed] = useState<number>() // menu de fin déjà fermé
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
    let on = true
    void openings().then((b) => on && setBook(b))
    return () => { on = false }
  }, [])
  useEffect(() => () => { engines.current.judge?.quit(); engines.current.rival?.quit(); engines.current = {} }, [])
  useEffect(() => {
    const ol = list.current, el = ol?.querySelector<HTMLElement>('[aria-current]')
    if (ol && el) ol.scrollTop = el.offsetTop - ol.clientHeight / 2
  }, [ply])

  const vsRef = useRef(game)
  vsRef.current = game
  const engine = useCallback((k: 'judge' | 'rival') => (engines.current[k] ??= new Engine(() => setFailed(true))), [])
  const add = useCallback((m: Parameters<typeof g.move>[0]) => {
    const next = replay(sans), done = next.move(m)
    setSans([...sans, done.san])
    setPly((p) => (p === sans.length ? p + 1 : p))
    if (vsRef.current?.me !== next.turn() || vsRef.current.level === undefined) setNews([])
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
        verdict = judge(move, pre, post, prev && { move: prev.move, verdict: prev.verdict! }, book.has(print(move.after)), player()?.elo)
        cache.current.set(k, verdict)
      }
      out.push({ move, verdict })
    })
    return out
  }, [moves, keys, notes, book])

  // Progrès du joueur et erreurs à revoir, seulement contre l'ordinateur.
  const playedOnce = useRef(st.over)
  const noted = useRef(new Set<string>())
  useEffect(() => {
    if (!s.coach || !vs) return
    const mine = judged.filter((x) => x.move.color === game.me)
    if (!game.helped && mine.some((x) => x.verdict)) {
      const n = record(mine, st.over)
      if (n.length) setNews((o) => [...o, ...n])
    }
    judged.forEach(({ move, verdict }, i) => {
      if (move.color !== game.me || !verdict || !isError(verdict.cat) || verdict.loss <= 0.1 || noted.current.has(keys[i + 1])) return
      noted.current.add(keys[i + 1])
      const slips = load<Slip[]>('erreurs', []).filter((x) => x.fen !== move.before)
      const known = load<Slip[]>('erreurs', []).some((x) => x.fen === move.before && x.played === move.lan)
      if (!review && !known) stumble(explain(move, notes[keys[i]], notes[keys[i + 1]], verdict).cause)
      save('erreurs', [...slips, { fen: move.before, played: move.lan, best: notes[keys[i]][0].move }].slice(-50))
    })
  }, [judged, vs, s.coach]) // eslint-disable-line

  // Coup de l'ordinateur, après une courte pause pour laisser voir le nôtre.
  const addRef = useRef(add)
  addRef.current = add
  useEffect(() => {
    if (!thinking) return
    const rival = level(eloOf(game!.level!)), n = sans.length
    setReply(undefined)
    const known = Math.random() < 0.85 && habit(sans, eloOf(game!.level!))
    if (known) { setReply({ n, move: new Chess(moves.at(-1)?.after ?? START).move(known).lan }); return }
    const stop = engine('rival').ask({
      moves: moves.map((m) => m.lan), go: rival.go, options: options(rival),
      done: (best, lines) => {
        setReply({ n, move: answer(rival, best, lines, moves, coach().taste) })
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

  // Classement contre l'ordinateur : une partie jouée sans aide compte une seule fois.
  useEffect(() => {
    const p = player()
    if (review || !p || !game || game.level === undefined || !game.rated || game.helped || !game.id || !st.over || p.last === game.id) return
    const next = settleGame(p, game.id, eloOf(game.level), bare ? 0.5 : game.lost ? (game.lost === game.me ? 0 : 1) : g.isCheckmate() ? (g.turn() === game.me ? 0 : 1) : 0.5)
    save('joueur', next)
    setNews((o) => [`Ton classement : ${next.elo} (${next.delta! < 0 ? '−' : '+'}${Math.abs(next.delta!)}).`, ...o])
  }, [st.over]) // eslint-disable-line

  // Garde les parties finies, et la précision une fois l'analyse complète.
  useEffect(() => {
    if (!game || !sans.length || !st.over) return
    if (!review && !playedOnce.current) { playedOnce.current = true; playedToday() }
    if (!review) keep({ id: game.id ?? 0, sans, me: game.level === undefined ? undefined : game.me, level: game.level, result: st.text })
  }, [st.over, sans]) // eslint-disable-line

  const cut = (n: number) => { setSans(sans.slice(0, n)); setPly(n); setShown(undefined); setNews([]); setClosed(undefined); setGame(game && { ...game, helped: true, lost: undefined, quit: undefined }) }
  /** Rejouer depuis un coup passé : la suite d'avant est remplacée. */
  const branch = (m: Parameters<typeof g.move>[0]) => {
    const kept = sans.slice(0, ply), at = replay(kept), done = at.move(m)
    cut(ply); setSans([...kept, done.san]); setPly(ply + 1)
    if (s.sound) play(at.isCheck() ? 'check' : done.captured ? 'capture' : 'move')
  }
  /** Retour à mon coup précédent. Rien n'est effacé : les flèches ramènent les coups d'après, et jouer autre chose les remplace. */
  const undo = () => {
    let n = ply - 1
    while (vs && n > 0 && (n % 2 ? 'b' : 'w') !== game.me) n--
    setPly(Math.max(0, n))
  }
  const turn = live ? g.turn() : ply % 2 ? 'b' : 'w'
  const mineAt = shownPly(ply, vs, game?.me, moves.length)
  const seen = s.coach && game && mineAt ? judged[mineAt - 1] : undefined
  const over = live && st.over
  const track = shown && trackOf(shown)
  const next = track?.moves[shown!.step]
  const free = !!game && !review && !game.rated, asking = vs && free && turn === game.me && !(live && (st.over || thinking))
  const tip = asking && hints ? notes[keys[ply]]?.[0].move : undefined
  const why = useMemo(() => (seen?.verdict && isError(seen.verdict.cat) && notes[keys[mineAt - 1]] && notes[keys[mineAt]] ? explain(seen.move, notes[keys[mineAt - 1]], notes[keys[mineAt]], seen.verdict) : undefined), [seen?.verdict]) // eslint-disable-line
  const facing = vs && !review && !st.over, coached = s.coach && facing && live && !thinking && !game.rated
  const care = useMemo(() => (coached ? remind(fen) : undefined), [coached, fen])
  const names = useMemo(() => (book && vs ? named(book, moves.slice(0, ply).map((m) => m.after)) : undefined), [book, vs, moves, ply])
  const flipped = vs || review ? (game!.me === 'b') !== game!.flip : s.side === 'turn' ? turn === 'b' : s.side === 'b'
  const text = !live ? (free && (!vs || turn === game.me) ? 'Rejoue ton coup, ou avance avec la flèche' : `Coup ${ply} sur ${sans.length}`) : vs && !st.over ? (thinking ? `${who} réfléchit` : `À toi de jouer${g.isCheck() ? ' : échec au roi' : ''}`) : st.text

  // Sur téléphone, le texte défile au-dessus de l'échiquier : il repart du haut à chaque nouvelle explication.
  useEffect(() => { document.querySelector('.play aside')?.scrollTo(0, 0) }, [shown?.track, !!shown, sans.length])
  const attempt = (at: string, first?: { from: Square; to: Square; promotion?: string }) => { setTrial({ fen: at, first }); if (facing && game && !game.helped) setGame({ ...game, helped: true }) }
  /** Même sur un bon coup, on peut voir ce qui était encore mieux. */
  const pre = mineAt ? notes[keys[mineAt - 1]] : undefined, post = mineAt ? notes[keys[mineAt]] : undefined
  const better = seen?.verdict && !isError(seen.verdict.cat) && pre?.[0].move && post && pre[0].move !== seen.move.lan
    ? () => { setShown({ x: explain(seen.move, pre, post, seen.verdict!), track: 'best', step: 0, mild: true }) } : undefined
  if (!game || pick) return (
    <main className="page wide">
      <Setup guide={s.guide} set={set} coach={s.coach} two={two} resume={pick && game && !st.over && sans.length ? () => { location.hash = 'jouer' } : undefined} onStart={(x) => {
        if (!pick) { setNotes({}); setStream(undefined); return setGame(x) }
        if (game && !review && !st.over && sans.length > 3) keep({ id: game.id ?? 0, sans, me: vs ? game.me : undefined, level: game.level, result: 'Partie arrêtée en cours de route.' })
        save('partie', []); save('analyses', {}); save('adversaire', x); location.hash = 'jouer'
      }} />
    </main>
  )
  if (trial) return <Free key={trial.fen + trial.first?.to} s={s} set={set} start={trial.fen} first={trial.first} flipped={flipped}
    back={<div className="coach return"><button className="main" onClick={() => setTrial(undefined)}>Revenir à ma partie</button></div>} />

  return (
    <main className={'play' + (!game ? ' idle' : '') + (s.bar === 'off' || !game ? ' nobar' : '')}>
      {s.bar !== 'off' && game && <EvalBar ev={shown ? undefined : ev} ended={live && g.isCheckmate()} flipped={flipped} s={s} set={set} classic={facing} me={vs ? game.me : undefined} plain />}
      {track ? (
        <Board peek="all" onMove={shown!.track === 'mech' || (facing && game.rated) ? undefined : (m) => attempt(shown!.step ? track.moves[shown!.step - 1].after : track.fen, m)} fen={shown!.step ? track.moves[shown!.step - 1].after : track.fen} flipped={flipped} s={s}
          last={shown!.step ? track.moves[shown!.step - 1] : shown!.track === 'punish' ? moves[mineAt - 1] : undefined}
          arrow={next && { from: next.from, to: next.to, bad: shown!.track === 'punish' && shown!.step % 2 === 0 }} />
      ) : (
        <Board fen={fen} last={last} flipped={flipped} s={s} own={facing && live ? game.me : undefined}
          onMove={!game || review ? undefined : live ? (!st.over && !thinking ? add : undefined) : free && (!vs || turn === game.me) ? branch : undefined} peek={game ? 'all' : undefined}
          warn={care?.squares}
          hint={tip && hints > 1 ? (tip.slice(0, 2) as Square) : undefined}
          arrow={tip && hints > 2 ? { from: tip.slice(0, 2) as Square, to: tip.slice(2, 4) as Square, bad: false } : undefined}
          badge={seen?.verdict && (mineAt === ply || last?.to !== seen.move.to) ? { sq: seen.move.to, cat: seen.verdict.cat } : undefined} />
      )}
      <aside>
        {shown ? (
          <Explain shown={shown} set={setShown} onTry={facing && game.rated ? undefined : () => attempt(shown.step ? track!.moves[shown.step - 1].after : track!.fen)} onReplay={!free ? undefined : () => cut(mineAt - 1)} onClose={() => { setShown(undefined); setPly(sans.length) }} />
        ) : (
          <>
            <div>
              <p className="status" role="status">{text}</p>
              {game.level !== undefined && <p className="soft">{who}, {eloOf(game.level)} Elo, {game.rated ? 'classée' : 'non classée'}</p>}
              {extra}
            </div>
            {game.time && !review && <Clocks key={game.id} id={game.id ?? 0} pace={game.time} n={sans.length} on={!st.over} first={game.me === 'w' ? 'b' : 'w'} names={vs ? (game.me === 'w' ? { w: 'Toi', b: who } : { w: who, b: 'Toi' }) : { w: 'Blancs', b: 'Noirs' }} onFlag={(lost) => setGame({ ...game, lost })} />}
            {names && (names.w || names.b) && (
              <dl className="names">{([game.me, game.me === 'w' ? 'b' : 'w'] as const).map((c) => <div key={c} className={names[c] ? '' : 'soft'}><dt>{review ? review.names[c === 'w' ? 0 : 1] : c === game.me ? 'Toi' : who}</dt><dd>{names[c] ?? 'coup sans nom connu'}</dd></div>)}</dl>
            )}
            {failed && <p role="alert">Stockfish n’a pas pu démarrer. Recharge la page ou essaie un navigateur plus récent.</p>}
            {over && s.coach && sans.length > 0 ? (
              <Summary all={judged} onGo={setPly} lines={keys.map((k) => notes[k])} me={vs ? game.me : undefined} helped={!!game.helped} news={news}
                names={review ? review.names : vs ? (game.me === 'w' ? ['Toi', who] : [who, 'Toi']) : ['Blancs', 'Noirs']} />
            ) : tip ? (
              <section className="coach" aria-live="polite"><Says key={hints} mood="calm"><Talk keep={3} small={hints < 3 ? line('hint', hints - 1) : undefined}>{hints < 3 ? clue(new Chess(fen).move(tip), hints) : reason(new Chess(fen).move(tip), undefined, game.me).replace('Tu joues', 'Je jouerais')}</Talk></Says></section>
            ) : !seen ? facing && s.coach && <Welcome elo={eloOf(game.level!)} streak={flame().n} care={care?.text} /> : (
              <CoachCard onBest={better} move={seen.move} verdict={seen.verdict} x={why} n={mineAt} news={news} care={care?.text}
                streak={streaks(judged.slice(0, mineAt).filter((x) => x.move.color === seen.move.color)).now}
                onExplain={() => { if (why) { setShown({ x: why, track: 'punish', step: 0 }); scrollTo({ top: 0, behavior: 'smooth' }) } }} />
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
              </>
            )}
            <div className="acts">
            {sans.length > 0 && <Steps at={ply} end={sans.length} go={setPly} />}
            {!review && !st.over && <Tools onQuit={() => { if (sans.length < 2) { cut(0); setGame(null) } else { setPly(sans.length); setGame({ ...game, lost: vs ? game.me : g.turn(), quit: true }) } }}
              onHint={vs && free ? () => { setHint({ key: fen, n: hints + 1 }); setGame({ ...game, helped: true }) } : undefined} hints={hints} busy={!asking}
              onBack={free && ply > (vs && game.me === 'b' ? 1 : 0) ? undo : undefined} />}
            <div className="tools">
              {st.over && !review && <button className="main" onClick={() => { cut(0); setGame(null) }}><Icon name="plus" />Nouvelle</button>}
              {st.over && !review && free && sans.length > 0 && <button onClick={undo}><Icon name="undo" />Reprendre</button>}
              {(vs || review) && !(facing && game.rated) && sans.length > 0 && !st.over && !thinking && <button onClick={() => attempt(fen)}><Icon name="fork" />Tester</button>}
              <button onClick={() => (vs || review ? setGame({ ...game, flip: !game.flip }) : set({ side: flipped ? 'w' : 'b' }))}><Icon name="flip" />Tourner</button>
              {st.over && sans.length > 0 && <a className="button" href={`#libre=${encodeURIComponent(fen)}`}><Icon name="search" />Explorer</a>}
              {review && <button onClick={onClose}>Autres parties</button>}
            </div>
            </div>
            {s.bar !== 'off' && sans.length > 0 && vs && <Factors ev={ev} me={game.me} />}
          </>
        )}
      </aside>
      {over && !review && game && closed !== game.id && sans.length > 1 && (
        <End title={bare || g.isDraw() ? 'Partie nulle' : vs ? ((game.lost ?? g.turn()) === game.me ? `${who} a gagné` : 'Tu as gagné !') : `Les ${(game.lost ?? g.turn()) === 'w' ? 'Noirs' : 'Blancs'} ont gagné`}
          why={game.quit ? 'Par abandon' : game.lost ? 'Au temps' : g.isCheckmate() ? 'Par échec et mat' : st.text} won={bare || g.isDraw() ? undefined : (game.lost ?? g.turn()) !== game.me}
          elo={vs && game.rated ? player()?.elo : undefined} delta={vs && player()?.last === game.id ? player()?.delta : undefined}
          all={s.coach ? judged : []} total={s.coach ? sans.length : 0} me={vs ? game.me : undefined} s={s} flipped={flipped} onReview={s.coach ? () => setClosed(game.id) : undefined} onClose={() => setClosed(game.id)}>
          <button onClick={() => { cut(0); setNotes({}); setGame({ ...game, helped: false, lost: undefined, quit: undefined, id: Date.now(), me: vs ? (game.me === 'w' ? 'b' : 'w') : game.me }) }}>Revanche</button>
          <button onClick={() => { cut(0); setGame(null) }}>Nouvelle partie</button>
        </End>
      )}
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

function Setup({ coach, guide, set, two, resume, onStart }: { coach: boolean; guide: string; set: (p: Partial<Settings>) => void; two?: boolean; resume?: () => void; onStart: (g: Game) => void }) {
  const mine = player(), who = coachOf(guide)
  useEffect(() => prepare(guide), [guide])
  useEffect(() => hush, [])
  // L'adversaire proposé suit le classement du joueur, partie après partie.
  const [elo, setElo] = useState(() => Math.max(MIN, Math.min(MAX, Math.round((mine?.elo ?? 500) / 50) * 50)))
  const [time, setTime] = useState(() => load('temps', 0))
  const [me, setMe] = useState<'w' | 'b' | '?'>(() => load('couleur', 'w'))
  const [rated, setRated] = useState(() => load('classee', false))
  const start = () => {
    save('couleur', me); save('temps', time); save('classee', rated)
    onStart({ time: PACES[time]?.[1], rated: !two && rated, level: two ? undefined : elo, me: me === '?' ? (Math.random() < 0.5 ? 'w' : 'b') : me, flip: false, id: Date.now() })
  }
  const paces = (
    <fieldset>
      <legend>Temps : minutes par joueur, puis secondes ajoutées à chaque coup</legend>
      <div className="row three six">{PACES.map(([n], i) => <button key={n} aria-pressed={time === i} onClick={() => setTime(i)}>{n}</button>)}</div>
    </fieldset>
  )
  if (two) return (
    <div className="setup">
      <h1>À deux sur cet écran</h1>
      <p>Chacun joue à son tour. Le plateau peut tourner après chaque coup : ça se règle dans les <a href="#parametres">paramètres</a>.</p>
      {paces}
      <button className="main big" onClick={start}>Commencer</button>
      <a href="#jouer">Plutôt contre le coach</a>
    </div>
  )
  const mine_ = mine?.elo ?? 500, near = (d: number) => Math.max(MIN, Math.min(MAX, Math.round((mine_ + d) / 50) * 50))
  const pool = OPENINGS.filter((o) => who.plays.includes(o.id)).slice(0, 3).map((o) => o.name)
  return (
    <div className="setup wide">
      <section className="stage">
        <div className="meet-coach"><button className="again-say" aria-label={`Écouter ${who.name}`} title="Écouter" onClick={() => speak(who.hello, who.id)}><Face who={who.id} mood="happy" live /></button><blockquote key={who.id}><Written>{who.hello}</Written></blockquote><Mute who={who.id} /></div>
        <div className="about"><h1>{who.name}, <span>{who.title[0].toLowerCase() + who.title.slice(1)}</span></h1><p>{who.trait}. Style de jeu : {STYLE[who.taste].toLowerCase()}. Ouvertures : {pool.join(', ')}.{!voiced(who.id) && ' Sa voix n’est pas encore enregistrée.'}</p></div>
        <div className="coaches" role="group" aria-label="Choisis ton coach">{COACHS.map((c) => <button key={c.id} aria-pressed={c.id === who.id} onClick={() => { set({ guide: c.id }); speak(c.hello, c.id) }}><Face who={c.id} />{c.name}</button>)}</div>
      </section>
      <section className="setup form">
        {resume && <div className="banner"><span>Partie en cours</span><button className="main" onClick={resume}>Reprendre</button></div>}
        <fieldset>
          <legend>Difficulté <span className="soft">{elo} Elo{elo >= MAX ? ', force maximale' : ''}</span></legend>
          <div className="row three">{([[-200, 'Facile'], [0, 'Mon niveau'], [200, 'Difficile']] as const).map(([d, n]) => <button key={n} aria-pressed={elo === near(d)} onClick={() => setElo(near(d))}>{n}</button>)}</div>
          <input type="range" min={MIN} max={MAX} step={50} value={elo} aria-label="Elo du coach" onChange={(e) => setElo(+e.target.value)} />
        </fieldset>
        <fieldset>
          <legend>Ta couleur</legend>
          <div className="row three">
            {([['w', 'Blancs'], ['?', 'Hasard'], ['b', 'Noirs']] as const).map(([v, n]) => <button key={v} aria-pressed={me === v} onClick={() => setMe(v)}>{n}</button>)}
          </div>
        </fieldset>
        <fieldset>
          <legend>Temps <span className="soft">minutes + secondes par coup</span></legend>
          <div className="row three six">{PACES.map(([n], i) => <button key={n} aria-pressed={time === i} onClick={() => setTime(i)}>{n}</button>)}</div>
        </fieldset>
        <fieldset>
          <legend>Partie</legend>
          <div className="row three">{([[true, 'Classée'], [false, 'Non classée']] as const).map(([v, n]) => <button key={n} aria-pressed={rated === v} onClick={() => setRated(v)}>{n}</button>)}</div>
          <p className="soft small">{rated ? 'Ton Elo change à la fin. Pas d’indice ni de retour en arrière.' : 'Ton Elo ne bouge pas. Indices et retours en arrière autorisés.'}</p>
        </fieldset>
        <button className="main big" onClick={start}>{resume ? 'Nouvelle partie' : `Jouer contre ${who.name}`}</button>
        {coach && <Goal />}
      </section>
    </div>
  )
}
const STYLE = { attack: 'Attaquant', solid: 'Solide', trade: 'Simplifie la position', pawns: 'Avance ses pions', none: 'Équilibré' }
