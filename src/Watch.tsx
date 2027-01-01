import type { Move, Square } from 'chess.js'
import { useEffect, useMemo, useState } from 'react'
import { Avatar } from './Avatar'
import { Board } from './Board'
import { cadence, speed } from './games'
import { useArrows } from './keys'
import { LEGENDS } from './legendes'
import { french, replay } from './rules'
import { outcome, watch, type OnlineGame, type Watched } from './server'
import type { Settings } from './settings'
import { Steps } from './Steps'
import { Tournament, Tours } from './Direct'
import { CHANNELS, useTv, type Tv } from './tv'
import { Champion } from './Champion'
import { Free } from './Free'

const flag = (c?: string) => c && <img className="flag" src={`/flags/${c}.svg`} alt="" />
const clock = (ms: number) => `${ms >= 36e5 ? `${Math.floor(ms / 36e5)}:${String(Math.floor(ms / 6e4) % 60).padStart(2, '0')}` : Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`

/** Regarder les parties des autres, en direct ou terminées. Lecture seule. */
export function Watch({ s, set, id }: { s: Settings; set: (p: Partial<Settings>) => void; id?: string }) {
  const legend = LEGENDS.find((x) => x.id === id)
  if (id === 'legendes') return <Legends />
  if (legend) return <Free key={legend.id} s={s} set={set} story={{ id: legend.id, title: legend.title, year: legend.year, names: [legend.white, legend.black], sans: legend.moves, peak: legend.key, intro: legend.text, end: legend.end }} />
  if (id?.startsWith('tv-')) return <Big key={id} s={s} channel={id.slice(3)} />
  if (id?.startsWith('tournoi-')) return <Tournament key={id} s={s} at={id.slice(8)} />
  return id ? <Live key={id} s={s} id={id} /> : <Lobby s={s} />
}

/** Interroge le serveur régulièrement, seulement quand la page est visible. */
function usePoll(id: string | undefined, every: number) {
  const [data, setData] = useState<{ games: Watched[]; skew: number } | null>(), [failed, setFailed] = useState(false)
  useEffect(() => {
    let on = true, t = 0
    const go = async () => {
      if (!document.hidden) try { const r = await watch(id); if (on) { setData(r && { games: r.games, skew: r.now - Date.now() }); setFailed(false) } } catch { if (on) setFailed(true) }
      if (on) t = window.setTimeout(go, every)
    }
    void go()
    return () => { on = false; clearTimeout(t) }
  }, [id, every])
  return { data, failed }
}

export type Seat = { name: string; title?: string; elo?: number; ms?: number; face?: React.ReactNode }
/** Une partie que l'on suit coup par coup sans l'ouvrir. */
export function Card({ s, href, fen, last, flipped = false, white, black, live, note }: { s: Settings; href: string; fen: string; last?: { from: Square; to: Square }; flipped?: boolean; white: Seat; black: Seat; live?: boolean; note: string }) {
  const turn = fen.split(' ')[1], row = (p: Seat, c: 'w' | 'b') => <span className="who">{p.face}{p.title && <b className="gm">{p.title}</b>}<strong>{p.name}</strong>{!!p.elo && <span className="soft">{p.elo}</span>}{live && p.ms !== undefined && <time className={turn === c ? 'on' : ''}>{clock(p.ms)}</time>}</span>
  return <a className="live-card" href={href} aria-label={`${white.name} contre ${black.name}, ouvrir en grand`}>{flipped ? row(white, 'w') : row(black, 'b')}<Board fen={fen} last={last} flipped={flipped} s={{ ...s, coords: false }} />{flipped ? row(black, 'b') : row(white, 'w')}<small className="soft">{live && <i className="pulse" aria-hidden />}{note}</small></a>
}
export const useTick = (on = true) => { const [, set] = useState(0); useEffect(() => { if (!on) return; const t = setInterval(() => set((n) => n + 1), 500); return () => clearInterval(t) }, [on]) }
/** Les pendules avancent entre deux coups. */
const seats = (g: Tv): [Seat, Seat] => { const turn = g.fen.split(' ')[1], left = (c: 'w' | 'b', n: number) => Math.max(0, n * 1000 - (turn === c ? Date.now() - g.at : 0)); return [{ ...g.white, elo: g.white.rating, ms: left('w', g.wc) }, { ...g.black, elo: g.black.rating, ms: left('b', g.bc) }] }
const level = (g: Tv) => g.white.rating + g.black.rating

