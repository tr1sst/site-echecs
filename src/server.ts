import type { State } from './pouvoirs'
import type { Storm } from './tempete'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { cadence, speed, type Entry } from './games'
import { guard } from './lock'
import { save } from './settings'

const url = import.meta.env.VITE_SUPABASE_URL, key = import.meta.env.VITE_SUPABASE_KEY
/** Vrai si l'on arrive par le lien « mot de passe oublié ». À lire avant que Supabase ne nettoie l'adresse. */
export const recovering = location.hash.includes('type=recovery')
export const linkFailed = /[#&]error/.test(location.hash)
/** Absent tant que l'adresse du serveur n'est pas renseignée : le jeu en ligne n'est alors pas proposé. */
export const server: SupabaseClient | undefined = url && key ? createClient(url, key, { auth: { storageKey: 'compte' } }) : undefined

// La progression suit le compte. Hors de l'appel : Supabase interdit de l'interroger pendant qu'il prévient.
server?.auth.onAuthStateChange((_, session) => { setTimeout(() => void import('./sync').then((m) => m.start(server, session?.user.id)), 0) })

/** La connexion Google n'est proposée que si elle est vraiment réglée sur le serveur. */
export const googleReady = () => fetch(`${url}/auth/v1/settings`, { headers: { apikey: key } }).then((r) => r.json()).then((x) => !!x.external?.google, () => false)

export type Profile = { id: string; pseudo: string; country: string; elo: number; games: number; avatar?: string | null; admin?: boolean; banned?: boolean; paused_until?: string | null; tele_elo?: number; tele_games?: number; tele_reads?: number; plus_until?: string | null }
/** Ce que tout joueur connecté peut lire d'un profil. Le reste ne sort que par `mine`, pour soi-même. */
export const FACE = 'id, pseudo, country, elo, games, avatar, tele_elo, tele_games, tele_reads, plus_until'
/** Vrai tant que l’abonnement InCheck Plus court. */
export const isPlus = (p?: { plus_until?: string | null }) => !!p?.plus_until && Date.parse(p.plus_until) > serverNow()
export type OnlineGame = {
  id: string; white: string | null; black: string | null; base: number; inc: number; moves: string[]; white_ms: number; black_ms: number
  last_at: string; status: 'waiting' | 'active' | 'over'; winner: 'w' | 'b' | null; reason: string | null
  draw_by: 'w' | 'b' | null; rematch_by: 'w' | 'b' | null; rematch_id: string | null
  white_elo: number | null; black_elo: number | null; white_delta: number | null; black_delta: number | null; version: number; created_at: string; invited: string | null; rated?: boolean; cup?: string | null; round?: number | null
  /** Télépathie : `reads` donne les numéros des coups devinés. `days` : partie lente. */
  mode?: 'classic' | 'tele' | 'pouvoirs' | 'tempete'; power?: Partial<State> | Partial<Storm> | null; days?: number | null; war?: string | null; reads?: number[]; say?: number | null; say_at?: string | null
}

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
  absent: 'par forfait : premier coup non joué', mate: 'par échec et mat', resign: 'par abandon', time: 'au temps', stalemate: 'pat', material: 'matériel insuffisant',
  repetition: 'même position trois fois', fifty: '50 coups sans prise ni coup de pion', agreement: 'd’un commun accord', 'time-draw': 'temps écoulé, mais matériel insuffisant pour mater',
}
export function outcome(g: OnlineGame, me?: 'w' | 'b') {
  if (g.reason === 'cancelled') return 'Partie annulée : elle ne compte pas.'
  const why = REASON[g.reason ?? ''] ?? ''
  if (!g.winner) return `Partie nulle : ${why}.`
  return me ? `Tu ${g.winner === me ? 'as gagné' : 'as perdu'} ${why}.` : `Les ${g.winner === 'w' ? 'Blancs' : 'Noirs'} ont gagné ${why}.`
}

