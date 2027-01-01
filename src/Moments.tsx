import { Chess, type Move, type Square } from 'chess.js'
import { useEffect, useMemo, useState } from 'react'
import { explain, type Explanation } from './coach'
import { cases, close, closed, known, near, reopen, type Case } from './enquete'
import type { Engine } from './engine'
import { short } from './Film'
import { negate, type Line } from './levels'
import { Mini } from './Mini'
import { may, spend } from './limites'
import type { Judged } from './progress'
import { forget } from './puzzles'
import { french } from './rules'

type Solved = Case & { found: boolean; feared: boolean }
type State = { at: number; step: 'coups' | 'peur' | 'juge' | 'vrai'; tries: Move[]; fear?: Move; look: 'best' | 'fear'; flash?: Move; log: Solved[] }
const FRESH = { step: 'coups' as const, tries: [], fear: undefined, look: 'best' as const, flash: undefined }
type Put = { from: Square; to: Square; promotion?: string }

/** Tout ce que l'enquête change dans l'écran de fin. `hide` : rien ne doit trahir la réponse. */
export function useInquiry({ id, on, all, lines, me, engine }: { id?: string; on: boolean; all: Judged[]; lines: (Line[] | undefined)[]; me?: 'w' | 'b'; engine: () => Engine }) {
  const [shut, setShut] = useState<string>(), [st, set] = useState<State>(), [log, setLog] = useState<{ id: string; list: Solved[] }>()
  const open = on && !!id && !!me && shut !== id && !closed(id) && may('enquete', id), done = all.length > 0 && all.every((x) => x.verdict)
  const list = useMemo(() => (open && done ? cases(all, lines, me!) : []), [open, done, all, me]) // eslint-disable-line
  const hide = open && (!done || list.length > 0), c = hide && st ? list[st.at] : undefined
  const pre = c && lines[c.i]!, post = c && lines[c.i + 1]!
  useEffect(() => { set(undefined) }, [id])
  useEffect(() => { if (!st?.flash) return; const t = setTimeout(() => set((o) => o && { ...o, flash: undefined }), 550); return () => clearTimeout(t) }, [st?.flash])
  // Les coups proposés sont vérifiés par Stockfish, l'un après l'autre.
  useEffect(() => {
    if (st?.step !== 'juge' || !c || !pre || !post) return
    let off = () => {}
    const ask = (m: Move, l: Line[]) => new Promise<boolean>((ok) => { const k = known(m, l); if (k !== undefined) return ok(k); off = engine().ask({ fen: m.after, moves: [], go: 'depth 14 movetime 500', options: ['setoption name MultiPV value 1'], done: (_, r) => ok(!!r[0] && near(l[0], negate(r[0].score))) }) })
    let live = true
    void (async () => {
      let found = false; for (const m of st.tries) found = (await ask(m, pre)) || found
      const feared = await ask(st.fear!, post)
      if (!live) return
      if (!c.good) { if (!found) reopen(c.move.before, c.move.lan, pre[0].move); forget(c.move.before) }
      set((o) => o && { ...o, step: 'vrai', log: [...o.log, { ...c, found, feared }] })
    })()
    return () => { live = false; off() }
  }, [st?.step, c?.i]) // eslint-disable-line
  const leave = () => { if (id) { close(id); setShut(id) } set(undefined) }
  const next = () => { if (st!.at + 1 < list.length) return set({ ...FRESH, at: st!.at + 1, log: st!.log }); setLog({ id: id!, list: st!.log }); leave() }

  const put = (m: Put) => {
    if (!st || !c) return
    const x = new Chess(st.step === 'coups' ? c.move.before : c.move.after).move(m)
    if (st.step === 'peur') return set({ ...st, fear: x, step: 'juge' })
    if (st.tries.some((t) => t.lan === x.lan)) return set({ ...st, flash: x })
    const tries = [...st.tries, x]
    set({ ...st, tries, flash: x, step: tries.length > 1 ? 'peur' : 'coups' })
  }
  let board: { fen: string; last?: Move; onMove?: (m: Put) => void; arrow?: { from: Square; to: Square; bad: boolean } } | undefined
  if (c && st) {
    const aim = (lan: string, bad: boolean) => ({ from: lan.slice(0, 2) as Square, to: lan.slice(2, 4) as Square, bad })
    board = st.flash ? { fen: st.flash.after, last: st.flash }
      : st.step === 'coups' ? { fen: c.move.before, last: all[c.i - 1]?.move, onMove: put }
      : st.step === 'peur' ? { fen: c.move.after, last: c.move, onMove: put }
      : st.step === 'juge' ? { fen: st.fear!.after, last: st.fear }
      : st.look === 'best' ? { fen: c.move.before, last: all[c.i - 1]?.move, arrow: aim(pre![0].move, false) } : { fen: c.move.after, last: c.move, arrow: aim(post![0].move, true) }
  }
  const panel = !hide ? undefined : !done ? <section className="scene"><p className="phrase">L’enquête se prépare</p><p className="turn-of" role="status">Je regarde ta partie : {all.filter((x) => x.verdict).length} coups sur {all.length}</p><div className="row"><button onClick={leave}>Voir directement le bilan</button></div></section>
    : !st || !c ? <section className="scene"><p className="phrase">L’enquête : {list.length > 1 ? `${list.length} moments` : 'un moment'} à éclaircir</p><p className="turn-of">Erreur ou bon coup ? Cherche d’abord, tu verras la réponse ensuite.</p><div className="row"><button className="main" onClick={() => { spend('enquete', id!); set({ ...FRESH, at: 0, log: [] }) }}>Commencer</button><button onClick={leave}>Voir directement le bilan</button></div></section>
    : <Panel c={c} st={st} of={list.length} pre={pre!} post={post!} me={me!} onLook={(look) => set({ ...st, look })} onBack={st.step === 'coups' && st.tries.length ? () => set({ ...st, tries: [] }) : undefined} onNext={next} onLeave={leave} />
  return { hide, ready: hide && done, board, panel, results: log && log.id === id ? log.list : undefined }
}

