import type { Move } from 'chess.js'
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
import { Says, Talk } from './Coach'
import { Champion, Credits } from './Champion'
import { comment, TALES } from './recits'

const flag = (c?: string) => c && <img className="flag" src={`/flags/${c}.svg`} alt="" />
const clock = (ms: number) => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`

/** Regarder les parties des autres, en direct ou terminées. Lecture seule. */
export function Watch({ s, id }: { s: Settings; id?: string }) {
  const legend = LEGENDS.find((x) => x.id === id)
  if (id === 'legendes') return <Legends />
  if (legend) return <Show s={s} sans={legend.moves} title={legend.title} text={`${legend.year}. ${legend.white} contre ${legend.black}`} names={[legend.white, legend.black]} end={legend.end} peak={legend.key} tale={legend.id} intro={legend.text} />
  return id ? <Live key={id} s={s} id={id} /> : <Lobby />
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

function Lobby() {
  const { data, failed } = usePoll(undefined, 8000), live = data?.games.filter((g) => g.status === 'active') ?? [], over = data?.games.filter((g) => g.status === 'over') ?? []
  const row = (g: Watched) => (
    <a key={g.id} className="bout" href={`#regarder=${g.id}`}>
      <span className="who"><Avatar src={g.white?.avatar} name={g.white?.pseudo ?? '?'} />{flag(g.white?.country)}<strong>{g.white?.pseudo ?? 'Compte supprimé'}</strong><span className="soft">{g.white?.elo}</span></span>
      <span className="who"><Avatar src={g.black?.avatar} name={g.black?.pseudo ?? '?'} />{flag(g.black?.country)}<strong>{g.black?.pseudo ?? 'Compte supprimé'}</strong><span className="soft">{g.black?.elo}</span></span>
      <span className="soft">{g.cup ? 'Tournoi, ' : ''}{speed(g.base, g.inc)} {cadence(g.base, g.inc)}. {g.status === 'active' ? `Coup ${Math.ceil(g.moves.length / 2) || 1}` : outcome(g as unknown as OnlineGame)}</span>
    </a>
  )
  return (
    <main className="page wide">
      <h1>Regarder</h1>
      <section>
        <h2>En direct</h2>
        {data === null ? <p>Connecte-toi pour voir les parties des autres joueurs. <a href="#en-ligne">Se connecter</a></p>
          : failed ? <p role="alert">Pas de réponse du serveur. Nouvel essai dans quelques secondes…</p>
          : !data ? <p className="soft">Chargement…</p>
          : live.length ? <div className="bouts">{live.map(row)}</div> : <p>Personne ne joue en ce moment. Les parties classées et les tournois apparaissent ici tout seuls.</p>}
      </section>
      {over.length > 0 && <section><h2>Parties terminées</h2><div className="bouts">{over.map(row)}</div></section>}
      <a className="legend-link" href="#regarder=legendes"><span className="duo"><Champion name="Paul Morphy" /><Champion name="Bobby Fischer" /><Champion name="Garry Kasparov" /></span><span><strong>Parties de légende</strong><small>Les plus belles parties de l’histoire, expliquées coup par coup</small></span></a>
    </main>
  )
}

function Live({ s, id }: { s: Settings; id: string }) {
  const { data, failed } = usePoll(id, 2000), g = data?.games[0], [, tick] = useState(0), on = g?.status === 'active'
  useEffect(() => { if (!on) return; const t = setInterval(() => tick((n) => n + 1), 500); return () => clearInterval(t) }, [on])
  if (!g) return <main className="page"><h1>Regarder</h1><p>{data === null ? 'Connecte-toi pour regarder cette partie.' : failed ? 'Pas de réponse du serveur. Nouvel essai…' : data ? 'Cette partie n’est pas visible.' : 'Chargement…'}</p><a href="#regarder">Toutes les parties</a></main>
  const turn = g.moves.length % 2 ? 'b' : 'w', left = (c: 'w' | 'b') => { const ms = c === 'w' ? g.white_ms : g.black_ms; return on && c === turn && g.moves.length >= 2 ? Math.max(0, ms - (Date.now() + data!.skew - Date.parse(g.last_at))) : ms }
  return <Show s={s} sans={g.moves} live={on} title={on ? 'En direct' : 'Partie terminée'} text={`${g.cup ? 'Tournoi, ' : ''}${speed(g.base, g.inc)} ${cadence(g.base, g.inc)}, classée`} names={[g.white?.pseudo ?? 'Compte supprimé', g.black?.pseudo ?? 'Compte supprimé']} clocks={[left('w'), left('b')]} end={on ? undefined : outcome(g as unknown as OnlineGame)} />
}