/** Leçons des joueurs. La base vérifie elle-même qui écrit, la taille et le nombre. */
const account = async () => (await server!.auth.getSession()).data.session?.user.id
const refuse = (e: { code?: string; message: string } | null) => {
  if (e) throw Error(e.code === '23503' ? 'Choisis d’abord ton pseudo dans Jouer, En ligne.' : e.code === '23505' ? 'C’est déjà fait.' : e.message.includes('trop de leçons') ? 'Tu as déjà publié 30 leçons. Retires-en une d’abord.' : 'Ça n’a pas marché. Réessaie dans un instant.')
}
/** Retient sur cet appareil si j'ai InCheck Plus, sans passer par une page en ligne. */
export async function readPlus() {
  const id = await account(), { data } = id ? await server!.from('profiles').select('plus_until').eq('id', id).maybeSingle() : { data: null }
  if (data) { save('plus', isPlus(data) ? Date.parse(data.plus_until!) : 0); dispatchEvent(new Event('plus')) }
}
/** Mon pseudo et mon pays. */
export async function myself() {
  const id = await account()
  return id ? (await server!.from('profiles').select('pseudo, country').eq('id', id).maybeSingle()).data as { pseudo: string; country: string } | null : null
}
const LIST = 'id, title, author, p:profiles!lessons_author_fkey(pseudo)'
export async function lessons() {
  if (!(await account())) return
  const { data, error } = await server!.from('lessons').select(LIST).order('created_at', { ascending: false }).limit(50)
  refuse(error)
  return data as unknown as { id: string; title: string; author: string; p: { pseudo: string } }[]
}
export async function lesson(id: string) {
  const { data, error } = await server!.from('lessons').select(LIST + ', steps').eq('id', id).maybeSingle()
  refuse(error)
  const r = data as unknown as { id: string; title: string; author: string; steps: unknown; p: { pseudo: string } } | null
  return r && { ...r, mine: r.author === (await account()) }
}
export async function publish(l: { title: string; steps: unknown[] }) {
  if (!(await account())) throw Error('Connecte-toi d’abord dans Jouer, En ligne. Ta leçon est gardée ici.')
  refuse((await server!.from('lessons').insert({ title: l.title.trim(), steps: l.steps })).error)
}
export const unpublish = async (id: string) => refuse((await server!.from('lessons').delete().eq('id', id)).error)
export const report = async (id: string) => refuse((await server!.from('lesson_reports').insert({ lesson: id })).error)

/** Amis. */
export type Friend = { id: string; pseudo: string; country: string; elo: number; state: 'online' | 'playing' | 'offline' | 'sent' | 'received' }
/** P0001 : un refus écrit par la base, lisible tel quel. */
export const call = async <T>(name: string, args = {}) => {
  const { data, error } = await server!.rpc(name, args)
  if (error) throw Error(error.code === 'P0001' ? error.message : 'Ça n’a pas marché. Réessaie dans un instant.')
  return data as T
}
type Side = { pseudo: string; country: string; avatar?: string | null; elo: number | null } | null
export type Watched = Pick<OnlineGame, 'id' | 'base' | 'inc' | 'moves' | 'white_ms' | 'black_ms' | 'last_at' | 'status' | 'winner' | 'reason'> & { cup: boolean; white: Side; black: Side }
/** Parties visibles par tous. `null` sans compte connecté. */
export const watch = async (id?: string) => (server && (await account()) ? call<{ now: number; games: Watched[] }>('watch', { p_id: id && /^[0-9a-f-]{36}$/.test(id) ? id : null }).then((r) => (id ? { ...r, games: r.games.filter((g) => g.id === id) } : r)) : null)
export const friends = async () => ((await account()) ? call<Friend[]>('friend_list') : [])
export const friendAdd = async (pseudo: string) => {
  const r = await call<string>('friend_add', { p_pseudo: pseudo })
  if (r !== 'asked' && r !== 'friends') throw Error(r)
  return r
}
export const friendRemove = (other: string) => call('friend_remove', { other })
/** Un défi reste valable cinq minutes : le temps, pour un ami hors ligne, d'ouvrir le site. */
export const CHALLENGE_MS = 300_000
export type Challenge = { id: string; base: number; inc: number; rated?: boolean; mode?: string; pseudo: string }
export async function challenge(): Promise<Challenge | undefined> {
  const me = await account()
  if (!me) return
  const { data } = await server!.from('games').select('*, w:profiles!games_white_fkey(pseudo), b:profiles!games_black_fkey(pseudo)').eq('invited', me).eq('status', 'waiting').is('days', null)
    .gt('created_at', new Date(serverNow() - CHALLENGE_MS).toISOString()).order('created_at', { ascending: false }).limit(1)
  const g = data?.[0] as unknown as { id: string; base: number; inc: number; rated?: boolean; mode?: string; w: { pseudo: string } | null; b: { pseudo: string } | null } | undefined
  return g && { id: g.id, base: g.base, inc: g.inc, rated: g.rated, mode: g.mode, pseudo: (g.w ?? g.b)!.pseudo }
}

