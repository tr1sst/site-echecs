import { player } from './player'
import { Chess, validateFen, type Color, type Move, type PieceSymbol, type Square } from 'chess.js'
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { Board, Marks } from './Board'
import { shown } from './cases'
import { Says, Talk, moodOf } from './Reflet'
import { CATS, ended, explain, isError, judge } from './coach'
import { Badge } from './Panneau'
import { describe } from './facts'
import { Engine } from './engine'
import { EvalBar, Factors, type Eval } from './EvalBar'
import { openings, print, type Book } from './names'
import { boardStyle, load, pieceSrc, save, shades, type Settings } from './settings'
import { negate, type Line, type Score } from './levels'
import { french } from './rules'
import { play } from './sound'
import { Steps } from './Steps'
import { Credits } from './Champion'
import { Icon } from './Icon'
import { legend, Seat } from './Seat'
import { comment, TALES } from './recits'

const START = new Chess().fen()
const from = (fen: string, sans: string[]) => { const g = new Chess(fen); for (const m of sans) g.move(m); return g }
const text = (s: Score) => ('mate' in s ? `M${Math.abs(s.mate)}` : `${s.cp > 0 ? '+' : s.cp < 0 ? '−' : ''}${(Math.abs(s.cp) / 100).toFixed(1).replace('.', ',')}`)

/** Depuis « Charger » et « Placer », le chemin du retour. */
export const Back = () => <a href="#analyse">Retour à l’échiquier d’analyse</a>
const Switch = ({ on, label, set }: { on: boolean; label: string; set: (v: boolean) => void }) => <button className="switch" role="switch" aria-checked={on} onClick={() => set(!on)}><i />{label}</button>
export type Story = { id: string; title: string; year: number; names: [string, string]; sans: string[]; peak: number; intro: string; end: string }
type Kept = { base: string; sans: string[]; ply: number }

