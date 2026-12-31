import { useEffect, useMemo, useState } from 'react'
import { Avatar } from './Avatar'
import { Curve, type Point } from './Curve'
import { star, stars, useGames, type Entry } from './games'
import { Fire } from './Home'
import { Icon } from './Icon'
import { Medal } from './Medal'
import { named, openings, type Book } from './names'
import { Row } from './Past'
import { flame, journal, player } from './player'
import { results } from './puzzles'
import { replay } from './rules'
import { Flag, useMe } from './Seat'
import { scoreOf } from './semaine'
import type { Settings } from './settings'
import { Share } from './Share'
import { ALL, facts, TROPHIES, won } from './trophees'

const date = (t: number, utc = false) => new Date(t).toLocaleDateString('fr', { day: 'numeric', month: 'short', timeZone: utc ? 'UTC' : undefined })
const s = (n: number) => (n > 1 ? 's' : '')

/** Les ouvertures jouées le plus souvent, d'après leurs premiers coups. */
function favourites(book: Book, list: Entry[], me: 'w' | 'b') {
  const m = new Map<string, { n: number; won: number }>()
  for (const g of list.filter((x) => x.review.me === me).slice(0, 80)) {
    const fens = replay(g.review.sans.slice(0, 16)).history({ verbose: true }).map((x) => x.after)
    let name: string | undefined
    for (let i = fens.length; i && !name; i--) { const k = named(book, fens.slice(i - 1, i)); name = k.w }
    if (name) { const o = m.get(name) ?? { n: 0, won: 0 }; m.set(name, { n: o.n + 1, won: o.won + +(scoreOf(g) === 1) }) }
  }
  return [...m].sort((a, b) => b[1].n - a[1].n).slice(0, 3)
}