const Legends = () => (
  <main className="page wide">
    <h1>Parties de légende</h1><p>Ton coach te raconte chaque partie, coup par coup.</p>
    <div className="tomes">{LEGENDS.map((x) => <a key={x.id} href={`#regarder=${x.id}`}><Champion name={/Blancs abandonnent/.test(x.end) || ['siecle', 'polonaise'].includes(x.id) ? x.black : x.white} /><span><strong>{x.title}</strong><small>{x.white} – {x.black}, {x.year}</small></span></a>)}</div>
  </main>
)

function Show({ s, sans, live, title, text, names, clocks, end, peak, tale, intro }: { s: Settings; sans: string[]; live?: boolean; title: string; text: string; names: [string, string]; clocks?: [number, number]; end?: string; peak?: number; tale?: string; intro?: string }) {
  const moves = useMemo(() => replay(sans).history({ verbose: true }) as Move[], [sans.length]) // eslint-disable-line
  const [ply, setPly] = useState<number | undefined>(live ? undefined : 0), [flip, setFlip] = useState(false), [run, setRun] = useState(false)
  const at = Math.min(ply ?? moves.length, moves.length), last = moves[at - 1], said = tale ? (at ? comment(tale, at, last!, moves[at - 2]) + (at === moves.length ? ` ${end}` : '') : `${intro} ${TALES[tale].why}`) : '', go = (n: number) => setPly(live && n === moves.length ? undefined : n)
  useArrows(at, moves.length, go)
  useEffect(() => {
    if (!run) return
    if (at === moves.length) return setRun(false)
    const t = setTimeout(() => go(at + 1), tale ? 1200 + said.length * 38 : 1100)
    return () => clearTimeout(t)
  }, [run, at]) // eslint-disable-line
  const side = (i: 0 | 1) => <div className="player">{tale && <Champion name={names[i]} />}<strong>{names[i]}</strong><span className="soft">{i ? 'Noirs' : 'Blancs'}</span>{clocks && <time className={live && moves.length % 2 === i ? 'on' : ''}>{clock(clocks[i])}</time>}</div>
  return (
    <main className="play nobar online">
      <div className="table">{side(flip ? 0 : 1)}<Board fen={last?.after ?? replay([]).fen()} last={last} flipped={flip} s={s} badge={peak && at === peak && last ? { sq: last.to, cat: 'brilliant' } : undefined} />{side(flip ? 1 : 0)}</div>
      <aside>
        <p className="status">{title}</p><p>{text}</p>
        {tale && <Says mood={at === peak ? 'wow' : at === moves.length ? 'happy' : 'calm'}><div aria-live="polite"><Talk key={at} keep={at ? 4 : 2} small={at ? `Coup ${Math.ceil(at / 2)}, ${at % 2 ? 'Blancs' : 'Noirs'}${at === peak ? ' : le moment de légende' : ''}` : undefined}>{said}</Talk></div></Says>}
        {tale && at === moves.length && <div className="care"><Talk keep={4}>{`Pourquoi c’est une légende. ${TALES[tale].why}`}</Talk></div>}
        {end && !tale && at === moves.length && <p className="lesson">{end}</p>}
        <Steps at={at} end={moves.length} go={go} />
        <div className="row">
          {!live && <button className="main" onClick={() => { if (at === moves.length) setPly(0); setRun(!run) }}>{run ? 'Pause' : at === moves.length ? 'Revoir' : 'Lecture'}</button>}
          {live && ply !== undefined && <button className="main" onClick={() => setPly(undefined)}>Revenir au direct</button>}
          {peak && <button onClick={() => { setRun(false); setPly(peak - 1) }}>Moment clé</button>}
          {tale && <a className="button" href={`#libre=${encodeURIComponent(last?.after ?? replay([]).fen())}`}>Essayer moi-même</a>}
          <button onClick={() => setFlip(!flip)}>Retourner</button>
        </div>
        {moves.length > 0 && <ol className="moves">{moves.map((m, i) => <li key={i}>{i % 2 === 0 && <span>{i / 2 + 1}.</span>}<button aria-current={i === at - 1 || undefined} onClick={() => go(i + 1)}>{french(m.san)}</button></li>)}</ol>}
        <a href={tale ? '#regarder=legendes' : '#regarder'}>Toutes les parties</a>{tale && <Credits names={names} />}
      </aside>
    </main>
  )
}
