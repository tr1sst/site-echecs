import { Chess, type Move, type Square } from 'chess.js'
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Board } from './Board'
import { ended, explain, isError, judge, MECH, type Verdict } from './coach'
import { Badge, CoachCard, Explain, Goal, Meeting, trackOf, Welcome, type Shown } from './CoachPanel'
import { Engine } from './engine'
import { keep } from './history'
import { Steps } from './Steps'
import { Bar, Tools } from './Tools'
import { Seat, useMe } from './Seat'
import { Avatar } from './Avatar'
import { EvalBar, Factors, type Eval } from './EvalBar'
import { useClocks, type Pace } from './Clocks'
import { End } from './End'
import { call, coach, COACHS, DOUBLE, line, named as coachOf } from './coachs'
import { ENOUGH, flawed, monthAgo, opening, slips, twin } from './double'
import { Film, short, three, Stage, useScene, type Scene } from './Film'
import { habit, meet, wished } from './repertoire'
import { LOST, understand } from './demande'
import { Ask } from './Ask'
import { PLANS } from './cours'
import { Face, Says, Talk, Mute, Written } from './Coach'
import { hush, prepare, speak, speaking, voiced } from './voice'
import { TimePick } from './TimePick'
import { TableTop } from './TableTop'
import { Icon } from './Icon'
import { OPENINGS } from './openings'
import { Free } from './Free'
import { answer, type Taste } from './rival'
import { clue, motifs, reason, remind } from './facts'
import { eloOf, level, MAX, MIN, negate, options, win, type Line } from './levels'
import { named, openings, print, type Book } from './names'
import { flame, note, playedToday, player, settleGame, settleMirror, stumble } from './player'
import type { Slip } from './puzzles'
import { record, streaks, type Judged } from './progress'
import { favourites } from './preferees'
import { french, replay, status } from './rules'
import { load, save, type Settings } from './settings'
import { play } from './sound'