const Around = ({ on, top, bottom, children }: { on: boolean; top: ReactNode; bottom: ReactNode; children: ReactNode }) => (on ? <div className="table">{top}{children}{bottom}</div> : children)
/** Analyse libre : on joue les deux camps, Stockfish donne ses idées. `back` : retour vers la page qui a ouvert cette position. */
export function Free({ s, set, start, first: opened, flipped, book: opening, back, story }: { s: Settings; set: (p: Partial<Settings>) => void; start?: string; first?: { from: Square; to: Square; promotion?: string }; flipped?: boolean; book?: boolean; back?: ReactNode; story?: Story }) {
  const [kept] = useState<Kept>(() => {
    const fresh = { base: start && validateFen(start).ok ? start : START, sans: [] as string[], ply: 0 }
    if (story) return { ...fresh, sans: story.sans }
    if (start && opened) { fresh.sans = [new Chess(fresh.base).move(opened).san]; fresh.ply = 1 }
    if (start) return fresh
    const k = load<Kept | null>('libre', null)
    try { if (k) { from(k.base, k.sans); return k } } catch { /* sauvegarde abîmée */ }
    return fresh
  })
  const [tab, setTab] = useState<'coups' | 'idees' | 'avantage' | 'ouvertures'>(story ? 'coups' : opening ? 'ouvertures' : 'idees'), explore = tab === 'ouvertures'
  const base = kept.base
  const [sans, setSans] = useState<string[]>(kept.sans)
  const [ply, setPly] = useState(kept.ply)
  const [flip, setFlip] = useState(flipped ?? (!!start && base.split(' ')[1] === 'b'))
  const [on, setOn] = useState(() => load('moteur', true))
  const [book, setBook] = useState<Book>()
  const [copied, setCopied] = useState(false)
  const [notes, setNotes] = useState<Record<string, Line[]>>({})
  const [stream, setStream] = useState<Eval>()
  const [failed, setFailed] = useState(false)
  const engine = useRef<Engine>(undefined)
  useEffect(() => () => { engine.current?.quit(); engine.current = undefined }, [])
  useEffect(() => { let live = true; void openings().then((b) => live && setBook(b)); return () => { live = false } }, [])
  useEffect(() => { if (!back && !story) save('libre', { base, sans, ply }) }, [base, sans, ply]) // eslint-disable-line

  const moves = useMemo(() => from(base, sans).history({ verbose: true }) as Move[], [base, sans])
  const last = moves[ply - 1], fen = last?.after ?? base
  const g = useMemo(() => new Chess(fen), [fen])
  const lines = notes[fen], black = g.turn() === 'b'
  const target = !on ? undefined : last && !notes[last.before] ? last.before : !lines ? fen : undefined
  useEffect(() => {
    if (!target) return
    const at = new Chess(target), done = (l: Line[]) => setNotes((n) => ({ ...n, [target]: l }))
    if (at.isGameOver()) return done(ended(at))
    return (engine.current ??= new Engine(() => setFailed(true))).ask({
      fen: target, moves: [], go: 'depth 18 movetime 900', options: ['setoption name MultiPV value 3'],
      info: (l) => l.depth >= 8 && setStream({ fen: target, pv: l.pv, score: at.turn() === 'b' ? negate(l.score) : l.score }), done: (_, l) => done(l),
    })
  }, [target])
  const now: Eval | undefined = lines ? { fen, pv: lines[0].pv, score: black ? negate(lines[0].score) : lines[0].score } : stream?.fen === fen ? stream : undefined
  const keepEv = useRef<Eval>(undefined)
  if (now) keepEv.current = now
  const verdict = useMemo(() => (on && last && notes[last.before] && lines ? judge(last, notes[last.before], lines, undefined, !!book?.has(print(last.after)), player()?.elo) : undefined), [last, notes, lines, on, book])
  /** Pourquoi ce coup est bon ou mauvais, du point de vue du camp qui vient de le jouer. */
  const why = useMemo(() => {
    if (!verdict || !last || !lines) return
    if (!isError(verdict.cat)) return { text: describe(last, last.color, moves[ply - 2]).text }
    const x = explain(last, notes[last.before], lines, verdict)
    return { text: x.why, reply: x.punish.moves[0] && !x.cause.startsWith('missed') ? x.punish.texts[1].replace('L’adversaire joue', 'La réponse :') : undefined }
  }, [verdict]) // eslint-disable-line
  const should = verdict && verdict.cat !== 'best' && last && notes[last.before]?.[0].move && notes[last.before][0].move !== last.lan ? new Chess(last.before).move(notes[last.before][0].move).san : undefined
  const known = useMemo(() => (explore && book ? g.moves({ verbose: true }).flatMap((m) => { const n = book.get(print(m.after)); return n ? [{ m, n }] : [] }) : []), [explore, book, g])
  const name = book && [...moves.slice(0, ply)].reverse().map((m) => book.get(print(m.after))).find(Boolean)

  // Partie de légende : tant qu'on suit ses coups, le site raconte. Un autre coup ouvre une variante, analysée comme d'habitude.
  const told = !!story && sans.slice(0, ply).every((m, i) => m === story.sans[i]), astray = !!story && sans !== story.sans
  const said = !story || !told ? '' : ply ? comment(story.id, ply, last!, moves[ply - 2]) + (ply === story.sans.length ? ` ${story.end}` : '') : `${story.intro} ${TALES[story.id].why}`
  const named = said ? shown(said, 'w', ply ? 4 : 2).filter((z) => z.key !== last?.to) : undefined
  const [run, setRun] = useState(false)
  useEffect(() => {
    if (!run || !story) return
    if (!told || ply >= story.sans.length) return setRun(false)
    const t = setTimeout(() => setPly(ply + 1), 1200 + said.length * 38)
    return () => clearTimeout(t)
  }, [run, ply, told]) // eslint-disable-line
  const home = () => { const n = sans.findIndex((m, i) => m !== story!.sans[i]); setSans(story!.sans); setPly(Math.min(ply, n < 0 ? ply : n)) }

  const add = (m: string | { from: Square; to: Square; promotion?: string }) => {
    const done = new Chess(fen).move(m), rest = sans.slice(0, ply)
    setRun(false)
    if (told && story!.sans[ply] === done.san) setSans(story!.sans)
    else
    // Rejouer le coup déjà connu garde la suite ; un autre coup ouvre une nouvelle ligne.
    setSans(sans[ply] === done.san ? sans : [...rest, done.san])
    setPly(ply + 1)
    if (s.sound) play(/#/.test(done.san) ? 'end' : /\+/.test(done.san) ? 'check' : done.captured ? 'capture' : 'move')
  }
  const seat = (i: 0 | 1) => story && <Seat name={story.names[i]} face={legend(story.names[i])} side={i ? 'b' : 'w'} moves={moves.slice(0, ply)} s={s} />
  const first = base.split(' ')[1] === 'b' ? 1 : 0, ev = on ? now ?? keepEv.current : undefined, bar = on && s.bar !== 'off', best = on && !explore && !told && lines?.[0].move
  const copy = () => { const x = from(base, sans); void navigator.clipboard.writeText(sans.length ? x.pgn() : fen).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500) }, () => {}) }
  return (
    <main className={'play desk' + (bar ? '' : ' nobar') + (story ? ' seated' : '')}>
      {bar && <EvalBar ev={ev} ended={g.isCheckmate()} flipped={flip} s={s} set={set} plain me={s.barSide} />}
      <Around on={!!story} top={seat(flip ? 0 : 1)} bottom={seat(flip ? 1 : 0)}><Board fen={fen} last={last} zones={named} flipped={flip} s={s} onMove={g.isGameOver() ? undefined : add} peek="all" badge={told ? (ply === story!.peak && last ? { sq: last.to, cat: 'brilliant' } : undefined) : verdict && last ? { sq: last.to, cat: verdict.cat } : undefined}
        arrow={best ? { from: best.slice(0, 2) as Square, to: best.slice(2, 4) as Square, bad: false } : undefined} /></Around>
      <aside>
        {story && <>
          <p className="status">{story.title} <span className="soft">{story.year}</span></p>
          {told && <Says mood={ply === story.peak ? 'wow' : ply === story.sans.length ? 'happy' : 'calm'}><div aria-live="polite"><Talk key={ply} on={named} keep={ply ? 4 : 2} small={ply ? `Coup ${Math.ceil(ply / 2)}, ${ply % 2 ? 'Blancs' : 'Noirs'}${ply === story.peak ? ' : le moment de légende' : ''}` : undefined}>{said}</Talk></div></Says>}
          {told && ply === story.sans.length && <div className="care"><Talk keep={4}>{`Pourquoi c’est une légende. ${TALES[story.id].why}`}</Talk></div>}
          <div className="row">
            {astray ? <button className="main" onClick={home}>Revenir à la partie</button> : <button className="main" onClick={() => { if (ply === sans.length) setPly(0); setRun(!run) }}>{run ? 'Pause' : ply === sans.length ? 'Revoir' : 'Lecture'}</button>}
            {!astray && <button onClick={() => { setRun(false); setPly(story.peak - 1) }}>Moment clé</button>}
          </div>
        </>}
        {!story && back}
        {failed && <p role="alert">Stockfish n’a pas pu démarrer. Recharge la page.</p>}
        {verdict && last && !explore && !told && (
          <section className="coach" aria-live="polite">
            <p className={'verdict' + (isError(verdict.cat) ? ' bad' : '')}><Badge cat={verdict.cat} /><strong>{CATS[verdict.cat].name}</strong><span>{french(last.san)}</span></p>
            {why && <Says mood={moodOf(verdict.cat)}><Talk>{/^(Tu|L’)/.test(why.text) ? `Avec les ${last.color === 'w' ? 'Blancs' : 'Noirs'}, ${why.text[0].toLowerCase()}${why.text.slice(1)}` : `Avec les ${last.color === 'w' ? 'Blancs' : 'Noirs'} : ${why.text.replace(/^Mais (.)/, (_, c) => c)}`}</Talk>{why.reply && <p className="fine">{why.reply}</p>}</Says>}
            {should && <button onClick={() => setPly(ply - 1)}>Voir le meilleur coup : {french(should)}</button>}
          </section>
        )}
        <div className="bench" role="group" aria-label="Affichage">{([['idees', 'Analyse'], ['coups', 'Coups'], ['avantage', 'Avantage'], ['ouvertures', 'Ouvertures']] as const).map(([k, n]) => <button key={k} aria-pressed={tab === k} onClick={() => setTab(k)}>{n}</button>)}</div>
        {explore && (
          <section className="ideas" aria-label="Ouvertures">
            <p className="status">{name ?? 'Choisis un premier coup'}</p>
            {known.map(({ m, n }) => <button key={m.san} onClick={() => add(m.san)}><b>{french(m.san)}</b><span>{n}</span></button>)}
            {book && !known.length && <p className="soft">Aucune suite nommée à partir d’ici. Reviens d’un coup pour voir les autres.</p>}
          </section>
        )}
        {!explore && tab === 'avantage' && <Factors ev={on ? ev : undefined} me={s.barSide} neutral head={
          <div className="head"><Switch on={s.bar === 'five'} label="Barre en 5 couleurs" set={(v) => set({ bar: v ? 'five' : 'classic' })} />
            <div className="row three">{(['w', 'b'] as const).map((c) => <button key={c} aria-pressed={s.barSide === c} onClick={() => set({ barSide: c })}>{c === 'w' ? 'Blancs' : 'Noirs'}</button>)}</div></div>} />}
        {!explore && tab === 'idees' && (
          <section className="ideas" aria-label="Idées de Stockfish">
            <div className="head"><p className="status" role="status">{g.isCheckmate() ? 'Échec et mat.' : g.isGameOver() ? 'Partie nulle.' : `Aux ${black ? 'Noirs' : 'Blancs'} de jouer`}</p><Switch on={on} label="Moteur" set={(v) => { setOn(v); save('moteur', v) }} /></div>
            {on && !g.isGameOver() && (lines ? lines.map((l) => {
              const h = new Chess(fen), san = l.pv.slice(0, 6).flatMap((u) => { try { return [french(h.move(u).san)] } catch { return [] } })
              return <button key={l.move} onClick={() => add(l.move)}><b>{text(black ? negate(l.score) : l.score)}</b><span><strong>{san[0]}</strong> {san.slice(1).join(' ')}</span></button>
            }) : <p className="soft">Stockfish réfléchit…</p>)}
            {name && <p className="soft">{name}</p>}
          </section>
        )}
        {(explore || tab === 'coups') && (sans.length > 0 ? (
          <ol className={'moves' + (first ? ' odd' : '')}>{sans.map((m, i) => (
            <li key={i}>{(i + first) % 2 === 0 && <span>{(i + first) / 2 + 1}.</span>}<button aria-current={i === ply - 1 || undefined} onClick={() => setPly(i + 1)}>{french(m)}</button></li>
          ))}</ol>
        ) : <p className="soft">Joue un coup sur l’échiquier, charge une partie ou place les pièces.</p>)}
        <div className="foot">
          <Steps at={ply} end={sans.length} go={(n) => { setRun(false); setPly(n) }} />
          <div className="tools">
            {story ? <a className="button" href="#regarder=legendes"><Icon name="list" />Parties</a> : <button onClick={() => { setSans([]); setPly(0); if (base !== START && !back) location.hash = 'libre=' + encodeURIComponent(START) }}><Icon name="plus" />{base === START || !back ? 'Nouveau' : 'Au début'}</button>}
            <button onClick={() => setFlip(!flip)}><Icon name="flip" />Tourner</button>
            <button onClick={copy}><Icon name="copy" />{copied ? 'Copié' : 'Copier'}</button>
            {!story && !back && <><a className="button" href="#charger"><Icon name="search" />Charger</a><a className="button" href={'#editeur=' + encodeURIComponent(fen)}><Icon name="hand" />Placer</a></>}
          </div>
        </div>
        {story && <Credits names={story.names} />}
      </aside>
    </main>
  )
}

