import { pause } from './motif'
import { Chess, type Move } from 'chess.js'
import { useEffect, useMemo, useState } from 'react'
import { Board } from './Board'
import { MECH, type Cause } from './coach'
import { twin } from './double'
import { colds, recall, waiting } from './enquete'
import { clue, describe, reason } from './facts'
import { learnedToday, note, today, weak } from './player'
import { fetchAll, forget, mark, results, seen, settle, slips, THEMES, unseen, type Puzzle } from './puzzles'
import { Says, Talk } from './Reflet'
import { french } from './rules'
import { load, save, type Settings } from './settings'
import { play } from './sound'
import { Tools } from './Tools'

type Part = 'chauffe' | 'point' | 'revanche' | 'final'
type Item = { id: string; part: Part }
/** La séance du jour : `at` le numéro de l'exercice, `ok` ceux réussis du premier coup. */
export type Plan = { day: number; cause: Cause; items: Item[]; at: number; ok: number }
const NAMES: Record<Part, string> = { chauffe: 'Échauffement', point: 'Ton point faible', revanche: 'Tes erreurs', final: 'Le défi final' }
export const plan = () => { const p = load<Plan | null>('seance', null); return p?.day === today() ? p : undefined }

/** La faute à travailler : celle des dernières semaines, sinon la plus fréquente depuis toujours, sinon la plus courante chez tout le monde. */
export function target(): Cause {
  const trained = (c?: Cause) => (c && MECH[c]?.theme ? c : undefined), w = weak()
  return trained(twin().top) ?? trained(Object.keys(w).filter((c) => c in MECH).sort((a, b) => w[b] - w[a]).find((c) => MECH[c as Cause].theme) as Cause) ?? 'fork'
}
/** Neuf positions, choisies à ton niveau. Rien de déjà vu tant qu'il en reste. */
export function build(list: Puzzle[], cause: Cause, score: number, saw: string[], mistakes: string[], day: number, random = Math.random, max = 2): Plan {
  const used = new Set<string>()
  const pick = (part: Part, n: number, goal: number, theme?: string): Item[] => {
    const near = unseen(list.filter((p) => !used.has(p.id) && (!theme || p.themes.includes(theme))), saw).sort((a, b) => Math.abs(a.rating! - goal) - Math.abs(b.rating! - goal)).slice(0, 20 + n)
    return Array.from({ length: Math.min(n, near.length) }, () => { const [p] = near.splice(Math.floor(random() * near.length), 1); used.add(p.id); return { id: p.id, part } })
  }
  const past = [...mistakes].reverse().slice(0, max).map((id): Item => ({ id, part: 'revanche' }))
  const items = [...pick('chauffe', 2, score - 250), ...pick('point', 6 - past.length, score - 60, MECH[cause].theme), ...past, ...pick('final', 1, score + 150)]
  return { day, cause, items, at: 0, ok: 0 }
}

export function Session({ s }: { s: Settings }) {
  const [list, setList] = useState<Puzzle[]>(), [failed, setFailed] = useState(false), [p, setP] = useState(plan), [on, setOn] = useState(false)
  useEffect(() => { fetchAll().then(setList, () => setFailed(true)) }, [])
  const put = (x: Plan) => { setP(x); save('seance', x) }
  const cause = p?.cause ?? target(), m = MECH[cause], over = !!p && p.at >= p.items.length
  if (failed) return <main className="page"><h1>Ma séance</h1><p role="alert">Les exercices n’ont pas pu être chargés. Recharge la page.</p></main>
  if (over) return (
    <main className="page"><h1>Séance terminée</h1>
      <p className="tally"><span>Réussis du premier coup <b>{p!.ok}</b> sur {p!.items.length}</span></p>
      <Says><Talk>{`${p!.ok >= p!.items.length - 1 ? 'Très solide.' : p!.ok >= p!.items.length / 2 ? 'Bon travail.' : 'C’était dur, et c’est comme ça qu’on apprend.'} Aujourd’hui, tu as travaillé ${m.weak}. ${m.look}`}</Talk></Says>
      <p>La prochaine séance sera prête demain, faite avec tes nouvelles parties.</p>
      <div className="row"><a className="button main" href="#double">Jouer une partie</a><a className="button" href="#accueil">Accueil</a></div>
    </main>
  )
  if (!on) return (
    <main className="page"><h1>Ta séance du jour</h1>
      <p>Environ 10 minutes, préparées {load('faiblesses', null) ? 'avec tes propres erreurs' : 'à ton niveau. Plus tu joues, plus elle te ressemble'}.</p>
      <section className="point"><h2>{m.name}</h2><p className="soft">Le point à travailler : {m.weak}.</p><p>{m.text}</p><p><strong>Le réflexe à prendre.</strong> {m.look}</p></section>
      <button className="main big" disabled={!list} onClick={() => { if (!p) put(build(list!, cause, results().score, seen(), [...slips().map((x) => x.fen).filter((x) => !waiting().includes(x)), ...waiting().reverse()], today(), Math.random, Math.min(4, Math.max(2, waiting().length)))); setOn(true) }}>{p ? `Reprendre à l’exercice ${p.at + 1}` : 'Commencer'}</button>
    </main>
  )
  const item = p!.items[p!.at], slip = item.part === 'revanche' ? (slips().find((x) => x.fen === item.id) ?? (colds()[item.id] && { fen: item.id, ...colds()[item.id] })) : undefined
  const puzzle: Puzzle | undefined = slip ? { id: slip.fen, fen: slip.fen, moves: [slip.best], themes: '', start: 0 } : list?.find((x) => x.id === item.id)
  const next = (clean: boolean) => { const n = { ...p!, at: p!.at + 1, ok: p!.ok + +clean }; if (n.at >= n.items.length) learnedToday(); put(n) }
  return <Drill key={p!.at} s={s} puzzle={puzzle} part={item.part} n={p!.at + 1} of={p!.items.length} cause={cause} onNext={next} />
}

