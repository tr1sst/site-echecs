import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'

/** Écrit la liste des fichiers à garder sur l'appareil. Voix, drapeaux et photos : seulement ceux déjà vus. */
const offline = (): Plugin => ({
  name: 'hors-ligne', apply: 'build',
  closeBundle() {
    const files = (dir: string): string[] => readdirSync(join('dist', dir)).flatMap((f) => (statSync(join('dist', dir, f)).isDirectory() ? files(join(dir, f)) : [join(dir, f)]))
    const list = files('').filter((f) => /^(index\.html|puzzles\.txt|openings\.txt|(assets|engine|pieces|coachs|parcours|joueurs|marque)\/)/.test(f) && !/LICENSE/.test(f)).sort()
    const rows = list.map((f) => [f === 'index.html' ? '/' : '/' + f, createHash('sha256').update(readFileSync(join('dist', f))).digest('hex').slice(0, 10)])
    writeFileSync('dist/sw.js', readFileSync('src/sw.js', 'utf8').replace('__LISTE__', () => JSON.stringify(rows)))
  },
})
export default defineConfig({ plugins: [react(), offline()] })
