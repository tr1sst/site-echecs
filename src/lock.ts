import { print } from './names'
import { replay } from './rules'
import { load, save } from './settings'

/** Le jeu en ligne n'est proposé que si l'adresse du serveur est renseignée. */
export const hasServer = !!(import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_KEY)

type Running = { id: string; status: string; white_ms: number; black_ms: number; inc: number; days?: number | null }
/** Anti-triche : tant qu'une partie en ligne est en cours, Stockfish est coupé dans tous les onglets. */
export function lock(g?: Running) {
  // Une partie lente dure des jours : tout est coupé quand elle est à l'écran, et sa position reste interdite d'analyse partout.
  save('en-ligne', g?.status === 'active' ? { id: g.id, until: Date.now() + (g.days ? 20_000 : g.white_ms + g.black_ms + (g.inc * 60 + 60) * 1000) } : null)
}
export const locked = () => { const l = load<{ id: string; until: number } | null>('en-ligne', null); return l && l.until > Date.now() ? l.id : undefined }

/** Les positions de mes parties lentes en cours. Les premiers coups restent libres : ce sont les ouvertures. */
export const guard = (l: { status: string; moves: string[] }[]) => save('lentes', l.filter((g) => g.status === 'active' && g.moves.length > 7).flatMap((g) => [print(replay(g.moves).fen()), print(replay(g.moves.slice(0, -1)).fen())]))
export function guarded(fen: string | undefined, moves: string[]) {
  const l = load<string[]>('lentes', [])
  if (!l.length) return false
  try { const g = replay([]); if (fen) g.load(fen); for (const m of moves) g.move(m); return l.includes(print(g.fen())) } catch { return false }
}