function Drill({ s, puzzle, part, n, of, cause, onNext }: { s: Settings; puzzle?: Puzzle; part: Part; n: number; of: number; cause: Cause; onNext: (clean: boolean) => void }) {
  const [step, setStep] = useState(0), [fails, setFails] = useState(0), [hint, setHint] = useState(0), [bad, setBad] = useState<string>(), [mate, setMate] = useState<Move>()
  const all = useMemo(() => { if (!puzzle) return []; const g = new Chess(puzzle.fen); return puzzle.moves.map((m) => g.move(m)) }, [puzzle])
  // Une erreur déjà corrigée ailleurs : on passe.
  useEffect(() => { if (!puzzle) onNext(true); else mark(puzzle.id) }, []) // eslint-disable-line
  const start = puzzle?.start ?? 0, me = all[start]?.color ?? 'w', done = !!mate || (!!all.length && step === all.length), mine = !done && step % 2 === start, clean = !fails && !hint
  const noise = (m: Move) => s.sound && play(/[+#]/.test(m.san) ? 'check' : m.captured ? 'capture' : 'move')
  useEffect(() => { if (!puzzle || done || mine) return; const t = setTimeout(() => { noise(all[step]); setStep(step + 1) }, step > start ? pause(all[step - 1], 450) : 450); return () => clearTimeout(t) }, [step, done]) // eslint-disable-line
  useEffect(() => {
    if (!done || !puzzle) return
    if (colds()[puzzle.fen]) { recall(puzzle.fen, clean); if (clean) forget(puzzle.fen) }
    else if (puzzle.rating) { save('problemes', settle(results(), puzzle, fails ? 'miss' : hint ? 'helped' : 'win')); note(fails ? 'm' : 'p') } else if (!fails) forget(puzzle.fen)
  }, [done]) // eslint-disable-line
  if (!puzzle) return null
  const want = all[step], fen = mate?.after ?? (step ? all[step - 1].after : puzzle.fen), show = fails > 1 && mine
  const move = (m: { from: Move['from']; to: Move['to']; promotion?: string }) => {
    const x = new Chess(fen).move(m)
    noise(x)
    if (x.lan === want.lan) { setBad(undefined); setHint((h) => h && 1); setStep(step + 1) } else if (x.san.endsWith('#')) setMate(x)
    else { setFails(fails + 1); setBad(x.san) }
  }
  const key = all[start], theme = part === 'point' ? THEMES[MECH[cause].theme!] : undefined
  return (
    <main className="play nobar puzzle">
      <Board fen={fen} last={mate ?? all[step - 1]} teach={{ move: mate ?? (step > start ? all[step - 1] : undefined) }} flipped={me === 'b'} s={s} onMove={mine ? move : undefined} hint={mine && hint > 1 ? want.from : undefined} badge={done && clean ? { sq: (mate ?? all.at(-1)!).to, cat: 'great' } : undefined}
        arrow={show ? { from: want.from, to: want.to, bad: false } : undefined} />
      <aside>
        <div className="etapes" role="img" aria-label={`Exercice ${n} sur ${of}`}>{Array.from({ length: of }, (_, i) => <i key={i} className={i < n - 1 ? 'fait' : i === n - 1 ? 'ici' : ''} />)}</div>
        <div className="named"><p className="soft">{NAMES[part]}{theme ? ` : ${theme.name.toLowerCase()}` : ''}</p><h1>{part === 'revanche' ? 'Cette fois, trouve mieux' : `Aux ${me === 'w' ? 'Blancs' : 'Noirs'} de jouer`}</h1></div>
        <section className="coach">
          {done ? <Says><Talk>{`${clean ? 'Du premier coup !' : 'C’est ça.'} ${reason(key, all[start + 1], me)}${all.length > start + 2 ? ` Ensuite : ${describe(all[start + 2], me, all[start + 1]).text.replace(/^Tu joues/, 'tu joues')}` : ''}`}</Talk></Says>
            : show ? <Says><Talk>{`Le coup était ${french(want.san)}. ${reason(want, all[step + 1], me)} Joue-le pour continuer.`}</Talk></Says>
            : bad ? <Says><Talk>{`${french(bad)} n’est pas le bon coup. ${clue(want, 1)}`}</Talk></Says>
            : hint && mine ? <Says><Talk>{clue(want, Math.min(hint, 2))}</Talk></Says> : <p className="status" role="status">{step > start ? 'Oui ! Et maintenant ?' : 'Trouve le meilleur coup.'}</p>}
          {done ? <button className="main big" autoFocus onClick={() => onNext(clean)}>{n === of ? 'Voir mon bilan' : 'Continuer'}</button> : !show && <Tools hints={hint} busy={!mine} onHint={hint < 2 ? () => setHint(hint + 1) : undefined} />}
        </section>
      </aside>
    </main>
  )
}