function Lobby({ s }: { s: Settings }) {
  const [all, setAll] = useState(false)
  const { data, failed } = usePoll(undefined, 3000), { games, down } = useTv(); useTick()
  const sum = (g: Watched) => (g.white?.elo ?? 0) + (g.black?.elo ?? 0), live = (data?.games.filter((g) => g.status === 'active') ?? []).sort((a, b) => sum(b) - sum(a)), over = data?.games.filter((g) => g.status === 'over') ?? []
  const top = CHANNELS.filter(([c]) => games[c]).sort(([a], [b]) => level(games[b]) - level(games[a]))
  const card = (g: Watched) => {
    const last = replay(g.moves).history({ verbose: true }).at(-1) as Move | undefined, on = g.status === 'active', turn = g.moves.length % 2 ? 'b' : 'w'
    const seat = (p: Watched['white'], c: 'w' | 'b'): Seat => ({ name: p?.pseudo ?? 'Compte supprimé', elo: p?.elo ?? undefined, face: <><Avatar src={p?.avatar} name={p?.pseudo ?? '?'} />{flag(p?.country)}</>, ms: Math.max(0, (c === 'w' ? g.white_ms : g.black_ms) - (on && turn === c && g.moves.length >= 2 ? Date.now() + data!.skew - Date.parse(g.last_at) : 0)) })
    return <Card key={g.id} s={s} href={`#regarder=${g.id}`} fen={last?.after ?? replay([]).fen()} last={last} white={seat(g.white, 'w')} black={seat(g.black, 'b')} live={on} note={`${g.cup ? 'Tournoi, ' : ''}${speed(g.base, g.inc)} ${cadence(g.base, g.inc)}${on ? '' : `. ${outcome(g as unknown as OnlineGame)}`}`} />
  }
  return (
    <main className="page wide">
      <h1>En direct</h1>
      <div className={all ? 'spread' : 'spread two'}><section>
        <div className="head"><h2>{all ? 'Les plus forts du moment' : 'La partie du moment'}</h2><a className="soft" href="https://lichess.org/tv" target="_blank" rel="noopener noreferrer">sur Lichess</a></div>
        {top.length ? <div className={all ? 'lives top' : 'lives one'}>{top.slice(0, all ? 9 : 1).map(([c, n]) => { const g = games[c], [w, b] = seats(g); return <Card key={c} s={s} href={`#regarder=tv-${c}`} fen={g.fen} last={g.last} flipped={g.flipped} white={w} black={b} live note={c === top[0][0] ? n : `${n}, ${g.white.rating} contre ${g.black.rating}`} /> })}</div>
          : down ? <p role="alert">Lichess ne répond pas pour le moment. Nouvel essai dans quelques secondes…</p> : <p className="soft">Chargement des parties…</p>}
      </section>
      <Tours s={s} all={all} /></div>
      {!all && <button onClick={() => setAll(true)}>Tout voir : parties, tournois et joueurs du site</button>}
      {(all || live.length > 0) && <section>
        <h2>Sur le site</h2>
        {data === null ? <p>Connecte-toi pour voir les parties des autres joueurs. <a href="#en-ligne">Se connecter</a></p>
          : failed ? <p role="alert">Pas de réponse du serveur. Nouvel essai dans quelques secondes…</p>
          : !data ? <p className="soft">Chargement…</p>
          : live.length ? <div className="lives">{live.map(card)}</div> : <p>Personne ne joue en ce moment. Les parties compétitives et les tournois apparaissent ici tout seuls.</p>}
      </section>}
      {all && over.length > 0 && <section><h2>Parties terminées</h2><div className="lives">{over.slice(0, 8).map(card)}</div></section>}
      <a className="legend-link" href="#regarder=legendes"><span className="duo"><Champion name="Paul Morphy" /><Champion name="Bobby Fischer" /><Champion name="Garry Kasparov" /></span><span><strong>Parties de légende</strong><small>Les plus belles parties de l’histoire, expliquées coup par coup</small></span></a>
    </main>
  )
}

/** Une partie de Lichess en grand. */
function Big({ s, channel }: { s: Settings; channel: string }) {
  const { games, down } = useTv(channel), g = games[channel], [flip, setFlip] = useState(false), name = CHANNELS.find((c) => c[0] === channel)?.[1]; useTick(!!g)
  if (!name || !g) return <main className="page"><h1>En direct</h1><p>{!name ? 'Cette chaîne n’existe pas.' : down ? 'Lichess ne répond pas pour le moment. Nouvel essai…' : 'Chargement…'}</p><a href="#regarder">Toutes les parties</a></main>
  const pair = seats(g), turn = g.fen.split(' ')[1], flipped = g.flipped !== flip, side = (i: 0 | 1) => <div className="player">{pair[i].title && <b className="gm">{pair[i].title}</b>}<strong>{pair[i].name}</strong><span className="soft">{pair[i].elo}</span><time className={turn === 'wb'[i] ? 'on' : ''}>{clock(pair[i].ms ?? 0)}</time></div>
  return (
    <main className="play nobar online">
      <div className="table">{side(flipped ? 0 : 1)}<Board fen={g.fen} last={g.last} flipped={flipped} s={s} />{side(flipped ? 1 : 0)}</div>
      <aside>
        <p className="status">En direct, {name.toLowerCase()}</p><p>La meilleure partie du moment sur Lichess. Quand elle finit, la suivante arrive toute seule.</p>
        <div className="row"><button onClick={() => setFlip(!flip)}>Retourner</button><a className="button" href={`https://lichess.org/${encodeURIComponent(g.id)}`} target="_blank" rel="noopener noreferrer">Tous les coups sur Lichess</a></div>
        <a href="#regarder">Toutes les parties</a>
      </aside>
    </main>
  )
}

