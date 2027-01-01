import { createHash } from 'node:crypto'
import { mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { html, lost, pages, robots, sitemap, social } from './src/pages'

/** Écrit la liste des fichiers à garder sur l'appareil. Drapeaux et photos : seulement ceux déjà vus. */
const offline = (): Plugin => ({
  name: 'hors-ligne', apply: 'build',
  closeBundle() {
    const files = (dir: string): string[] => readdirSync(join('dist', dir)).flatMap((f) => (statSync(join('dist', dir, f)).isDirectory() ? files(join(dir, f)) : [join(dir, f)]))
    const list = files('').filter((f) => /^(index\.html|puzzles\.txt|openings\.txt|(assets|engine|pieces|parcours|joueurs|marque)\/)/.test(f) && !/LICENSE/.test(f)).sort()
    const rows = list.map((f) => [f === 'index.html' ? '/' : '/' + f, createHash('sha256').update(readFileSync(join('dist', f))).digest('hex').slice(0, 10)])
    writeFileSync('dist/sw.js', readFileSync('src/sw.js', 'utf8').replace('__LISTE__', () => JSON.stringify(rows)))
  },
})
/** Une vraie page par sujet : règles, leçons, ouvertures, parties célèbres. Google et les visiteurs les lisent sans rien charger d'autre. */
const sujets = (): Plugin => {
  let dir = 'dist'
  return {
    name: 'sujets', configResolved(c) { dir = c.build.outDir },
    transformIndexHtml: (t) => t.replace('<meta name="application-name"', () => social('InCheck, jouer aux échecs', /name="description" content="([^"]*)"/.exec(t)![1], '/') + '\n<meta name="application-name"'),
    writeBundle() {
      const all = pages(), font = readdirSync(join(dir, 'assets')).find((f) => /display-latin-wght.*woff2$/.test(f))!
      for (const s of new Set(all.map((p) => p.path.split('/')[1]))) mkdirSync(join(dir, s), { recursive: true })
      for (const p of all) writeFileSync(join(dir, p.path + '.html'), html(p))
      writeFileSync(join(dir, 'pages.css'), readFileSync('src/pages.css', 'utf8').replace('__POLICE__', '/assets/' + font))
      writeFileSync(join(dir, '404.html'), lost()); writeFileSync(join(dir, 'sitemap.xml'), sitemap(all)); writeFileSync(join(dir, 'robots.txt'), robots())
    },
  }
}
export default defineConfig({ plugins: [react(), sujets(), offline()] })