type Cells = Record<string, string>
const read = (fen: string): Cells => {
  const c: Cells = {}
  fen.split(' ')[0].split('/').forEach((row, y) => { let x = 0; for (const ch of row) if (/\d/.test(ch)) x += +ch; else c['abcdefgh'[x++] + (8 - y)] = (ch < 'a' ? 'w' : 'b') + ch.toUpperCase() })
  return c
}
/** Le roque reste possible si le roi et la tour sont sur leurs cases de départ. */
const write = (c: Cells, turn: Color) => {
  const rows = Array.from({ length: 8 }, (_, y) => Array.from('abcdefgh', (f) => { const p = c[f + (8 - y)]; return p ? (p[0] === 'w' ? p[1] : p[1].toLowerCase()) : '1' }).join('').replace(/1+/g, (n) => String(n.length)))
  const castle = [['e1wK', 'h1wR', 'K'], ['e1wK', 'a1wR', 'Q'], ['e8bK', 'h8bR', 'k'], ['e8bK', 'a8bR', 'q']].filter(([k, r]) => c[k.slice(0, 2)] === k.slice(2) && c[r.slice(0, 2)] === r.slice(2)).map((x) => x[2]).join('')
  return `${rows.join('/')} ${turn} ${castle || '-'} - 0 1`
}
export function problem(fen: string): string | undefined {
  const b = fen.split(' ')[0], count = (p: string) => b.split(p).length - 1
  if (count('K') !== 1 || count('k') !== 1) return 'Il faut un roi blanc et un roi noir, un seul de chaque.'
  if (/p/i.test(b.split('/')[0] + b.split('/')[7])) return 'Un pion ne peut pas être sur la première ou la dernière rangée.'
  if (!validateFen(fen).ok) return 'Cette position n’est pas possible.'
  const g = new Chess(fen), turn = g.turn(), other = g.findPiece({ type: 'k', color: turn === 'w' ? 'b' : 'w' })[0]
  if (g.isAttacked(other, turn)) return `Les ${turn === 'w' ? 'Noirs' : 'Blancs'} sont en échec : c’est donc à eux de jouer.`
  if (g.isGameOver()) return 'La partie est déjà finie dans cette position.'
}

