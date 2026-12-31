import { Chess, type Move } from 'chess.js'
import { useEffect, useState, type ReactNode } from 'react'
import { CATS, explain, isError, LESSON, MECH, praise, say, type Cat, type Cause, type Explanation, type Track, type Verdict } from './coach'
import { describe } from './facts'
import type { Line } from './levels'
import { load, save } from './settings'
import { french } from './rules'
import { slips, THEMES } from './puzzles'
import { weak, weakest } from './player'
import { Steps } from './Steps'
import { Mini } from './Mini'
import { moments } from './judge'
import { moodOf, Says, Talk } from './Coach'
import { coach, line, quip } from './coachs'
import { goal, streaks, type Judged } from './progress'

/** Un dessin par catégorie, tous sur la même grille de 24. */
const ASK = 'M8.6 9.2a3.5 3.5 0 1 1 5.300 3c-1.300.8-1.900 1.500-1.900 2.700M12 18.300v.01', BANG = 'M12 5.500v8.300M12 18.300v.01'
const MARK: Record<Cat, ReactNode> = {
  brilliant: <><path d={BANG} transform="translate(-3.4)" /><path d={BANG} transform="translate(3.4)" /></>,
  great: <path d={BANG} />,
  best: <path className="full" d="m12 4.800 2.200 4.700 5.100.6-3.800 3.500 1 5.100-4.500-2.500-4.500 2.500 1-5.100-3.800-3.500 5.100-.6z" />,
  excellent: <path className="full" d="M5.300 11h2v7.500h-2zM10 18.500v-7.200l2.900-6.100c1.300.1 2 1 1.700 2.300L14 10.200h4c1 0 1.600.8 1.400 1.700l-1.200 5.300c-.2.800-.8 1.300-1.600 1.300z" />,
  good: <path d="m6.300 12.600 3.900 3.900 7.500-8.600" />,
  book: <path className="thin" d="M12 8c-2-1.300-4.200-1.600-6.500-1.200v9.700c2.300-.4 4.500-.1 6.500 1.200 2-1.300 4.200-1.600 6.500-1.200V6.800C16.200 6.400 14 6.700 12 8zM12 8v9.700" />,
  inaccuracy: <><path d={ASK} transform="translate(-3.200)" /><path d={BANG} transform="translate(5.200)" /></>,
  missed: <path d="m7.700 7.700 8.600 8.600M16.300 7.700l-8.600 8.600" />,
  mistake: <path d={ASK} />,
  blunder: <><path d={ASK} transform="translate(-4.300 1.400) scale(.9)" /><path d={ASK} transform="translate(6 1.400) scale(.9)" /></>,
}
export const Badge = ({ cat }: { cat: Cat }) => <svg className="badge" viewBox="0 0 24 24" style={{ background: CATS[cat].color }} aria-hidden>{MARK[cat]}</svg>

export function CoachCard({ move, verdict, x, n, streak, news, onExplain, onBest }: {
  move: Move; verdict?: Verdict; x?: Explanation; n: number; streak: number; news: string[]; onExplain: () => void; onBest?: () => void
}) {
  const why = verdict && !isError(verdict.cat) && praise(move), again = x ? weak()[x.cause] ?? 0 : 0
  return (
    <section className="coach" aria-live="polite">
      {verdict ? (
        <div key={n} className="said">
          <p className={'verdict' + (isError(verdict.cat) ? ' bad' : '')}><Badge cat={verdict.cat} /><strong>{CATS[verdict.cat].name}</strong><span>{french(move.san)}</span></p>
          <Says mood={moodOf(verdict.cat)}><Talk small={quip(moodOf(verdict.cat), n)}>{`${x?.why.replace(/^Mais (.)/, (_, c) => c.toUpperCase()) || say(verdict.cat, move, n)} ${why || ''}`.trim()}</Talk></Says>
          {x && (
            <>
              <p className="fine">{x.punish.moves[0] && !x.cause.startsWith('missed') ? x.punish.texts[1].replace('L’adversaire joue', 'La réponse à craindre :') : x.best.moves[0] ? `Tu pouvais jouer ${french(x.best.moves[0].san)}.` : ''}</p>
              <button className="main" onClick={onExplain}>Montre-moi</button>
              {x.cause !== 'unclear' && <details className="keep"><summary>À retenir : {MECH[x.tactic ?? x.cause].name.toLowerCase()}</summary><p>{again > 2 ? `C’est la ${again}e fois que ça t’arrive, on va travailler ça. ` : ''}{LESSON[x.cause]}</p></details>}
            </>
          )}
          {onBest && <button onClick={onBest}>Voir le meilleur coup</button>}
          {streak >= 3 && <p className="soft">{streak} bons coups de suite</p>}
        </div>
      ) : <Says mood="think"><p>{line('think')}</p></Says>}
      {news.map((x) => <p key={x} className="news">{x}</p>)}
    </section>
  )
}

