import { useEffect, useState } from 'react'
import type { News as Item } from '../api/actualites'
import PHOTOS from './actus.json'
import { ARTICLES, type Article } from './articles'

type Photo = { f: string; by: string; lic: string; page: string; year: string }
const BOOK = PHOTOS as Record<string, { key: string; list: Photo[] }>
/** L'âge d'une info, comme dans un moteur de recherche : « il y a 24 h ». */
export function age(at: number, now = Date.now()) {
  const m = Math.max(0, Math.round((now - at) / 60000)), h = Math.round(m / 60), d = Math.round(h / 24)
  return m < 1 ? 'à l’instant' : m < 60 ? `il y a ${m} min` : h < 48 ? `il y a ${h} h` : d < 61 ? `il y a ${d} jours` : `il y a ${Math.round(d / 30.4)} mois`
}
const bare = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
/** Une photo pour chaque titre : un joueur dont il parle, sinon l'ambiance d'un tournoi. La moins montrée d'abord. */
export function illustrate(titles: string[], used = new Map<string, number>()): Photo[] {
  const least = (l: Photo[]) => { const p = l.reduce((a, b) => ((used.get(b.f) ?? 0) < (used.get(a.f) ?? 0) ? b : a)); used.set(p.f, (used.get(p.f) ?? 0) + 1); return p }
  return titles.map((t) => {
    const words = bare(t), who = Object.entries(BOOK).filter(([n, b]) => n !== '_' && new RegExp(`(?<![a-z])(${b.key})(?![a-z])`).test(words)).flatMap(([, b]) => b.list), rest = BOOK._.list
    return least(who.length && who.some((p) => (used.get(p.f) ?? 0) < 2) ? who : rest)
  })
}
const src = (p: Photo) => `/actus/${p.f}`
const Credit = ({ p }: { p: Photo }) => <a href={p.page} target="_blank" rel="noopener noreferrer">{p.by}{p.year && `, ${p.year}`}, {p.lic}</a>
const Time = ({ at }: { at: number }) => <time dateTime={new Date(at).toISOString()} title={new Date(at).toLocaleString('fr')}>{age(at)}</time>
const cover = (a: Article) => BOOK[a.photo].list[a.n ?? 0]

/** Sur téléphone, la barre du bas n'a plus de place : Regarder et Actualités partagent leur onglet. */
export const Tabs = ({ at }: { at: 'live' | 'news' }) => <nav className="pair" aria-label="Regarder"><a href="#regarder" aria-current={at === 'live' ? 'page' : undefined}>En direct</a><a href="#actualites" aria-current={at === 'news' ? 'page' : undefined}>Actualités</a></nav>
const Story = ({ a, big }: { a: Article; big?: boolean }) => (
  <a className={big ? 'story lead-story' : 'story'} href={`#actualites=${a.slug}`}><img src={src(cover(a))} alt={a.photo} width="640" height="720" loading={big ? undefined : 'lazy'} /><span><small><b>{a.tag}</b> <Time at={Date.parse(a.at)} /></small><strong>{a.title}</strong>{big && <span className="lede">{a.lead}</span>}</span></a>
)

function Read({ a }: { a: Article }) {
  const p = cover(a), next = ARTICLES.filter((x) => x !== a).slice(0, 3)
  return (
    <main className="page wide article">
      <a className="soft" href="#actualites">Toutes les actualités</a>
      <article>
        <header><small><b>{a.tag}</b> <Time at={Date.parse(a.at)} /></small><h1>{a.title}</h1><p className="lede">{a.lead}</p></header>
        <figure><img src={src(p)} alt={a.photo} width="640" height="720" /><figcaption>{a.photo}{p.year && ` en ${p.year}`}. Photo : <Credit p={p} /></figcaption></figure>
        <div className="prose">{a.body.map((x) => <p key={x}>{x}</p>)}
          <p className="soft small">Sources : {a.sources.map(([n, u], i) => <span key={u}>{i > 0 && ', '}<a href={u} target="_blank" rel="noopener noreferrer">{n}</a></span>)}</p></div>
      </article>
      <section><h2>À lire aussi</h2><div className="stories">{next.map((x) => <Story key={x.slug} a={x} />)}</div></section>
    </main>
  )
}

export function News({ id }: { id?: string }) {
  const a = ARTICLES.find((x) => x.slug === id)
  return a ? <Read a={a} /> : <Front />
}
function Front() {
  const [list, setList] = useState<Item[] | 'failed'>(), [n, setN] = useState(0), [more, setMore] = useState(false), [when, setWhen] = useState(0)
  useEffect(() => {
    let on = true
    // Une fois par minute, tant que la page est regardée. Si la presse ne répond plus, la liste déjà affichée reste.
    const read = () => { if (!document.hidden) fetch('/api/actualites').then((r) => (r.ok ? r.json() : Promise.reject())).then((r) => { if (on) { setList(r.list); setWhen(Date.now()) } }, () => on && setList((l) => (Array.isArray(l) ? [...l] : 'failed'))) }
    read()
    const t = setInterval(read, 60000)
    document.addEventListener('visibilitychange', read)
    return () => { on = false; clearInterval(t); document.removeEventListener('visibilitychange', read) }
  }, [n])
  const [top, ...rest] = ARTICLES, press = Array.isArray(list) ? list.slice(0, more ? 40 : 12) : []
  const pics = illustrate(press.map((x) => x.title), new Map(ARTICLES.slice(0, 5).map((x) => [cover(x).f, 1])))
  const shown = [...new Map([...ARTICLES.map(cover), ...pics].map((p) => [p.f, p])).values()]
  return (
    <main className="page wide news">
      <Tabs at="news" />
      <h1>Actualités</h1>
      <Story a={top} big />
      <div className="stories">{rest.map((a) => <Story key={a.slug} a={a} />)}</div>
      <section>
        <div className="head"><h2>Dans la presse</h2>{when > 0 && <span className="soft small"><i className="pulse" aria-hidden />Mis à jour à {new Date(when).toLocaleTimeString('fr', { hour: '2-digit', minute: '2-digit' })}</span>}</div>
        {!list ? <p className="soft">Chargement…</p> : list === 'failed' ? <><p role="alert">La presse ne répond pas pour le moment.</p><button onClick={() => { setList(undefined); setN(n + 1) }}>Réessayer</button></> : <>
          <ol className="news-list">{press.map((x, i) => (
            <li key={x.link}><a href={x.link} target="_blank" rel="noopener noreferrer"><span><small><b>{x.source}</b> <Time at={x.at} /></small><strong>{x.title}</strong></span><img src={src(pics[i])} alt="" width="640" height="720" loading="lazy" /></a></li>
          ))}</ol>
          {!more && list.length > 12 && <button onClick={() => setMore(true)}>Plus d’articles</button>}
        </>}
      </section>
      <details className="credits soft small"><summary>Crédits photos</summary><p>Photos d’archive, recadrées, venant de Wikimedia Commons.</p><ul>{shown.map((p) => <li key={p.f}><Credit p={p} /></li>)}</ul></details>
    </main>
  )
}
