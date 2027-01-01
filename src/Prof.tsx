import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Ask } from './Ask'
import { zones, type Zone } from './cases'
import { Icon } from './Icon'
import { Engine } from './engine'
import type { Score } from './levels'
import { player, today } from './player'
import { hasServer } from './lock'
import { Talk, Tinted } from './Reflet'
import { french } from './rules'
import { load, save } from './settings'

type State = { on: boolean; member?: boolean; left?: number | null }
/** Ce que l'IA doit savoir. `hidden` : le coup encore à trouver, qu'elle ne doit pas révéler. */
export type Topic = { id: string; title: string; text: string; fen: string; played?: string; hidden?: string }
type Said = { id: string; fen: string; q: string; a: string }

const call = async <T,>(body: object): Promise<T> => {
  const { data, error } = await (await import('./server')).server!.functions.invoke('prof', { body })
  if (error) throw Error('Pas de réponse du serveur. Vérifie ta connexion et réessaie.')
  if (data.error) throw Error(data.error)
  return data
}

/** L'IA est-elle branchée ? Demandé une fois par jour, pour savoir s'il faut la montrer dans le menu. */
export function probe(then: () => void) {
  if (!hasServer || load('prof-vu', 0) === today()) return
  fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/prof`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{"action":"state"}' }).then((r) => r.json()).then((x: State) => { save('prof-vu', today()); save('prof-ouvert', x.on); then() }, () => {})
}
/** L'avis de Stockfish, calculé ici : il évite à l'IA d'inventer. Sans réponse en trois secondes, on s'en passe. */
const advice = (fen: string) => new Promise<object>((ok) => {
  const end = (x: object) => { clearTimeout(t); e.quit(); ok(x) }
  const e = new Engine(() => end({})), t = setTimeout(() => end({}), 3000)
  e.ask({ fen, moves: [], go: 'depth 18 movetime 700', options: ['setoption name MultiPV value 1'], done: (_, l) => end(l[0] ? { line: l[0].pv.slice(0, 6), score: 0, ...('mate' in l[0].score ? { mate: l[0].score.mate } : { score: l[0].score.cp }) } : {}) })
})

/** Une question à l'IA pendant une leçon. Rien ne s'affiche tant que le service n'est pas branché. */
export function useProf(t?: Topic): { zones?: Zone[]; node?: ReactNode } {
  const [state, setState] = useState<State>()
  const [said, setSaid] = useState(() => load<Said | null>('prof', null))
  const [wait, setWait] = useState<{ id: string; q: string }>()
  const [error, setError] = useState<{ id: string; text: string }>()
  const idle = !t
  useEffect(() => {
    if (idle || !hasServer) return
    let live = true
    call<State>({ action: 'state' }).then((x) => { save('prof-ouvert', x.on); if (live) setState(x) }, () => {})
    return () => { live = false }
  }, [idle])
  if (!t || !state?.on) return {}
  const send = (q: string) => {
    if (wait) return
    setWait({ id: t.id, q }); setError(undefined)
    advice(t.fen).then((sf) => call<{ answer: string; left: number | null }>({ action: 'ask', question: q, ...t, ...sf })).then((x) => {
      const s = { id: t.id, fen: t.fen, q, a: x.answer }
      save('prof', s); setSaid(s); setState({ ...state, left: x.left })
    }, (e: Error) => setError({ id: t.id, text: e.message })).finally(() => setWait(undefined))
  }
  const here = said?.id === t.id && !wait ? said : undefined
  // Les cases ne s'allument que sur la position dont parle la réponse.
  const on = here?.fen === t.fen ? zones(here.a, t.fen.split(' ')[1] as 'w' | 'b') : undefined
  const node = <section className="prof" aria-label="Question à l’IA">
    <div aria-live="polite">
      {wait && <p className="soft">{wait.q}<br /><span className="cherche">L’IA réfléchit…</span></p>}
      {here && <div className="reponse"><small><Icon name="bot" />{here.q}</small><p><Tinted on={on}>{here.a}</Tinted></p></div>}
      {error?.id === t.id && <p role="alert">{error.text}</p>}
    </div>
    {!state.member ? <p className="soft">Pas compris ? <a href="#amis">Connecte-toi</a> pour poser une question à l’IA.</p>
      : state.left === 0 ? <p className="soft">Ta question du jour est posée, la prochaine arrive demain. <a href="#plus">Sans limite avec Plus</a></p>
        : !wait && <><Ask to="l’IA" max={200} onAsk={send} ideas={t.hidden ? ['Donne-moi un indice', 'Explique plus simplement'] : ['Pourquoi ce coup ?', 'Explique plus simplement']} />
          <p className="soft avis-ia">{state.left === null ? '' : 'Une question par jour. '}L’IA peut se tromper. N’écris rien de personnel.</p></>}
  </section>
  return { zones: on?.length ? on : undefined, node }
}

/** L'IA pendant une partie contre l'ordinateur ou ton double : jamais en ligne ni en compétitive. */
export function useAdvisor(on: boolean) {
  const [state, setState] = useState<State>(), [talk, setTalk] = useState<{ game: number; n: number; fen: string; q: string; a?: string; error?: string }>()
  useEffect(() => {
    if (!on || !hasServer) return
    let live = true
    call<State>({ action: 'state' }).then((x) => { save('prof-ouvert', x.on); if (live) setState(x) }, () => {})
    return () => { live = false }
  }, [on])
  const ready = on && !!state?.on && !!state.member
  return {
    /** Une question est possible maintenant. */
    open: ready && state.left !== 0, spent: ready && state.left === 0, once: ready && state.left !== null, talk, clear: () => setTalk(undefined), busy: !!talk && !talk.a && !talk.error,
    ask: (q: string, p: { game: number; n: number; fen: string; played: string; me: 'w' | 'b'; best?: { pv: string[]; score: Score } }) => {
      const t = { game: p.game, n: p.n, fen: p.fen, q }, b = p.best
      setTalk(t);
      (b ? Promise.resolve({ line: b.pv.slice(0, 6), ...('mate' in b.score ? { score: 0, mate: b.score.mate } : { score: b.score.cp }) }) : advice(p.fen))
        .then((sf) => call<{ answer: string; left: number | null }>({ action: 'ask', question: q, fen: p.fen, played: p.played, game: p.me, ...sf }))
        .then((x) => { setTalk({ ...t, a: x.answer }); setState((o) => o && { ...o, left: x.left }) }, (e: Error) => setTalk({ ...t, error: e.message }))
    },
  }
}

type Turn = { q: string; a: string }
const bare = (t: string) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z]+/g, ' ').trim()
/** Si la question cite une ouverture du site, sa vraie fiche part avec : l'IA se trompe souvent sur les premiers coups. */
async function sheet(q: string) {
  const { OPENINGS } = await import('./openings'), words = ` ${bare(q)} `
  return OPENINGS.filter((o) => { const n = bare(o.name).replace(/^(partie|defense|systeme|ouverture) (de )?/, ''); return words.includes(` ${n} `) }).slice(0, 2).map((o) => {
    const moves = o.lines[0].moves.slice(0, 6).map((m, i) => (i % 2 ? '' : `${i / 2 + 1}.`) + french(m)).join(' ')
    return `${o.name}, pour les ${o.side === 'w' ? 'Blancs' : 'Noirs'} : ${moves}. ${o.idea}`
  }).join(' ')
}
/** La page où l'on demande ce qu'on veut sur les échecs, hors de toute leçon. */
export function Ia() {
  const [state, setState] = useState<State | 'failed'>()
  const [talk, setTalk] = useState(() => load<Turn[]>('ia', []))
  const [wait, setWait] = useState(''), [error, setError] = useState('')
  const last = useRef<HTMLDivElement>(null)
  useEffect(() => { if (hasServer) call<State>({ action: 'state' }).then((x) => { save('prof-ouvert', x.on); setState(x) }, () => setState('failed')); else setState({ on: false }) }, [])
  useEffect(() => { if (wait || talk.length) last.current?.scrollIntoView({ block: 'nearest' }) }, [wait, talk])
  const head = <h1>IA InCheck</h1>
  if (!state) return <main className="page ia">{head}<p className="soft">Chargement…</p></main>
  if (state === 'failed') return <main className="page ia">{head}<p role="alert">Pas de réponse du serveur. Vérifie ta connexion et recharge la page.</p></main>
  if (!state.on) return <main className="page ia">{head}<p>L’IA n’est pas encore branchée. En attendant, les <a href="#apprendre=lecons">leçons</a> expliquent tout, pas à pas.</p></main>
  const send = (q: string) => {
    if (wait) return
    setWait(q); setError('')
    sheet(q).then((doc) => call<{ answer: string; left: number | null }>({ action: 'ask', question: q, doc, before: talk.slice(-2) })).then((x) => {
      const all = [...talk, { q, a: x.answer }].slice(-20)
      save('ia', all); setTalk(all); setState({ ...state, left: x.left })
    }, (e: Error) => setError(e.message)).finally(() => setWait(''))
  }
  return (
    <main className="page ia">
      <header>{head}{talk.length > 0 && !wait && <button onClick={() => { save('ia', []); setTalk([]) }}>Effacer</button>}</header>
      <p className="soft">{player() && talk.length ? 'Une autre question ?' : 'Pose une question sur les échecs : une règle, un mot, une ouverture, une idée.'}</p>
      <div className="fil" aria-live="polite">
        {talk.map((x, i) => <div key={i} ref={i === talk.length - 1 && !wait ? last : undefined}><p className="moi">{x.q}</p><div className="reponse"><Talk keep={9}>{x.a}</Talk></div></div>)}
        {wait && <div ref={last}><p className="moi">{wait}</p><p className="soft cherche">L’IA réfléchit…</p></div>}
        {error && <p role="alert">{error}</p>}
      </div>
      {!state.member ? <p><a className="button main" href="#amis">Me connecter pour poser ma question</a></p>
        : state.left === 0 ? <p className="soft">Ta question du jour est posée, la prochaine arrive demain. <a href="#plus">Sans limite avec Plus</a></p>
          : <div className="prof"><Ask open={!talk.length} to="l’IA" max={200} onAsk={send} ideas={['C’est quoi une fourchette ?', 'Quelle ouverture pour débuter ?', 'Comment ne plus perdre mes pièces ?']} />
            <p className="soft avis-ia">{state.left === null ? '' : 'Une question par jour. '}L’IA peut se tromper. N’écris rien de personnel.</p></div>}
    </main>
  )
}
