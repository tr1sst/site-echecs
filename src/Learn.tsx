import { shown, zones } from './cases'
import { pause } from './motif'
import { Chess, type Move, type Square } from 'chess.js'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Board } from './Board'
import { Editor } from './Free'
import { check, done, drop, finish, LESSONS, LIMITS, mine, START, store, type Lesson, type Step } from './lessons'
import { CHAPTERS, DRILLS, PLANS, THEME, type Drill } from './cours'
import { Engine } from './engine'
import { Icon } from './Icon'
import { Glyph } from './Glyph'
import { Mini } from './Mini'
import { player } from './player'
import { useProf } from './Prof'
import { fetchAll, mark, results, seen, THEMES, unseen } from './puzzles'
import { Face, line, Says, Talk, Tinted } from './Reflet'
import { hasServer } from './lock'
import { following, units } from './parcours'
import { again, due, memory, OPENINGS, portrait, remember, TIERS, tierOf, today, type Opening } from './openings'
import { french } from './rules'
import { load, save, type Settings } from './settings'
import { play } from './sound'
import { Steps } from './Steps'

type Try = { from: Square; to: Square; promotion?: string }
const noise = (s: Settings, san: string) => { if (s.sound) play(/#/.test(san) ? 'end' : /\+/.test(san) ? 'check' : /x/.test(san) ? 'capture' : 'move') }
const back = <a href="#apprendre">Retour</a>
const days = (n: number) => (n <= 0 ? 'aujourd’hui' : n === 1 ? 'demain' : `dans ${n} jours`)

export function Learn({ s, at = '' }: { s: Settings; at?: string }) {
  const [kind, id, n] = at.split('/')
  const opening = OPENINGS.find((o) => o.id === id)
  if (kind === 'ouverture' && opening) return opening.lines[+n] ? <Line key={at} s={s} o={opening} n={+n} next={() => { location.hash = `apprendre=ouverture/${id}` }} /> : <Variants o={opening} />
  const list = { lecons: Home, finales: Endings, ouvertures: Openings, miennes: Own }[kind]
  if (list) { const Page = list; return <Page /> }
  if (kind === 'revoir') return <Review s={s} />
  if (kind === 'creer') return <Maker key={id} s={s} id={id} />
  if (kind === 'joueur') return <Shared key={id} s={s} id={id} />
  const drill = kind === 'finale' && DRILLS.find((x) => x.id === id)
  if (drill) return <Endgame key={id} s={s} d={drill} />
  if (kind === 'serie' && THEME[id]) return <Series key={id} s={s} id={id} />
  const lesson = kind === 'lecon' && [...LESSONS, ...mine()].find((l) => l.id === id)
  return lesson ? <Player s={s} lesson={lesson} after={onward(lesson.id)} /> : <Home />
}

/** Le bouton de fin mène à l'étape suivante du parcours. */
export const onward = (id: string) => { const n = following(id); return n && { href: n.href, name: n.id[0] === '!' ? 'M’entraîner : 6 exercices' : `Suite : ${n.name}` } }
type Step1 = { href: string; name: string; sub?: string; ok?: boolean }
/** Une liste à suivre dans l'ordre : fait, à faire, et la suivante mise en avant. */
export function Path({ list }: { list: Step1[] }) {
  const next = list.findIndex((x) => !x.ok)
  return <ol className="path">{list.map((x, i) => <li key={x.href} className={x.ok ? 'ok' : i === next ? 'next' : ''}><a href={x.href}><i aria-hidden>{x.ok ? <svg viewBox="0 0 24 24"><path d="m5 13 5 5 9-11" /></svg> : i + 1}</i><span><strong>{x.name}</strong>{x.sub && <small>{x.sub}</small>}</span></a></li>)}</ol>
}
const lessonRow = (id: string): Step1 => {
  const l = LESSONS.find((x) => x.id === id)!, k = memory()['lecon/' + id], ready = again().includes(id)
  return { href: `#apprendre=${ready ? 'serie' : 'lecon'}/${id}`, name: l.title, ok: done().includes(id), sub: ready ? 'À revoir aujourd’hui' : k ? `Revient ${days(k.due - today())}` : undefined }
}
const LAST = CHAPTERS.filter((c) => c.name === 'Finales')

/** Le parcours : des cases en relief qui descendent en zigzag sur un échiquier vu de biais. */
const SIDE = [0, 1, 0, -1]
/** La case en losange, avec son épaisseur. Tout le relief est dans le dessin. */
const Rhomb = () => <svg className="rhomb" viewBox="0 0 170 146" aria-hidden><path className="side" d="M85 24 159 78 85 132 11 78Z" /><path className="top" d="M85 11 159 65 85 119 11 65Z" /><path className="shine" d="M14 61 85 9 156 61" /></svg>
function Cap({ ok, name }: { ok: boolean; name: string }) {
  return (
    <span className={'cap' + (ok ? ' ok' : '')} role="img" aria-label={ok ? `${name} : chapitre terminé` : `${name} : diplôme à gagner`}>
      <svg viewBox="0 0 170 146" aria-hidden><path className="side" d="M15 68v16c0 26 31 46 70 46s70-20 70-46V68z" /><ellipse className="top" cx="85" cy="68" rx="70" ry="46" /><ellipse className="shine" cx="85" cy="66" rx="64" ry="41" />
        <path className="hat under" d="M55 60v26c8 12 52 12 60 0V60L85 74z" /><path className="hat" d="M85 24 137 48 85 74 33 48z" /><path className="tassel" d="M85 48 125 55V82" /><circle className="knob" cx="125" cy="85" r="5" /></svg>
    </span>
  )
}
function Home() {
  const all = useMemo(units, []), flat = all.flatMap((u) => u.nodes), first = flat.find((n) => !n.ok) ?? flat[0]
  const [pick, setPick] = useState(first.id), [list, setList] = useState(false), later = due().length, sel = flat.find((n) => n.id === pick)!, tint = all.find((u) => u.nodes.includes(sel))!.color
  const [open, setOpen] = useState(() => all.findIndex((u) => u.nodes.includes(first))), trail = useRef<HTMLDivElement>(null)
  useEffect(() => { document.querySelector('.trail .next')?.scrollIntoView({ block: 'center' }) }, [list])
  return (
    <main className="course" style={{ '--c': tint } as React.CSSProperties}>
      <h1 className="hush">Mon parcours</h1>
      <div className="lead-in">
        <div className="says"><Face live /><div className="bubble" key={sel.id}><strong>{sel.name}</strong><p>{sel.text}</p></div></div>
        {sel.fen && <a className="peek" href={sel.href} aria-label={`Ouvrir : ${sel.name}`}><Mini fen={sel.fen} flipped={sel.fen.split(' ')[1] === 'b'} /></a>}
        <div className="go">
          <button aria-label={list ? 'Voir le parcours' : 'Voir la liste'} aria-pressed={list} onClick={() => setList(!list)}><Icon name="list" /></button>
          <a className="button main big" href={sel.href}>{sel.id === first.id && sel.action === 'Commencer' ? 'Leçon suivante' : sel.ok ? 'Refaire' : sel.action}</a>
        </div>
        <p className="soft score">{flat.filter((n) => n.ok).length} étapes sur {flat.length}</p>
        <div className="beside">
          {later > 0 && <a href="#apprendre=revoir"><Icon name="undo" />Réviser ({later})</a>}
          <a href="#regles=defi"><Icon name="rules" />Défi des règles</a><a href="#apprendre=miennes"><Icon name="friend" />Leçons des joueurs</a>
        </div>
      </div>
      <div className="trail" ref={trail}>{all.map((u, k) => {
        const over = u.nodes.filter((n) => n.ok).length
        return (
          <section key={u.name} className={open === k ? 'open' : ''} style={{ '--c': u.color } as React.CSSProperties}>
            <header><small>Chapitre {k + 1}</small><h2><button aria-expanded={open === k} onClick={() => { setOpen(open === k ? -1 : k); requestAnimationFrame(() => trail.current?.children[k]?.scrollIntoView({ block: 'start' })) }}>{u.name}</button></h2>{open === k && <p>{u.text}</p>}<b>{over} / {u.nodes.length}</b><progress value={over} max={u.nodes.length} aria-label="Avancement du chapitre" /></header>
            {open !== k ? null : list ? <Path list={u.nodes.map((n) => ({ href: n.href, name: n.name, ok: n.ok }))} /> : (
              <ol>{u.nodes.map((n, i) => {
                const x = SIDE[i % 4]
                return (
                  <li key={n.id} className={(n.ok ? 'ok' : n.id === first.id ? 'next' : '') + (n.id === pick ? ' on' : '') + (x ? ' edge' : '')} style={{ '--x': x, '--d': Math.min(8, Math.max(0, flat.indexOf(n) - flat.indexOf(first))) } as React.CSSProperties}>
                    {x !== 0 && <span className="deco" aria-hidden>{['shade', ''].map((c) => <img key={c} className={c} src={`/parcours/${'RBNQKP'[((i >> 1) + k * 2) % 6]}.webp`} alt="" width="240" height="360" loading="lazy" />)}</span>}
                    <button aria-label={n.name + (n.ok ? ', fait' : '')} aria-pressed={n.id === pick} onClick={() => (n.id === pick ? (location.hash = n.href) : setPick(n.id))}>
                      <Rhomb /><Glyph id={n.id} />
                      {n.ok && <i aria-hidden><svg viewBox="0 0 24 24"><path d="m5 13 5 5 9-11" /></svg></i>}
                      {n.id === first.id && <em>Suivant</em>}
                    </button>
                  </li>
                )
              })}<li className={SIDE[u.nodes.length % 4] ? 'edge' : ''} style={{ '--x': SIDE[u.nodes.length % 4] } as React.CSSProperties}><Cap ok={over === u.nodes.length} name={u.name} /></li></ol>
            )}
          </section>
        )
      })}</div>
    </main>
  )
}
const Endings = () => <main className="page wide"><h1>Finales</h1>{LAST.map((c) => <section key={c.name}><h2>Comprendre</h2><p className="soft">{c.text}</p><Path list={c.ids.map(lessonRow)} /></section>)}
  <section><h2>À toi de gagner</h2><p className="soft">Contre Stockfish à pleine force.</p><Path list={DRILLS.map((d) => ({ href: `#apprendre=finale/${d.id}`, name: d.name, ok: done().includes('finale-' + d.id) }))} /></section></main>
const after = (sans: string[]) => { const g = new Chess(); sans.forEach((m) => g.move(m)); return g.fen() }
/** Une ouverture avec sa position, comme un livre que l'on reconnaît à sa couverture. */
function Cover({ o, star }: { o: Opening; star?: boolean }) {
  const m = memory(), n = o.lines.filter((_, i) => m[`${o.id}/${i}`]).length, all = o.lines.length
  return (
    <a className="cover" href={`#apprendre=ouverture/${o.id}`}>
      <Mini fen={after(portrait(o))} flipped={o.side === 'b'} />
      <span><strong>{o.name}</strong><small>{o.idea}</small><b>{star && <em>Recommandé</em>}{n === all ? 'Apprise' : n ? `${n} sur ${all} variantes` : `${all} variante${all > 1 ? 's' : ''}`}</b></span>
    </a>
  )
}
function Openings() {
  const [c, setC] = useState<'w' | 'b'>(() => load('camp', 'w')), later = due().length, elo = player()?.elo ?? 500, own = tierOf(elo)
  const [tier, setTier] = useState(own), list = OPENINGS.filter((o) => o.side === c), pick = TIERS[tier].ids.flatMap((id) => list.filter((o) => o.id === id))
  return (
    <main className="page wide">
      <h1>Ouvertures</h1>
      <div className="row three sides">{([['w', 'J’ai les Blancs'], ['b', 'J’ai les Noirs']] as const).map(([k, n]) => <button key={k} aria-pressed={c === k} onClick={() => { setC(k); save('camp', k) }}>{n}</button>)}</div>
      {later > 0 && <a className="button main" href="#apprendre=revoir">Revoir {later} variante{later > 1 && 's'} aujourd’hui</a>}
      <section className="picks">
        <div className="head"><h2>Recommandées pour toi</h2><label>Niveau <select value={tier} onChange={(e) => setTier(+e.target.value)}>{TIERS.map((x, i) => <option key={x.name} value={i}>{x.name}{i === own ? ' (le tien)' : ''}</option>)}</select></label></div>
        <p className="soft">{TIERS[tier].why} Choisis-en une par couleur et garde-la.</p>
        <div className="covers">{pick.map((o) => <Cover key={o.id} o={o} star />)}</div>
      </section>
      <section><h2>Toutes les autres</h2><div className="covers">{list.filter((o) => !pick.includes(o)).map((o) => <Cover key={o.id} o={o} />)}</div></section>
    </main>
  )
}
function Own() {
  const own = mine()
  return (
    <main className="page wide">
      <h1>Leçons des joueurs</h1>
      {hasServer && <Community />}
      <h2>Tes leçons</h2>
      {own.length > 0 && <div className="cards two">{own.map((l) => <a key={l.id} className="card slim" href={`#apprendre=creer/${l.id}`}><span><strong>{l.title || 'Sans titre'}</strong><small>{l.steps.length} étape{l.steps.length > 1 && 's'}</small></span></a>)}</div>}
      <a className="button" href={`#apprendre=creer/${Date.now()}`}>Créer une leçon</a>
    </main>
  )
}

function Variants({ o }: { o: Opening }) {
  const m = memory()
  return (
    <main className="page wide">
      <a href="#apprendre=ouvertures">Toutes les ouvertures</a><h1>{o.name}</h1><p>{o.idea}</p>
      {PLANS[o.id] && <section className="plan"><h2>Ton but</h2><p>{PLANS[o.id].goal}</p><h2>En milieu de partie</h2><ul>{PLANS[o.id].keys.map((k) => <li key={k}>{k}</li>)}</ul></section>}
      <h2>Variantes</h2>
      <div className="covers">{o.lines.map((l, i) => {
        const k = m[`${o.id}/${i}`]
        return <a key={i} className="cover" href={`#apprendre=ouverture/${o.id}/${i}`}><Mini fen={after(l.moves)} flipped={o.side === 'b'} /><span><strong>{l.name}</strong><small>{k ? `Prochaine révision ${days(k.due - today())}` : 'À découvrir'}</small></span></a>
      })}</div>
    </main>
  )
}

function Review({ s }: { s: Settings }) {
  const [list] = useState(due)
  const [i, setI] = useState(0)
  const x = list[i]
  if (x) return <Line key={x.key} s={s} o={x.o} n={+x.key.split('/')[1]} recite left={list.length - i} next={() => setI(i + 1)} />
  return <main className="page"><h1>{list.length ? 'Révisions terminées' : 'Rien à revoir aujourd’hui'}</h1><p>Tes prochaines variantes reviendront au bon moment.</p>{back}</main>
}

/** Une variante : d'abord on la découvre, puis on la récite de mémoire. */
function Line({ s, o, n, recite = false, left, next }: { s: Settings; o: Opening; n: number; recite?: boolean; left?: number; next: () => void }) {
  const line = o.lines[n]
  const moves = useMemo(() => { const g = new Chess(); return line.moves.map((m) => g.move(m)) }, [line])
  const [test, setTest] = useState(recite)
  const [at, setAt] = useState(0)
  const [slips, setSlips] = useState(0)
  const [note, setNote] = useState<{ text: string; show?: boolean }>()
  const [end, setEnd] = useState<number>()
  const last = moves[at - 1], want = moves[at], fen = last?.after ?? START, mineToPlay = want?.color === o.side
  const go = (k: number) => { if (k > at) noise(s, moves[k - 1].san); setAt(k); setNote(undefined) }
  useEffect(() => {
    if (!test || end !== undefined) return
    if (!want) { setEnd(remember(`${o.id}/${n}`, slips === 0).due - today()); return }
    if (mineToPlay) return
    const t = setTimeout(() => go(at + 1), pause(last, 450))
    return () => clearTimeout(t)
  }, [test, at, end]) // eslint-disable-line
  const [tipAt, setTipAt] = useState(0) // le conseil dont les cases s'allument
  const start = () => { setTest(true); setAt(0); setSlips(0); setNote(undefined); setEnd(undefined) }
  const onMove = (m: Try) => {
    const san = new Chess(fen).move(m).san
    if (san === want.san) return go(at + 1)
    const path = [...line.moves.slice(0, at), san]
    if (o.lines.some((l) => path.every((x, i) => l.moves[i] === x))) return setNote({ text: `Bon coup, mais il appartient à une autre variante. Ici, on révise « ${line.name} ».` })
    setSlips(slips + 1); setNote({ text: `Pas celui-là. Le coup à jouer est ${french(want.san)}.`, show: true })
  }
  const said = o.notes.get(line.moves.slice(0, at).join(' ')), told = last ? `${french(last.san)}. ${said ?? ''}`.trim() : o.idea, plan = !test && at === moves.length ? PLANS[o.id] : undefined
  const prof = useProf(test ? undefined : { id: `ouverture-${o.id}/${n}`, title: `${o.name}, ${line.name}`, text: plan ? [plan.goal, ...plan.keys].join(' ') : told, fen, played: line.moves.slice(0, at).join(' ') })
  const named = test ? [] : prof.zones ?? (plan ? zones(plan.keys[tipAt], o.side) : shown(told, o.side))
  return (
    <main className="play nobar">
      <Board fen={fen} last={last} teach={{ move: last }} zones={named} flipped={o.side === 'b'} s={s} onMove={test && mineToPlay ? onMove : undefined}
        arrow={note?.show && want ? { from: want.from, to: want.to, bad: false } : !test && want ? { from: want.from, to: want.to, bad: false } : undefined} />
      <aside>
        <div><p className="status">{line.name}</p><p className="soft">{o.name}{left ? `, encore ${left} à revoir` : ''}</p></div>
        {!test ? <>
          <div className="story"><Says><Talk keep={3} on={prof.zones ? [] : named}>{told}</Talk></Says></div>
          <Steps at={at} end={moves.length} go={go} />
          {plan && <div className="lesson conseils"><strong>Et maintenant ?</strong> {plan.goal}{plan.keys.map((k, i) => <button key={k} aria-pressed={i === tipAt} onClick={() => setTipAt(i)}>{i === tipAt ? <Tinted on={prof.zones ? [] : named}>{k}</Tinted> : k}</button>)}</div>}
          <button className="main big" onClick={start}>{at === moves.length ? 'À toi de la réciter' : 'Réciter de mémoire'}</button>
          {prof.node}
        </> : end === undefined ? <>
          <div className="story" role="status"><Says mood={note ? 'worry' : 'calm'}><p>{note?.text ?? (mineToPlay ? 'Quel est ton coup ?' : 'L’adversaire joue…')}</p></Says></div>
          {mineToPlay && !note?.show && <button onClick={() => { setSlips(slips + 1); setNote({ text: `Le coup est ${french(want.san)}.`, show: true }) }}>Montrer le coup</button>}
          <button onClick={() => { setTest(false); setNote(undefined) }}>Revoir les explications</button>
        </> : <>
          <div className="story" role="status"><Says mood={slips ? 'calm' : 'wow'}><p>{slips ? `${slips} hésitation${slips > 1 ? 's' : ''}. C’est normal : ça rentre en répétant.` : 'Parfait, tout de mémoire !'}</p></Says></div>
          <p>Prochaine révision {days(end)}.</p>
          <button className="main big" onClick={next}>Continuer</button>
          <button onClick={start}>Recommencer</button>
        </>}
        <a href={`#apprendre=ouverture/${o.id}`}>Toutes les variantes</a>
      </aside>
    </main>
  )
}

/** Joue une leçon étape par étape. */
export function Player({ s, lesson, by, extra, quit, home = '#apprendre', after, onEnd }: { s: Settings; lesson: Lesson; by?: string; extra?: React.ReactNode; quit?: () => void; home?: string; after?: { href: string; name: string }; onEnd?: (misses: number) => void }) {
  const [i, setI] = useState(0)
  const [at, setAt] = useState(0)
  const [wrong, setWrong] = useState(0)
  const [show, setShow] = useState(false)
  const [misses, setMisses] = useState(new Set<number>())
  const step = lesson.steps[i]
  const moves = useMemo(() => { const g = new Chess(step.fen); return step.moves.map((m) => g.move(m)) }, [step])
  const [mate, setMate] = useState<Move>() // un autre mat que celui prévu
  const last = mate ?? moves[at - 1], want = mate ? undefined : moves[at], turn = step.fen.split(' ')[1], end = i === lesson.steps.length - 1
  const prof = useProf(quit ? undefined : { id: `${lesson.id}/${i}`, title: lesson.title, text: step.text, fen: last?.after ?? step.fen, played: moves.slice(0, at).map((m) => m.san).join(' '), hidden: want?.color === turn ? want.san : undefined })
  const named = prof.zones ?? shown(step.text, turn as 'w' | 'b')
  const change = (k: number) => { setI(k); setAt(0); setWrong(0); setShow(false); setMate(undefined) }
  const advance = () => { noise(s, want!.san); setAt(at + 1); setWrong(0); setShow(false) }
  useEffect(() => {
    if (!want || want.color === turn) return
    const t = setTimeout(advance, pause(last, 450))
    return () => clearTimeout(t)
  }, [at, i]) // eslint-disable-line
  useEffect(() => { if (!end || want || quit) return; if (onEnd) onEnd(misses.size); else finish(lesson.id) }, [end, want]) // eslint-disable-line
  const onMove = (m: Try) => {
    const x = new Chess(last?.after ?? step.fen).move(m)
    if (x.san === want!.san) return advance()
    if (want!.san.endsWith('#') && x.san.endsWith('#')) { noise(s, x.san); return setMate(x) }
    setWrong(wrong + 1); setMisses(new Set(misses).add(i))
  }
  return (
    <main className="play nobar">
      <Board fen={last?.after ?? step.fen} last={last} flipped={turn === 'b'} s={s} onMove={want?.color === turn ? onMove : undefined} peek="all" teach={{ move: last, all: !onEnd }} zones={named} arrow={show && want ? { from: want.from, to: want.to, bad: false } : undefined} />
      <aside>
        <div><p className="status">{lesson.title}</p><p className="soft">Étape {i + 1} / {lesson.steps.length}{by && `, par ${by}`}</p></div>
        <div className="story"><Says key={i} mood={!want && step.moves.length ? 'happy' : wrong ? 'worry' : 'calm'}><Talk keep={3} on={prof.zones ? [] : named}>{step.text}</Talk></Says></div>
        {step.moves.length > 0 && <p role="status"><strong>{!want ? line('happy', i) : want.color !== turn ? 'L’adversaire répond…' : show ? `Le coup est ${french(want.san)}.` : wrong ? 'Pas celui-là, essaie encore.' : `À toi de jouer, avec les ${turn === 'w' ? 'Blancs' : 'Noirs'}.`}</strong></p>}
        {wrong > 1 && want && !show && <button onClick={() => { setShow(true); setMisses(new Set(misses).add(i)) }}>Montrer le coup</button>}
        <div className="row onward">
          {i > 0 && <button onClick={() => change(i - 1)}>Étape précédente</button>}
          {!end ? <button className={want ? '' : 'main big'} onClick={() => change(i + 1)}>{want ? 'Passer' : 'Suite'}</button>
            : quit ? <button className="main" onClick={quit}>Revenir à la création</button> : !want && <a className="button main big" href={after?.href ?? home}>{after?.name ?? 'Terminer'}</a>}
        </div>
        {extra}{prof.node}{!quit && <a href={home}>{home === '#regles' ? 'Toutes les règles' : 'Retour'}</a>}
      </aside>
    </main>
  )
}

/** Six vraies positions sur le thème de la leçon. Elles durcissent à chaque retour. */
function Series({ s, id }: { s: Settings; id: string }) {
  const theme = THEME[id], box = memory()['lecon/' + id]?.box ?? -1, base = LESSONS.find((l) => l.id === id)!
  const [level] = useState(box + 1)
  const [lesson, setLesson] = useState<Lesson | 'failed'>()
  const [due, setDue] = useState<number>()
  useEffect(() => {
    const goal = Math.min(2300, Math.max(700, results().score - 250) + level * 120)
    fetchAll().then((all) => {
      const fit = unseen(all.filter((p) => theme === 'all' || p.themes.includes(theme)), seen(), 40).sort((a, b) => Math.abs(a.rating! - goal) - Math.abs(b.rating! - goal)).slice(0, 40)
      const six = fit.map((p) => [Math.random(), p] as const).sort((a, b) => a[0] - b[0]).slice(0, 6).map((x) => x[1]).sort((a, b) => a.rating! - b.rating!)
      six.forEach((p) => mark(p.id))
      setLesson({ id: 'serie-' + id, title: `${base.title} : exercices`, steps: six.map((p) => {
        const g = new Chess(p.fen); g.move(p.moves[0])
        const fen = g.fen(), names = [...p.themes].map((t) => THEMES[t].name).join(', ')
        return { fen, text: `${theme === 'all' ? 'Cherche le coup le plus fort.' : THEMES[theme].text} Exercice à ${p.rating} Elo${names ? `, tiré d’une vraie partie (${names.toLowerCase()})` : ''}.`, moves: p.moves.slice(1).map((m) => g.move(m).san) }
      }) })
    }, () => setLesson('failed'))
  }, []) // eslint-disable-line
  if (lesson === 'failed') return <main className="page"><p role="alert">Les exercices n’ont pas pu être chargés. Recharge la page.</p>{back}</main>
  if (!lesson) return <main className="page"><p className="soft">Chargement…</p></main>
  return <Player s={s} lesson={lesson} onEnd={(misses) => { if (due === undefined) { finish(id); setDue(remember('lecon/' + id, misses < 2).due - today()) } }}
    extra={due !== undefined && <Says mood="happy"><p><strong>{line('happy', level)}</strong> Série terminée, niveau {level + 1}. Cette leçon revient {days(due)}, avec des exercices nouveaux.</p></Says>} />
}

/** Une finale à gagner, ou à tenir, contre Stockfish. */
function Endgame({ s, d }: { s: Settings; d: Drill }) {
  const [sans, setSans] = useState<string[]>([])
  const [tip, setTip] = useState<string>()
  const g = useMemo(() => { const g = new Chess(d.fen); sans.forEach((m) => g.move(m)); return g }, [sans, d])
  const me = d.fen.split(' ')[1], last = (g.history({ verbose: true }) as Move[]).at(-1), turn = g.turn() === me
  const engine = useRef<Engine>(undefined)
  useEffect(() => () => { engine.current?.quit(); engine.current = undefined }, [])
  const queen = d.goal === 'nulle' && g.board().flat().some((p) => p && p.color !== me && p.type === 'q')
  const won = d.goal === 'mat' ? g.isCheckmate() && !turn : g.isDraw() || sans.length >= 40, lost = !won && (g.isGameOver() || queen), over = won || lost
  const ask = (then: (m: string) => void) => (engine.current ??= new Engine(() => setTip(''))).ask({ fen: g.fen(), moves: [], go: 'depth 18 movetime 400', options: ['setoption name MultiPV value 1'], done: (m) => then(m) })
  const add = (m: string | Try) => { const x = new Chess(g.fen()).move(m); noise(s, x.san); setTip(undefined); setSans([...sans, x.san]) }
  useEffect(() => { if (!turn && !over) return ask((m) => add(m)) }, [sans]) // eslint-disable-line
  useEffect(() => { if (won) finish('finale-' + d.id) }, [won]) // eslint-disable-line
  const at = DRILLS.indexOf(d), next = DRILLS[at + 1], prof = useProf({ id: 'finale-' + d.id, title: `Finale : ${d.name}. ${d.goal === 'mat' ? 'Il faut mater.' : 'Il faut tenir la nulle.'}`, text: `${d.tip} ${d.why}`, fen: g.fen(), played: sans.slice(-8).join(' ') })
  const named = prof.zones ?? (over ? undefined : zones(d.tip, me as 'w' | 'b'))
  return (
    <main className="play nobar">
      <Board fen={g.fen()} last={last} teach={{ move: last }} zones={named} flipped={me === 'b'} s={s} peek="all" own={me as 'w' | 'b'} onMove={turn && !over ? add : undefined} arrow={tip ? { from: tip.slice(0, 2) as Square, to: tip.slice(2, 4) as Square, bad: false } : undefined} />
      <aside>
        <div><p className="status">{d.name}</p><p className="soft">{d.goal === 'mat' ? 'Va jusqu’au mat.' : 'Ne perds pas.'} Coup {Math.ceil((sans.length + 1) / 2)}</p></div>
        <Says mood={won ? 'wow' : lost ? 'worry' : 'calm'}><p role="status">{won ? line('wow', at) + ' Tu sais le faire, en vraie partie aussi.' : lost ? (g.isStalemate() ? 'Pat : le roi n’avait plus de coup. Laisse-lui une case jusqu’au bout.' : line('worry', at) + ' Ça s’est échappé. Reprends la méthode et recommence.') : <Tinted on={prof.zones ? [] : named}>{d.tip}</Tinted>}</p></Says>
        <div className="row">
          {over && <button className="main" onClick={() => setSans([])}>Recommencer</button>}
          {won && next && <a className="button main" href={`#apprendre=finale/${next.id}`}>Finale suivante</a>}
          {!over && turn && !tip && <button onClick={() => ask(setTip)}>Voir le bon coup</button>}
          {!over && turn && sans.length > 1 && <button onClick={() => setSans(sans.slice(0, -2))}>Annuler le coup</button>}
        </div>
        {prof.node}
        {back}
      </aside>
    </main>
  )
}

const fresh = (): Step => ({ fen: START, text: '', moves: [] })

/** Atelier : une étape, c'est une position, un texte et des coups à trouver. */
function Maker({ s, id }: { s: Settings; id: string }) {
  const [l, setL] = useState<Lesson>(() => mine().find((x) => x.id === id) ?? { id, title: '', steps: [fresh()] })
  const [i, setI] = useState(0)
  const [view, setView] = useState<'edit' | 'place' | 'try'>('edit')
  const [sure, setSure] = useState(false)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const step = l.steps[i]
  const put = (n: Lesson) => { setL(n); store(n); setNote('') }
  const set = (p: Partial<Step>) => put({ ...l, steps: l.steps.map((x, k) => (k === i ? { ...x, ...p } : x)) })
  const g = useMemo(() => { const g = new Chess(step.fen); step.moves.forEach((m) => g.move(m)); return g }, [step])
  const last = g.history({ verbose: true }).at(-1)
  const missing = l.title.trim().length < 3 ? 'Donne un titre à ta leçon.' : l.steps.some((x) => !x.text.trim()) ? `Écris un texte à l’étape ${l.steps.findIndex((x) => !x.text.trim()) + 1}.` : ''
  const publish = async () => {
    if (missing) return setNote(missing)
    setBusy(true)
    try { const m = await import('./server'); await m.publish(l); setNote('Publiée : tous les joueurs peuvent la suivre.') } catch (e) { setNote((e as Error).message) }
    setBusy(false)
  }
  if (view === 'try') return <Player s={s} lesson={l} quit={() => setView('edit')} />
  if (view === 'place') return <Editor s={s} start={step.fen} done={(fen) => { set({ fen, moves: [] }); setView('edit') }} />
  return (
    <main className="play nobar">
      <Board fen={g.fen()} last={last} flipped={step.fen.split(' ')[1] === 'b'} s={s} onMove={g.isGameOver() || step.moves.length >= LIMITS.moves ? undefined : (m) => { const x = new Chess(g.fen()).move(m); noise(s, x.san); set({ moves: [...step.moves, x.san] }) }} />
      <aside>
        <label className="field">Titre de la leçon<input value={l.title} maxLength={LIMITS.title} onChange={(e) => put({ ...l, title: e.target.value })} /></label>
        <div className="row" aria-label="Étapes">
          {l.steps.map((_, k) => <button key={k} aria-label={`Étape ${k + 1}`} aria-pressed={k === i} onClick={() => setI(k)}>{k + 1}</button>)}
          {l.steps.length < LIMITS.steps && <button aria-label="Ajouter une étape" title="Ajouter une étape" onClick={() => { put({ ...l, steps: [...l.steps, { ...fresh(), fen: g.isGameOver() ? START : g.fen() }] }); setI(l.steps.length) }}>+</button>}
        </div>
        <label className="field">Ton explication<textarea rows={4} maxLength={LIMITS.text} value={step.text} onChange={(e) => set({ text: e.target.value })} /></label>
        <div><p>{step.moves.length ? step.moves.map(french).join(' ') : 'Joue sur le plateau les coups à trouver, réponses de l’adversaire comprises. Sans coup, l’étape est une simple explication.'}</p></div>
        <div className="row">
          <button onClick={() => setView('place')}>Placer les pièces</button>
          {step.moves.length > 0 && <button onClick={() => set({ moves: step.moves.slice(0, -1) })}>Annuler le coup</button>}
          {l.steps.length > 1 && <button onClick={() => { put({ ...l, steps: l.steps.filter((_, k) => k !== i) }); setI(Math.max(0, i - 1)) }}>Retirer l’étape</button>}
        </div>
        <div className="row">
          <button className="main" onClick={() => (missing ? setNote(missing) : setView('try'))}>Essayer</button>
          {hasServer && <button disabled={busy} onClick={publish}>Publier</button>}
          <button onBlur={() => setSure(false)} onClick={() => { if (!sure) return setSure(true); drop(id); location.hash = 'apprendre' }}>{sure ? 'Vraiment supprimer ?' : 'Supprimer'}</button>
        </div>
        {note && <p role="status">{note}</p>}
        <p className="soft">Ta leçon est enregistrée dans ce navigateur.{!hasServer && ' La publier pour les autres joueurs sera possible quand le jeu en ligne sera activé.'}</p>
        {back}
      </aside>
    </main>
  )
}

type Row = { id: string; title: string; author: string; p: { pseudo: string } }
function Community() {
  const [rows, setRows] = useState<Row[] | 'anonymous' | 'failed'>()
  useEffect(() => { import('./server').then((m) => m.lessons()).then((r) => setRows(r ?? 'anonymous'), () => setRows('failed')) }, [])
  const over = done()
  return <>
    {rows === 'anonymous' ? <p><a href="#en-ligne">Connecte-toi</a> pour voir et publier des leçons.</p>
      : rows === 'failed' ? <p role="alert">Impossible de charger les leçons. Vérifie ta connexion.</p>
      : !rows ? <p className="soft">Chargement…</p> : !rows.length ? <p className="soft">Aucune pour l’instant. Publie la première !</p>
      : <div className="cards two">{rows.map((r) => <a key={r.id} className="card slim" href={`#apprendre=joueur/${r.id}`}><span><strong>{r.title}</strong><small>Par {r.p.pseudo}{over.includes(r.id) && ', terminée'}</small></span></a>)}</div>}
  </>
}

function Shared({ s, id }: { s: Settings; id: string }) {
  const [x, setX] = useState<{ lesson?: Lesson; by?: string; mine?: boolean }>()
  const [note, setNote] = useState('')
  useEffect(() => { import('./server').then((m) => m.lesson(id)).then((r) => setX(r ? { lesson: check(r), by: r.p.pseudo, mine: r.mine } : {}), () => setX({})) }, [id])
  if (!x) return <main className="page"><p className="soft">Chargement…</p></main>
  if (!x.lesson) return <main className="page"><h1>Leçon introuvable</h1><p>Elle a peut-être été retirée.</p>{back}</main>
  const act = async (f: 'unpublish' | 'report') => {
    try { await (await import('./server'))[f](id); if (f === 'unpublish') location.hash = 'apprendre'; else setNote('Merci, c’est signalé.') } catch (e) { setNote((e as Error).message) }
  }
  return <Player s={s} lesson={x.lesson} by={x.by} extra={note ? <p role="status">{note}</p> : x.mine ? <button className="link" onClick={() => act('unpublish')}>Retirer ma leçon du site</button> : <button className="link" onClick={() => act('report')}>Signaler cette leçon</button>} />
}