/** L'exemple animé d'un mécanisme : celui de son thème de problèmes, ou le sien. */
function example(c: Cause): Track {
  const m = MECH[c], t = m.fen ? { fen: m.fen, moves: m.moves! } : THEMES[m.theme ?? ''], g = new Chess(t?.fen)
  const me = g.turn(), moves = t ? t.moves.split(' ').map((x) => g.move(x)) : []
  return { fen: t?.fen ?? g.fen(), moves, texts: [m.text, ...moves.map((x, i) => describe(x, me, moves[i - 1]).text)] }
}
/** Position montrée par l'explication : quelle suite, et combien de coups joués. */
export type Shown = { x: Explanation; track: 'punish' | 'best' | 'mech'; step: number; mild?: boolean }
export const trackOf = ({ x, track }: Shown): Track => (track === 'mech' ? example(x.tactic ?? x.cause) : x[track])

export function Explain({ shown, set, onReplay, onTry, onClose }: { shown: Shown; set: (s: Shown) => void; onReplay?: () => void; onTry: () => void; onClose: () => void }) {
  const { x, track, step } = shown, t = trackOf(shown), end = t.moves.length, m = MECH[x.tactic ?? x.cause]
  const [auto, setAuto] = useState(false)
  useEffect(() => {
    if (!auto) return
    if (step >= end) return setAuto(false)
    const id = setTimeout(() => set({ ...shown, step: step + 1 }), 1200 + t.texts[step].length * 28)
    return () => clearTimeout(id)
  }, [auto, shown]) // eslint-disable-line
  const go = (n: number) => { setAuto(false); set({ ...shown, step: n }) }
  const tabs = [['punish', 'Ce qui se passe'], ['best', 'Le bon coup'], ...(x.cause === 'unclear' || shown.mild ? [] : [['mech', 'Le mécanisme']])] as [Shown['track'], string][]
  return (
    <section className="explain">
      <div className="tabs">{tabs.map(([k, n]) => <button key={k} aria-pressed={track === k} onClick={() => { setAuto(false); set({ ...shown, track: k, step: 0 }) }}>{n}</button>)}</div>
      {track === 'mech' && <h2>{m.name}</h2>}
      <div className="story" aria-live="polite"><Talk keep={2}>{t.texts[step]}</Talk></div>
      {end > 0 && (
        <div className="row">
          <Steps at={step} end={end} go={go} />
          <button onClick={() => { if (!auto && step >= end) set({ ...shown, step: 0 }); setAuto(!auto) }}>{auto ? 'Pause' : 'Lecture'}</button>
          <span className="soft">{step} / {end}</span>
        </div>
      )}
      {!shown.mild && <details className="keep"><summary>{track === 'mech' ? 'Où regarder' : 'À retenir'}</summary><p>{track === 'mech' ? m.look : LESSON[x.cause]}</p></details>}
      <div className="row">
        {track !== 'mech' && <button onClick={onTry}>Tester ma suite</button>}
        {onReplay && <button className="main" onClick={onReplay}>Rejouer ce coup</button>}
        {track === 'mech' && m.theme && <a className="button" href="#problemes" onClick={() => save('filtre', { theme: m.theme, level: 'mine' })}>M’entraîner</a>}
        <button onClick={onClose}>Revenir à ma partie</button>
      </div>
    </section>
  )
}

/** Le mot du coach avant le premier coup. Il se souvient des parties précédentes. */
export function Welcome({ elo, streak }: { elo: number; streak: number }) {
  const w = weakest() as Cause | undefined, who = load('pseudo', '')
  return (
    <section className="coach">
      <Says mood="happy" hi><Talk keep={4} small={`${coach().name}, ${elo} Elo`}>{`${who ? `Salut ${who} !` : 'Salut !'} ${coach().hello.replace(/ ([A-ZÀ-Ý])/g, (x) => x)}`}</Talk></Says>
      <p className="fine">{w ? <>À travailler en ce moment : <b>{MECH[w].weak}</b>.</> : 'Je commente chacun de tes coups.'}{streak > 1 && ` ${streak}e jour de suite.`}</p>
    </section>
  )
}

