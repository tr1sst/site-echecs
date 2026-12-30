// L'arbitre : seul ce code, sur le serveur, peut changer une partie. Il vérifie les coups et la pendule.
import { createClient } from 'npm:@supabase/supabase-js@2'
import { Chess } from 'npm:chess.js@1.4.0'

/** De 30 secondes à 3 heures par joueur, et jusqu'à une minute ajoutée par coup. */
function pace(b: Record<string, unknown>) {
  const base = Number(b.base), inc = Number(b.inc)
  if (!Number.isInteger(base) || base < 30 || base > 10_800 || base % 30 || !Number.isInteger(inc) || inc < 0 || inc > 60) no('Cadence impossible.')
  return { p_base: base, p_inc: inc, p_rated: b.rated !== false }
}
/** Le créateur d'une partie peut choisir sa couleur. */
const seats = (me: string, color: unknown) => ({ a: color === 'b' ? null : me, b: color === 'b' ? me : null, shuffle: color !== 'w' && color !== 'b' })
const STARTS = [300, 400, 500, 1000, 1500, 2000]
/** Délai pour jouer le premier coup. La pendule ne tourne qu'ensuite. */
const FIRST_MS = 30_000
/** Un défi à un ami reste valable deux minutes. */
const CHALLENGE_MS = 120_000
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type' }
const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } })

type Color = 'w' | 'b'
type Game = {
  id: string; white: string | null; black: string | null; base: number; inc: number; moves: string[]; white_ms: number; black_ms: number
  last_at: string; status: 'waiting' | 'active' | 'over'; winner: Color | null; reason: string | null
  draw_by: Color | null; rematch_by: Color | null; rematch_id: string | null; version: number; created_at: string; invited: string | null; rated: boolean
}
class Refus extends Error {}
const no = (m: string): never => { throw new Refus(m) }

const board = (g: Game) => { const c = new Chess(); for (const m of g.moves) c.move(m); return c }
const over = (winner: Color | null, reason: string) => ({ status: 'over' as const, winner, reason, draw_by: null })

/** Ce que dit la pendule du serveur : temps restant du joueur au trait, et fin de partie éventuelle. */
function clock(g: Game, now: number) {
  const turn: Color = g.moves.length % 2 ? 'b' : 'w', spent = now - Date.parse(g.last_at)
  if (g.moves.length < 2) return { turn, left: g.base * 1000, end: spent > FIRST_MS ? over(null, 'cancelled') : undefined }
  const left = (turn === 'w' ? g.white_ms : g.black_ms) - spent
  if (left > 0) return { turn, left, end: undefined }
  // Au temps, il faut que l'adversaire ait encore de quoi mater.
  const rest = board(g).board().flat().filter((p) => p && p.color !== turn && p.type !== 'k')
  const enough = rest.length > 1 || rest.some((p) => 'pqr'.includes(p!.type))
  const time = turn === 'w' ? { white_ms: 0 } : { black_ms: 0 }
  return { turn, left: 0, end: { ...over(enough ? (turn === 'w' ? 'b' : 'w') : null, enough ? 'time' : 'time-draw'), ...time } }
}

async function load(id: unknown): Promise<Game> {
  if (typeof id !== 'string' || !/^[0-9a-f-]{36}$/.test(id)) no('Partie introuvable.')
  const { data, error } = await db.from('games').select().eq('id', id).maybeSingle()
  if (error) throw error
  return data ?? no('Partie introuvable.')
}
async function store(g: Game, p: Partial<Game>) {
  const { data, error } = await db.rpc('save_game', { g: g.id, v: g.version, p })
  if (error) throw error
  if (!data) no('La partie a changé entre-temps.')
}
async function rpc(name: string, args: Record<string, unknown>) {
  const { data, error } = await db.rpc(name, args)
  if (error) throw error
  return data
}
/** Une seule partie à la fois. Une partie dont le temps est écoulé est d'abord close. */
async function current(me: string): Promise<string | undefined> {
  const { data, error } = await db.from('games').select().eq('status', 'active').or(`white.eq.${me},black.eq.${me}`)
  if (error) throw error
  for (const g of data as Game[]) {
    const { end } = clock(g, Date.now())
    if (!end) return g.id
    await store(g, end).catch(() => {})
  }
}

