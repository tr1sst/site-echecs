import { existsSync } from 'node:fs'
import { expect, it } from 'vitest'
import { COACHS } from './coachs'
import { recorded, voiced } from './voice'

it('chaque réplique d’un coach qui a une voix est enregistrée', () => {
  for (const c of COACHS.filter((x) => voiced(x.id))) for (const t of [c.hello, ...Object.entries(c.words).filter(([k]) => k !== 'think').flatMap(([, l]) => l)]) {
    const r = recorded(`Avant. ${t} Après.`, c.id)
    expect(r?.[0], `${c.id} : ${t}`).toBe(t)
    expect(existsSync(`public/voix/${r![1][0]}`)).toBe(true)
  }
})