/** Mes parties en ligne finies, prêtes à être revues. */
export async function played(): Promise<Entry[]> {
  const me = await account()
  if (!me) return []
  const { data, error } = await server!.from('games').select('*, w:profiles!games_white_fkey(pseudo), b:profiles!games_black_fkey(pseudo)').eq('status', 'over').not('mode', 'in', '(pouvoirs,tempete)').not('reason', 'in', '(cancelled,declined)').order('created_at', { ascending: false }).limit(200)
  if (error) throw error
  return (data as (OnlineGame & { w: { pseudo: string } | null; b: { pseudo: string } | null })[]).map((r) => {
    const side = r.white === me ? 'w' : 'b', elo = side === 'w' ? r.white_elo : r.black_elo, names: [string, string] = [r.w?.pseudo ?? 'Compte supprimé', r.b?.pseudo ?? 'Compte supprimé']
    return { id: r.id, at: Date.parse(r.created_at), names, kind: r.days ? 'Partie lente' : r.mode === 'tele' ? 'Télépathie' : `En ligne, ${speed(r.base, r.inc).toLowerCase()} ${cadence(r.base, r.inc)}`, foe: r.mode === 'tele' ? undefined : (side === 'w' ? r.black_elo : r.white_elo) ?? undefined, elo: r.rated === false || r.mode === 'tele' || !elo ? undefined : elo + ((side === 'w' ? r.white_delta : r.black_delta) ?? 0), review: { id: r.id, sans: r.moves, me: side, names, result: outcome(r, side) } }
  })
}

/** Mes parties lentes : en cours, proposées et reçues. */
type Someone = { id: string; pseudo: string; country: string; avatar: string | null; plus_until: string | null } | null
export type Slow = OnlineGame & { days: number; w: Someone; b: Someone; me: 'w' | 'b'; foe: Someone; mine: boolean; received: boolean }
export async function slows(): Promise<Slow[]> {
  const me = await account()
  if (!me) return []
  const who = 'id, pseudo, country, avatar, plus_until'
  const { data, error } = await server!.from('games').select(`*, w:profiles!games_white_fkey(${who}), b:profiles!games_black_fkey(${who})`).not('days', 'is', null).in('status', ['waiting', 'active']).order('last_at')
  if (error) throw Error('Pas de réponse du serveur. Nouvel essai dans quelques secondes…')
  const list = (data as unknown as Slow[]).map((g) => {
    const side: 'w' | 'b' = g.white === me || (g.white === null && g.invited === me) ? 'w' : 'b'
    return { ...g, me: side, foe: side === 'w' ? g.b : g.w, mine: g.status === 'active' && (g.moves.length % 2 ? 'b' : 'w') === side, received: g.status === 'waiting' && g.invited === me }
  })
  guard(list)
  return list
}
