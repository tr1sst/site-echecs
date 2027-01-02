import { Chess, type Move, type Square } from 'chess.js'
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Board } from './Board'
import { ended, explain, isError, judge, MECH, type Cause, type Verdict } from './coach'
import { Badge, Note, Explain, Goal, Meeting, Ready, trackOf, type Shown } from './Panneau'
import { Engine } from './engine'
import { keep } from './history'
import { Steps } from './Steps'
import { Bar, Tools } from './Tools'
import { Seat, useMe } from './Seat'
import { Avatar } from './Avatar'
import { EvalBar, Factors, type Eval } from './EvalBar'
import { useClocks, type Pace } from './Clocks'
import { End } from './End'
import { ENOUGH, flawed, monthAgo, opening, slips, twin, type When } from './double'
import { colds } from './enquete'
import { Results, useInquiry } from './Moments'
import { left, may, ON, spend } from './limites'
import { Film, short, Snares, three, Stage, useScene, type Scene } from './Film'
import { habit, meet, wished } from './repertoire'
import { LOST, understand, wonders } from './demande'
import { useAdvisor } from './Prof'
import { zones } from './cases'
import { Ask } from './Ask'
import { PLANS } from './cours'
import { BOT, DOUBLE, Face, Versus, line, Says, Talk, Tinted } from './Reflet'
import { TimePick } from './TimePick'
import { played as noted, habit as usual } from './rythme'
import { TableTop } from './TableTop'
import { Icon } from './Icon'
import { OPENINGS } from './openings'
import { Free } from './Free'
import { answer, type Taste } from './rival'
import { clue, reason, safer } from './facts'
import { eloOf, level, LOW, MAX, MIN, negate, options, win, type Line } from './levels'
import { named, openings, print, type Book } from './names'
import { mirror, note, playedToday, player, settleGame, settleMirror, stumble } from './player'
import type { Slip } from './puzzles'
import { done as analysed } from './judge'
import { record, type Judged } from './progress'
import { favourites } from './preferees'
import { french, replay, status } from './rules'
import { aims, fates, offers, pickSnare, ready, scores, settle, snares, type Snare, type Trap } from './pieges'
import { hasPlus, load, save, type Settings } from './settings'
import { play } from './sound'

const near = (n: number) => Math.max(MIN, Math.min(MAX, Math.round(n / 50) * 50))
const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'
/** `level` : Elo de l'ordinateur. Absent : partie à deux sur le même écran. */
type Veil = 'jetons' | 'vide'
type Game = { level?: number; me: 'w' | 'b'; flip: boolean; helped?: boolean; id?: number; time?: Pace; lost?: 'w' | 'b'; quit?: boolean; drawn?: boolean
  /** Classée : l'Elo change, et rien n'aide. */
  rated?: boolean
  /** Ce qu'on a demandé à ton double : une ouverture (repertoire.ts), une façon de jouer. */
  want?: string; taste?: Taste
  /** Les fautes qu'il cherche à me faire commettre, et les pièges déjà tendus. */
  aim?: Cause[]; traps?: Trap[]
  /** Quel toi en face : il y a un mois, ou en mieux. Absent : aujourd'hui. */
  when?: When
  /** Contre l'ordinateur, à un Elo choisi. Absent : contre ton double. */
  bot?: boolean
  /** À l'aveugle, pour s'entraîner à voir l'échiquier de tête (InCheck Plus). */
  veil?: Veil
  /** Le téléphone est posé à plat entre les deux joueurs. */
  table?: boolean }
type Notes = Record<string, Line[]>

const savedMoves = () => {
  const m = load<string[]>('partie', [])
  try { replay(m); return m } catch { return [] }
}

/** Une partie finie que l'on revoit, sans pouvoir la modifier. */
export type Review = { sans: string[]; me?: 'w' | 'b'; names: [string, string]; result: string; id?: string }