async function act(me: string, b: Record<string, unknown>): Promise<unknown> {
  const now = Date.now()
  if (b.action === 'profile') {
    if (typeof b.pseudo !== 'string' || !/^[A-Za-z0-9_-]{3,16}$/.test(b.pseudo)) no('Pseudo : 3 à 16 lettres sans accent, chiffres, - ou _.')
    if (typeof b.country !== 'string' || !/^[a-z]{2}$/.test(b.country)) no('Choisis un pays.')
    const { error } = await db.from('profiles').insert({ id: me, pseudo: b.pseudo, country: b.country, ...(STARTS.includes(Number(b.elo)) ? { elo: Number(b.elo) } : {}) })
    if (error?.code === '23505') no(error.message.includes('profiles_pseudo') ? 'Ce pseudo est déjà pris.' : 'Ton profil existe déjà.')
    if (error) throw error
    return {}
  }
  if (b.action === 'delete') {
    if (await current(me)) no('Termine d’abord ta partie.')
    const { error } = await db.auth.admin.deleteUser(me)
    if (error) throw error
    return {}
  }
  const { data: profile } = await db.from('profiles').select('id').eq('id', me).maybeSingle()
  if (!profile) no('Crée d’abord ton profil.')
  if (b.action === 'current') return { id: await current(me) }
  if (b.action === 'unseek') { await db.from('queue').delete().eq('id', me).is('game', null); return {} }

  if (b.action === 'seek' || b.action === 'invite') {
    const id = await current(me)
    if (id) return { id }
    const p = pace(b)
    if (b.action === 'seek') return { id: await rpc('seek', { me, ...p }) }
    await db.from('games').delete().eq('status', 'waiting').or(`white.eq.${me},black.eq.${me}`)
    return { id: await rpc('new_game', { ...p, ...seats(me, b.color) }) }
  }

  if (b.action === 'challenge') {
    const id = await current(me)
    if (id) return { id }
    const p = pace(b)
    const friend = String(b.friend)
    if (!/^[0-9a-f-]{36}$/.test(friend)) no('Ami introuvable.')
    const { data: f } = await db.from('friends').select('a').eq('accepted', true).or(`and(a.eq.${me},b.eq.${friend}),and(a.eq.${friend},b.eq.${me})`)
    if (!f?.length) no('Vous n’êtes pas amis.')
    if (await current(friend)) no('Ton ami joue déjà une partie.')
    // S'il vient de me défier aussi, on accepte simplement son défi.
    const { data: his } = await db.from('games').select('id').eq('status', 'waiting').eq('invited', me).or(`white.eq.${friend},black.eq.${friend}`)
      .gt('created_at', new Date(now - CHALLENGE_MS).toISOString()).limit(1)
    if (his?.length) b = { action: 'join', id: his[0].id }
    else {
      await db.from('games').delete().eq('status', 'waiting').or(`white.eq.${me},black.eq.${me}`)
      const id = await rpc('new_game', { ...p, ...seats(me, b.color) })
      const { error } = await db.from('games').update({ invited: friend }).eq('id', id)
      if (error) throw error
      return { id }
    }
  }

  const g = await load(b.id)
  if (b.action === 'join') {
    if (g.white === me || g.black === me) return { id: g.id }
    if (g.status !== 'waiting') no('Cette invitation n’est plus disponible.')
    if (g.invited && g.invited !== me) no('Ce défi ne t’est pas adressé.')
    if (now - Date.parse(g.created_at) > (g.invited ? CHALLENGE_MS : 3_600_000)) no('Cette invitation a expiré.')
    const busy = await current(me)
    if (busy) return { id: busy }
    const { data: p } = await db.from('profiles').select('id, elo').in('id', [me, (g.white ?? g.black)!])
    const elo = (id: string) => p!.find((x) => x.id === id)!.elo
    const pair = g.white ? { white: g.white, black: me } : { white: me, black: g.black! }
    await store(g, { ...pair, white_elo: elo(pair.white), black_elo: elo(pair.black), status: 'active', last_at: new Date(now).toISOString() } as Partial<Game>)
    return { id: g.id }
  }

  if (b.action === 'decline') {
    if (g.invited !== me || g.status !== 'waiting') no('Ce défi n’est plus disponible.')
    await store(g, over(null, 'declined'))
    return {}
  }

  const side: Color = g.white === me ? 'w' : g.black === me ? 'b' : no('Ce n’est pas ta partie.')
  const foe: Color = side === 'w' ? 'b' : 'w'
  if (b.action === 'cancel') {
    // Seulement si personne n'a rejoint entre-temps.
    await db.from('games').delete().eq('id', g.id).eq('status', 'waiting')
    return {}
  }
  if (b.action === 'rematch') {
    if (g.status !== 'over') no('La partie n’est pas finie.')
    if (g.rematch_id) return { id: g.rematch_id }
    if (g.rematch_by !== foe) { await store(g, { rematch_by: side }); return {} }
    if (!g.white || !g.black) no('Ton adversaire n’est plus là.')
    if ((await current(g.white!)) || (await current(g.black!))) no('L’un de vous joue déjà une autre partie.')
    const id = await rpc('new_game', { a: g.black, b: g.white, p_base: g.base, p_inc: g.inc, p_rated: g.rated, shuffle: false })
    await store(g, { rematch_id: id })
    return { id }
  }
  if (g.status !== 'active') no('La partie est finie.')

  const { turn, left, end } = clock(g, now)
  if (end) { await store(g, end); return { end: true } }
  switch (b.action) {
    case 'clock': return {}
    case 'resign':
      await store(g, g.moves.length < 2 ? over(null, 'cancelled') : over(foe, 'resign'))
      return {}
    case 'draw':
      if (g.moves.length < 2) no('Trop tôt pour proposer la nulle.')
      await store(g, g.draw_by === foe ? over(null, 'agreement') : { draw_by: side })
      return {}
    case 'refuse':
      if (g.draw_by === foe) await store(g, { draw_by: null })
      return {}
    case 'move': {
      if (turn !== side) no('Ce n’est pas ton tour.')
      if (b.n !== g.moves.length) no('La partie a changé entre-temps.')
      const c = board(g)
      const move = (() => { try { return c.move(String(b.move)) } catch { return no('Coup illégal.') } })()
      const p: Partial<Game> = { moves: [...g.moves, move.san], last_at: new Date(now).toISOString() }
      if (g.moves.length >= 2) p[side === 'w' ? 'white_ms' : 'black_ms'] = Math.round(left) + g.inc * 1000
      if (g.draw_by === foe) p.draw_by = null
      if (c.isGameOver()) Object.assign(p, c.isCheckmate() ? over(side, 'mate')
        : over(null, c.isStalemate() ? 'stalemate' : c.isInsufficientMaterial() ? 'material' : c.isThreefoldRepetition() ? 'repetition' : 'fifty'))
      await store(g, p)
      return {}
    }
  }
  return no('Demande inconnue.')
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  const reply = (body: unknown, status = 200) => Response.json(body, { status, headers: cors })
  try {
    const { data } = await db.auth.getUser((req.headers.get('Authorization') ?? '').replace('Bearer ', ''))
    if (!data.user) return reply({ error: 'Connecte-toi d’abord.' }, 401)
    return reply({ now: Date.now(), ...(await act(data.user.id, await req.json()) as object) })
  } catch (e) {
    if (e instanceof Refus) return reply({ error: e.message, now: Date.now() })
    console.error(e)
    return reply({ error: 'Le serveur a rencontré un problème. Réessaie.' }, 500)
  }
})