const times = (n: number) => (n > 1 ? `${n} fois` : 'une fois')
/** Le meilleur constat positif que les chiffres permettent. */
export function strength(mine: Verdict[], top: number) {
  const count = (...c: Cat[]) => mine.filter((v) => c.includes(v.cat)).length
  if (count('brilliant')) return 'Tu as osé un sacrifice, et il était juste.'
  if (count('great')) return `Tu as trouvé ${times(count('great'))} le seul bon coup.`
  if (mine.length >= 10 && !count('blunder', 'mistake')) return 'Aucune erreur sérieuse de toute la partie.'
  if (top >= 4) return `Tu as enchaîné ${top} bons coups de suite.`
  if (count('best')) return `Tu as trouvé ${times(count('best'))} le meilleur coup.`
  return 'Tu es allé au bout de la partie, et chaque erreur est maintenant analysée.'
}
const NEXT = 'Peu d’erreurs cette fois : monte l’Elo du coach d’un cran.'

/** Les deux instants à revoir en premier. */
function Moments({ all, me, onGo }: { all: Judged[]; me?: 'w' | 'b'; onGo: (ply: number) => void }) {
  const { best, worst } = moments(all, me)
  return (
    <div className="moments">{([['Meilleur moment', best], ['Moment à revoir', worst]] as const).map(([n, x]) => x && (
      <button key={n} onClick={() => onGo(x.i + 1)}><Mini fen={x.move.after} flipped={(me ?? x.move.color) === 'b'} /><strong>{n}</strong><span><Badge cat={x.verdict.cat} />{Math.floor(x.i / 2) + 1}. {french(x.move.san)}</span></button>
    ))}</div>
  )
}

export function Summary({ all, lines, me, names, news, helped, onGo }: {
  onGo: (ply: number) => void
  all: Judged[]; lines: (Line[] | undefined)[]; me?: 'w' | 'b'; names: [string, string]; news: string[]; helped: boolean
}) {
  const ready = all.filter((x) => x.verdict).length
  if (ready < all.length) return <section className="coach"><p className="soft">Bilan en préparation : {ready} sur {all.length}</p></section>
  const side = (c: 'w' | 'b') => all.filter((x) => x.move.color === c)
  const v = (['w', 'b'] as const).map((c) => side(c).map((x) => x.verdict!))
  const mine = me ? side(me) : []
  const causes = new Map<Cause, number>()
  if (me) all.forEach((x, i) => {
    if (x.move.color !== me || !isError(x.verdict!.cat)) return
    const c = explain(x.move, lines[i]!, lines[i + 1]!, x.verdict!).cause
    causes.set(c, (causes.get(c) ?? 0) + 1)
  })
  const worst = [...causes].sort((a, b) => b[1] - a[1])[0]
  return (
    <section className="coach">
      <Moments all={all} me={me} onGo={onGo} />
      <table>
        <thead><tr><td /><th scope="col">{names[0]}</th><th scope="col">{names[1]}</th></tr></thead>
        <tbody>
          {(Object.keys(CATS) as Cat[]).map((c) => (
            <tr key={c} className={v.flat().some((x) => x.cat === c) ? '' : 'none'}><th scope="row"><Badge cat={c} />{CATS[c].name}</th>{v.map((x, i) => <td key={i}>{x.filter((y) => y.cat === c).length}</td>)}</tr>
          ))}
        </tbody>
      </table>
      {news.map((x) => <p key={x} className="news">{x}</p>)}
      {me && mine.length > 0 && (
        <>
          <p><strong>Point fort.</strong> {strength(mine.map((x) => x.verdict!), streaks(mine).top)}</p>
          <p><strong>Ton objectif.</strong> {worst ? LESSON[worst[0]] : NEXT}</p>
          {worst && MECH[worst[0]].theme && <a href="#problemes" onClick={() => save('filtre', { theme: MECH[worst[0]].theme, level: 'mine' })}>Travailler {MECH[worst[0]].weak}</a>}
          {slips().length > 0 && <a href="#problemes" onClick={() => save('filtre', { theme: 'revanche', level: 'mine' })}>Prendre ma revanche sur mes erreurs</a>}
          {helped && <p className="soft">Partie avec un indice ou un coup repris : elle ne compte ni pour ton classement, ni pour les records.</p>}
        </>
      )}
      <p className="soft">Choisis un coup dans la liste pour le revoir.</p>
    </section>
  )
}

export function Goal() {
  const g = goal()
  return <p className="goal"><strong>Défi du jour</strong><br />{g.achieved ? 'Réussi ! Un nouveau défi t’attend demain.' : g.text}</p>
}