export function Play({ s, set, review, onClose, extra, two, pick, bot }: { bot?: boolean; s: Settings; set: (p: Partial<Settings>) => void; review?: Review; onClose?: () => void; extra?: ReactNode; two?: boolean; pick?: boolean }) {
  const [sans, setSans] = useState<string[]>(() => review?.sans ?? savedMoves())
  const [game, setGame] = useState<Game | null>(() => review ? { me: review.me ?? 'w', flip: false } : load<Game | null>('adversaire', sans.length ? { me: 'w', flip: false } : null))
  const [ply, setPly] = useState(sans.length)
  
  const [notes, setNotes] = useState<Notes>(() => (review ? Object.fromEntries(analysed) : load('analyses', {})))
  const [stream, setStream] = useState<Eval>()
  const [book, setBook] = useState<Book>()
  const [shown, setShown] = useState<Shown>()
  const [hint, setHint] = useState({ key: '', n: 0 })
  const [news, setNews] = useState<string[]>([])
  const [failed, setFailed] = useState(false)
  const [reply, setReply] = useState<{ n: number; move: string; trap?: Trap }>()
  const engines = useRef<{ judge?: Engine; rival?: Engine }>({})
  const g = useMemo(() => replay(sans), [sans])
  const moves = useMemo(() => g.history({ verbose: true }) as Move[], [g])
  // Au temps : perdu, sauf si l'adversaire n'a plus que son roi.
  const bare = !!game?.drawn || !!game?.lost && !game.quit && g.board().flat().filter((p) => p && p.color !== game.lost).length === 1
  const st = review ? { over: true, text: review.result } : game?.drawn ? { over: true, text: 'Nulle par accord.' } : game?.quit && game.lost ? { over: true, text: game.level !== undefined ? 'Tu as abandonné.' : `Les ${game.lost === 'w' ? 'Blancs' : 'Noirs'} ont abandonné.` } : game?.lost ? { over: true, text: bare ? 'Temps écoulé, mais il ne reste qu’un roi : partie nulle.' : `Temps écoulé. Les ${game.lost === 'w' ? 'Noirs' : 'Blancs'} ont gagné.` } : status(g)
  /** Suite essayée par le joueur, à côté de la partie. */
  const [trial, setTrial] = useState<{ fen: string; first?: { from: Square; to: Square; promotion?: string } }>()
  const who = game?.bot ? BOT : DOUBLE, they = game?.bot ? 'L’ordinateur' : DOUBLE, self = useMe(), [more, setMore] = useState(false), [peep, setPeep] = useState(false)
  useEffect(() => { if (peep) { const t = setTimeout(() => setPeep(false), 2000); return () => clearTimeout(t) } }, [peep])
  /** Nulle proposée à ton double : à quel coup, puis ce qu'il en dit. */
  const [offer, setOffer] = useState<{ n: number; no?: string }>()
  const time = useClocks(game?.id ?? 0, review ? undefined : game?.time, sans.length, !st.over, (lost) => game && setGame({ ...game, lost }))
  /** Sa réponse à une demande, tant que la position ne change pas. */
  const [told, setTold] = useState<{ n: number; text: string }>()
  const [closed, setClosed] = useState<number>() // menu de fin déjà fermé
  const live = ply === sans.length
  const last = moves[ply - 1]
  const fen = last?.after ?? START
  /** Ton double suit un seul joueur : contre l'ordinateur, ou dans une de mes parties en ligne. */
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

  // Analyse : d'abord la position affichée, puis celles qui manquent encore.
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

  // Ton double accepte la nulle si la partie est avancée et qu'il n'est pas mieux.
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
      if (move.color !== game.me || !verdict || !isError(verdict.cat) || verdict.loss <= 0.1 || noted.current.has(keys[i + 1]) || colds()[move.before]) return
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
    if (game!.bot) {
      const known = (game!.want || Math.random() < 0.9) && habit(sans, game!.level!, game!.want)
      if (known) { setReply({ n, move: new Chess(moves.at(-1)?.after ?? START).move(known).lan }); return }
      return engine('rival').ask({ moves: moves.map((m) => m.lan), go: rival.go, options: options(rival), done: (best, lines) => setReply({ n, move: answer(rival, best, lines, moves, game!.taste) }) })
    }
    const t = twin(game!.when), mine = !game!.want && opening(t, sans)
    if (mine) { setReply({ n, move: new Chess(moves.at(-1)?.after ?? START).move(mine).lan }); return }
    if (t.games.length < 3 || game!.want) { const k = habit(sans, eloOf(game!.level!), game!.want); if (k) { setReply({ n, move: new Chess(moves.at(-1)?.after ?? START).move(k).lan }); return } }
    // Ses fautes sont les tiennes : elles remplacent une partie des étourderies ordinaires de ce niveau.
    const slip = slips(t, n), at = moves.at(-1)?.after ?? START, soft = { ...rival, slip: (rival.slip ?? 0) * 0.5 }
    const wide = options({ go: '', fuzz: 1 }), traps = game!.traps ?? []
    let off = () => {}
    const plain = () => { off = engine('rival').ask({
      moves: moves.map((m) => m.lan), go: slip ? 'depth 8 movetime 600' : rival.go, options: options(slip ? { go: '', fuzz: 1 } : rival),
      done: (best, lines) => setReply({ n, move: (slip && flawed(at, lines, t.flaws)) || answer(soft, best, lines, moves, game!.taste) }),
    }) }
    // Un piège : parmi ses bons coups, il cherche celui qui rend ta faute habituelle tentante.
    if (slip || !game!.aim?.length || !ready(traps, n)) plain()
    else off = engine('rival').ask({ moves: moves.map((m) => m.lan), go: 'depth 8 movetime 400', options: wide, done: (_, lines) => {
      const list = offers(lines).map((m) => new Chess(at).move(m)).filter((m) => !new Chess(m.after).isGameOver()), found: Snare[] = []
      const look = (i: number) => {
        if (i < list.length) { off = engine('rival').ask({ fen: list[i].after, moves: [], go: 'depth 8 movetime 200', options: wide, done: (_, l) => { found.push(...snares(list[i], l, moves)); look(i + 1) } }); return }
        const x = pickSnare(found, game!.aim!, traps, n)
        if (x) setReply({ n, move: x.move, trap: { n: n + 1, cause: x.cause, bad: x.bad } }); else plain()
      }
      look(0)
    } })
    return () => off()
  }, [thinking, sans]) // eslint-disable-line
  // Il attend que la note de notre coup soit affichée.
  const noteReady = !s.coach || !sans.length || !!judged.at(-1)?.verdict
  useEffect(() => {
    if (!thinking || reply?.n !== sans.length) return
    const t0 = performance.now(), { move, trap } = reply; let id = 0
    const go = () => { const w = performance.now() - t0; if (noteReady || w > 2500) { addRef.current(move); if (trap) setGame((o) => o && { ...o, traps: [...(o.traps ?? []), trap] }) } else id = window.setTimeout(go, 60) }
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
    if (review || !game || game.level === undefined || game.bot || game.when === 'mois' || game.helped || !game.id || !st.over || sans.length < 10) return
    setMoved(settleMirror(game.id, eloOf(game.level), bare ? 0.5 : game.lost ? (game.lost === game.me ? 0 : 1) : g.isCheckmate() ? (g.turn() === game.me ? 0 : 1) : 0.5))
  }, [st.over]) // eslint-disable-line

  const fate = useMemo(() => fates(game?.traps ?? [], moves, (i) => !judged[i]?.verdict || isError(judged[i].verdict!.cat)), [game?.traps, moves, judged])
  // Les pièges évités comptent une fois par partie, sans aide, quand l'analyse est finie.
  const allSeen = judged.length > 0 && judged.every((x) => x.verdict)
  useEffect(() => {
    if (review || !game?.id || !st.over || !s.coach || game.helped || !allSeen || !fate.length || load('pieges-vu', 0) === game.id) return
    save('pieges-vu', game.id)
    for (const c of new Set(fate.map((t) => t.cause))) settle(c, fate.filter((t) => t.cause === c).map((t) => t.fell))
  }, [st.over, allSeen]) // eslint-disable-line

  // Garde les parties finies, et la précision une fois l'analyse complète.
  useEffect(() => {
    if (!game || !sans.length || !st.over) return
    if (!review && !playedOnce.current) { playedOnce.current = true; playedToday() }
    if (!review) keep({ id: game.id ?? 0, sans, me: game.level === undefined ? undefined : game.me, level: game.level, result: st.text, helped: !!game.helped, who: vs ? (game.bot ? 'ordinateur' : 'double') : undefined })
  }, [st.over, sans]) // eslint-disable-line

  const cut = (n: number) => { setSans(sans.slice(0, n)); setPly(n); setShown(undefined); setNews([]); setClosed(undefined); setGame(game && { ...game, helped: true, traps: game.traps?.filter((t) => t.n <= n), lost: undefined, quit: undefined, drawn: undefined }) }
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
  // L'analyse ne s'arrête jamais : la barre suit aussi les coups montrés.
  const shownFen = track && (shown!.step ? track.moves[shown!.step - 1].after : track.fen)
  useEffect(() => {
    if (!shownFen || target !== undefined || s.bar === 'off') return
    const at = new Chess(shownFen); if (at.isGameOver()) return
    return engine('judge').ask({ fen: shownFen, moves: [], go: 'depth 14 movetime 400', options: ['setoption name MultiPV value 2'], info: (l) => l.depth >= 8 && setStream({ fen: shownFen, pv: l.pv, score: at.turn() === 'b' ? negate(l.score) : l.score }), done: () => {} })
  }, [shownFen, target]) // eslint-disable-line
  const free = !!game && !review && !game.rated, asking = vs && free && turn === game.me && !(live && (st.over || thinking))
  const tip = asking && hints ? safer(notes[keys[ply]], fen)?.move : undefined
  const why = useMemo(() => (seen?.verdict && isError(seen.verdict.cat) && notes[keys[mineAt - 1]] && notes[keys[mineAt]] ? explain(seen.move, notes[keys[mineAt - 1]], notes[keys[mineAt]], seen.verdict) : undefined), [seen?.verdict]) // eslint-disable-line
  const facing = vs && !review && !st.over
  /** L'échiquier vivant, seulement contre ton double : jamais contre l'ordinateur, en partie classée ni en ligne. */
  const living = s.living && facing && !game.bot && live && !game.rated, shine = living && seen?.verdict && ['best', 'great', 'excellent', 'brilliant'].includes(seen.verdict.cat) && (mineAt === ply || last?.to !== seen.move.to) ? seen.move.to : undefined
  const names = useMemo(() => (book && vs ? named(book, moves.slice(0, ply).map((m) => m.after)) : undefined), [book, vs, moves, ply])
  const flipped = vs || review ? (game!.me === 'b') !== game!.flip : s.side === 'turn' ? turn === 'b' : s.side === 'b'
  const text = !live ? (free && (!vs || turn === game.me) ? 'Rejoue ton coup, ou avance avec la flèche' : `Coup ${ply} sur ${sans.length}`) : vs && !st.over ? (thinking ? `${they} réfléchit. Prépare déjà ton coup !` : `À toi de jouer${g.isCheck() ? ' : échec au roi' : ''}`) : st.text

  // Sur téléphone, le texte défile au-dessus de l'échiquier : il repart du haut à chaque nouvelle explication.
  useEffect(() => { document.querySelector('.play aside')?.scrollTo(0, 0) }, [shown?.track, !!shown, sans.length])
  const attempt = (at: string, first?: { from: Square; to: Square; promotion?: string }) => { setTrial({ fen: at, first }); if (facing && game && !game.helped) setGame({ ...game, helped: true }) }
  /** Même sur un bon coup, on peut voir ce qui était encore mieux. */
  const pre = mineAt ? notes[keys[mineAt - 1]] : undefined, post = mineAt ? notes[keys[mineAt]] : undefined
  const better = seen?.verdict && !isError(seen.verdict.cat) && pre?.[0].move && post && pre[0].move !== seen.move.lan
    ? () => { setShown({ x: explain(seen.move, pre, post, seen.verdict!), track: 'best', step: 0, mild: true }) } : undefined
  const lines = useMemo(() => keys.map((k) => notes[k]), [keys, notes])
  const inq = useInquiry({ id: review ? review.id : game?.id ? String(game.id) : undefined, on: st.over && s.coach && (!review || !!review.me) && (!!review || game?.level !== undefined), all: judged, lines, me: review ? review.me : game?.me, engine: () => engine('judge') })
  // Une partie finie, expliquée : elle compte une fois, le jour où son bilan s'ouvre.
  const told3 = review ? review.id ?? sans.join(' ').slice(0, 90) : String(game?.id ?? ''), film = ON && !!game && st.over && s.coach && (!!review || closed === game.id) && !inq.hide && judged.length > 0 && judged.every((x) => x.verdict)
  const ia = useAdvisor(facing && free && s.coach)
  // Le conseil reste affiché jusqu'au coup suivant du joueur ; les cases ne s'allument que sur sa position.
  const counsel = ia.talk && game && ia.talk.game === (game.id ?? 0) && facing && live && (!ia.talk.a && !ia.talk.error || (sans.length >= ia.talk.n && sans.length - ia.talk.n < 3)) ? ia.talk : undefined
  const lit = counsel?.a && counsel.fen === g.fen() ? zones(counsel.a, game!.me) : undefined
  const plain = ON && st.over && !may('explication', told3)
  useEffect(() => { if (film && !plain) spend('explication', told3) }, [film]) // eslint-disable-line
  const topSan = plain && seen?.verdict && pre?.[0].move && pre[0].move !== seen.move.lan ? french(new Chess(seen.move.before).move(pre[0].move).san) : undefined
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
      <Setup bot={bot} set={set} coach={s.coach} two={two} resume={pick && game && !st.over && sans.length ? () => { location.hash = 'jouer' } : undefined} onStart={(x) => {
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
  const watch = (i: number, x: Scene['x']) => { if (plain) return jump(i + 1); setShown(undefined); setPly(i + 1); setScene({ i, x, at: 0 }); document.querySelector('.play aside')?.scrollTo(0, 0); scrollTo({ top: 0, behavior: 'smooth' }) }
  /** Répond à une demande : ouverture, niveau, style, plan, avantage. Rien qui aide en partie classée. */
  const request = (text: string) => {
    const w = understand(text), tell = (text: string) => { setShown(undefined); setTold({ n: sans.length, text }) }, up = (x: Partial<Game>) => setGame({ ...game, ...x })
    setMore(false); setOffer(undefined); setPly(sans.length)
    if (ia.open && wonders(text)) {
      if (ia.busy) return
      if (g.turn() !== game.me) return tell('Une seconde, je joue. Repose-moi ta question juste après.')
      setTold(undefined); setShown(undefined); up({ helped: true })
      return ia.ask(text, { game: game.id ?? 0, n: sans.length, fen: g.fen(), played: sans.slice(-12).join(' '), me: game.me, best: safer(notes[keys[sans.length]], g.fen()) })
    }
    ia.clear()
    if (!w) return tell(ia.spent ? `Ta question du jour à l’IA est déjà posée. ${LOST.replace('Là, je ne te suis pas. ', '')}` : LOST)
    if (w.open) {
      const o = wished(w.open)!, fit = o.lines.find((l) => sans.every((m, i) => l.moves[i] === m)), fresh = sans.length === 0 || (sans.length < 3 && w.color === game.me && !!fit)
      if (!fresh) { save('souhait', text); return tell(`D’accord, ${o.name}. Cette partie est déjà lancée : je la garde pour la prochaine.`) }
      up({ want: w.open, me: w.color! })
      return tell(`D’accord, ${o.name}. ${o.lines[0].moves.length && sans.length === 0 && w.color === 'w' ? `Commence par ${french(o.lines[0].moves[0])}.` : 'C’est parti.'}`)
    }
    if (w.ask && ['edge', 'plan', 'hint', 'undo'].includes(w.ask) && game.rated) return tell('Partie compétitive : je ne t’aide pas. On en reparle juste après.')
    if ((w.level || w.by) && game.bot) {
      const n = Math.max(LOW, Math.min(MAX, Math.round((w.level ?? game.level! + w.by!) / 50) * 50))
      up({ level: n, helped: game.helped || sans.length > 0 }); return tell(`Entendu, je joue maintenant à ${n} Elo.`)
    }
    if (w.level || w.by) {
      return tell('Mon niveau suit le tien : bats-moi, et je monterai. Pour plus dur, choisis « Toi en mieux » à la prochaine partie.')
    }
    if (w.taste) { up({ taste: w.taste }); return tell({ attack: 'Tu l’auras voulu : j’attaque.', solid: 'Très bien, je joue solide.', trade: 'Je vais échanger des pièces dès que possible.', pawns: '', none: '' }[w.taste]) }
    if (w.color) { if (sans.length) { save('souhait', text); return tell('Pour changer de couleur, il faut une nouvelle partie. Je m’en souviendrai.') } up({ me: w.color }); return tell('C’est noté, on échange.') }
    if (w.ask === 'vary') { up({ want: undefined }); return tell('Je connais plus de quarante ouvertures. Je choisis celles que tu as le moins vues.') }
    if (w.ask === 'draw') { if (!thinking) setOffer({ n: sans.length }); return }
    if (w.ask === 'undo') return undo()
    if (w.ask === 'hint') { if (asking || !thinking) { setHint({ key: fen, n: Math.max(1, hints) }); setTold(undefined); up({ helped: true }) } return }
    const here = safer(notes[keys[sans.length]], g.fen()), mine = here && (g.turn() === game.me ? here.score : negate(here.score))
    if (!mine) return tell('Laisse-moi une seconde pour regarder, et redemande-moi.')
    up({ helped: true })
    if (w.ask === 'edge') { const cp = 'mate' in mine ? mine.mate * 9999 : mine.cp, a = Math.abs(cp); return tell(a < 50 ? 'C’est équilibré. Tout reste à jouer.' : `${cp > 0 ? 'Tu es' : 'Je suis'} ${a < 150 ? 'un peu mieux' : a < 400 ? 'nettement mieux' : 'en position de gagner'}.`) }
    const known = OPENINGS.find((o) => o.side === game.me && sans.length > 3 && o.lines.some((l) => sans.slice(0, 6).every((m, i) => l.moves[i] === m)))
    if (known && PLANS[known.id] && sans.length < 24) return tell(`${PLANS[known.id].goal} ${PLANS[known.id].keys[0]}`)
    tell(here.move && g.turn() === game.me ? clue(new Chess(g.fen()).move(here.move), 1) : 'Améliore ta pièce la moins active, et garde ton roi à l’abri.')
  }
  const seat = (c: 'w' | 'b') => {
    const shared = { side: c, s, moves: moves.slice(0, ply), time: time?.(c) }, i = c === 'w' ? 0 : 1
    if (names2) { const n = names2[i], mine = n === 'Toi' || (!!self.flag && n === self.name); return <Seat {...shared} name={mine ? self.name : n} flag={mine ? self.flag : undefined} face={mine ? <Avatar src={self.photo} name={self.name} /> : n === DOUBLE ? <Face /> : n === BOT ? <Versus value><Face /></Versus> : undefined} /> }
    if (!vs) return <Seat {...shared} name={c === 'w' ? 'Blancs' : 'Noirs'} face={<span className={'camp ' + c} aria-hidden />} />
    return c === game.me ? <Seat {...shared} name={self.name} flag={self.flag} sub={mePlayer?.elo} face={<Avatar src={self.photo} name={self.name} />} />
      : <Seat {...shared} name={who} flag={game.bot ? undefined : self.flag} sub={eloOf(game.level!)} face={<Face />} />
  }
  const quit = () => { if (sans.length < 2) { cut(0); setGame(null) } else { setPly(sans.length); setGame({ ...game, lost: vs ? game.me : g.turn(), quit: true }) } }
  const { hide } = inq
  const finale = over && !review && game && closed !== game.id && sans.length > 1 && (
        <End bot={game.bot} title={bare || g.isDraw() ? 'Partie nulle' : vs ? ((game.lost ?? g.turn()) === game.me ? `${they} a gagné` : 'Tu as gagné !') : `Les ${(game.lost ?? g.turn()) === 'w' ? 'Noirs' : 'Blancs'} ont gagné`}
          why={game.quit ? 'Par abandon' : game.lost ? 'Au temps' : g.isCheckmate() ? 'Par échec et mat' : st.text} won={bare || g.isDraw() ? undefined : (game.lost ?? g.turn()) !== game.me}
          elo={vs && game.rated ? player()?.elo : undefined} delta={vs && player()?.last === game.id ? player()?.delta : undefined}
          all={s.coach ? judged : []} total={s.coach ? sans.length : 0} me={vs ? game.me : undefined} s={s} flipped={flipped} share={{ sans, foe: vs ? `${game.bot ? 'l’ordinateur' : 'mon double'}, ${eloOf(game.level!)} Elo` : undefined }} onReview={s.coach ? () => setClosed(game.id) : undefined} onClose={() => setClosed(game.id)}>
          <button onClick={() => { const when = game.when && !left('double') ? undefined : game.when; if (when) spend('double', String(Date.now())); cut(0); setNotes({}); setGame({ ...game, when, helped: false, lost: undefined, quit: undefined, drawn: undefined, want: undefined, traps: undefined, time: vs ? undefined : game.time, aim: vs && !game.bot ? aims(twin(when), s.living) : undefined, id: Date.now(), level: vs && !game.bot ? near(twin(when).elo) : game.level, me: vs ? (game.me === 'w' ? 'b' : 'w') : game.me }) }}>Revanche</button>
          <button onClick={() => { cut(0); setGame(null) }}>Nouvelle partie</button>
        </End>
      )
  if (game.table && !vs && !review) return (
    <TableTop turn={g.turn()} check={g.isCheck()} over={st.over ? st.text : undefined} time={time} n={sans.length} onUndo={() => cut(sans.length - 1)} onDraw={() => setGame({ ...game, drawn: true })} onResign={(c) => setGame({ ...game, lost: c, quit: true })} onNew={() => { cut(0); setGame(null) }}
      board={<Board facing fen={g.fen()} last={moves.at(-1)} flipped={false} s={s} onMove={st.over ? undefined : add} />}>{finale}</TableTop>
  )
  return (
    <Versus value={!!game.bot}><main className={'play game' + (s.bar === 'off' || hide ? ' nobar' : '') + (!vs || review || game.time ? ' seats' : '') + (st.over ? ' done' : '')}>
      <Bar title={review ? 'Partie revue' : vs ? who : 'Face à face'} sub={game.level === undefined ? undefined : `${eloOf(game.level)} Elo, ${game.rated ? 'compétitive' : 'non compétitive'}`} />
      {s.bar !== 'off' && !hide && <EvalBar ev={shown ? (stream?.fen === shownFen ? stream : ev) : ev} ended={live && g.isCheckmate()} flipped={flipped} s={s} set={set} classic={facing} me={vs ? game.me : undefined} plain />}
      <div className="table">
        {seat(flipped ? 'w' : 'b')}
        {inq.board ? <Board {...inq.board} flipped={flipped} s={s} /> : show && scene ? (
          <Board fen={show.fen} last={show.last} teach={{ move: show.last }} flipped={flipped} s={s} alive={show.alive} onMove={show.open ? guess : undefined}
            arrow={scene.quiz === 'told' && show.last ? { from: show.last.from, to: show.last.to, bad: false } : undefined} />
        ) : track ? (
          <Board peek="all" teach={st.over && shown!.step ? { move: track.moves[shown!.step - 1] } : undefined} onMove={shown!.track === 'mech' || (facing && game.rated) ? undefined
            : free ? (new Chess(shownFen).turn() === game.me ? (m) => branch(m, [...sans.slice(0, shown!.track === 'best' ? mineAt - 1 : mineAt), ...track.moves.slice(0, shown!.step).map((x) => x.san)]) : undefined) : (m) => attempt(shown!.step ? track.moves[shown!.step - 1].after : track.fen, m)} fen={shown!.step ? track.moves[shown!.step - 1].after : track.fen} flipped={flipped} s={s}
            last={shown!.step ? track.moves[shown!.step - 1] : shown!.track === 'punish' ? moves[mineAt - 1] : undefined}
            arrow={next && { from: next.from, to: next.to, bad: shown!.track === 'punish' && shown!.step % 2 === 0 }} />
        ) : (
          <Board veil={st.over || peep || !live ? undefined : game.veil} fen={fen} last={last} flipped={flipped} s={s} own={facing && live ? game.me : undefined}
            onMove={review ? undefined : live ? (!st.over && !thinking ? add : undefined) : free && (!vs || turn === game.me) ? branch : undefined} peek="all"
            alive={living ? { glow: shine, feel: true } : undefined} zones={lit}
            hint={tip && hints > 1 ? (tip.slice(0, 2) as Square) : undefined}
            arrow={tip && hints > 2 ? { from: tip.slice(0, 2) as Square, to: tip.slice(2, 4) as Square, bad: false } : undefined}
            badge={!hide && seen?.verdict && (mineAt === ply || last?.to !== seen.move.to) ? { sq: seen.move.to, cat: seen.verdict.cat } : undefined} />
        )}
        {seat(flipped ? 'b' : 'w')}
      </div>
      <aside>
        <div className="voice">
        {shown ? (
          <Explain shown={shown} set={setShown} onTry={!review ? undefined : () => attempt(shown.step ? track!.moves[shown.step - 1].after : track!.fen)} onReplay={!free ? undefined : () => cut(mineAt - 1)} onClose={() => jump(sans.length)} />
        ) : (
          <>
            {!inq.board && <div className={'headline' + (vs && !st.over ? ' plain' : '')}>
              <p className="status" role="status">{text}</p>
              {extra}
            </div>}
            {names && names[game.me] && !st.over && <p className="soft opening">{names[game.me]}</p>}
            {failed && <p role="alert">Stockfish n’a pas pu démarrer. Recharge la page ou essaie un navigateur plus récent.</p>}
            {st.over && s.coach && sans.length > 0 ? (
              <Film plain={plain} all={judged} lines={lines} me={vs ? game.me : undefined} helped={!!game.helped} news={news} at={scene ? scene.i + 1 : ply} onGo={jump} onScene={watch}
                learns={vs && !review && (moved && moved[0] !== moved[1] ? <p className="soft">Son niveau suit le tien : {moved[0]} → <b>{moved[1]}</b></p> : true)}
                snares={vs && !review && !!game.aim?.length && <Snares aim={game.aim[0]} list={fate} lines={lines} all={judged} helped={!!game.helped} onScene={watch} />}
                inquiry={inq.panel} offer={inq.offer} results={inq.results && <Results list={inq.results} lines={lines} me={game.me} onScene={watch} onGo={jump} />}
                names={review ? review.names : vs ? (game.me === 'w' ? ['Toi', who] : [who, 'Toi']) : ['Blancs', 'Noirs']}
                scene={scene && <Stage scene={scene} move={moves[scene.i]} me={moves[scene.i].color} onNext={(() => { const k = three(judged, lines, vs ? game.me : undefined).find((k) => k.x && k.i !== scene.i); return k && (() => watch(k.i, k.x!)) })()} set={(x) => { setScene(x); if (!x) setPly(sans.length) }}
                  onExplain={() => { setPly(scene.i + 1); setScene(undefined); setShown({ x: scene.x, track: 'punish', step: 0 }) }} />}>
                {!live && seen && <Note onBest={plain ? undefined : better} top={topSan} move={seen.move} verdict={seen.verdict} x={plain ? undefined : why} n={mineAt} news={[]} one={!plain && why ? short(why, seen.move.color) : undefined}
                  onExplain={() => { if (why) setShown({ x: why, track: 'punish', step: 0 }) }} />}
              </Film>
            ) : counsel ? (
              <section className="prof" aria-label="Réponse de l’IA" aria-live="polite">
                {counsel.a ? <div className="reponse"><small><Icon name="bot" />{counsel.q}</small><p><Tinted on={lit}>{counsel.a}</Tinted></p></div>
                  : counsel.error ? <p role="alert">{counsel.error}</p> : <p className="soft">{counsel.q}<br /><span className="cherche">L’IA réfléchit…</span></p>}
              </section>
            ) : told?.n === sans.length && live && !st.over ? (
              <section className="coach" aria-live="polite"><Says key={told.text} mood="happy" quiet><Talk keep={3}>{told.text}</Talk></Says></section>
            ) : offer?.n === sans.length && live && !st.over ? (
              <section className="coach" aria-live="polite"><Says key={offer.no} mood="calm" quiet><Talk>{offer.no ?? 'Une nulle ? Laisse-moi regarder la position.'}</Talk></Says></section>
            ) : tip ? (
              <section className="coach" aria-live="polite"><Says key={hints} mood="calm"><Talk keep={3} small={hints < 3 ? line('hint', hints - 1) : undefined}>{hints < 3 ? clue(new Chess(fen).move(tip), hints) : reason(new Chess(fen).move(tip), undefined, game.me).replace('Tu joues', 'Je jouerais')}</Talk></Says></section>
            ) : !seen ? facing && (game.bot ? <Ready elo={game.level!} /> : <Meeting known={twin().known} enough={ENOUGH} living={living} when={game.when} traps={!!game.aim?.length} />) : (
              <Note onBest={better} move={seen.move} verdict={seen.verdict} x={why} n={mineAt} news={news} one={why && short(why, game.me)}
                onExplain={() => { if (why) { setShown({ x: why, track: 'punish', step: 0 }); scrollTo({ top: 0, behavior: 'smooth' }) } }} />
            )}
          </>
        )}
        </div>
        {!hide && <>
          <div className={'extra' + (more ? ' open' : '')} onClick={(e) => { if ((e.target as HTMLElement).closest('.tools > *') || e.target === e.currentTarget) setMore(false) }}><div className="sheet">
            <button className="shut" onClick={() => setMore(false)}>Fermer</button>
            {facing && s.coach && <Ask to={game.bot ? 'l’ordinateur' : undefined} hint={ia.open ? 'Demande un conseil…' : undefined} max={ia.open ? 200 : undefined} onAsk={request} ideas={sans.length < 2 ? ['Joue la française', 'Attaque-moi', 'Surprends-moi'] : ia.open ? ['Un conseil ?', 'Pourquoi il joue ça ?', 'Attaque-moi'] : game.bot ? ['Joue plus fort', 'Joue plus doucement', 'Attaque-moi'] : game.rated ? ['Joue la sicilienne', 'Je propose nulle'] : ['Qui est mieux ?', 'Quel est mon plan ?', 'Attaque-moi']} />}
            {ia.open && sans.length > 1 && <p className="soft avis-ia">{ia.once ? 'Un conseil de l’IA par jour. ' : ''}L’IA peut se tromper.</p>}
            {sans.length > 0 && (
              <ol className="moves" ref={list}>
                {sans.map((m, i) => (
                  <li key={i}>
                    {i % 2 === 0 && <span>{i / 2 + 1}.</span>}
                    <button aria-current={i === ply - 1 || undefined} onClick={() => jump(i + 1)}>{french(m)}{s.coach && !hide && mark(judged[i])}</button>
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
            {s.bar !== 'off' && !hide && sans.length > 0 && vs && <details className="edge"><summary>Qui a l’avantage, et pourquoi ?</summary><Factors ev={ev} me={game.me} /></details>}
          </div></div>
          {sans.length > 0 && <div className="walk"><Steps at={ply} end={sans.length} go={jump} /></div>}
          {!review && !st.over && <Tools start={sans.length < 2} onQuit={quit}
            onDraw={vs ? (live && !thinking && !asked ? () => { setTold(undefined); setShown(undefined); setOffer({ n: sans.length }) } : undefined) : () => { setPly(sans.length); setGame({ ...game, drawn: true }) }}
            onHint={vs && free ? () => { setTold(undefined); if (!ia.busy) ia.clear(); setShown(undefined); setHint({ key: fen, n: hints + 1 }); setOffer(undefined); setGame({ ...game, helped: true }) } : undefined} hints={hints} busy={!asking}
            onBack={free && ply > (vs && game.me === 'b' ? 1 : 0) ? undo : undefined}>
            {game.veil && <button aria-pressed={peep} onClick={() => setPeep(true)}><Icon name="eye" />Jeter un œil</button>}
            {ply < sans.length && <button className="phone" onClick={() => setPly(ply + 1)}><Icon name="redo" />Avancer</button>}
            <button className="phone" aria-expanded={more} onClick={() => setMore(true)}><Icon name="more" />Plus</button>
          </Tools>}
        </>}
      </aside>
      {finale}
    </main></Versus>
  )
}

/** Le coup commenté : le dernier du joueur, au plus tard celui affiché. */
function shownPly(ply: number, vs: boolean, me: 'w' | 'b' | undefined, n: number) {
  const p = vs && (ply % 2 ? 'w' : 'b') !== me ? ply - 1 : ply
  return p > 0 && p <= n ? p : 0
}
function mark({ verdict }: Judged) {
  return verdict ? <Badge cat={verdict.cat} /> : null
}

function Setup({ bot, coach, set, two, resume, onStart }: { bot?: boolean; coach: boolean; set: (p: Partial<Settings>) => void; two?: boolean; resume?: () => void; onStart: (g: Game) => void }) {
  const [time, setTime] = useState<Pace | undefined>(() => (load<Pace | null>('cadence', null) ? usual() : undefined))
  const [face, setFace] = useState(() => load('face', matchMedia('(max-width: 820px)').matches ? 'table' : 'turn'))
  const [me, setMe] = useState<'w' | 'b' | '?'>(() => load('couleur', 'w'))
  const start = () => {
    save('couleur', me); save('cadence', time ?? null); noted(time)
    { save('face', face); set({ side: face === 'turn' ? 'turn' : 'w' }); if (face === 'table') void document.documentElement.requestFullscreen?.().catch(() => {}) }
    onStart({ time, rated: false, table: face === 'table', me: me === '?' ? (Math.random() < 0.5 ? 'w' : 'b') : me, flip: false, id: Date.now() })
  }
  if (two) return (
    <div className="setup">
      <h1>Face à face</h1>
      <p>Deux joueurs, un seul écran.</p>
      <div className="modes" role="radiogroup" aria-label="Comment jouez-vous ?">{FACES.map(([v, n, sub]) => <button key={v} role="radio" aria-checked={face === v} onClick={() => setFace(v)}><Sketch kind={v} /><span><strong>{n}</strong><small>{sub}</small></span></button>)}</div>
      <TimePick free value={time} onPick={setTime} />
      <button className="main big" onClick={start}>Commencer</button>
      <a href="#double">Plutôt contre ton double</a>
    </div>
  )
  if (bot) return <Machine resume={resume} me={me} setMe={setMe} onStart={(elo, veil) => {
    save('couleur', me); save('ordinateur', elo)
    onStart({ veil, rated: false, level: elo, bot: true, me: me === '?' ? (Math.random() < 0.5 ? 'w' : 'b') : me, flip: false, id: Date.now() })
  }} />
  return <Mirror living={load<Partial<Settings>>('reglages', {}).living ?? true} resume={resume} me={me} setMe={setMe} goal={coach} onStart={(elo, when, aim) => {
    // Une ouverture demandée pendant la partie d'avant est gardée pour celle-ci.
    const wish = understand(load('souhait', '')), c = wish?.color ?? me
    save('souhait', ''); save('couleur', me)
    if (when) spend('double', String(Date.now()))
    onStart({ rated: false, level: elo, when, aim, want: wish?.open, me: c === '?' ? (Math.random() < 0.5 ? 'w' : 'b') : c, flip: false, id: Date.now() })
  }} />
}

/** Avant une partie contre ton double : ce qu'il sait déjà de toi, et à quel point il te ressemble. */
function Mirror({ living, resume, me, setMe, goal, onStart }: { resume?: () => void; me: 'w' | 'b' | '?'; setMe: (c: 'w' | 'b' | '?') => void; goal: boolean; onStart: (elo: number, when?: When, aim?: Cause[]) => void; living: boolean }) {
  const ago = useMemo(monthAgo, []), [when, setWhen] = useState<When>(), t = useMemo(() => twin(when), [when]), [book, setBook] = useState<Book>()
  useEffect(() => { let on = true; void openings().then((b) => on && setBook(b)); return () => { on = false } }, [])
  const list = book ? (['w', 'b'] as const).flatMap((c) => favourites(book, t.games.map((g) => ({ review: g })), c).slice(0, 1).map(([name]) => ({ c, name }))) : []
  const aim = aims(t, living), cured = (Object.keys(scores()) as Cause[]).filter((c) => scores()[c]!.done && !aim.includes(c))
  const day = new Date(ago.from * 864e5).toLocaleDateString('fr', { timeZone: 'UTC', day: 'numeric', month: 'long' })
  return (
    <div className="setup wide">
      <section className="stage twin">
        <header><Face live /><div><h1>Ton double</h1><p>{near(t.elo)} Elo{when === 'mois' ? ', toi il y a un mois' : when ? ', toi en mieux' : ', comme toi'}</p>{!load('photo', '') && <a className="small" href="#parametres">Lui donner ton visage</a>}</div></header>
        <dl>
          <div><dt>Ses ouvertures</dt><dd>{list.length ? list.map((x) => <span key={x.c}><i className={'camp ' + x.c} aria-hidden />{x.name}</span>) : 'Il les apprendra dans tes parties.'}</dd></div>
          {!aim[0] && <div><dt>Son point faible</dt><dd>{when === 'demain' && t.top ? 'Corrigé. À toi d’en faire autant.' : t.top ? MECH[t.top].weak[0].toUpperCase() + MECH[t.top].weak.slice(1) : 'Pas encore assez d’erreurs relevées pour le dire.'}</dd></div>}
          {aim[0] && <div><dt>Ce qu’il vise chez toi</dt><dd>{MECH[aim[0]].weak[0].toUpperCase() + MECH[aim[0]].weak.slice(1)}<small>{t.known < 3 ? 'L’erreur la plus courante : il ne te connaît pas encore.' : 'Il te tendra des pièges, sans te dire quand.'}</small></dd></div>}
          {cured.length > 0 && <div><dt>Corrigé</dt><dd>{cured.map((c) => <span key={c}>{MECH[c].name}</span>)}</dd></div>}
        </dl>
        <div className="known"><p><b>{t.known}</b> partie{t.known > 1 ? 's' : ''} étudiée{t.known > 1 ? 's' : ''}</p><progress max={ENOUGH} value={Math.min(ENOUGH, t.known)} aria-label={`${t.known} parties sur ${ENOUGH}`} /><p>{t.known < ENOUGH ? `Encore approximatif : il te ressemblera vraiment à partir d’une vingtaine.` : 'Il te connaît bien. Corrige un défaut, et il le perd aussi.'}</p></div>
      </section>
      <section className="setup form">
        {resume && <div className="banner"><span>Partie en cours</span><button className="main" onClick={resume}>Reprendre</button></div>}
        <fieldset>
          <legend>Quel toi ?</legend>
          <div className="row three"><button aria-pressed={when === 'mois'} disabled={!ago.ready || !left('double')} onClick={() => setWhen('mois')}>Il y a un mois</button><button aria-pressed={!when} onClick={() => setWhen(undefined)}>Aujourd’hui</button><button aria-pressed={when === 'demain'} disabled={!left('double')} onClick={() => setWhen('demain')}>En mieux</button></div>
          {when === 'demain' && <p className="soft small">200 Elo de plus, moitié moins de fautes{t.top ? ', et plus ton point faible' : ''}. Bats-le pour savoir où tu vas.</p>}
          {!left('double') && <p className="soft small">Ta partie de la semaine est jouée. Ton double d’aujourd’hui reste ouvert, autant que tu veux. <a href="#plus">Sans limite avec InCheck Plus</a></p>}
          {!ago.ready && <p className="soft small">« Il y a un mois » arrivera le {day} : le site ne te suit pas depuis assez longtemps.</p>}
        </fieldset>
        <fieldset>
          <legend>Ta couleur</legend>
          <div className="row three">{([['w', 'Blancs'], ['?', 'Hasard'], ['b', 'Noirs']] as const).map(([v, n]) => <button key={v} aria-pressed={me === v} onClick={() => setMe(v)}>{n}</button>)}</div>
        </fieldset>
        <button className="main big" onClick={() => onStart(near(t.elo), when, aim)}>{resume ? 'Nouvelle partie' : 'Jouer contre ton double'}</button>
        {goal && <Goal />}
      </section>
    </div>
  )
}

/** À quoi s'attendre selon l'Elo choisi. */
const FORCE: [number, string][] = [[300, 'Il découvre le jeu et joue souvent au hasard.'], [700, 'Un débutant : il laisse régulièrement des pièces en prise.'], [1100, 'Un joueur occasionnel : il prend ce que tu lui laisses.'], [1500, 'Un joueur régulier : il fait peu de cadeaux.'], [2000, 'Un bon joueur de club : chaque erreur se paie.'], [2500, 'Un niveau de maître : il ne te laissera presque rien.'], [3000, 'Plus fort que presque tous les humains.'], [3001, 'Sa pleine puissance. Aucun humain ne joue à ce niveau.']]
/** Avant une partie contre l'ordinateur : sa force, de 100 à 3000 Elo. */
function Machine({ resume, me, setMe, onStart }: { resume?: () => void; me: 'w' | 'b' | '?'; setMe: (c: 'w' | 'b' | '?') => void; onStart: (elo: number, veil?: Veil) => void }) {
  const [veil, setVeil] = useState<Veil>(), plus = hasPlus(), own = near(mirror()), [elo, setElo] = useState(() => Math.max(LOW, Math.min(MAX, load('ordinateur', own))))
  return (
    <div className="setup wide">
      <section className="stage twin">
        <header><Versus value><Face /></Versus><div><h1>L’ordinateur</h1><p>À toi de choisir sa force</p></div></header>
        <div className="force">
          <output htmlFor="force">{elo}<small>Elo</small></output>
          <input id="force" type="range" min={LOW} max={MAX} step={50} value={elo} aria-label="Elo de l’ordinateur" onChange={(e) => setElo(+e.target.value)} />
          <div className="ends" aria-hidden><span>{LOW}</span><span>{MAX}</span></div>
          <p>{FORCE.find(([n]) => elo < n)![1]}</p>
        </div>
      </section>
      <section className="setup form">
        {resume && <div className="banner"><span>Partie en cours</span><button className="main" onClick={resume}>Reprendre</button></div>}
        <fieldset>
          <legend>Par rapport à toi</legend>
          <div className="row three">{([['Mon niveau', 0], ['Un défi', 200], ['Très dur', 500]] as const).map(([n, d]) => <button key={n} aria-pressed={elo === Math.min(MAX, own + d)} onClick={() => setElo(Math.min(MAX, own + d))}>{n}</button>)}</div>
        </fieldset>
        <fieldset>
          <legend>Ta couleur</legend>
          <div className="row three">{([['w', 'Blancs'], ['?', 'Hasard'], ['b', 'Noirs']] as const).map(([v, n]) => <button key={v} aria-pressed={me === v} onClick={() => setMe(v)}>{n}</button>)}</div>
        </fieldset>
        <fieldset>
          <legend>À l’aveugle <small className="dore">Plus</small></legend>
          <div className="row three">{([[undefined, 'Non'], ['jetons', 'Jetons'], ['vide', 'Invisible']] as const).map(([v, n]) => <button key={n} disabled={!plus && !!v} aria-pressed={veil === v} onClick={() => setVeil(v)}>{n}</button>)}</div>
          <p className="soft small">{veil === 'jetons' ? 'Toutes les pièces se ressemblent : à toi de te souvenir de qui est qui.' : veil ? 'L’échiquier paraît vide. Tu gardes un bouton pour jeter un œil.' : plus ? 'L’exercice des grands joueurs pour mieux calculer de tête.' : <>L’exercice des grands joueurs pour mieux calculer de tête, avec <a href="#plus">InCheck Plus</a>.</>}</p>
        </fieldset>
        <button className="main big" onClick={() => onStart(elo, veil)}>{resume ? 'Nouvelle partie' : 'Jouer contre l’ordinateur'}</button>
        <p className="soft small">L’Elo est une estimation. Ces parties ne changent pas le niveau de ton double.</p>
      </section>
    </div>
  )
}

const FACES = [['table', 'Posé sur la table', 'L’écran devient un vrai échiquier : chacun a ses pièces face à lui'], ['turn', 'Côte à côte', 'L’échiquier se retourne tout seul à chaque tour'], ['w', 'Sans tourner', 'Les Blancs restent toujours en bas']] as const
const Sketch = ({ kind }: { kind: string }) => (
  <svg viewBox="0 0 48 48" aria-hidden><rect x="13" y="6" width="22" height="36" rx="4" /><path className="grid-lines" d="M16 15h16v16H16zM16 23h16M24 15v16" />{kind === 'table' ? <path className="mark" d="M20 10h8M20 38h8M6 20v8M42 20v8" /> : kind === 'turn' ? <path className="mark" d="M7 30a14 14 0 0 1 0-12M4 20l3-3 3 3M41 18a14 14 0 0 1 0 12M38 28l3 3 3-3" /> : <path className="mark" d="M20 38h8" />}</svg>
)
