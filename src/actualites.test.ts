import { expect, test } from 'vitest'
import { read, sort } from '../api/actualites'
import PHOTOS from './actus.json'
import { ARTICLES } from './articles'
import { age, illustrate } from './News'

test('lit les flux RSS et Atom, et ignore ce qui n’est pas sûr', () => {
  const rss = `<rss><item><title><![CDATA[Échecs : l&#39;exploit]]> - Le Monde</title><link>https://a.fr/1?x=1&amp;y=2</link><pubDate>Wed, 30 Dec 2026 10:00:00 GMT</pubDate><source url="https://a.fr">Le Monde</source></item><item><title>Piège</title><link>javascript:alert(1)</link><pubDate>Wed, 30 Dec 2026 10:00:00 GMT</pubDate><source>X</source></item></rss>`
  expect(read(rss)).toEqual([{ title: 'Échecs : l\'exploit', link: 'https://a.fr/1?x=1&y=2', source: 'Le Monde', at: Date.UTC(2026, 11, 30, 10) }])
  const atom = '<feed><entry><title>Lichess</title><link rel="alternate" href="https://lichess.org/a"/><published>2026-12-31T08:00:00Z</published></entry></feed>'
  expect(read(atom, 'Lichess')[0].link).toBe('https://lichess.org/a')
  expect(sort([...read(rss), ...read(rss), ...read(atom, 'Lichess')], Date.UTC(2026, 11, 31, 12)).map((x) => x.source)).toEqual(['Lichess', 'Le Monde'])
})
test('l’âge d’une info', () => {
  expect([12, 90, 24 * 60, 72 * 60].map((m) => age(0, m * 60000))).toEqual(['il y a 12 min', 'il y a 2 h', 'il y a 24 h', 'il y a 3 jours'])
})
test('chaque article a sa photo et ses sources, et chaque titre de presse une photo qui lui va', () => {
  for (const a of ARTICLES) { expect((PHOTOS as Record<string, { list: unknown[] }>)[a.photo]?.list.length, a.slug).toBeGreaterThan(0); expect(a.sources.length).toBeGreaterThan(0); expect(Date.parse(a.at)).toBeGreaterThan(0) }
  expect(new Set(ARTICLES.map((a) => a.slug)).size).toBe(ARTICLES.length)
  const [a, b, c, d] = illustrate(['Magnus Carlsen sacré', 'Carlsen encore', 'Un tournoi en Lozère', 'Zhu championne']).map((p) => p.f)
  expect(a).toMatch(/carlsen/); expect(b).toMatch(/carlsen/); expect(b).not.toBe(a); expect(c).toMatch(/salle/); expect(d).toMatch(/zhu/)
})
