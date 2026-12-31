import { useState } from 'react'
import { MECH, type Cause } from './coach'
import { Says, Talk } from './Coach'
import { useGames } from './games'
import { Fire } from './Home'
import { journal, today } from './player'
import { best, monday, week } from './semaine'
import { save } from './settings'

const date = (d: number) => new Date(d * 864e5).toLocaleDateString('fr', { timeZone: 'UTC', day: 'numeric', month: 'long' })
/** Le bilan de la semaine : ce qui a été fait, un point fort, une seule chose à travailler. */
export function Bilan() {
  const [back, setBack] = useState(0), { list, ready, failed } = useGames(), j = journal()
  const from = monday(today()) - 7 * back, w = week(j, list, from), last = week(j, list, from - 7), good = best(w, last), m = w.worst && MECH[w.worst as Cause]
  const empty = !w.games && !w.tried && !w.lessons, up = w.elo ? w.elo[1] - w.elo[0] : 0, since = Math.min(...Object.keys(j).map(Number))
  const Fact = ({ n, name, more }: { n: number; name: string; more?: string }) => <li><b>{n}</b><strong>{name}</strong>{more && <small>{more}</small>}</li>
  return (
    <main className="page bilan">
      <h1>Ta semaine</h1>
      <div className="head"><p className="soft">Du {date(from)} au {date(from + 6)}</p><div className="tabs"><button aria-pressed={!back} onClick={() => setBack(0)}>Cette semaine</button><button aria-pressed={!!back} onClick={() => setBack(1)}>La précédente</button></div></div>
      <ol className="strip" aria-label={`${w.active.filter(Boolean).length} jours actifs`}>{'LMMJVSD'.split('').map((d, i) => <li key={i} className={w.active[i] ? 'on' : ''}>{w.active[i] ? <Fire /> : null}<span>{d}</span></li>)}</ol>
      {!ready ? <p className="soft">Je compte tes parties…</p> : empty ? <>
        <p>{back ? 'Rien n’a été enregistré cette semaine-là.' : 'Rien pour l’instant cette semaine. Un problème, et c’est parti.'}</p>
        {!back && <a className="button main" href="#problemes=jour">Le problème du jour</a>}
      </> : <>
        {good && <Says mood="happy"><Talk>{good}</Talk></Says>}
        <ul className="sums">
          <Fact n={w.games} name={w.games > 1 ? 'parties finies' : 'partie finie'} more={w.games ? `${w.won} gagnée${w.won > 1 ? 's' : ''}, ${w.drawn} nulle${w.drawn > 1 ? 's' : ''}, ${w.lost} perdue${w.lost > 1 ? 's' : ''}` : undefined} />
          <Fact n={w.solved} name={w.solved > 1 ? 'problèmes réussis' : 'problème réussi'} more={w.tried ? `sur ${w.tried} essayé${w.tried > 1 ? 's' : ''}` : undefined} />
          <Fact n={w.lessons} name={w.lessons > 1 ? 'leçons ou révisions' : 'leçon ou révision'} />
          {w.elo && <Fact n={w.elo[1]} name="Elo contre le coach" more={up ? `${up > 0 ? '+' : '−'}${Math.abs(up)} cette semaine` : 'stable'} />}
        </ul>
        {m && <section className="work"><h2>À travailler</h2><p>L’erreur qui est revenue le plus souvent dans tes parties : <b>{m.weak}</b>. {m.look}</p>
          <a className="button main" href="#problemes" onClick={() => save('filtre', { theme: m.theme ?? 'all', level: 'mine' })}>{m.theme ? 'M’entraîner là-dessus' : 'Faire quelques problèmes'}</a></section>}
      </>}
      {failed && <p role="alert">Tes parties en ligne n’ont pas pu être chargées : elles ne sont pas comptées ici.</p>}
      {since > from && <p className="soft small">Les problèmes, les leçons et le classement sont comptés depuis le {date(since)}.</p>}
    </main>
  )
}
