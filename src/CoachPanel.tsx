import type { Move } from 'chess.js'
import { useEffect, useState } from 'react'
import { accuracy, CATS, explain, isError, LESSON, say, type Cat, type Cause, type Explanation, type Verdict } from './coach'
import type { Line } from './levels'
import { save } from './settings'
import { french } from './rules'
import { slips } from './puzzles'
import { Steps } from './Steps'
import { goal, streaks, type Judged } from './progress'

export const Badge = ({ cat }: { cat: Cat }) => <span className="badge" style={{ background: CATS[cat].color }} aria-hidden>{CATS[cat].icon}</span>

export function CoachCard({ move, verdict, n, streak, news, onExplain }: {
  move: Move; verdict?: Verdict; n: number; streak: number; news: string[]; onExplain: () => void
}) {
  return (
    <section className="coach" aria-live="polite">
      {verdict ? (
        <div key={n} className="said">
          <p className={'verdict' + (isError(verdict.cat) ? ' bad' : '')}><Badge cat={verdict.cat} /><strong>{CATS[verdict.cat].name}</strong><span>{french(move.san)}</span></p>
          <p className="advice">{say(verdict.cat, move, n)}</p>
          {streak >= 3 && <p className="soft">{streak} bons coups de suite</p>}
          {isError(verdict.cat) && <button className="main" onClick={onExplain}>Comprendre</button>}
        </div>
      ) : <p className="soft">Le coach regarde ton coup…</p>}
      {news.map((x) => <p key={x} className="news">{x}</p>)}
    </section>
  )
}

/** Position montrée par l'explication : quelle suite, et combien de coups joués. */
export type Shown = { x: Explanation; track: 'punish' | 'best'; step: number }

export function Explain({ shown, set, onReplay, onClose }: { shown: Shown; set: (s: Shown) => void; onReplay?: () => void; onClose: () => void }) {
  const { x, track, step } = shown, t = x[track], end = t.moves.length
  const [auto, setAuto] = useState(false)
  useEffect(() => {
    if (!auto) return
    if (step >= end) return setAuto(false)
    const id = setTimeout(() => set({ ...shown, step: step + 1 }), 1200 + t.texts[step].length * 28)
    return () => clearTimeout(id)
  }, [auto, shown]) // eslint-disable-line
  const go = (n: number) => { setAuto(false); set({ ...shown, step: n }) }
  const show = (k: Shown['track']) => { setAuto(false); set({ x, track: k, step: 0 }) }
  return (
    <section className="explain">
      <div className="row">
        <button aria-pressed={track === 'punish'} onClick={() => show('punish')}>Ce qui se passe</button>
        <button aria-pressed={track === 'best'} onClick={() => show('best')}>Le meilleur coup</button>
      </div>
      <p className="story" aria-live="polite">{t.texts[step]}</p>
      <div className="row">
        <Steps at={step} end={end} go={go} />
        <button disabled={!end} onClick={() => { if (!auto && step >= end) set({ ...shown, step: 0 }); setAuto(!auto) }}>{auto ? 'Pause' : 'Lecture'}</button>
        <span className="soft">{step} / {end}</span>
      </div>
      <p><strong>À retenir.</strong> {LESSON[x.cause]}</p>
      <div className="row">
        {onReplay && <button className="main" onClick={onReplay}>Rejouer ce coup</button>}
        <button onClick={onClose}>Revenir à ma partie</button>
      </div>
    </section>
  )
}

const times = (n: number) => (n > 1 ? `${n} fois` : 'une fois')
/** Le meilleur constat positif que les chiffres permettent. */
function strength(mine: Verdict[], top: number) {
  const count = (...c: Cat[]) => mine.filter((v) => c.includes(v.cat)).length
  if (count('brilliant')) return 'Tu as osé un sacrifice, et il était juste.'
  if (count('great')) return `Tu as trouvé ${times(count('great'))} le seul bon coup.`
  if (mine.length >= 10 && !count('blunder', 'mistake')) return 'Aucune erreur sérieuse de toute la partie.'
  if (top >= 4) return `Tu as enchaîné ${top} bons coups de suite.`
  if (count('best')) return `Tu as trouvé ${times(count('best'))} le meilleur coup.`
  return 'Tu es allé au bout de la partie, et chaque erreur est maintenant analysée.'
}
const NEXT = 'Peu d’erreurs cette fois : tente le niveau au-dessus.'

export function Summary({ all, lines, me, names, news, helped }: {
  all: Judged[]; lines: (Line[] | undefined)[]; me?: 'w' | 'b'; names: [string, string]; news: string[]; helped: boolean
}) {
  const ready = all.filter((x) => x.verdict).length
  if (ready < all.length) return <section className="coach"><p className="soft">Bilan en préparation : {ready} coups sur {all.length}</p></section>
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
      <table>
        <thead><tr><td /><th scope="col">{names[0]}</th><th scope="col">{names[1]}</th></tr></thead>
        <tbody>
          <tr className="big"><th scope="row">Précision</th>{v.map((x, i) => <td key={i}>{x.length ? accuracy(x) : ''}</td>)}</tr>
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
          {slips().length > 0 && <a href="#problemes" onClick={() => save('filtre', { theme: 'revanche', level: 'mine' })}>Prendre ma revanche sur mes erreurs</a>}
          {helped && <p className="soft">Partie avec un indice ou un coup repris : elle ne compte pas pour les records.</p>}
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
