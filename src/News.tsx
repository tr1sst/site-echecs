import { useEffect, useState } from 'react'
import type { News as Item } from '../api/actualites'

/** L'âge d'une info, comme dans un moteur de recherche : « il y a 24 h ». */
export function age(at: number, now = Date.now()) {
  const m = Math.max(0, Math.round((now - at) / 60000)), h = Math.round(m / 60), d = Math.round(h / 24)
  return m < 1 ? 'à l’instant' : m < 60 ? `il y a ${m} min` : h < 48 ? `il y a ${h} h` : `il y a ${d} jours`
}
const Photo = ({ src }: { src: string }) => { const [ok, setOk] = useState(true); return ok ? <img src={src} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setOk(false)} /> : null }

/** Sur téléphone, la barre du bas n'a plus de place : Regarder et Actualités partagent leur onglet. */
export const Tabs = ({ at }: { at: 'live' | 'news' }) => <nav className="pair" aria-label="Regarder"><a href="#regarder" aria-current={at === 'live' ? 'page' : undefined}>En direct</a><a href="#actualites" aria-current={at === 'news' ? 'page' : undefined}>Actualités</a></nav>

export function News() {
  const [list, setList] = useState<Item[] | 'failed'>(), [n, setN] = useState(0), [, tick] = useState(0)
  useEffect(() => {
    let on = true
    fetch('/api/actualites').then((r) => (r.ok ? r.json() : Promise.reject())).then((r) => on && setList(r.list), () => on && setList('failed'))
    const t = setInterval(() => tick((x) => x + 1), 60000)
    return () => { on = false; clearInterval(t) }
  }, [n])
  return (
    <main className="page wide">
      <Tabs at="news" />
      <h1>Actualités</h1>
      {!list ? <p className="soft">Chargement…</p> : list === 'failed' ? <><p role="alert">Les actualités ne répondent pas pour le moment.</p><button onClick={() => { setList(undefined); setN(n + 1) }}>Réessayer</button></> : <>
        <ol className="news-list">{list.map((x) => (
          <li key={x.link}><a href={x.link} target="_blank" rel="noopener noreferrer"><span><small><b>{x.source}</b> <time dateTime={new Date(x.at).toISOString()} title={new Date(x.at).toLocaleString('fr')}>{age(x.at)}</time></small><strong>{x.title}</strong></span>{x.image && <Photo src={x.image} />}</a></li>
        ))}</ol>
        <p className="soft">Chaque titre ouvre l’article sur le site qui l’a publié.</p>
      </>}
    </main>
  )
}