export function Profile({ s: look }: { s: Settings }) {
  const me = useMe(), p = player()!, { list, ready, failed } = useGames(), [book, setBook] = useState<Book>(), [line, setLine] = useState(false), [, redraw] = useState(0), [shot, setShot] = useState<Entry>()
  useEffect(() => { let on = true; void openings().then((b) => on && setBook(b)); return () => { on = false } }, [])
  const own = useMemo(() => list.filter((g) => g.review.me && scoreOf(g) !== undefined), [list.length, ready]) // eslint-disable-line
  const wins = own.filter((g) => scoreOf(g) === 1), online = own.filter((g) => g.elo).reverse(), have = won(), last = ALL.filter((t) => have[t.id]).sort((a, b) => have[b.id] - have[a.id])
  const coachLine: Point[] = Object.entries(journal()).filter(([, d]) => d.e).sort(([a], [b]) => +a - +b).map(([d, x]) => ({ when: date(+d * 864e5, true), elo: x.e! })), onlineLine: Point[] = online.map((g) => ({ when: date(g.at), elo: g.elo! }))
  const top = [...wins].filter((g) => g.foe && !g.helped).sort((a, b) => b.foe! - a.foe! || b.at - a.at).slice(0, 3), kept = new Set(stars().map((x) => x.id)), r = results()
  const open = useMemo(() => (book ? (['w', 'b'] as const).map((c) => [c, favourites(book, own, c)] as const) : []), [book, own])
  return (
    <main className="page wide me">
      <header><Avatar src={me.photo} name={me.name} /><div><h1>{me.name === 'Toi' ? 'Mon profil' : me.name}{me.flag && <Flag c={me.flag} />}</h1><p className="soft">{p.elo} Elo contre le coach{online.length > 0 && `, ${online.at(-1)!.elo} Elo en ligne`}</p></div><a className="button" href="#parametres">Modifier</a></header>
      <ul className="tallies">
        <li><b>{own.length}</b>partie{s(own.length)}</li><li><b>{wins.length}</b>victoire{s(wins.length)}</li><li><b>{r.solved.length}</b>problème{s(r.solved.length)} résolu{s(r.solved.length)}</li><li><b><Fire />{flame().best}</b>jour{s(flame().best)} de suite, record</li>
      </ul>
      {failed && <p role="alert">Tes parties en ligne n’ont pas pu être chargées : elles manquent ici.</p>}
      <div className="halves">
        <section><div className="head"><h2>Mon Elo</h2>{onlineLine.length > 0 && <div className="tabs"><button aria-pressed={!line} onClick={() => setLine(false)}>Coach</button><button aria-pressed={line} onClick={() => setLine(true)}>En ligne</button></div>}</div>
          <Curve key={String(line)} list={line ? onlineLine : coachLine} name={line ? 'Elo en ligne' : 'Elo contre le coach'} /></section>
        <section><div className="head"><h2>Trophées</h2><a href="#trophees">{last.length ? `Voir les ${ALL.length}` : 'Tout voir'}</a></div>
          {last.length ? <ul className="shelf-of">{last.slice(0, 4).map((t) => <li key={t.id}><Medal t={t} /><span>{t.name}</span></li>)}</ul> : <p className="soft">Ton premier trophée t’attend : mets un adversaire échec et mat.</p>}</section>
        <section><h2>Mes ouvertures</h2>
          {open.some(([, l]) => l.length) ? open.map(([c, l]) => l.length > 0 && <div key={c}><h3><span className={'camp ' + c} aria-hidden />Avec les {c === 'w' ? 'Blancs' : 'Noirs'}</h3><ul className="booklist">{l.map(([n, x]) => <li key={n}><strong>{n}</strong><span className="soft">{x.n} partie{s(x.n)}, {x.won} gagnée{s(x.won)}</span></li>)}</ul></div>) : <p className="soft">{ready && book ? 'Termine quelques parties : tes ouvertures apparaîtront ici.' : 'Un instant…'}</p>}</section>
        <section><h2>Mes plus belles victoires</h2>
          {top.length ? <ul className="games">{top.map((x) => <Row key={x.id} x={x} kept={kept.has(x.id)} onStar={() => { star(x); redraw((n) => n + 1) }}><button className="star" aria-label="Partager en image" title="Partager en image" onClick={() => setShot(x)}><Icon name="send" /></button></Row>)}</ul> : <p className="soft">{ready ? 'Ta première victoire s’affichera ici.' : 'Un instant…'}</p>}</section>
      </div>
      {shot && <Share s={look} flipped={shot.review.me === 'b'} onClose={() => setShot(undefined)} kinds={[{ name: 'Ma victoire', title: 'Victoire !', text: `${shot.review.sans.at(-1)!.endsWith('#') ? `Échec et mat en ${Math.ceil(shot.review.sans.length / 2)} coups` : 'Partie gagnée'}, contre ${shot.names[shot.review.me === 'w' ? 1 : 0].replace(/^Coach$/, 'un coach')} à ${shot.foe} Elo`, sans: shot.review.sans }]} />}
    </main>
  )
}

/** Toute la collection : ce qui est gagné, et où en est le reste. */
export function Trophies() {
  const { list } = useGames(), f = facts(list), have = won(), n = ALL.filter((t) => have[t.id]).length
  return (
    <main className="page wide me">
      <a href="#profil">Mon profil</a>
      <div className="head"><h1>Trophées</h1><p className="soft">{n} sur {ALL.length}</p></div>
      {TROPHIES.map((g) => <section key={g.name}><h2>{g.name}</h2><ul className="case">{g.list.map((t) => { const at = Math.min(t.goal, t.at(f)); return (
        <li key={t.id} className={have[t.id] ? 'got' : ''}><Medal t={t} off={!have[t.id]} /><span><strong>{t.name}</strong><small>{t.how}</small>{have[t.id] ? <em>Gagné le {date(have[t.id] * 864e5, true)}</em> : t.goal > 1 && at > 0 && <em>{at} sur {t.goal}</em>}</span></li>) })}</ul></section>)}
    </main>
  )
}