const near = (n: number) => Math.max(MIN, Math.min(MAX, Math.round(n / 50) * 50))
const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'
/** `level` : Elo de l'ordinateur. Absent : partie à deux sur le même écran. */
type Game = { level?: number; me: 'w' | 'b'; flip: boolean; helped?: boolean; id?: number; time?: Pace; lost?: 'w' | 'b'; quit?: boolean; drawn?: boolean
  /** Classée : l'Elo change, et le coach n'aide pas. */
  rated?: boolean
  /** Ce qu'on a demandé au coach : une ouverture (repertoire.ts), une façon de jouer. */
  want?: string; taste?: Taste
  /** Contre ton double d'il y a un mois. */
  month?: boolean
  /** Le téléphone est posé à plat entre les deux joueurs. */
  table?: boolean }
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
  const bare = !!game?.drawn || !!game?.lost && !game.quit && g.board().flat().filter((p) => p && p.color !== game.lost).length === 1
  const st = review ? { over: true, text: review.result } : game?.drawn ? { over: true, text: 'Nulle par accord.' } : game?.quit && game.lost ? { over: true, text: game.level !== undefined ? 'Tu as abandonné.' : `Les ${game.lost === 'w' ? 'Blancs' : 'Noirs'} ont abandonné.` } : game?.lost ? { over: true, text: bare ? 'Temps écoulé, mais il ne reste qu’un roi : partie nulle.' : `Temps écoulé. Les ${game.lost === 'w' ? 'Noirs' : 'Blancs'} ont gagné.` } : status(g)
  /** Suite essayée par le joueur, à côté de la partie. */
  const [trial, setTrial] = useState<{ fen: string; first?: { from: Square; to: Square; promotion?: string } }>()
  const guide = coach(), own = guide.id === 'double', who = guide.name, self = useMe(), [more, setMore] = useState(false)
  /** Nulle proposée au coach : à quel coup, puis ce qu'il en dit. */
  const [offer, setOffer] = useState<{ n: number; no?: string }>()
  const time = useClocks(game?.id ?? 0, review ? undefined : game?.time, sans.length, !st.over, (lost) => game && setGame({ ...game, lost }))
  /** Sa réponse à une demande, tant que la position ne change pas. */
  const [told, setTold] = useState<{ n: number; text: string }>()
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
  const wanted = !game || (s.bar === 'off' && !s.coach && !hints && !offer) ? -1
    : s.coach && ply && !notes[keys[ply - 1]] ? ply - 1 : !notes[keys[ply]] ? ply : s.coach ? keys.findLastIndex((k) => !notes[k]) : -1
  const target = wanted < 0 ? undefined : keys[wanted]
  useEffect(() => {
    if (target === undefined) return
    const at = wanted ? moves[wanted - 1].after : START, keep = (l: Line[]) => setNotes((n) => ({ ...n, [target]: l }))
    const g = new Chess(at)
    if (g.isGameOver()) return keep(ended(g))
    return engine('judge').ask({
      moves: target ? target.split(' ') : [], go: 'depth 16 movetime 650', options: ['setoption name MultiPV value 2'],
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
  const [scene, setScene] = useState<Scene>(), show = useScene(scene, setScene, scene && moves[scene.i]), staged = scene && show?.done && scene.quiz !== 'no' ? notes[keys[scene.i]]?.[0] : undefined
  const ev = staged ? { fen: moves[scene!.i].before, pv: staged.pv, score: scene!.i % 2 ? negate(staged.score) : staged.score } : fresh ?? lastEv.current

  // Le coach accepte la nulle si la partie est avancée et qu'il n'est pas mieux.
  const asked = offer?.n === sans.length && !offer.no, judgedNow = notes[keys[sans.length]]?.[0]
  useEffect(() => {
    if (!asked || !judgedNow || !game) return
    const mine = sans.length % 2 ? negate(judgedNow.score) : judgedNow.score, his = 'mate' in mine ? (mine.mate > 0 ? 1 : -1) * 9999 * (game.me === 'w' ? -1 : 1) : mine.cp * (game.me === 'w' ? -1 : 1)
    if (sans.length < 40) setOffer({ n: sans.length, no: 'Il est encore tôt pour partager. Jouons un peu plus, je te répondrai vraiment après vingt coups.' })
    else if (his > 40) setOffer({ n: sans.length, no: 'Non merci. Je préfère ma position, continuons.' })
    else { setOffer(undefined); setGame({ ...game, drawn: true }) }
  }, [asked, judgedNow]) // eslint-disable-line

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

  // Une partie en ligne revue pour la première fois : ses fautes comptent aussi, pour ton double.
  const unread = useRef(!!review?.id && !!review.me && !/^\d+$/.test(review.id) && !load<string[]>('comptees', []).includes(review.id))
  useEffect(() => { if (unread.current && s.coach) save('comptees', [...load<string[]>('comptees', []), review!.id!].slice(-400)) }, []) // eslint-disable-line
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
      if (!known && (!review || unread.current)) stumble(explain(move, notes[keys[i]], notes[keys[i + 1]], verdict).cause)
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
    if (n === 6 || n === 7) meet(sans, game!.me === 'w' ? 'b' : 'w')
    if (own) {
      const t = twin(game!.month), mine = !game!.want && opening(t, sans)
      if (mine) { setReply({ n, move: new Chess(moves.at(-1)?.after ?? START).move(mine).lan }); return }
      if (t.games.length < 3 || game!.want) { const k = habit(sans, eloOf(game!.level!), game!.want); if (k) { setReply({ n, move: new Chess(moves.at(-1)?.after ?? START).move(k).lan }); return } }
      // Ses fautes sont les tiennes : elles remplacent une partie des étourderies ordinaires de ce niveau.
      const slip = slips(t, n), at = moves.at(-1)?.after ?? START, soft = { ...rival, slip: (rival.slip ?? 0) * 0.5 }
      return engine('rival').ask({
        moves: moves.map((m) => m.lan), go: slip ? 'depth 8 movetime 600' : rival.go, options: options(slip ? { go: '', fuzz: 1 } : rival),
        done: (best, lines) => setReply({ n, move: (slip && flawed(at, lines, t.flaws)) || answer(soft, best, lines, moves, 'none') }),
      })
    }
    const known = (game!.want || Math.random() < 0.9) && habit(sans, eloOf(game!.level!), game!.want)
    if (known) { setReply({ n, move: new Chess(moves.at(-1)?.after ?? START).move(known).lan }); return }
    const stop = engine('rival').ask({
      moves: moves.map((m) => m.lan), go: rival.go, options: options(rival),
      done: (best, lines) => {
        setReply({ n, move: answer(rival, best, lines, moves, game!.taste ?? coach().taste) })
      },
    })
    return stop
  }, [thinking, sans]) // eslint-disable-line
  // Il attend que la note de notre coup soit affichée et dite.
  const noteReady = !s.coach || !sans.length || !!judged.at(-1)?.verdict
  useEffect(() => {
    if (!thinking || reply?.n !== sans.length) return
    const t0 = performance.now(), move = reply.move; let id = 0
    // Il finit sa phrase, puis il joue.
    const go = () => { const w = performance.now() - t0; if (noteReady ? !speaking() || w > 6000 : w > 2500) addRef.current(move); else id = window.setTimeout(go, 60) }
    id = window.setTimeout(go, 350)
    return () => clearTimeout(id)
  }, [reply, noteReady, thinking]) // eslint-disable-line

  // Classement contre l'ordinateur : une partie jouée sans aide compte une seule fois.
  useEffect(() => {
    const p = player()
    if (review || !p || !game || game.level === undefined || !game.rated || game.helped || !game.id || !st.over || p.last === game.id) return
    const next = settleGame(p, game.id, eloOf(game.level), bare ? 0.5 : game.lost ? (game.lost === game.me ? 0 : 1) : g.isCheckmate() ? (g.turn() === game.me ? 0 : 1) : 0.5)
    save('joueur', next); note('v', 0)
    setNews((o) => [`Ton classement : ${next.elo} (${next.delta! < 0 ? '−' : '+'}${Math.abs(next.delta!)}).`, ...o])
  }, [st.over]) // eslint-disable-line

  // Ton double suit tes résultats contre lui. Une partie avec un indice ou un coup repris ne compte pas.
  const [moved, setMoved] = useState<readonly [number, number]>()
  useEffect(() => {
    if (review || !own || !game || game.level === undefined || game.month || game.helped || !game.id || !st.over || sans.length < 10) return
    setMoved(settleMirror(game.id, eloOf(game.level), bare ? 0.5 : game.lost ? (game.lost === game.me ? 0 : 1) : g.isCheckmate() ? (g.turn() === game.me ? 0 : 1) : 0.5))
  }, [st.over]) // eslint-disable-line

  // Garde les parties finies, et la précision une fois l'analyse complète.
  useEffect(() => {
    if (!game || !sans.length || !st.over) return
    if (!review && !playedOnce.current) { playedOnce.current = true; playedToday() }
    if (!review) keep({ id: game.id ?? 0, sans, me: game.level === undefined ? undefined : game.me, level: game.level, result: st.text, helped: !!game.helped, who: vs ? guide.id : undefined })
  }, [st.over, sans]) // eslint-disable-line

  const cut = (n: number) => { setSans(sans.slice(0, n)); setPly(n); setShown(undefined); setNews([]); setClosed(undefined); setGame(game && { ...game, helped: true, lost: undefined, quit: undefined, drawn: undefined }) }
  /** Rejouer depuis un coup passé : la suite d'avant est remplacée. */
  const branch = (m: Parameters<typeof g.move>[0], kept = sans.slice(0, ply)) => {
    const at = replay(kept), done = at.move(m)
    cut(kept.length); setSans([...kept, done.san]); setPly(kept.length + 1)
    if (s.sound) play(at.isCheck() ? 'check' : done.captured ? 'capture' : 'move')
  }
  /** Retour à mon coup précédent. Rien n'est effacé : les flèches ramènent les coups d'après, et jouer autre chose les remplace. */
  const undo = () => {
    let n = ply - 1
    while (vs && n > 0 && (n % 2 ? 'b' : 'w') !== game.me) n--
    setShown(undefined); setPly(Math.max(0, n))
  }
  const turn = live ? g.turn() : ply % 2 ? 'b' : 'w'
  const mineAt = shownPly(ply, vs, game?.me, moves.length)
  const seen = s.coach && game && mineAt ? judged[mineAt - 1] : undefined
  const over = live && st.over
  const track = shown && trackOf(shown)
  const next = track?.moves[shown!.step]
  // L'analyse ne s'arrête jamais : la barre suit aussi les coups montrés par le coach.
  const shownFen = track && (shown!.step ? track.moves[shown!.step - 1].after : track.fen)
  useEffect(() => {
    if (!shownFen || target !== undefined || s.bar === 'off') return
    const at = new Chess(shownFen); if (at.isGameOver()) return
    return engine('judge').ask({ fen: shownFen, moves: [], go: 'depth 14 movetime 400', options: ['setoption name MultiPV value 2'], info: (l) => l.depth >= 8 && setStream({ fen: shownFen, pv: l.pv, score: at.turn() === 'b' ? negate(l.score) : l.score }), done: () => {} })
  }, [shownFen, target]) // eslint-disable-line
  const free = !!game && !review && !game.rated, asking = vs && free && turn === game.me && !(live && (st.over || thinking))
  const tip = asking && hints ? notes[keys[ply]]?.[0].move : undefined
  const why = useMemo(() => (seen?.verdict && isError(seen.verdict.cat) && notes[keys[mineAt - 1]] && notes[keys[mineAt]] ? explain(seen.move, notes[keys[mineAt - 1]], notes[keys[mineAt]], seen.verdict) : undefined), [seen?.verdict]) // eslint-disable-line
  const facing = vs && !review && !st.over, coached = s.coach && facing && live && !thinking && !game.rated
  const care = useMemo(() => {
    if (!coached) return
    const risk = remind(fen), name = last && motifs(last)[0]
    if (own) return risk?.text.startsWith('Attention') ? risk : undefined
    return name ? { text: `Mon coup ${french(last.san)} : ${name.toLowerCase()}. ${risk?.text ?? 'Regarde bien ce que je vise.'}`, squares: risk?.squares ?? [] } : risk
  }, [coached, fen])
  /** L'échiquier vivant, jamais en partie classée ni en ligne. */
  const living = s.living && facing && live && !game.rated, shine = living && seen?.verdict && ['best', 'great', 'excellent', 'brilliant'].includes(seen.verdict.cat) && (mineAt === ply || last?.to !== seen.move.to) ? seen.move.to : undefined
  const danger = useMemo(() => (living && !thinking && !st.over ? remind(fen) : undefined), [living, thinking, fen, st.over])
  const names = useMemo(() => (book && vs ? named(book, moves.slice(0, ply).map((m) => m.after)) : undefined), [book, vs, moves, ply])
  const flipped = vs || review ? (game!.me === 'b') !== game!.flip : s.side === 'turn' ? turn === 'b' : s.side === 'b'
  const text = !live ? (free && (!vs || turn === game.me) ? 'Rejoue ton coup, ou avance avec la flèche' : `Coup ${ply} sur ${sans.length}`) : vs && !st.over ? (thinking ? `${who} réfléchit. Prépare déjà ton coup !` : `À toi de jouer${g.isCheck() ? ' : échec au roi' : ''}`) : st.text

  // Sur téléphone, le texte défile au-dessus de l'échiquier : il repart du haut à chaque nouvelle explication.
  useEffect(() => { document.querySelector('.play aside')?.scrollTo(0, 0) }, [shown?.track, !!shown, sans.length])
  const attempt = (at: string, first?: { from: Square; to: Square; promotion?: string }) => { setTrial({ fen: at, first }); if (facing && game && !game.helped) setGame({ ...game, helped: true }) }
  /** Même sur un bon coup, on peut voir ce qui était encore mieux. */
  const pre = mineAt ? notes[keys[mineAt - 1]] : undefined, post = mineAt ? notes[keys[mineAt]] : undefined
  const better = seen?.verdict && !isError(seen.verdict.cat) && pre?.[0].move && post && pre[0].move !== seen.move.lan
    ? () => { setShown({ x: explain(seen.move, pre, post, seen.verdict!), track: 'best', step: 0, mild: true }) } : undefined
  const lines = useMemo(() => keys.map((k) => notes[k]), [keys, notes])
  /** Dans une scène : mon essai, comparé au meilleur coup. */
  const guess = (m: { from: Square; to: Square; promotion?: string }) => {
    if (!scene) return
    const tried = new Chess(moves[scene.i].before).move(m), top = lines[scene.i]![0]
    if (s.sound) play(tried.captured ? 'capture' : 'move')
    if (tried.lan === top.move || tried.san.endsWith('#')) return setScene({ ...scene, tried, quiz: 'yes' })
    setScene({ ...scene, tried, quiz: undefined })
    if (new Chess(tried.after).isGameOver()) return setScene({ ...scene, tried, quiz: 'no' })
    engine('judge').ask({ fen: tried.after, moves: [], go: 'depth 14 movetime 500', options: ['setoption name MultiPV value 1'], done: (_, l) => setScene((o) => (o && o.tried === tried ? { ...o, quiz: l[0] && win(top.score) - win(negate(l[0].score)) <= 0.05 ? 'yes' : 'no' } : o)) })
  }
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

  const mePlayer = player(), names2 = review?.names
  const jump = (n: number) => { setShown(undefined); setScene(undefined); setPly(n) }
  const watch = (i: number, x: Scene['x']) => { setShown(undefined); setPly(i + 1); setScene({ i, x, at: 0 }); document.querySelector('.play aside')?.scrollTo(0, 0); scrollTo({ top: 0, behavior: 'smooth' }) }
  /** Répond à une demande : ouverture, niveau, style, plan, avantage. Rien qui aide en partie classée. */
  const request = (text: string) => {
    const w = understand(text), tell = (text: string) => { setShown(undefined); setTold({ n: sans.length, text }) }, up = (x: Partial<Game>) => setGame({ ...game, ...x })
    setMore(false); setOffer(undefined); setPly(sans.length)
    if (!w) return tell(LOST)
    if (w.open) {
      const o = wished(w.open)!, fit = o.lines.find((l) => sans.every((m, i) => l.moves[i] === m)), fresh = sans.length === 0 || (sans.length < 3 && w.color === game.me && !!fit)
      if (!fresh) { save('souhait', text); return tell(`D’accord, ${o.name}. Cette partie est déjà lancée : je la garde pour la prochaine.`) }
      up({ want: w.open, me: w.color! })
      return tell(`D’accord, ${o.name}. ${o.lines[0].moves.length && sans.length === 0 && w.color === 'w' ? `Commence par ${french(o.lines[0].moves[0])}.` : 'C’est parti.'}`)
    }
    if (w.ask && ['edge', 'plan', 'hint', 'undo'].includes(w.ask) && game.rated) return tell('Partie compétitive : je ne t’aide pas. On en reparle juste après.')
    if (w.level || w.by) {
      if (own) return tell('Je suis ton double : mon niveau suit le tien. Bats-moi, et je monterai.')
      if (game.rated) return tell('En partie compétitive, mon niveau ne change pas en route.')
      const n = Math.max(MIN, Math.min(MAX, Math.round((w.level ?? eloOf(game.level!) + w.by!) / 50) * 50)); up({ level: n, taste: w.taste ?? game.taste }); return tell(`Entendu. Je joue maintenant à ${n} Elo.`)
    }
    if (w.taste) { up({ taste: w.taste }); return tell({ attack: 'Tu l’auras voulu : j’attaque.', solid: 'Très bien, je joue solide.', trade: 'Je vais échanger des pièces dès que possible.', pawns: '', none: '' }[w.taste]) }
    if (w.color) { if (sans.length) { save('souhait', text); return tell('Pour changer de couleur, il faut une nouvelle partie. Je m’en souviendrai.') } up({ me: w.color }); return tell('C’est noté, on échange.') }
    if (w.ask === 'vary') { up({ want: undefined }); return tell('Je connais plus de quarante ouvertures. Je choisis celles que tu as le moins vues.') }
    if (w.ask === 'draw') { if (!thinking) setOffer({ n: sans.length }); return }
    if (w.ask === 'undo') return undo()
    if (w.ask === 'hint') { if (asking || !thinking) { setHint({ key: fen, n: Math.max(1, hints) }); setTold(undefined); up({ helped: true }) } return }
    const here = notes[keys[sans.length]]?.[0], mine = here && (g.turn() === game.me ? here.score : negate(here.score))
    if (!mine) return tell('Laisse-moi une seconde pour regarder, et redemande-moi.')
    up({ helped: true })
    if (w.ask === 'edge') { const cp = 'mate' in mine ? mine.mate * 9999 : mine.cp, a = Math.abs(cp); return tell(a < 50 ? 'C’est équilibré. Tout reste à jouer.' : `${cp > 0 ? 'Tu es' : 'Je suis'} ${a < 150 ? 'un peu mieux' : a < 400 ? 'nettement mieux' : 'en position de gagner'}.`) }
    const known = OPENINGS.find((o) => o.side === game.me && sans.length > 3 && o.lines.some((l) => sans.slice(0, 6).every((m, i) => l.moves[i] === m)))
    if (known && PLANS[known.id] && sans.length < 24) return tell(`${PLANS[known.id].goal} ${PLANS[known.id].keys[0]}`)
    tell(here.move && g.turn() === game.me ? clue(new Chess(g.fen()).move(here.move), 1) : 'Améliore ta pièce la moins active, et garde ton roi à l’abri.')
  }
  const seat = (c: 'w' | 'b') => {
    const shared = { side: c, s, moves: moves.slice(0, ply), time: time?.(c) }, i = c === 'w' ? 0 : 1
    if (names2) { const n = names2[i], mine = n === 'Toi' || (!!self.flag && n === self.name); return <Seat {...shared} name={mine ? self.name : n} flag={mine ? self.flag : undefined} face={mine ? <Avatar src={self.photo} name={self.name} /> : n === DOUBLE.name || COACHS.some((c) => c.name === n) ? <Face who={n === DOUBLE.name ? 'double' : COACHS.find((c) => c.name === n)!.id} /> : undefined} /> }
    if (!vs) return <Seat {...shared} name={c === 'w' ? 'Blancs' : 'Noirs'} face={<span className={'camp ' + c} aria-hidden />} />
    return c === game.me ? <Seat {...shared} name={self.name} flag={self.flag} sub={mePlayer?.elo} face={<Avatar src={self.photo} name={self.name} />} />
      : <Seat {...shared} name={who} flag={own ? self.flag : 'fr'} sub={eloOf(game.level!)} face={<Face />} />
  }
  const quit = () => { if (sans.length < 2) { cut(0); setGame(null) } else { setPly(sans.length); setGame({ ...game, lost: vs ? game.me : g.turn(), quit: true }) } }
  const finale = over && !review && game && closed !== game.id && sans.length > 1 && (
        <End title={bare || g.isDraw() ? 'Partie nulle' : vs ? ((game.lost ?? g.turn()) === game.me ? `${who} a gagné` : 'Tu as gagné !') : `Les ${(game.lost ?? g.turn()) === 'w' ? 'Noirs' : 'Blancs'} ont gagné`}
          why={game.quit ? 'Par abandon' : game.lost ? 'Au temps' : g.isCheckmate() ? 'Par échec et mat' : st.text} won={bare || g.isDraw() ? undefined : (game.lost ?? g.turn()) !== game.me}
          elo={vs && game.rated ? player()?.elo : undefined} delta={vs && player()?.last === game.id ? player()?.delta : undefined}
          all={s.coach ? judged : []} total={s.coach ? sans.length : 0} me={vs ? game.me : undefined} s={s} flipped={flipped} share={{ sans, foe: vs ? `${own ? 'mon double' : who}, ${eloOf(game.level!)} Elo` : undefined }} onReview={s.coach ? () => setClosed(game.id) : undefined} onClose={() => setClosed(game.id)}>
          <button onClick={() => { cut(0); setNotes({}); setGame({ ...game, helped: false, lost: undefined, quit: undefined, drawn: undefined, want: undefined, id: Date.now(), level: vs && own ? near(twin(game.month).elo) : game.level, me: vs ? (game.me === 'w' ? 'b' : 'w') : game.me }) }}>Revanche</button>
          <button onClick={() => { cut(0); setGame(null) }}>Nouvelle partie</button>
        </End>
      )
  if (game.table && !vs && !review) return (
    <TableTop turn={g.turn()} check={g.isCheck()} over={st.over ? st.text : undefined} time={time} n={sans.length} onUndo={() => cut(sans.length - 1)} onDraw={() => setGame({ ...game, drawn: true })} onResign={(c) => setGame({ ...game, lost: c, quit: true })} onNew={() => { cut(0); setGame(null) }}
      board={<Board facing fen={g.fen()} last={moves.at(-1)} flipped={false} s={s} onMove={st.over ? undefined : add} />}>{finale}</TableTop>
  )
  return (
    <main className={'play game' + (s.bar === 'off' ? ' nobar' : '') + (!vs || review || game.time ? ' seats' : '') + (st.over ? ' done' : '')}>
      <Bar title={review ? 'Partie revue' : vs ? who : 'Face à face'} sub={game.level === undefined ? undefined : `${eloOf(game.level)} Elo, ${game.rated ? 'compétitive' : 'non compétitive'}`} />
      {s.bar !== 'off' && <EvalBar ev={shown ? (stream?.fen === shownFen ? stream : ev) : ev} ended={live && g.isCheckmate()} flipped={flipped} s={s} set={set} classic={facing} me={vs ? game.me : undefined} plain />}
      <div className="table">
        {seat(flipped ? 'w' : 'b')}
        {show && scene ? (
          <Board fen={show.fen} last={show.last} flipped={flipped} s={s} alive={show.alive} onMove={show.open ? guess : undefined}
            arrow={scene.quiz === 'told' && show.last ? { from: show.last.from, to: show.last.to, bad: false } : undefined} />
        ) : track ? (
          <Board peek="all" onMove={shown!.track === 'mech' || (facing && game.rated) ? undefined
            : free ? (new Chess(shownFen).turn() === game.me ? (m) => branch(m, [...sans.slice(0, shown!.track === 'best' ? mineAt - 1 : mineAt), ...track.moves.slice(0, shown!.step).map((x) => x.san)]) : undefined) : (m) => attempt(shown!.step ? track.moves[shown!.step - 1].after : track.fen, m)} fen={shown!.step ? track.moves[shown!.step - 1].after : track.fen} flipped={flipped} s={s}
            last={shown!.step ? track.moves[shown!.step - 1] : shown!.track === 'punish' ? moves[mineAt - 1] : undefined}
            arrow={next && { from: next.from, to: next.to, bad: shown!.track === 'punish' && shown!.step % 2 === 0 }} />
        ) : (
          <Board fen={fen} last={last} flipped={flipped} s={s} own={facing && live ? game.me : undefined}
            onMove={review ? undefined : live ? (!st.over && !thinking ? add : undefined) : free && (!vs || turn === game.me) ? branch : undefined} peek="all"
            warn={living ? undefined : care?.squares} alive={living ? { tremble: danger?.text.startsWith('Attention') ? danger.squares : undefined, glow: shine, feel: true } : undefined}
            hint={tip && hints > 1 ? (tip.slice(0, 2) as Square) : undefined}
            arrow={tip && hints > 2 ? { from: tip.slice(0, 2) as Square, to: tip.slice(2, 4) as Square, bad: false } : undefined}
            badge={seen?.verdict && (mineAt === ply || last?.to !== seen.move.to) ? { sq: seen.move.to, cat: seen.verdict.cat } : undefined} />
        )}
        {seat(flipped ? 'b' : 'w')}
      </div>
      <aside>
        <div className="voice">
        {shown ? (
          <Explain shown={shown} set={setShown} onTry={!review ? undefined : () => attempt(shown.step ? track!.moves[shown.step - 1].after : track!.fen)} onReplay={!free ? undefined : () => cut(mineAt - 1)} onClose={() => jump(sans.length)} />
        ) : (
          <>
            <div className={'headline' + (vs && !st.over ? ' plain' : '')}>
              <p className="status" role="status">{text}</p>
              {extra}
            </div>
            {names && names[game.me] && !st.over && <p className="soft opening">{names[game.me]}</p>}
            {failed && <p role="alert">Stockfish n’a pas pu démarrer. Recharge la page ou essaie un navigateur plus récent.</p>}
            {st.over && s.coach && sans.length > 0 ? (
              <Film all={judged} lines={lines} me={vs ? game.me : undefined} helped={!!game.helped} news={news} at={scene ? scene.i + 1 : ply} onGo={jump} onScene={watch}
                learns={vs && !review && (moved && moved[0] !== moved[1] ? <p className="soft">Son niveau suit le tien : {moved[0]} → <b>{moved[1]}</b></p> : true)}
                names={review ? review.names : vs ? (game.me === 'w' ? ['Toi', who] : [who, 'Toi']) : ['Blancs', 'Noirs']}
                scene={scene && <Stage scene={scene} move={moves[scene.i]} me={moves[scene.i].color} onNext={(() => { const k = three(judged, lines, vs ? game.me : undefined).find((k) => k.x && k.i !== scene.i); return k && (() => watch(k.i, k.x!)) })()} set={(x) => { setScene(x); if (!x) setPly(sans.length) }}
                  onExplain={() => { setPly(scene.i + 1); setScene(undefined); setShown({ x: scene.x, track: 'punish', step: 0 }) }} />}>
                {!live && seen && <CoachCard onBest={better} move={seen.move} verdict={seen.verdict} x={why} n={mineAt} news={[]} one={why && short(why, seen.move.color)} streak={0}
                  onExplain={() => { if (why) setShown({ x: why, track: 'punish', step: 0 }) }} />}
              </Film>
            ) : told?.n === sans.length && live && !st.over ? (
              <section className="coach" aria-live="polite"><Says key={told.text} mood="happy" quiet><Talk quiet keep={3}>{told.text}</Talk></Says></section>
            ) : offer?.n === sans.length && live && !st.over ? (
              <section className="coach" aria-live="polite"><Says key={offer.no} mood="calm" quiet><Talk quiet>{offer.no ?? 'Une nulle ? Laisse-moi regarder la position.'}</Talk></Says></section>
            ) : tip ? (
              <section className="coach" aria-live="polite"><Says key={hints} mood="calm"><Talk keep={3} small={hints < 3 ? line('hint', hints - 1) : undefined}>{hints < 3 ? clue(new Chess(fen).move(tip), hints) : reason(new Chess(fen).move(tip), undefined, game.me).replace('Tu joues', 'Je jouerais')}</Talk></Says></section>
            ) : !seen ? facing && (own ? <Meeting known={twin().known} enough={ENOUGH} living={living} month={game.month} /> : s.coach && <Welcome elo={eloOf(game.level!)} streak={flame().n} care={care?.text} />) : (
              <CoachCard onBest={better} move={seen.move} verdict={seen.verdict} x={why} n={mineAt} news={news} care={care?.text} one={why && short(why, game.me)}
                streak={streaks(judged.slice(0, mineAt).filter((x) => x.move.color === seen.move.color)).now}
                onExplain={() => { if (why) { setShown({ x: why, track: 'punish', step: 0 }); scrollTo({ top: 0, behavior: 'smooth' }) } }} />
            )}
          </>
        )}
        </div>
        <>
          <div className={'extra' + (more ? ' open' : '')} onClick={(e) => { if ((e.target as HTMLElement).closest('.tools > *') || e.target === e.currentTarget) setMore(false) }}><div className="sheet">
            <button className="shut" onClick={() => setMore(false)}>Fermer</button>
            {facing && s.coach && <Ask onAsk={request} ideas={sans.length < 2 ? ['Joue la française', 'Surprends-moi', 'Joue plus doucement'] : game.rated ? ['Joue la sicilienne', 'Je propose nulle'] : ['Qui est mieux ?', 'Quel est mon plan ?', 'Joue plus fort']} />}
            {sans.length > 0 && (
              <ol className="moves" ref={list}>
                {sans.map((m, i) => (
                  <li key={i}>
                    {i % 2 === 0 && <span>{i / 2 + 1}.</span>}
                    <button aria-current={i === ply - 1 || undefined} onClick={() => jump(i + 1)}>{french(m)}{s.coach && mark(judged[i])}</button>
                  </li>
                ))}
              </ol>
            )}
            <div className="tools">
              {st.over && !review && <button className="main" onClick={() => { cut(0); setGame(null) }}><Icon name="plus" />Nouvelle</button>}
              {st.over && !review && free && sans.length > 0 && <button onClick={undo}><Icon name="undo" />Reprendre</button>}
              {review && <button onClick={() => attempt(fen)}><Icon name="fork" />Tester</button>}
              <button onClick={() => (vs || review ? setGame({ ...game, flip: !game.flip }) : set({ side: flipped ? 'w' : 'b' }))}><Icon name="flip" />Tourner</button>
              {st.over && sans.length > 0 && <a className="button" href={`#libre=${encodeURIComponent(fen)}`}><Icon name="search" />Explorer</a>}
              {review && <button onClick={onClose}><Icon name="list" />Mes parties</button>}
            </div>
            {s.bar !== 'off' && sans.length > 0 && vs && <details className="edge"><summary>Qui a l’avantage, et pourquoi ?</summary><Factors ev={ev} me={game.me} /></details>}
          </div></div>
          {sans.length > 0 && <div className="walk"><Steps at={ply} end={sans.length} go={jump} /></div>}
          {!review && !st.over && <Tools start={sans.length < 2} onQuit={quit}
            onDraw={vs ? (live && !thinking && !asked ? () => { setTold(undefined); setShown(undefined); setOffer({ n: sans.length }) } : undefined) : () => { setPly(sans.length); setGame({ ...game, drawn: true }) }}
            onHint={vs && free ? () => { setTold(undefined); setShown(undefined); setHint({ key: fen, n: hints + 1 }); setOffer(undefined); setGame({ ...game, helped: true }) } : undefined} hints={hints} busy={!asking}
            onBack={free && ply > (vs && game.me === 'b' ? 1 : 0) ? undo : undefined}>
            {ply < sans.length && <button className="phone" onClick={() => setPly(ply + 1)}><Icon name="redo" />Avancer</button>}
            <button className="phone" aria-expanded={more} onClick={() => setMore(true)}><Icon name="more" />Plus</button>
          </Tools>}
        </>
      </aside>
      {finale}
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
  const [time, setTime] = useState<Pace | undefined>(() => load<Pace | null>('cadence', null) ?? undefined)
  const [face, setFace] = useState(() => load('face', matchMedia('(max-width: 820px)').matches ? 'table' : 'turn'))
  const [me, setMe] = useState<'w' | 'b' | '?'>(() => load('couleur', 'w'))
  // Une demande faite pendant la partie d'avant est gardée pour celle-ci.
  const [wish, setWish] = useState<{ open?: string; taste?: Taste; text?: string }>({})
  const request = (text: string) => {
    const w = understand(text), o = wished(w?.open), n = w?.level || w?.by ? Math.max(MIN, Math.min(MAX, Math.round((w.level ?? elo + w.by!) / 50) * 50)) : elo
    if (!w || (w.ask && w.ask !== 'vary')) return setWish({ ...wish, text: w ? 'Ça, demande-le-moi pendant la partie.' : LOST })
    setElo(n); if (w.color) setMe(w.color)
    setWish({ open: w.ask === 'vary' ? undefined : w.open ?? wish.open, taste: w.taste ?? wish.taste, text: o ? `D’accord, ${o.name}. ${w.mine ? 'Tu la joues, et je te réponds.' : `Tu auras les ${w.color === 'w' ? 'Blancs' : 'Noirs'}, et je la joue contre toi.`}` : w.ask === 'vary' ? 'Je connais plus de quarante ouvertures. Tu verras bien laquelle.' : w.taste ? { attack: 'Tu l’auras voulu : je vais attaquer.', solid: 'Je jouerai solide.', trade: 'J’échangerai des pièces dès que possible.', pawns: '', none: '' }[w.taste] : n !== elo ? `Entendu, je jouerai à ${n} Elo.` : 'C’est noté.' })
  }
  useEffect(() => { const t = load('souhait', ''); if (t && !two) { save('souhait', ''); request(t) } }, []) // eslint-disable-line
  const start = () => {
    save('couleur', me); save('cadence', time ?? null)
    if (two) { save('face', face); set({ side: face === 'turn' ? 'turn' : 'w' }); if (face === 'table') void document.documentElement.requestFullscreen?.().catch(() => {}) }
    onStart({ time, rated: false, table: two && face === 'table', level: two ? undefined : elo, me: me === '?' ? (Math.random() < 0.5 ? 'w' : 'b') : me, flip: false, id: Date.now(), ...(two ? {} : { want: wish.open, taste: wish.taste }) })
  }
  if (two) return (
    <div className="setup">
      <h1>Face à face</h1>
      <p>Deux joueurs, un seul écran.</p>
      <div className="modes" role="radiogroup" aria-label="Comment jouez-vous ?">{FACES.map(([v, n, sub]) => <button key={v} role="radio" aria-checked={face === v} onClick={() => setFace(v)}><Sketch kind={v} /><span><strong>{n}</strong><small>{sub}</small></span></button>)}</div>
      <TimePick free value={time} onPick={setTime} />
      <button className="main big" onClick={start}>Commencer</button>
      <a href="#coach">Plutôt contre {call(who)}</a>
    </div>
  )
  if (guide === 'double') return <Mirror resume={resume} me={me} setMe={setMe} time={time} setTime={setTime} goal={coach} onStart={(elo, month) => { save('couleur', me); save('cadence', time ?? null); onStart({ time, rated: false, level: elo, month, me: me === '?' ? (Math.random() < 0.5 ? 'w' : 'b') : me, flip: false, id: Date.now() }) }} />
  const mine_ = mine?.elo ?? 500, near = (d: number) => Math.max(MIN, Math.min(MAX, Math.round((mine_ + d) / 50) * 50))
  return (
    <div className="setup wide">
      <section className="stage">
        <div className="meet-coach"><button className="again-say" aria-label={`Écouter ${who.name}`} title="Écouter" onClick={() => speak(who.hello, who.id)}><Face who={who.id} mood="happy" live hi /></button><blockquote key={who.id + wish.text}><Written>{wish.text ?? who.hello}</Written></blockquote><Mute who={who.id} /></div>
        <div className="about" key={who.id}><h1>{who.name}, <span>{who.title[0].toLowerCase() + who.title.slice(1)}</span></h1><p>{who.trait}. Style de jeu : {STYLE[who.taste].toLowerCase()}. Ses ouvertures changent à chaque partie.{!voiced(who.id) && ' Sa voix n’est pas encore enregistrée.'}</p></div>
        <Ask open onAsk={request} ideas={['Joue la française', 'Je veux jouer la sicilienne', 'Attaque-moi', 'Surprends-moi']} />
        <div className="coaches" role="group" aria-label="Choisis ton coach">{COACHS.map((c) => <button key={c.id} aria-pressed={c.id === who.id} onClick={() => { set({ guide: c.id }); speak(c.hello, c.id) }}><Face who={c.id} />{c.name}</button>)}</div>
        <button className="link" onClick={() => set({ guide: 'double' })}>Revenir à ton double</button>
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
        <TimePick free value={time} onPick={setTime} />
        <p className="soft small">Contre le coach, ton Elo ne bouge jamais. Pour le compétitif, joue <a href="#en-ligne">en ligne</a>.</p>
        <button className="main big" onClick={start}>{resume ? 'Nouvelle partie' : `Jouer contre ${who.name}`}</button>
        {coach && <Goal />}
      </section>
    </div>
  )
}
/** Avant une partie contre ton double : ce qu'il sait déjà de toi, et à quel point il te ressemble. */
function Mirror({ resume, me, setMe, time, setTime, goal, onStart }: { resume?: () => void; me: 'w' | 'b' | '?'; setMe: (c: 'w' | 'b' | '?') => void; time?: Pace; setTime: (p?: Pace) => void; goal: boolean; onStart: (elo: number, month?: boolean) => void }) {
  const ago = useMemo(monthAgo, []), [month, setMonth] = useState(false), t = useMemo(() => twin(month), [month]), [book, setBook] = useState<Book>()
  useEffect(() => { let on = true; void openings().then((b) => on && setBook(b)); return () => { on = false } }, [])
  const list = book ? (['w', 'b'] as const).flatMap((c) => favourites(book, t.games.map((g) => ({ review: g })), c).slice(0, 1).map(([name]) => ({ c, name }))) : []
  const when = new Date(ago.from * 864e5).toLocaleDateString('fr', { timeZone: 'UTC', day: 'numeric', month: 'long' })
  return (
    <div className="setup wide">
      <section className="stage twin">
        <header><Face who="double" live /><div><h1>Ton double</h1><p>{near(t.elo)} Elo{month ? ', toi il y a un mois' : ', comme toi'}</p></div></header>
        <dl>
          <div><dt>Ses ouvertures</dt><dd>{list.length ? list.map((x) => <span key={x.c}><i className={'camp ' + x.c} aria-hidden />{x.name}</span>) : 'Il les apprendra dans tes parties.'}</dd></div>
          <div><dt>Son point faible</dt><dd>{t.top ? MECH[t.top].weak[0].toUpperCase() + MECH[t.top].weak.slice(1) : 'Pas encore assez d’erreurs relevées pour le dire.'}</dd></div>
        </dl>
        <div className="known"><p><b>{t.known}</b> partie{t.known > 1 ? 's' : ''} étudiée{t.known > 1 ? 's' : ''}</p><progress max={ENOUGH} value={Math.min(ENOUGH, t.known)} aria-label={`${t.known} parties sur ${ENOUGH}`} /><p>{t.known < ENOUGH ? `Encore approximatif : il te ressemblera vraiment à partir d’une vingtaine.` : 'Il te connaît bien. Corrige un défaut, et il le perd aussi.'}</p></div>
      </section>
      <section className="setup form">
        {resume && <div className="banner"><span>Partie en cours</span><button className="main" onClick={resume}>Reprendre</button></div>}
        <fieldset>
          <legend>Quel toi ?</legend>
          <div className="row pair-of"><button aria-pressed={!month} onClick={() => setMonth(false)}>Aujourd’hui</button><button aria-pressed={month} disabled={!ago.ready} onClick={() => setMonth(true)}>Il y a un mois</button></div>
          {!ago.ready && <p className="soft small">« Il y a un mois » arrivera le {when} : le site ne te suit pas depuis assez longtemps.</p>}
        </fieldset>
        <fieldset>
          <legend>Ta couleur</legend>
          <div className="row three">{([['w', 'Blancs'], ['?', 'Hasard'], ['b', 'Noirs']] as const).map(([v, n]) => <button key={v} aria-pressed={me === v} onClick={() => setMe(v)}>{n}</button>)}</div>
        </fieldset>
        <TimePick free value={time} onPick={setTime} />
        <button className="main big" onClick={() => onStart(near(t.elo), month || undefined)}>{resume ? 'Nouvelle partie' : 'Jouer contre ton double'}</button>
        {goal && <Goal />}
        <p className="soft small">Tu préfères un coach ? Choisis-le dans les <a href="#parametres">paramètres</a>.</p>
      </section>
    </div>
  )
}
const STYLE = { attack: 'Attaquant', solid: 'Solide', trade: 'Simplifie la position', pawns: 'Avance ses pions', none: 'Équilibré' }

const FACES = [['table', 'Posé sur la table', 'L’écran devient un vrai échiquier : chacun a ses pièces face à lui'], ['turn', 'Côte à côte', 'L’échiquier se retourne tout seul à chaque tour'], ['w', 'Sans tourner', 'Les Blancs restent toujours en bas']] as const
const Sketch = ({ kind }: { kind: string }) => (
  <svg viewBox="0 0 48 48" aria-hidden><rect x="13" y="6" width="22" height="36" rx="4" /><path className="grid-lines" d="M16 15h16v16H16zM16 23h16M24 15v16" />{kind === 'table' ? <path className="mark" d="M20 10h8M20 38h8M6 20v8M42 20v8" /> : kind === 'turn' ? <path className="mark" d="M7 30a14 14 0 0 1 0-12M4 20l3-3 3 3M41 18a14 14 0 0 1 0 12M38 28l3 3 3-3" /> : <path className="mark" d="M20 38h8" />}</svg>
)
