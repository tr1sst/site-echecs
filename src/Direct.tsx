import { useEffect, useState } from 'react'
import { FEDS, left, live, nice, ronde, sortTours, split, squares, useMoves, useRound, useTour, useTours, when, type Game, type Top } from './direct'
import type { Settings } from './settings'
import { Card, Show, useTick, type Seat } from './Watch'

const flag = (fed?: string) => fed && FEDS[fed] && <img className="flag" src={`/flags/${FEDS[fed]}.svg`} alt="" />
const seat = (g: Game, i: 0 | 1, at: number): Seat => { const p = g.players[i]; return { name: nice(p.name), title: p.title, elo: p.rating, ms: p.clock === undefined ? undefined : left(g, i, at), face: flag(p.fed) } }
const power = (g: Game) => (g.players[0]?.rating ?? 0) + (g.players[1]?.rating ?? 0)
const Source = () => <p className="soft small">Parties retransmises par <a href="https://lichess.org/broadcast" target="_blank" rel="noopener noreferrer">Lichess</a>.</p>
const board = (s: Settings, g: Game, at: number, href: string) => <Card key={g.id} s={s} href={href} fen={g.fen} last={squares(g.lastMove)} white={seat(g, 0, at)} black={seat(g, 1, at)} live={live(g)} note={live(g) ? 'En direct' : g.status!} />

/** Sur la page Regarder : les plus beaux échiquiers du plus grand tournoi en cours, puis les autres tournois. */
export function Tours({ s, all }: { s: Settings; all: boolean }) {
  const { data, failed } = useTours(), list = data && sortTours(data.active), first = list?.find((x) => x.round.ongoing), hot = useRound(all ? first?.round.id : undefined, 10_000)
  const games = (hot.data?.games ?? []).filter((g) => g.players?.length === 2), best = [...games].sort((a, b) => Number(live(b)) - Number(live(a)) || power(b) - power(a)).slice(0, 4)
  const row = (x: Top) => { const n = split(x.tour, x.group); return (
    <a key={x.tour.id} className="tour" href={`#regarder=tournoi-${x.tour.id}`}><span><strong>{n.title}</strong><small>{[n.sub, x.tour.info?.location].filter(Boolean).join('. ')}</small></span><span className={x.round.ongoing ? 'on' : ''}><b>{x.round.ongoing && <i className="pulse" aria-hidden />}{when(x.round)}</b><small>{ronde(x.round.name)}</small></span></a>) }
  return (
    <section className="tours">
      <h2>Tournois en direct</h2>
      {!list ? failed ? <p role="alert">Les tournois ne répondent pas pour le moment. Nouvel essai dans quelques secondes…</p> : <p className="soft">Chargement des tournois…</p> : !list.length ? <p>Aucun tournoi en ce moment.</p> : <>
        {first && row(first)}
        {all && best.length > 0 && <div className="lives four">{best.map((g) => board(s, g, hot.at, `#regarder=tournoi-${first!.tour.id}-${first!.round.id}-${g.id}`))}</div>}
        <div className="rows">{list.filter((x) => x !== first).slice(0, all ? 7 : 2).map(row)}</div>
        <Source />
      </>}
    </section>
  )
}

type Line = { name: string; title?: string; rating?: number; fed?: string; score: number; played: number; rank?: number }
function Table({ id }: { id: string }) {
  const [list, setList] = useState<Line[]>(), [all, setAll] = useState(false)
  useEffect(() => {
    const read = () => { if (!document.hidden) fetch(`/api/classement?id=${id}`).then((r) => (r.ok ? r.json() : Promise.reject())).then(setList, () => {}) }
    read(); const t = setInterval(read, 60_000)
    return () => clearInterval(t)
  }, [id])
  if (!list?.length) return null
  return (
    <section><h2>Classement</h2>
      <table className="ranks"><thead><tr><th>Place</th><th>Joueur</th><th>Points</th></tr></thead><tbody>{list.slice(0, all ? 20 : 8).map((p, i) => <tr key={p.name + i}><td>{p.rank ?? i + 1}</td><td>{flag(p.fed)} {p.title && <b className="gm">{p.title}</b>} <strong>{nice(p.name)}</strong> <span className="soft">{p.rating}</span></td><td><b>{String(p.score).replace('.', ',')}</b><span className="soft"> / {p.played}</span></td></tr>)}</tbody></table>
      {!all && list.length > 8 && <button onClick={() => setAll(true)}>Voir les 20 premiers</button>}
    </section>
  )
}

