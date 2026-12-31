import { expect, test } from 'vitest'
import { read, sort } from '../api/actualites'
import { age } from './News'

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
