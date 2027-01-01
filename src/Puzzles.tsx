import { pause } from './motif'
import { Chess, type Move, type Square } from 'chess.js'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Board } from './Board'
import { ended, explain, judge, type Explanation } from './coach'
import { Engine } from './engine'
import { line as remark, Says, Talk } from './Reflet'
import { clue, describe, reason } from './facts'
import { Free } from './Free'
import { french } from './rules'
import type { Line } from './levels'
import { choose, fetchAll, mark, seen as viewed, forget, LEVELS, results, settle, slips, THEMES, type Filter, type Puzzle } from './puzzles'
import { daily, dailyName, note, solvedToday, solveToday } from './player'
import { Icon } from './Icon'
import { Steps } from './Steps'
import { Tools } from './Tools'
import { left, spend } from './limites'
import { Wall } from './Wall'
import { load, save, type Settings } from './settings'
import { play } from './sound'

type Wrong = { move: Move; text?: string; x?: Explanation; step: number; why?: boolean }
const BRAVO = ['Bravo, bien trouvé !', 'Exactement !', 'Superbe.', 'Bien vu !', 'Tu l’as trouvé.']
const line = (fen: string, moves: string[]) => { const g = new Chess(fen); return moves.map((m) => g.move(m)) }

export function Puzzles({ s, set, day }: { s: Settings; set: (p: Partial<Settings>) => void; day?: boolean }) {
  const [filter, setFilter] = useState<Filter>(() => {
    const f = load<Filter>('filtre', { theme: 'all', level: 'mine' })
    return f.theme === 'revanche' && !slips().length ? { ...f, theme: 'all' } : f
  })
  const [list, setList] = useState<Puzzle[]>()
  const [failed, setFailed] = useState(false)
  const [score, setScore] = useState(results)
  const [cur, setCur] = useState<Puzzle>()
  const [step, setStep] = useState(0)
  const [first, setFirst] = useState<'clean' | 'helped' | 'miss'>('clean')
  const [hint, setHint] = useState(0)
  const [wrong, setWrong] = useState<Wrong>()
  const [other, setOther] = useState<Move>() // autre coup accepté à la place de la solution
  const [gain, setGain] = useState(0)
  const [demo, setDemo] = useState<number>()
  const [look, setLook] = useState<number>() // relecture expliquée de la solution
  const [free, setFree] = useState<{ fen: string; first?: { from: Square; to: Square; promotion?: string } }>()
  const engine = useRef<Engine>(undefined)
  const cancel = useRef<() => void>(undefined)

  const [full, setFull] = useState(false)
  const next = (from = list, f = filter) => {
    cancel.current?.()
    const stop = !day && f.theme !== 'revanche' && !left('probleme')
    setFull(stop)
    if (stop) return setCur(undefined)
    const p = from && (day && !cur ? daily(from) : choose(from, f, results(), cur?.id, Math.random, viewed()))
    if (p) mark(p.id)
    setCur(p)
    setStep(0); setFirst('clean'); setHint(0); setWrong(undefined); setOther(undefined); setGain(0); setDemo(undefined); setLook(undefined); setFree(undefined)
  }
  useEffect(() => {
    let on = true
    fetchAll().then((l) => { if (on) { setList(l); next(l) } }, () => on && setFailed(true))
    return () => { on = false; engine.current?.quit(); engine.current = undefined }
  }, []) // eslint-disable-line

  const all = useMemo(() => (cur ? line(cur.fen, cur.moves) : []), [cur])
  const theme = THEMES[filter.theme]
  const shownDemo = useMemo(() => (theme ? line(theme.fen, theme.moves.split(' ')) : []), [theme])
  const last = other ?? all[step - 1]
  const fen = last?.after ?? cur?.fen
  const solved = !!cur && (!!other || step === all.length)
  const mine = !!cur && !solved && step % 2 === cur.start
  const me = cur ? (all[cur.start].color) : 'w'
  const noise = (m: Move) => s.sound && play(/[+#]/.test(m.san) ? 'check' : m.captured ? 'capture' : 'move')

  // Coups de l'adversaire, et solution montrée à la demande.
  useEffect(() => {
    if (!cur || solved || wrong || demo !== undefined || mine) return
    const id = setTimeout(() => { noise(all[step]); setStep(step + 1); setHint(0) }, step ? pause(all[step - 1], 250) : 500)
    return () => clearTimeout(id)
  }, [cur, step, solved, mine, wrong, demo]) // eslint-disable-line
  // Exemple animé d'un thème.
  useEffect(() => {
    if (demo === undefined || demo >= shownDemo.length) return
    const id = setTimeout(() => { noise(shownDemo[demo]); setDemo(demo + 1) }, demo ? 2600 : 1200)
    return () => clearTimeout(id)
  }, [demo, shownDemo]) // eslint-disable-line

  const [again] = useState(day && solvedToday())
  const finish = (how: 'win' | 'helped' | 'miss') => {
    if (!cur!.rating || again) return
    if (!day) spend('probleme', cur!.id)
    const r = settle(results(), cur!, how)
    note(how === 'miss' ? 'm' : 'p')
    save('problemes', r)
    setGain(r.score - score.score)
    setScore(r)
  }
  const succeed = () => {
    if (day) solveToday()
    if (first === 'clean') finish('win')
    else if (first === 'helped') finish('helped')
    if (!cur!.rating) forget(cur!.fen)
  }

  const tryMove = (m: { from: Square; to: Square; promotion?: string }) => {
    const done = new Chess(fen!).move(m), want = all[step]
    noise(done)
    setHint(0)
    if (done.lan === want.lan) {
      setStep(step + 1)
      if (step + 1 === all.length) succeed()
      return
    }
    if (done.san.endsWith('#')) { setOther(done); return succeed() }
    setWrong({ move: done, step: 0 })
    const miss = () => { if (first === 'clean') { setFirst('miss'); finish('miss') } }
    if (cur!.rating) miss()
    // Stockfish compare la position avant et après, pour montrer pourquoi le coup échoue.
    const e = (engine.current ??= new Engine(() => setWrong((w) => w && { ...w, text: 'Ce n’est pas le bon coup. Stockfish n’a pas pu démarrer pour expliquer pourquoi.' })))
    const ask = (at: string, then: (l: Line[]) => void) => {
      const g = new Chess(at)
      if (g.isGameOver()) return then(ended(g))
      cancel.current = e.ask({ fen: at, moves: [], go: 'depth 16 movetime 700', options: ['setoption name MultiPV value 1'], done: (_, l) => then(l) })
    }
    ask(done.before, (pre) => ask(done.after, (post) => {
      const v = judge(done, pre, post, undefined, false)
      if (!cur!.rating && v.loss <= 0.02) { setWrong(undefined); setOther(done); return succeed() }
      if (!cur!.rating) miss()
      if (v.loss <= 0.05) return setWrong({ move: done, step: 0, text: 'Ton coup tient la route, mais il y a nettement plus fort. Cherche encore.' })
      setWrong({ move: done, step: 0, x: explain(done, pre, post, v) })
    }))
  }

  const change = (f: Filter) => { setFilter(f); save('filtre', f); next(list, f) }
  const mistakes = slips().length
  const track = wrong?.x?.punish
  const shownMove = track && track.moves[wrong!.step]
  const board = demo !== undefined
    ? { fen: demo ? shownDemo[demo - 1].after : theme.fen, last: shownDemo[demo - 1], flipped: false }
    : { fen: wrong ? (wrong.step ? track!.moves[wrong.step - 1].after : wrong.move.after) : fen ?? new Chess().fen(), last: wrong ? (wrong.step ? track!.moves[wrong.step - 1] : wrong.move) : last, flipped: me === 'b' }
  const target = mine && hint && look === undefined ? all[step] : undefined
  const path = other ? [...all.slice(0, step), other] : all, seen = solved ? look ?? path.length : wrong ? undefined : look
  if (seen !== undefined && cur && demo === undefined) { board.fen = seen ? path[seen - 1].after : cur.fen; board.last = path[seen - 1] }
  // Le mot sur le coup affiché pendant la relecture.
  const word = seen === undefined || !cur || !solved ? '' : seen <= cur.start ? (cur.start && seen ? `L’adversaire vient de jouer ${french(path[0].san)}. ` : '') + 'À toi de trouver la suite : avance coup par coup.'
    : path[seen - 1].color === me ? reason(path[seen - 1], path[seen], me) : describe(path[seen - 1], me, path[seen - 2]).text
  const start = cur ? (cur.start ? path[cur.start - 1].after : cur.fen) : ''
  if (free && cur) return <Free s={s} set={set} start={free.fen} first={free.first} flipped={me === 'b'} back={<button className="main" onClick={() => setFree(undefined)}>Revenir au problème</button>} />

  return (
    <main className="play nobar puzzle">
      {/* Ni avant d'avoir trouvé, ni sur un coup raté : ce serait donner la réponse. */}
      <Board {...board} teach={{ move: demo === undefined && (wrong ? !wrong.step : (seen ?? step) <= (cur?.start ?? 0)) ? undefined : board.last }} s={s} onMove={demo !== undefined ? undefined : solved || wrong || look !== undefined ? (m) => { cancel.current?.(); setFree({ fen: board.fen, first: m }) } : mine ? tryMove : undefined} peek="all"
        badge={solved && look === undefined && first === 'clean' ? { sq: path.at(-1)!.to, cat: 'great' } : undefined}
        hint={hint > 1 ? target?.from : undefined}
        arrow={shownMove ? { from: shownMove.from, to: shownMove.to, bad: true } : target && hint > 2 ? { from: target.from, to: target.to, bad: false } : undefined} />
      <aside>
        <p className="tally">{cur?.rating && <span>Problème <b>{cur.rating}</b></span>}<span>Toi <b>{score.score}</b></span>{score.streak > 1 && <span>Série <b>{score.streak}</b></span>}{!day && filter.theme !== 'revanche' && left('probleme') < Infinity && <span>Reste <b>{left('probleme')}</b></span>}</p>
        {day ? <div className="named"><p className="soft">Problème du jour</p><h1>{dailyName()}</h1></div> : <div className="filters">
          <label>Thème
            <select value={filter.theme} onChange={(e) => change({ ...filter, theme: e.target.value })}>
              <option value="all">Tous</option>
              {(mistakes > 0 || filter.theme === 'revanche') && <option value="revanche">Revanche : mes erreurs</option>}
              {Object.entries(THEMES).sort(([a], [b]) => +/\d/.test(b) - +/\d/.test(a)).map(([k, t]) => <option key={k} value={k}>{t.name}</option>)}
            </select>
          </label>
          {filter.theme !== 'revanche' && (
            <label>Difficulté
              <select value={filter.level} onChange={(e) => change({ ...filter, level: e.target.value as Filter['level'] })}>
                {Object.entries(LEVELS).map(([k, n]) => <option key={k} value={k}>{n}</option>)}
              </select>
            </label>
          )}
        </div>}
        {theme && !day && <p className="soft">{theme.text}</p>}
        {failed ? <p role="alert">Les problèmes n’ont pas pu être chargés. Recharge la page.</p> : demo !== undefined ? (
          <section className="coach">
            <p className="story" aria-live="polite">{demo ? describe(shownDemo[demo - 1], 'w', shownDemo[demo - 2]).text : 'Exemple : tu as les Blancs.'}</p>
            <div className="row">
              <button className="main" onClick={() => setDemo(undefined)}>Revenir au problème</button>
              {demo === shownDemo.length && <button onClick={() => setDemo(0)}>Revoir</button>}
            </div>
          </section>
        ) : !list ? null : full ? (
          <Wall title="Tes 5 problèmes du jour sont faits.">
            <p>Cinq nouveaux t’attendent demain. Le reste est toujours ouvert.</p>
            <div className="row">{mistakes > 0 && <button className="main" onClick={() => change({ ...filter, theme: 'revanche' })}>Revoir mes erreurs</button>}<a className={'button' + (mistakes ? '' : ' main')} href="#seance">Ma séance</a></div>
          </Wall>
        ) : !cur ? (
          <p className="status">{filter.theme === 'revanche' ? 'Toutes tes erreurs sont corrigées. Bravo !' : 'Aucun problème pour ces filtres.'}</p>
        ) : (
          <section className="coach">
            <p className="status" role="status">
              {solved ? BRAVO[cur.id.charCodeAt(1) % BRAVO.length]
                : wrong ? 'Pas celui-là.' : look !== undefined ? 'Tu revois les coups d’avant.' : mine && step > cur.start ? 'Oui ! Et maintenant ?'
                : `Trouve le meilleur coup des ${me === 'w' ? 'Blancs' : 'Noirs'}.`}
            </p>
            {wrong && !solved && (
              <>
                <div aria-live="polite"><Says mood="worry"><Talk small={remark('worry', cur.id.charCodeAt(1))}>{wrong.text ?? (track ? (wrong.step || wrong.why ? track.texts[wrong.step] : wrong.x!.brief) : 'Je regarde pourquoi…')}</Talk></Says></div>
                {wrong.x && !wrong.why && wrong.step === 0 && <button onClick={() => setWrong({ ...wrong, why: true })}>Expliquer</button>}
                {track && wrong.why && track.moves.length > 0 && (
                  <div className="row">
                    <Steps at={wrong.step} end={track.moves.length} go={(n) => setWrong({ ...wrong, step: n })} />
                    <span className="soft">{wrong.step} / {track.moves.length}</span>
                  </div>
                )}
              </>
            )}
            {target && <Says key={hint} mood="calm"><Talk small={hint < 3 ? remark('hint', hint - 1) : undefined}>{hint < 3 ? clue(target, hint) : reason(target, all[step + 1], me).replace('Tu joues', 'Joue')}</Talk></Says>}
            {solved && (
              <>
                <Says mood="happy"><Talk>{word}</Talk></Says>
                <Steps at={seen!} end={path.length} go={setLook} />
                {[...cur.themes].map((t) => <details key={t} className="keep"><summary>{THEMES[t].name}</summary><p>{THEMES[t].text}</p></details>)}
              </>
            )}
            {solved && day && <p>Le prochain problème du jour arrive demain.</p>}
            {solved && gain !== 0 && first === 'clean' && <p className="news">Score +{gain}</p>}
            {solved && <div className="row">
              {day ? <a className="button main" href="#problemes">Continuer avec d’autres problèmes</a> : <button className="main" autoFocus onClick={() => next()}>Problème suivant</button>}
            </div>}
            {!solved && <>
              {step > cur.start && !wrong && <Steps at={look ?? step} end={step} go={(n) => setLook(n === step ? undefined : n)} />}
              <Tools hints={hint} busy={!mine || !!wrong || look !== undefined} onHint={() => { setHint(hint + 1); if (first === 'clean') setFirst('helped') }}
                onBack={wrong ? () => { cancel.current?.(); setWrong(undefined) } : (look ?? step) > cur.start ? () => setLook((look ?? step) - 1) : undefined} />
            </>}
            <div className="tools">
              <button onClick={() => { cancel.current?.(); if (!solved && first === 'clean') setFirst('helped'); setFree({ fen: new Chess(board.fen).isGameOver() ? start : board.fen }) }}><Icon name="search" />Analyser</button>
              {!solved && !day && <button onClick={() => next()}><Icon name="skip" />Passer</button>}
              {!solved && !wrong && theme && !day && <button onClick={() => setDemo(0)}><Icon name="eye" />Exemple</button>}
            </div>
          </section>
        )}
        {!day && !solvedToday() && <a href="#problemes=jour">Problème du jour</a>}
        {score.best > 1 && <p className="soft">Record : {score.best} d’affilée</p>}
      </aside>
    </main>
  )
}
