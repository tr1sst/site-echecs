import type { Square } from 'chess.js'
import { useEffect, useState } from 'react'

/** Les meilleures parties du moment sur Lichess, par son flux public : la position arrive à chaque coup. */
export const CHANNELS = [['bullet', 'Bullet'], ['blitz', 'Blitz'], ['rapid', 'Rapide'], ['classical', 'Classique']] as const
type Player = { name: string; title?: string; rating: number }
export type Tv = { id: string; fen: string; last?: { from: Square; to: Square }; white: Player; black: Player; flipped: boolean; wc: number; bc: number; at: number }
type Raw = { color: 'white' | 'black'; user?: { name: string; title?: string }; ai?: number; rating?: number; seconds?: number }
const full = (fen: string) => (fen.includes(' ') ? fen : fen + ' w')

/** Une ligne du flux : une nouvelle partie, ou un coup de la partie en cours. */
export function step(old: Tv | undefined, line: string, now = Date.now()): Tv | undefined {
  const { t, d } = JSON.parse(line)
  if (t === 'featured') {
    const of = (c: string) => (d.players as Raw[]).find((p) => p.color === c)!, who = (p: Raw): Player => ({ name: p.user?.name ?? 'Anonyme', title: p.user?.title, rating: p.rating ?? 0 })
    return { id: d.id, fen: full(d.fen), white: who(of('white')), black: who(of('black')), flipped: d.orientation === 'black', wc: of('white').seconds ?? 0, bc: of('black').seconds ?? 0, at: now }
  }
  if (t === 'fen' && old) return { ...old, fen: full(d.fen), last: d.lm ? { from: d.lm.slice(0, 2), to: d.lm.slice(2, 4) } : undefined, wc: d.wc ?? old.wc, bc: d.bc ?? old.bc, at: now }
  return old
}
/** Les flux ouverts, un par cadence. Ils se coupent quand la page n'est pas visible et se rouvrent tout seuls. */
export function useTv(only?: string) {
  const [games, setGames] = useState<Record<string, Tv>>({}), [down, setDown] = useState(false)
  useEffect(() => {
    const names = CHANNELS.map((c) => c[0]).filter((c) => !only || c === only), stops = new Map<string, AbortController>()
    let on = true
    const open = async (c: string, wait = 3000) => {
      const stop = new AbortController(); stops.set(c, stop)
      try {
        const r = await fetch(`https://lichess.org/api/tv/${c}/feed`, { signal: stop.signal })
        if (!r.ok || !r.body) throw new Error(String(r.status))
        const read = r.body.pipeThrough(new TextDecoderStream()).getReader()
        let rest = ''
        for (;;) {
          const { done, value } = await read.read(); if (done) break
          const lines = (rest + value).split('\n'); rest = lines.pop()!
          for (const l of lines) if (l.trim()) { wait = 3000; setDown(false); setGames((g) => { const n = step(g[c], l); return n ? { ...g, [c]: n } : g }) }
        }
      } catch { if (on && !stop.signal.aborted) setDown(true) }
      if (on && !stop.signal.aborted) setTimeout(() => { if (on && !document.hidden && stops.get(c) === stop) void open(c, Math.min(60000, wait * 2)) }, wait)
    }
    const close = () => { stops.forEach((s) => s.abort()); stops.clear() }
    const see = () => { close(); if (!document.hidden) names.forEach((c) => void open(c)) }
    see(); document.addEventListener('visibilitychange', see)
    return () => { on = false; close(); document.removeEventListener('visibilitychange', see) }
  }, [only])
  return { games, down }
}
