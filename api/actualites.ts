// Les actualités des échecs : titres et liens lus dans les flux publics des sites, triés du plus récent au plus ancien.
export const config = { runtime: 'edge' }

export type News = { title: string; link: string; source: string; at: number; image?: string }
const ask = encodeURIComponent('("échecs" (joueur OR tournoi OR champion OR "grand maître" OR échiquier OR FIDE)) OR "Magnus Carlsen" OR "Alireza Firouzja" when:14d')
/** Adresse, et nom du site. Google Actualités donne lui-même le nom de chaque journal. */
const FEEDS: [string, string?][] = [
  [`https://news.google.com/rss/search?q=${ask}&hl=fr&gl=FR&ceid=FR:fr`],
  ['https://www.chess.com/fr/rss/news', 'Chess.com'],
  ['https://fr.chessbase.com/feed', 'ChessBase'],
  ['https://www.europe-echecs.com/rss.xml', 'Europe Échecs'],
  ['https://lichess.org/blog.atom', 'Lichess'],
]
const CODES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: '’', nbsp: ' ' }
const plain = (t = '') => t.replace(/<!\[CDATA\[([^]*?)\]\]>/g, '$1').replace(/&#(x?)([\da-f]+);/gi, (_, x, n) => String.fromCodePoint(parseInt(n, x ? 16 : 10))).replace(/&(\w+);/g, (a, n) => CODES[n] ?? a).replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim()
const tag = (x: string, n: string) => new RegExp(`<${n}(?:\\s[^>]*)?>([^]*?)</${n}>`).exec(x)?.[1]
const web = (u?: string) => (u && /^https:\/\/[^\s"'<>]+$/.test(u) ? u : undefined)

/** Lit un flux RSS ou Atom. Un article sans titre, sans lien sûr ou sans date est ignoré. */
export function read(xml: string, name?: string): News[] {
  return [...xml.matchAll(/<(item|entry)[\s>][^]*?<\/\1>/g)].flatMap(([x]) => {
    const source = name ?? plain(tag(x, 'source')), link = web(plain(tag(x, 'link')) || plain(/<link[^>]*href="([^"]+)"/.exec(x)?.[1]))
    const at = Date.parse(plain(tag(x, 'pubDate') ?? tag(x, 'published') ?? tag(x, 'updated') ?? tag(x, 'dc:date')))
    let title = plain(tag(x, 'title'))
    if (source && title.endsWith(` - ${source}`)) title = title.slice(0, -source.length - 3)
    const image = web(plain(/<(?:media:(?:content|thumbnail)|enclosure)[^>]*url="([^"]+)"/.exec(x)?.[1] ?? /<img[^>]*src="([^"]+)"/.exec(plainHtml(x))?.[1]))
    return title && link && source && at ? [{ title, link, source, at, ...(image ? { image } : {}) }] : []
  })
}
const plainHtml = (x: string) => x.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')

export function sort(all: News[], now = Date.now()): News[] {
  const seen = new Set<string>()
  return all.filter((n) => n.at <= now + 3.6e6 && now - n.at < 45 * 864e5).sort((a, b) => b.at - a.at).filter((n) => { const k = n.title.toLowerCase().replace(/[^\p{L}\d]+/gu, ' ').slice(0, 60); return !seen.has(k) && seen.add(k) }).slice(0, 40)
}
export default async function handler() {
  const got = await Promise.allSettled(FEEDS.map(async ([url, name]) => {
    const r = await fetch(url, { signal: AbortSignal.timeout(6000), headers: { 'user-agent': 'Mozilla/5.0 (compatible; lecteur RSS)', accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml' } })
    if (!r.ok) throw new Error(String(r.status))
    return read(await r.text(), name)
  }))
  const list = sort(got.flatMap((r) => (r.status === 'fulfilled' ? r.value : [])))
  // Combien d'articles chaque flux a donnés : utile pour voir si l'un d'eux tombe en panne.
  const flux = got.map((r) => (r.status === 'fulfilled' ? r.value.length : String(r.reason?.message ?? 'erreur')))
  return new Response(JSON.stringify({ list, flux }), { status: list.length ? 200 : 502, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': list.length ? 'public, max-age=300, s-maxage=900, stale-while-revalidate=3600' : 'no-store' } })
}
