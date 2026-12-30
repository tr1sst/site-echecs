import { load, save } from './settings'

/** Le jeu en ligne n'est proposé que si l'adresse du serveur est renseignée. */
export const hasServer = !!(import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_KEY)

type Running = { id: string; status: string; white_ms: number; black_ms: number; inc: number }
/** Anti-triche : tant qu'une partie en ligne est en cours, Stockfish est coupé dans tous les onglets. */
export function lock(g?: Running) {
  save('en-ligne', g?.status === 'active' ? { id: g.id, until: Date.now() + g.white_ms + g.black_ms + (g.inc * 60 + 60) * 1000 } : null)
}
export const locked = () => { const l = load<{ id: string; until: number } | null>('en-ligne', null); return l && l.until > Date.now() ? l.id : undefined }
