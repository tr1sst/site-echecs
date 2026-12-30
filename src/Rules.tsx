import { Chess, type Move } from 'chess.js'
import { useState } from 'react'
import { Board } from './Board'
import { Way } from './Home'
import { Player } from './Learn'
import { done, finish } from './lessons'
import { Cell } from './Mini'
import { QUIZ, RULES } from './regles'
import { french } from './rules'
import { load, save, type Settings } from './settings'
import { play } from './sound'

/** Les règles du jeu : des leçons à jouer, puis un défi. */
export function Rules({ s, at }: { s: Settings; at?: string }) {
  if (at === 'defi') return <Challenge s={s} />
  const i = RULES.findIndex((r) => r.id === at)
  if (i >= 0) return <Player key={at} s={s} lesson={RULES[i]} home="#regles" after={RULES[i + 1] ? { href: `#regles=${RULES[i + 1].id}`, name: 'Leçon suivante' } : { href: '#regles=defi', name: 'Relever le défi' }} />
  const over = done(), next = RULES.find((r) => !over.includes(r.id)), best = load('defi', 0)
  return (
    <main className="page wide">
      <h1>Les règles</h1>
      <p>Tu joues chaque coup toi-même. Reviens quand tu veux.</p>
      <ul className="pieces">{RULES.map((r, k) => (
        <li key={r.id} className={over.includes(r.id) ? 'ok' : ''}><a href={`#regles=${r.id}`}><Cell k={r.piece} dark={k % 2 > 0} /><span>{r.title}{over.includes(r.id) && <small>Vue</small>}</span></a></li>
      ))}</ul>
      <div className="ways"><Way href="#regles=defi" k="wN" dark title="Le défi" sub={best ? `Ton meilleur score : ${best} sur ${QUIZ.length}` : `${QUIZ.length} questions pour vérifier que tout est clair`} /></div>
      {next && <a className="button main big" href={`#regles=${next.id}`}>{over.some((x) => x.startsWith('regles-')) ? 'Continuer' : 'Commencer'}</a>}
    </main>
  )
}

/** Les questions ratées reviennent à la fin, jusqu'à ce que tout soit compris. */
function Challenge({ s }: { s: Settings }) {
  const [queue, setQueue] = useState(() => QUIZ.map((_, i) => i))
  const [at, setAt] = useState(0)
  const [right, setRight] = useState(0)
  const [answer, setAnswer] = useState<{ ok: boolean; pick?: number; move?: Move }>()
  const q = QUIZ[queue[at]], turn = q?.fen.split(' ')[1]
  const settle = (ok: boolean, more: object) => {
    if (s.sound) play(ok ? 'move' : 'capture')
    setAnswer({ ok, ...more })
    if (!ok) return setQueue([...queue, queue[at]])
    if (at < QUIZ.length) { setRight(right + 1); save('defi', Math.max(load('defi', 0), right + 1)) }
  }
  if (!q) return (
    <main className="page">
      <h1>{right === QUIZ.length ? 'Sans faute !' : 'Défi terminé'}</h1>
      <p>{right} bonnes réponses du premier coup sur {QUIZ.length}. {right === QUIZ.length ? 'Tu connais les règles sur le bout des doigts.' : 'Et tu as fini par trouver toutes les autres.'}</p>
      <div className="ways">
        <Way href="#jouer" k="bP" title="Jouer ta première partie" sub="Le coach s’adapte à ton niveau" />
        <Way href="#regles" k="wP" dark title="Revoir les règles" sub="Une leçon par pièce et par règle" />
      </div>
    </main>
  )
  const best = new Chess(q.fen), solution = q.move ? best.move(q.move) : undefined
  return (
    <main className="play nobar">
      <Board fen={answer?.move?.after ?? q.fen} last={answer?.move} flipped={turn === 'b'} s={s}
        onMove={q.move && !answer ? (m) => { const move = new Chess(q.fen).move(m); settle(move.san === q.move || (q.move!.endsWith('#') && move.san.endsWith('#')), { move }) } : undefined}
        arrow={answer && !answer.ok && solution ? { from: solution.from, to: solution.to, bad: false } : undefined} />
      <aside>
        <p className="soft">{at < QUIZ.length ? `Question ${at + 1} sur ${QUIZ.length}` : 'On reprend celles qui t’ont piégé'}</p>
        <p className="status">{q.ask}</p>
        {q.choices && <div className="choices">{q.choices.map((c, i) => <button key={c} disabled={!!answer} className={!answer ? '' : i === q.good ? 'right' : i === answer.pick ? 'wrong' : ''} onClick={() => settle(i === q.good, { pick: i })}>{c}</button>)}</div>}
        {q.move && !answer && <p>Joue le coup sur l’échiquier.</p>}
        {answer && (
          <div className="coach" role="status">
            <p className="advice">{answer.ok ? 'Exact !' : solution ? `Pas tout à fait. Il fallait jouer ${french(solution.san)}.` : 'Pas tout à fait.'}</p>
            <p>{q.why}</p>
            <button className="main big" autoFocus onClick={() => { setAnswer(undefined); setAt(at + 1); if (at + 1 === queue.length) finish('regles-defi') }}>Continuer</button>
          </div>
        )}
        <a href="#regles">Toutes les règles</a>
      </aside>
    </main>
  )
}