/** Échiquier où l'on pose n'importe quelle pièce n'importe où. */
export function Editor({ s, start, done }: { s: Settings; start?: string; done?: (fen: string) => void }) {
  const [cells, setCells] = useState<Cells>(() => (start ? read(start) : {}))
  const [turn, setTurn] = useState<Color>(start?.split(' ')[1] === 'b' ? 'b' : 'w')
  const [tool, setTool] = useState<string>('wK')
  const [flip, setFlip] = useState(false)
  const [held, setHeld] = useState<{ p: string; from?: string; x: number; y: number; moved: boolean }>()
  const fen = write(cells, turn), wrong = problem(fen)
  const src = (p: string) => pieceSrc(s.pieces, p)
  const put = (q: string, p?: string, clear?: string) => setCells((c) => { const n = { ...c }; if (clear) delete n[clear]; if (p) n[q] = p; else delete n[q]; return n })
  useEffect(() => {
    if (!held) return
    const move = (e: PointerEvent) => setHeld((h) => h && { ...h, x: e.clientX, y: e.clientY, moved: h.moved || Math.hypot(e.clientX - h.x, e.clientY - h.y) > 4 })
    const up = (e: PointerEvent) => {
      const q = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-sq]')?.dataset.sq
      if (held.moved) { if (q) put(q, held.p, held.from); else if (held.from) put(held.from) }
      else if (held.from) put(held.from, tool === cells[held.from] || !tool ? undefined : tool)
      setHeld(undefined)
    }
    addEventListener('pointermove', move); addEventListener('pointerup', up)
    return () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up) }
  }, [held, tool, cells])
  const palette = (c: Color) => (['K', 'Q', 'R', 'B', 'N', 'P'] as Uppercase<PieceSymbol>[]).map((t) => (
    <button key={t} aria-label={`${{ K: 'Roi', Q: 'Dame', R: 'Tour', B: 'Fou', N: 'Cavalier', P: 'Pion' }[t]} ${c === 'w' ? 'blanc' : 'noir'}`} aria-pressed={tool === c + t}
      onPointerDown={(e) => { setTool(c + t); setHeld({ p: c + t, x: e.clientX, y: e.clientY, moved: false }) }} onClick={() => setTool(c + t)}><img src={src(c + t)} alt="" draggable={false} /></button>
  ))
  return (
    <main className="play nobar">
      <div className={'board live editor ' + shades(s).cls} style={boardStyle(s) as CSSProperties} onContextMenu={(e) => e.preventDefault()}>
        {Array.from({ length: 64 }, (_, i) => {
          const x = i % 8, y = i >> 3, q = 'abcdefgh'[flip ? 7 - x : x] + (flip ? y + 1 : 8 - y), p = cells[q]
          return (
            <div key={q} className={'sq ' + ((x + y) % 2 ? 'd' : 'l')} data-sq={q} onPointerDown={(e) => {
              if (e.button === 2) return
              if (!e.button && p) setHeld({ p, from: q, x: e.clientX, y: e.clientY, moved: false })
              else if (!e.button && tool) put(q, tool)
            }}>
              {s.coords && x === 0 && <span className="rank">{q[1]}</span>}{s.coords && y === 7 && <span className="file">{q[0]}</span>}
              {p && !(held?.moved && held.from === q) && <img src={src(p)} alt="" draggable={false} />}
            </div>
          )
        })}
        <Marks reset={flip} />
      </div>
      {held?.moved && <img className="floating" src={src(held.p)} alt="" style={{ left: held.x, top: held.y }} />}
      <aside>
        {!done && <Back />}
        <p className="status">Place tes pièces</p>
        <p className="soft">Choisis une pièce puis touche une case, ou fais-la glisser. Pour en retirer une, sors-la du plateau ou prends la gomme.</p>
        <div className="palette">{palette('w')}{palette('b')}</div>
        <div className="row"><button aria-pressed={!tool} onClick={() => setTool('')}>Gomme</button><button onClick={() => { setCells({}); setTurn('w') }}>Vider</button><button onClick={() => { setCells(read(START)); setTurn('w') }}>Position de départ</button><button onClick={() => setFlip(!flip)}>Retourner</button></div>
        <div className="row"><button aria-pressed={turn === 'w'} onClick={() => setTurn('w')}>Aux Blancs</button><button aria-pressed={turn === 'b'} onClick={() => setTurn('b')}>Aux Noirs</button></div>
        {wrong ? <p role="status">{wrong}</p> : done ? <button className="main" onClick={() => done(fen)}>Utiliser cette position</button> : <a className="button main" href={`#libre=${encodeURIComponent(fen)}`}>Analyser cette position</a>}
      </aside>
    </main>
  )
}
