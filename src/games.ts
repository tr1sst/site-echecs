import { useEffect, useState } from 'react'
import { past } from './history'
import { eloOf } from './levels'
import type { Review } from './Play'
import { award } from './trophees'
import { load, save } from './settings'

/** Une partie finie, d'où qu'elle vienne : ordinateur, à deux, ou en ligne. */
export type Entry = { id: string; at: number; names: [string, string]; kind: string; review: Review; foe?: number; elo?: number; helped?: boolean }
export const signedIn = () => !!localStorage.getItem('compte')
export const cadence = (base: number, inc: number) => `${base === 30 ? '½' : String(base / 60).replace('.', ',')}+${inc}`
/** Même classement des cadences que Lichess : durée estimée pour 40 coups. */
export const speed = (base: number, inc: number) => { const t = base + 40 * inc; return t < 180 ? 'Bullet' : t < 480 ? 'Blitz' : t < 1500 ? 'Rapide' : 'Classique' }

/** Favoris : la partie entière est gardée, elle ne disparaît donc jamais de la liste. */
export const stars = () => load<Entry[]>('favoris', [])
export const star = (e: Entry) => { const s = stars(); save('favoris', s.some((x) => x.id === e.id) ? s.filter((x) => x.id !== e.id) : [e, ...s].slice(0, 200)) }

export const local = (): Entry[] => past().map((p) => {
  const names: [string, string] = p.level === undefined ? ['Blancs', 'Noirs'] : p.me === 'w' ? ['Toi', 'Coach'] : ['Coach', 'Toi']
  return { id: String(p.id), at: p.id, names, kind: p.level === undefined ? 'Face à face' : `Coach, ${eloOf(p.level)} Elo`, foe: p.level === undefined ? undefined : eloOf(p.level), helped: p.helped, review: { id: String(p.id), sans: p.sans, me: p.me, names, result: p.result } }
})

/** Toutes les parties, les plus récentes d'abord. Celles en ligne arrivent un peu après. */
export function useGames() {
  const [online, setOnline] = useState<Entry[]>()
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    if (!signedIn()) return setOnline([])
    let on = true
    import('./server').then((m) => m.played()).then((r) => on && setOnline(r), () => { if (on) { setOnline([]); setFailed(true) } })
    return () => { on = false }
  }, [])
  const kept = stars(), all = [...local(), ...(online ?? [])], ids = new Set(all.map((x) => x.id))
  // Les victoires en ligne ne sont connues qu'ici.
  useEffect(() => { if (online?.length) award([...local(), ...online]) }, [online])
  return { list: [...all, ...kept.filter((x) => !ids.has(x.id))].sort((a, b) => b.at - a.at), ready: !!online, failed }
}