function Panel({ c, st, of, pre, post, me, onLook, onBack, onNext, onLeave }: { c: Case; st: State; of: number; pre: Line[]; post: Line[]; me: 'w' | 'b'; onLook: (l: 'best' | 'fear') => void; onBack?: () => void; onNext: () => void; onLeave: () => void }) {
  const san = (fen: string, lan: string) => french(new Chess(fen).move(lan).san), played = french(c.move.san), r = st.log.at(-1)
  const x = st.step === 'vrai' && !c.good ? explain(c.move, pre, post, c.verdict) : undefined
  return (
    <section className="scene inquiry" aria-live="polite">
      <p className="soft">Moment {st.at + 1} sur {of}, coup {Math.floor(c.i / 2) + 1}</p>
      {st.step === 'coups' ? <><p className="phrase">Quels coups envisages-tu ici ?</p><p className="turn-of" role="status">{st.tries.length ? <>Tu as proposé <b>{french(st.tries[0].san)}</b>. Joue un deuxième coup possible.</> : <>Dans la partie, tu as joué {played}. Joue deux coups possibles sur l’échiquier.</>}</p></>
        : st.step === 'peur' ? <><p className="phrase">Que crains-tu après {played} ?</p><p className="turn-of" role="status">Joue la réponse adverse qui te fait le plus peur.</p></>
        : st.step === 'juge' ? <p className="turn-of" role="status">Je vérifie tes réponses…</p>
        : <>
          <p className="phrase">{c.good ? `${played} était un bon coup.` : short(x!, me)}</p>
          <div className="clues">
            <button aria-pressed={st.look === 'best'} onClick={() => onLook('best')}><span>Le meilleur coup</span><b>{san(c.move.before, pre[0].move)}</b><em className={r!.found ? 'yes' : ''}>{r!.found ? 'Bien vu' : 'Pas vu'}</em></button>
            <button aria-pressed={st.look === 'fear'} onClick={() => onLook('fear')}><span>La réponse adverse</span><b>{san(c.move.after, post[0].move)}</b><em className={r!.feared ? 'yes' : ''}>{r!.feared ? 'Bien vu' : 'Pas vu'}</em></button>
          </div>
          {!c.good && !r!.found && <p className="soft">Cette position reviendra dans ta séance dans trois jours.</p>}
        </>}
      <div className="row">
        {st.step === 'vrai' && <button className="main" onClick={onNext}>{st.at + 1 < of ? 'Moment suivant' : 'Voir le bilan'}</button>}
        {onBack && <button onClick={onBack}>Changer</button>}
        {st.step !== 'vrai' && <button onClick={onLeave}>Arrêter l’enquête</button>}
      </div>
    </section>
  )
}

/** Dans le bilan, les moments de l'enquête, avec ce qui a été trouvé. */
export function Results({ list, lines, me, onScene, onGo }: { list: Solved[]; lines: (Line[] | undefined)[]; me: 'w' | 'b'; onScene: (i: number, x: Explanation) => void; onGo: (ply: number) => void }) {
  const n = list.reduce((s, c) => s + +c.found + +c.feared, 0)
  return <>
    <p className="found">{n ? <>Tu as vu juste <b>{n}</b> fois sur {list.length * 2}.</> : 'C’était difficile. Revois ces moments tranquillement.'}</p>
    <ul className="keys">{list.map((c) => <li key={c.i}><button onClick={() => (c.good ? onGo(c.i + 1) : onScene(c.i, explain(c.move, lines[c.i]!, lines[c.i + 1]!, c.verdict)))}>
      <Mini fen={c.move.before} flipped={me === 'b'} /><span><strong>{Math.floor(c.i / 2) + 1}. {french(c.move.san)}</strong><span>{c.good ? 'Un bon coup' : 'Une erreur'}</span><small>{c.good ? 'Revoir le moment' : c.found ? 'Meilleur coup trouvé' : 'Revient dans trois jours'}</small></span></button></li>)}</ul>
  </>
}