function Live({ s, id }: { s: Settings; id: string }) {
  const { data, failed } = usePoll(id, 2000), g = data?.games[0], [, tick] = useState(0), on = g?.status === 'active'
  useEffect(() => { if (!on) return; const t = setInterval(() => tick((n) => n + 1), 500); return () => clearInterval(t) }, [on])
  if (!g) return <main className="page"><h1>Regarder</h1><p>{data === null ? 'Connecte-toi pour regarder cette partie.' : failed ? 'Pas de réponse du serveur. Nouvel essai…' : data ? 'Cette partie n’est pas visible.' : 'Chargement…'}</p><a href="#regarder">Toutes les parties</a></main>
  const turn = g.moves.length % 2 ? 'b' : 'w', left = (c: 'w' | 'b') => { const ms = c === 'w' ? g.white_ms : g.black_ms; return on && c === turn && g.moves.length >= 2 ? Math.max(0, ms - (Date.now() + data!.skew - Date.parse(g.last_at))) : ms }
  return <Show s={s} sans={g.moves} live={on} title={on ? 'En direct' : 'Partie terminée'} text={`${g.cup ? 'Tournoi, ' : ''}${speed(g.base, g.inc)} ${cadence(g.base, g.inc)}, compétitive`} names={[g.white?.pseudo ?? 'Compte supprimé', g.black?.pseudo ?? 'Compte supprimé']} clocks={[left('w'), left('b')]} end={on ? undefined : outcome(g as unknown as OnlineGame)} />
}

const Legends = () => (
  <main className="page wide">
    <h1>Parties de légende</h1><p>Chaque partie est racontée coup par coup.</p>
    <div className="tomes">{LEGENDS.map((x) => <a key={x.id} href={`#regarder=${x.id}`}><Champion name={/Blancs abandonnent/.test(x.end) || ['siecle', 'polonaise'].includes(x.id) ? x.black : x.white} /><span><strong>{x.title}</strong><small>{x.white} – {x.black}, {x.year}</small></span></a>)}</div>
  </main>
)

export function Show({ s, sans, live, title, text, names, clocks, end, back }: { s: Settings; sans: string[]; live?: boolean; title: string; text: string; names: [string, string]; clocks?: [number, number]; end?: string; back?: string }) {
  const moves = useMemo(() => replay(sans).history({ verbose: true }) as Move[], [sans.length]) // eslint-disable-line
  const [ply, setPly] = useState<number | undefined>(live ? undefined : 0), [flip, setFlip] = useState(false), [run, setRun] = useState(false)
  const at = Math.min(ply ?? moves.length, moves.length), last = moves[at - 1], go = (n: number) => setPly(live && n === moves.length ? undefined : n)
  useArrows(at, moves.length, go)
  useEffect(() => {
    if (!run) return
    if (at === moves.length) return setRun(false)
    const t = setTimeout(() => go(at + 1), 1100)
    return () => clearTimeout(t)
  }, [run, at]) // eslint-disable-line
  const side = (i: 0 | 1) => <div className="player"><strong>{names[i]}</strong><span className="soft">{i ? 'Noirs' : 'Blancs'}</span>{clocks && <time className={live && moves.length % 2 === i ? 'on' : ''}>{clock(clocks[i])}</time>}</div>
  return (
    <main className="play nobar online">
      <div className="table">{side(flip ? 0 : 1)}<Board fen={last?.after ?? replay([]).fen()} last={last} flipped={flip} s={s} />{side(flip ? 1 : 0)}</div>
      <aside>
        <p className="status">{title}</p><p>{text}</p>
        {end && at === moves.length && <p className="lesson">{end}</p>}
        <Steps at={at} end={moves.length} go={go} />
        <div className="row">
          {!live && <button className="main" onClick={() => { if (at === moves.length) setPly(0); setRun(!run) }}>{run ? 'Pause' : at === moves.length ? 'Revoir' : 'Lecture'}</button>}
          {live && ply !== undefined && <button className="main" onClick={() => setPly(undefined)}>Revenir au direct</button>}
            <button onClick={() => setFlip(!flip)}>Retourner</button>
        </div>
        {moves.length > 0 && <ol className="moves">{moves.map((m, i) => <li key={i}>{i % 2 === 0 && <span>{i / 2 + 1}.</span>}<button aria-current={i === at - 1 || undefined} onClick={() => go(i + 1)}>{french(m.san)}</button></li>)}</ol>}
        <a href={back ?? '#regarder'}>{back ? 'Tout le tournoi' : 'Toutes les parties'}</a>
      </aside>
    </main>
  )
}