/** Un tournoi : ses rondes, tous ses échiquiers, son classement. `at` : « tournoi », ou « tournoi-ronde-partie » pour un seul échiquier. */
export function Tournament({ s, at }: { s: Settings; at: string }) {
  const [id, from, game] = at.split('-'), { data, failed } = useTour(id), [pick, setPick] = useState(from), [all, setAll] = useState(false)
  const rounds = data?.rounds ?? [], now = rounds.find((r) => r.ongoing) ?? rounds.findLast((r) => r.finished) ?? rounds[0], chosen = pick ?? now?.id, round = useRound(chosen, 8000)
  useTick(!!round.data?.games.some(live))
  const games = (round.data?.games ?? []).filter((g) => g.players?.length === 2), one = game ? games.find((g) => g.id === game) : undefined, sans = useMoves(one && chosen, one, round.at)
  const back = <a href="#regarder">Tous les tournois</a>
  if (!data) return <main className="page"><h1>Tournoi</h1><p>{failed ? 'Ce tournoi ne répond pas pour le moment. Nouvel essai…' : 'Chargement…'}</p>{back}</main>
  const n = split(data.tour, data.group?.name), info = data.tour.info
  if (game) {
    if (!one || !sans) return <main className="page"><h1>{n.title}</h1><p>{round.failed ? 'Pas de réponse. Nouvel essai…' : round.data && !one ? 'Cette partie n’est plus là.' : 'Chargement…'}</p><a href={`#regarder=tournoi-${id}`}>Tout le tournoi</a></main>
    const names = one.players.map((p) => [p.title, nice(p.name), p.rating].filter(Boolean).join(' ')) as [string, string]
    if (sans.length) return <Show s={s} sans={sans} live={live(one)} title={live(one) ? 'En direct' : 'Partie terminée'} text={n.title} names={names} clocks={one.players.every((p) => p.clock !== undefined) ? [left(one, 0, round.at), left(one, 1, round.at)] : undefined} end={live(one) ? undefined : one.status} back={`#regarder=tournoi-${id}`} />
    return <main className="page wide"><h1>{n.title}</h1><p>Cette partie n’a pas encore commencé, ou ses coups ne sont pas disponibles.</p><div className="lives">{board(s, one, round.at, `#regarder=tournoi-${id}`)}</div><a href={`#regarder=tournoi-${id}`}>Tout le tournoi</a></main>
  }
  const r = rounds.find((x) => x.id === chosen), shown = all ? games : games.slice(0, 12)
  return (
    <main className="page wide">
      {back}
      <h1>{n.title}</h1>
      <p className="soft">{[n.sub, info?.location, info?.tc?.replace('moves', 'coups').replace('/ move', 'par coup')].filter(Boolean).join('. ')}</p>
      {rounds.length > 1 && <label className="field">Ronde<select value={chosen} onChange={(e) => { setPick(e.target.value); setAll(false) }}>{rounds.map((x) => <option key={x.id} value={x.id}>{ronde(x.name)}, {when(x).toLowerCase()}</option>)}</select></label>}
      <section>
        <h2>{r ? ronde(r.name) : 'Parties'}</h2>
        {!round.data ? <p className="soft">{round.failed ? 'Pas de réponse. Nouvel essai dans quelques secondes…' : 'Chargement des parties…'}</p> : !games.length ? <p>{r?.startsAt && r.startsAt > Date.now() ? `Les parties commencent ${when(r).toLowerCase()}.` : 'Aucune partie pour le moment.'}</p>
          : <div className="lives">{shown.map((g) => board(s, g, round.at, `#regarder=tournoi-${id}-${chosen}-${g.id}`))}</div>}
        {!all && games.length > 12 && <button onClick={() => setAll(true)}>Voir les {games.length} parties</button>}
      </section>
      <Table id={id} />
      <Source />
    </main>
  )
}
