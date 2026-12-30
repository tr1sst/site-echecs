import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL, key = import.meta.env.VITE_SUPABASE_KEY
/** Vrai si l'on arrive par le lien « mot de passe oublié ». À lire avant que Supabase ne nettoie l'adresse. */
export const recovering = location.hash.includes('type=recovery')
export const linkFailed = /[#&]error/.test(location.hash)
/** Absent tant que l'adresse du serveur n'est pas renseignée : le jeu en ligne n'est alors pas proposé. */
export const server: SupabaseClient | undefined = url && key ? createClient(url, key, { auth: { storageKey: 'compte' } }) : undefined

export type Profile = { id: string; pseudo: string; country: string; elo: number; games: number }
export type OnlineGame = {
  id: string; white: string | null; black: string | null; base: number; inc: number; moves: string[]; white_ms: number; black_ms: number
  last_at: string; status: 'waiting' | 'active' | 'over'; winner: 'w' | 'b' | null; reason: string | null
  draw_by: 'w' | 'b' | null; rematch_by: 'w' | 'b' | null; rematch_id: string | null
  white_elo: number | null; black_elo: number | null; white_delta: number | null; black_delta: number | null; version: number; created_at: string
}
export const TIMES = [[60, 0], [180, 2], [300, 0], [600, 0], [900, 10]] as const

/** Écart entre l'horloge du serveur et celle de l'appareil. */
let skew = 0
export const serverNow = () => Date.now() + skew

/** Demande quelque chose à l'arbitre. Les refus deviennent des erreurs au message lisible. */
export async function ask<T = { id?: string }>(action: string, body: object = {}): Promise<T> {
  const t0 = Date.now()
  const { data, error } = await server!.functions.invoke('partie', { body: { action, ...body } })
  if (error) throw Error('Pas de réponse du serveur. Vérifie ta connexion et réessaie.')
  skew = data.now - (t0 + Date.now()) / 2
  if (data.error) throw Error(data.error)
  return data
}

const REASON: Record<string, string> = {
  mate: 'par échec et mat', resign: 'par abandon', time: 'au temps', stalemate: 'pat', material: 'matériel insuffisant',
  repetition: 'même position trois fois', fifty: '50 coups sans prise ni coup de pion', agreement: 'd’un commun accord', 'time-draw': 'temps écoulé, mais matériel insuffisant pour mater',
}
export function outcome(g: OnlineGame, me?: 'w' | 'b') {
  if (g.reason === 'cancelled') return 'Partie annulée : elle ne compte pas.'
  const why = REASON[g.reason ?? ''] ?? ''
  if (!g.winner) return `Partie nulle : ${why}.`
  return me ? `Tu ${g.winner === me ? 'gagnes' : 'perds'} ${why}.` : `Les ${g.winner === 'w' ? 'Blancs' : 'Noirs'} gagnent ${why}.`
}
