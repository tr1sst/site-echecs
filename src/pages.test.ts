import { Chess } from 'chess.js'
import { expect, test } from 'vitest'
import { html, pages, sitemap } from './pages'

const all = pages()
test('chaque page a sa propre adresse, son titre et sa description', () => {
  expect(all.length).toBeGreaterThan(70)
  for (const k of ['path', 'title', 'lead'] as const) expect(new Set(all.map((p) => p[k])).size).toBe(all.length)
  for (const p of all) { expect(p.path).toMatch(/^\/[a-z0-9-]+(\/[a-z0-9-]+)?$/); expect(p.title.length, p.title).toBeLessThan(95); expect(html(p)).not.toMatch(/undefined|NaN|\[object/) }
  expect(sitemap(all).match(/<loc>/g)!.length).toBe(all.length + 1)
})
test('aucun lien interne ne mène à une page absente', () => {
  const known = new Set(all.map((p) => p.path))
  for (const p of all) for (const [, h] of html(p).matchAll(/<a[^>]* href="(\/[^"#.]+)"/g)) expect(known.has(h), `${p.path} → ${h}`).toBe(true)
})
test('les réponses sont en notation française', () => { for (const p of all) expect(p.html).not.toMatch(/class="coups">[^<]*[QN][a-h]/); expect(new Chess().moves().length).toBe(20) })
