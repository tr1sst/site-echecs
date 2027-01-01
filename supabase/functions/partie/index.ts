// L'arbitre : seul ce code, sur le serveur, peut changer une partie. Il vérifie les coups et la pendule.
import { createClient } from 'npm:@supabase/supabase-js@2'
import { Chess } from 'npm:chess.js@1.4.0'
import { act as perform, fresh, type Action, type State } from './pouvoirs.ts'
import { act as blow, calm, type Play, type Storm } from './tempete.ts'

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
const SLOW_MS = 14 * 86_400_000
/** Télépathie : cinq secondes par coup deviné, une minute gagnée au plus. */
const TELE = { gain: 5000, max: 12 }
/** Pouvoirs : une minute pour choisir le premier pouvoir et commencer. */
const POWER = { first: 60_000 }
/** Nombre de messages tout prêts. Le site en a la liste : aucun texte libre ne circule. */
const SAYS = 8
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type' }
const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } })

type Color = 'w' | 'b'
type Game = {
  id: string; white: string | null; black: string | null; base: number; inc: number; moves: string[]; white_ms: number; black_ms: number
  last_at: string; status: 'waiting' | 'active' | 'over'; winner: Color | null; reason: string | null
  draw_by: Color | null; rematch_by: Color | null; rematch_id: string | null; version: number; created_at: string; invited: string | null; rated: boolean; cup: string | null; round: number | null
  mode: 'classic' | 'tele' | 'pouvoirs' | 'tempete'; power: Partial<State> | Partial<Storm> | null; days: number | null; war: string | null; reads: number[]; times: number[]; say_at: string | null
}
class Refus extends Error {}
const no = (m: string): never => { throw new Refus(m) }

/** Les jeux qui gardent tout leur état dans `power`. La base n'y met au départ que le tirage. */
const special = (g: Game) => g.mode === 'pouvoirs' || g.mode === 'tempete'
const powers = (g: Game) => ({ ...(g.mode === 'tempete' ? calm : fresh)(g.power?.seed ?? 0), ...g.power }) as State | Storm
const board = (g: Game) => { if (special(g)) return new Chess(powers(g).fen, { skipValidation: true }); const c = new Chess(); for (const m of g.moves) c.move(m); return c }
const over = (winner: Color | null, reason: string) => ({ status: 'over' as const, winner, reason, draw_by: null })

/** Ce que dit la pendule du serveur : temps restant du joueur au trait, et fin de partie éventuelle. */
function clock(g: Game, now: number) {
  const turn: Color = g.moves.length % 2 ? 'b' : 'w', spent = now - Date.parse(g.last_at)
  // Partie lente : le délai repart à chaque coup.
  if (g.days) {
    const left = g.days * 86_400_000 - spent
    return { turn, left, end: left > 0 ? undefined : g.moves.length < 2 ? over(null, 'cancelled') : over(turn === 'w' ? 'b' : 'w', 'time') }
  }
  if (g.moves.length < 2) return { turn, left: g.base * 1000, end: spent > (g.mode === 'pouvoirs' ? POWER.first : FIRST_MS) ? (g.cup || g.war ? over(turn === 'w' ? 'b' : 'w', 'absent') : over(null, 'cancelled')) : undefined }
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
  const { data, error } = await db.from('games').select().eq('status', 'active').is('days', null).or(`white.eq.${me},black.eq.${me}`)
  if (error) throw error
  for (const g of (data as Game[]).sort((a, b) => +!!(b.cup || b.war) - +!!(a.cup || a.war))) {
    const { end } = clock(g, Date.now())
    if (!end) return g.id
    await store(g, end).catch(() => {})
  }
}

type Cup = { id: string; key: string | null; name: string; base: number; inc: number; starts_at: string; status: 'open' | 'live' | 'over' | 'off'; round: number; winner: string | null; creator: string | null }
type Entrant = { player: string; losses: number; byes: number; place: number | null; seen: string; p: { pseudo: string; country: string; elo: number; avatar: string | null } }
/** Pour être retenu au départ, il faut avoir la page du site ouverte. */
const HERE_MS = 75_000
/** Le temps laissé aux joueurs entre deux tournois du soir. */
const WAIT_MS = 120_000
const entrants = async (cup: string) => {
  const { data, error } = await db.from('cup_players').select('player, losses, byes, place, seen, p:profiles(pseudo, country, elo, avatar)').eq('cup', cup)
  if (error) throw error
  return data as unknown as Entrant[]
}
/** Les duels du tour : sans défaite entre eux, une défaite entre eux. À nombre impair, un joueur est exempté. */
function pairs(all: Entrant[]) {
  const alive = all.filter((x) => x.losses < 2), out: [string, string][] = []
  const duel = (a: Entrant, b: Entrant) => out.push(Math.random() < 0.5 ? [a.player, b.player] : [b.player, a.player])
  if (alive.length === 2) { duel(alive[0], alive[1]); return out }
  for (const losses of [0, 1]) {
    const group = alive.filter((x) => x.losses === losses).sort((a, b) => b.p.elo - a.p.elo)
    if (group.length % 2) { const free = [...group].sort((a, b) => a.byes - b.byes || b.p.elo - a.p.elo)[0]; free.byes++; group.splice(group.indexOf(free), 1) }
    while (group.length) duel(group.shift()!, group.pop()!)
  }
  return out
}
/** Fait avancer un tournoi : départ à l'heure, tours suivants, vainqueur. Sans effet s'il n'y a rien à faire. */
async function tick(id: unknown): Promise<Cup> {
  if (typeof id !== 'string' || !/^[0-9a-f-]{36}$/.test(id)) no('Tournoi introuvable.')
  const read = async () => (await db.from('cups').select().eq('id', id).maybeSingle()).data as Cup | null
  const c = (await read()) ?? no('Tournoi introuvable.'), now = Date.now()
  const step = async (players: Entrant[], duels: [string, string][], status: Cup['status'], winner: string | null) => {
    await rpc('cup_step', { c: c.id, r: c.round, p_players: players.map(({ player, losses, byes, place }) => ({ player, losses, byes, place })), p_pairs: duels, p_status: status, p_winner: winner })
    return (await read())!
  }
  if (c.status === 'open' && now >= Date.parse(c.starts_at)) {
    const all = await entrants(c.id)
    // Personne ne joue deux tournois à la fois : le rapide du soir attend la fin du blitz, et garde la place de ses joueurs.
    const { data: on, error } = await db.from('cup_players').select('player, c:cups!inner(key)').in('player', all.map((x) => x.player)).lt('losses', 2).eq('c.status', 'live').neq('cup', c.id)
    if (error) throw error
    const held = (on as unknown as { player: string; c: { key: string | null } }[]).filter((x) => c.key && x.c.key).map((x) => x.player)
    if (held.length) {
      const at = new Date(now + WAIT_MS).toISOString(), { data: moved } = await db.from('cups').update({ starts_at: at }).eq('id', c.id).eq('status', 'open').eq('starts_at', c.starts_at).select('id')
      if (moved?.length) await db.from('cup_players').update({ seen: at }).eq('cup', c.id).in('player', held)
      return (await read())!
    }
    const busy = new Set(on.map((x) => x.player)), here = all.filter((x) => !busy.has(x.player) && Date.parse(x.seen) > Date.parse(c.starts_at) - HERE_MS)
    return here.length < 2 ? step(here, [], 'off', null) : step(here, pairs(here), 'live', null)
  }
  if (c.status !== 'live') return c
  const { data } = await db.from('games').select().eq('cup', c.id).eq('round', c.round), games = data as Game[]
  for (const g of games) if (g.status === 'active') {
    const { end } = clock(g, now)
    if (!end) return c
    await store(g, end).catch(() => {})
    Object.assign(g, end)
  }
  const all = await entrants(c.id)
  // Partie nulle : le joueur avec les Noirs passe.
  for (const g of games) { const lost = all.find((x) => x.player === (g.winner === 'w' ? g.black : g.white)); if (lost) lost.losses++ }
  const alive = all.filter((x) => x.losses < 2)
  for (const x of all) if (x.losses >= 2 && !x.place) x.place = alive.length + 1
  if (alive.length < 2) { if (alive[0]) alive[0].place = 1; return step(all, [], 'over', alive[0]?.player ?? null) }
  return step(all, pairs(all), 'live', null)
}
/** Heure de Paris, en temps universel. */
function paris(day: Date, hour: number) {
  const guess = Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate(), hour)
  const shown = +new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', hour: '2-digit', hour12: false }).format(guess)
  return guess - ((shown - hour + 24) % 24) * 3_600_000
}
const EVENING = [['Blitz du soir', 180, 2, 19], ['Rapide du soir', 600, 0, 20]] as const
async function evenings() {
  const now = Date.now(), rows = [0, 1].flatMap((d) => EVENING.map(([name, base, inc, hour]) => {
    const at = paris(new Date(now + d * 86_400_000), hour)
    return { key: `${new Date(at).toISOString().slice(0, 10)} ${name}`, name, base, inc, starts_at: new Date(at).toISOString() }
  })).filter((x) => Date.parse(x.starts_at) > now)
  const { error } = await db.from('cups').upsert(rows, { onConflict: 'key', ignoreDuplicates: true })
  if (error) throw error
}
const playingCup = async (me: string) => {
  const { data } = await db.from('cup_players').select('losses, c:cups!inner(status)').eq('player', me).lt('losses', 2).eq('c.status', 'live')
  return !!data?.length
}

async function friendly(me: string, friend: string) {
  if (!/^[0-9a-f-]{36}$/.test(friend)) no('Ami introuvable.')
  const { data: f } = await db.from('friends').select('a').eq('accepted', true).or(`and(a.eq.${me},b.eq.${friend}),and(a.eq.${friend},b.eq.${me})`)
  if (!f?.length) no('Vous n’êtes pas amis.')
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
  const { data: profile } = await db.from('profiles').select('id, admin, banned').eq('id', me).maybeSingle()
  if (!profile) no('Crée d’abord ton profil.')
  if (profile!.banned) no('Ton compte est suspendu : il ne peut plus jouer en ligne.')

  // Photos : rien n'est public avant l'accord d'un administrateur.
  if (b.action === 'avatar') {
    const image = String(b.image), m = /^data:image\/(webp|jpeg|png);base64,([A-Za-z0-9+/]+=*)$/.exec(image)
    if (!m || image.length > 40_000) no('Image refusée : choisis un fichier JPG, PNG ou WebP.')
    const head = atob(m![2].slice(0, 16))
    if (!(m![1] === 'png' ? head.startsWith('\x89PNG') : m![1] === 'jpeg' ? head.startsWith('\xff\xd8') : head.startsWith('RIFF'))) no('Ce fichier n’est pas une image.')
    const { error } = await db.from('photos').upsert({ id: me, image, created_at: new Date().toISOString() })
    if (error) throw error
    return {}
  }
  if (b.action === 'avatar-remove') { await db.from('photos').delete().eq('id', me); await db.from('profiles').update({ avatar: null }).eq('id', me); return {} }
  if (b.action === 'photos' || b.action === 'photo') {
    if (!profile!.admin) no('Réservé à l’administrateur.')
    if (b.action === 'photos') return { list: (await db.from('photos').select('id, image, p:profiles(pseudo)').order('created_at').limit(50)).data }
    const { data: photo } = await db.from('photos').select().eq('id', String(b.player)).maybeSingle()
    // On accepte exactement l'image qui a été vue, pas une autre envoyée entre-temps.
    if (!photo || photo.image !== b.image) no('Cette photo a changé. Recharge la page.')
    const change = b.verdict === 'ok' ? { avatar: photo!.image } : b.verdict === 'ban' ? { avatar: null, banned: true } : undefined
    if (change) { const { error } = await db.from('profiles').update(change).eq('id', photo!.id); if (error) throw error }
    await db.from('photos').delete().eq('id', photo!.id)
    return {}
  }

  if (b.action === 'cups') {
    await evenings()
    const { data: late } = await db.from('cups').select('id').in('status', ['open', 'live']).lte('starts_at', new Date(now).toISOString()).limit(5)
    for (const x of late ?? []) await tick(x.id).catch(() => {})
    const cols = '*, n:cup_players(count), w:profiles!cups_winner_fkey(pseudo)'
    const [next, past, mine] = await Promise.all([db.from('cups').select(cols).in('status', ['open', 'live']).order('starts_at').limit(20), db.from('cups').select(cols).eq('status', 'over').order('starts_at', { ascending: false }).limit(5),
      db.from('cup_players').select('cup').eq('player', me)])
    if (next.error || past.error) throw next.error ?? past.error
    const joined = new Set(mine.data?.map((x) => x.cup))
    return { list: [...next.data, ...past.data].map(({ n, w, ...c }) => ({ ...c, players: n[0].count, champion: w?.pseudo, joined: joined.has(c.id) })) }
  }
  if (b.action === 'cup-new') {
    const p = pace(b), wait = Number(b.wait)
    if (![5, 10, 30, 60].includes(wait)) no('Choisis dans combien de temps il commence.')
    const { count } = await db.from('cups').select('id', { count: 'exact', head: true }).eq('creator', me).in('status', ['open', 'live'])
    if (count) no('Tu as déjà créé un tournoi. Attends qu’il soit fini.')
    const { data: who } = await db.from('profiles').select('pseudo').eq('id', me).single()
    const { data, error } = await db.from('cups').insert({ name: `Tournoi de ${who!.pseudo}`, base: p.p_base, inc: p.p_inc, starts_at: new Date(now + wait * 60_000).toISOString(), creator: me }).select('id').single()
    if (error) throw error
    await rpc('cup_join', { c: data.id, me })
    return { id: data.id }
  }
  if (b.action === 'cup-join' || b.action === 'cup-leave') {
    await tick(b.id)
    if (b.action === 'cup-join') { const no_ = await rpc('cup_join', { c: b.id, me }); if (no_) no(no_) }
    else {
      const { data: c } = await db.from('cups').select('status').eq('id', String(b.id)).single()
      if (c?.status !== 'open') no('Le tournoi a commencé.')
      await db.from('cup_players').delete().eq('cup', String(b.id)).eq('player', me)
    }
    return {}
  }
  if (b.action === 'cup') {
    const id = String(b.id)
    if (/^[0-9a-f-]{36}$/.test(id)) await db.from('cup_players').update({ seen: new Date(now).toISOString() }).eq('cup', id).eq('player', me)
    const c = await tick(id)
    const [players, games] = await Promise.all([entrants(id), db.from('games').select('id, white, black, round, status, winner, reason').eq('cup', id).order('created_at')])
    return { cup: c, players: players.map(({ seen: _, p, ...x }) => ({ ...x, ...p })), games: games.data }
  }
  if (b.action === 'current') return { id: await current(me) }
  if (b.action === 'unseek') { await db.from('queue').delete().eq('id', me).is('game', null); return {} }

  if (b.action === 'slow') {
    const days = Number(b.days)
    if (days !== 1 && days !== 3) no('Choisis un jour ou trois jours par coup.')
    if (!b.friend) return { id: (await rpc('slow_seek', { me, p_days: days })) ?? no('Tu as déjà dix parties lentes. Finis-en une d’abord.') }
    await friendly(me, String(b.friend))
    const { count } = await db.from('games').select('id', { count: 'exact', head: true }).not('days', 'is', null).in('status', ['waiting', 'active']).or(`white.eq.${me},black.eq.${me}`)
    if (count! >= 10) no('Tu as déjà dix parties lentes. Finis-en une d’abord.')
    const { data: open } = await db.from('games').select('id').eq('status', 'waiting').eq('invited', String(b.friend)).not('days', 'is', null).or(`white.eq.${me},black.eq.${me}`).limit(1)
    if (open?.length) no('Tu as déjà proposé une partie lente à cet ami.')
    const id = await rpc('new_game', { ...seats(me, b.color), p_base: days * 86_400, p_inc: 0, p_rated: false, p_days: days })
    const { error } = await db.from('games').update({ invited: String(b.friend) }).eq('id', id)
    if (error) throw error
    return { id }
  }
  // Télépathie, Pouvoirs et Tempête : au temps choisi, jamais classés.
  const rules = () => (b.mode === 'tele' || b.mode === 'pouvoirs' || b.mode === 'tempete' ? { ...pace(b), p_rated: false, p_mode: b.mode } : pace(b))
  if (b.action === 'seek' || b.action === 'invite') {
    const id = await current(me)
    if (id) return { id }
    if (await playingCup(me)) no('Tu joues un tournoi. Reviens-y, ton prochain duel arrive.')
    const p = rules()
    if (b.action === 'seek') return { id: await rpc('seek', { me, ...p }) }
    await db.from('games').delete().eq('status', 'waiting').is('days', null).or(`white.eq.${me},black.eq.${me}`)
    return { id: await rpc('new_game', { ...p, ...seats(me, b.color) }) }
  }

  if (b.action === 'challenge') {
    const id = await current(me)
    if (id) return { id }
    const p = rules()
    const friend = String(b.friend)
    await friendly(me, friend)
    if (await current(friend)) no('Ton ami joue déjà une partie.')
    // S'il vient de me défier aussi, on accepte simplement son défi.
    const { data: his } = await db.from('games').select('id').eq('status', 'waiting').eq('invited', me).is('days', null).or(`white.eq.${friend},black.eq.${friend}`)
      .gt('created_at', new Date(now - CHALLENGE_MS).toISOString()).limit(1)
    if (his?.length) b = { action: 'join', id: his[0].id }
    else {
      await db.from('games').delete().eq('status', 'waiting').is('days', null).or(`white.eq.${me},black.eq.${me}`)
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
    if (now - Date.parse(g.created_at) > (g.days ? SLOW_MS : g.invited ? CHALLENGE_MS : 3_600_000)) no('Cette invitation a expiré.')
    if (await rpc('apart', { x: me, y: (g.white ?? g.black)! })) no('Vous ne pouvez pas jouer ensemble.')
    const busy = !g.days && await current(me)
    if (busy) return { id: busy }
    const { data: p } = await db.from('profiles').select('id, elo, tele_elo').in('id', [me, (g.white ?? g.black)!])
    const elo = (id: string) => p!.find((x) => x.id === id)![g.mode === 'tele' ? 'tele_elo' : 'elo']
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
  if (b.action === 'say') {
    const k = Number(b.k)
    if (!Number.isInteger(k) || k < 0 || k >= SAYS) no('Message inconnu.')
    if (g.status === 'waiting' || (g.say_at && now - Date.parse(g.say_at) < 1500)) return {}
    if (g.white && g.black && await rpc('apart', { x: g.white, y: g.black })) return {}
    const { error } = await db.from('games').update({ say: k * 2 + +(side === 'b'), say_at: new Date(now).toISOString() }).eq('id', g.id)
    if (error) throw error
    return {}
  }
  if (b.action === 'rematch') {
    if (g.war) no('Pas de revanche dans un tournoi.')
    if (g.cup) no('Pas de revanche dans un tournoi.')
    if (g.status !== 'over') no('La partie n’est pas finie.')
    if (g.rematch_id) return { id: g.rematch_id }
    if (g.rematch_by !== foe) { await store(g, { rematch_by: side }); return {} }
    if (!g.white || !g.black) no('Ton adversaire n’est plus là.')
    if (await rpc('apart', { x: g.white, y: g.black })) no('Vous ne pouvez pas jouer ensemble.')
    if (!g.days && ((await current(g.white!)) || (await current(g.black!)))) no('L’un de vous joue déjà une autre partie.')
    const id = await rpc('new_game', { a: g.black, b: g.white, p_base: g.base, p_inc: g.inc, p_rated: g.rated, p_mode: g.mode, p_days: g.days, shuffle: false })
    await store(g, { rematch_id: id })
    return { id }
  }
  if (g.status !== 'active') no('La partie est finie.')

  const { turn, left, end } = clock(g, now)
  if (end) { await store(g, end); return { end: true } }
  switch (b.action) {
    case 'clock': return {}
    case 'resign':
      await store(g, g.moves.length < 2 && !g.cup && !g.war ? over(null, 'cancelled') : over(foe, 'resign'))
      return {}
    case 'draw':
      if (g.moves.length < 2) no('Trop tôt pour proposer la nulle.')
      await store(g, g.draw_by === foe ? over(null, 'agreement') : { draw_by: side })
      return {}
    case 'refuse':
      if (g.draw_by === foe) await store(g, { draw_by: null })
      return {}
    // Je prédis le coup de l'autre pendant qu'il réfléchit. Rien n'est renvoyé, ni à lui ni à moi, avant son coup.
    case 'guess': {
      if (g.mode !== 'tele' || turn === side || b.n !== g.moves.length) return {}
      const c = board(g), legal = c.moves({ verbose: true }), m = legal.find((x) => x.from + x.to === String(b.move).slice(0, 4))
      if (!m || legal.length < 2) return {}
      const { error } = await db.from('guesses').upsert({ game: g.id, n: g.moves.length, move: m.from + m.to })
      if (error) throw error
      return {}
    }
    // Pouvoirs et Tempête : choisir, jouer ou se servir d'un pouvoir. Les deux peuvent choisir en même temps : si la partie vient de changer, on relit et on recommence.
    case 'power': {
      const a = b.a as Action, again = Math.max(0, Number(b.again) || 0), old = powers(g)
      if (!special(g) || !a || (g.mode === 'tempete' && a.t !== 'move') || !['pick', 'move', 'power'].includes(a.t) || (a.t === 'power' && (!Array.isArray(a.at) || a.at.length > 4))) no('Demande inconnue.')
      const s = (() => { try { return g.mode === 'tempete' ? blow(old as Storm, side, a as Play) : perform(old as State, side, a) } catch (e) { return no((e as Error).message) } })(), p: Record<string, unknown> = { power: s }
      // Un tour fini : la pendule passe à l'autre. Un choix, un gel, un bouclier ou un renvoi ne finit pas le tour.
      const played = (x: State | Storm) => (typeof x.n === 'number' ? x.n : x.n[side])
      if (played(s) > played(old)) {
        const x = s.log.filter((x) => x.by === side).at(-1) as State['log'][number]
        Object.assign(p, { moves: [...g.moves, x.san ?? x.k], last_at: new Date(now).toISOString(), times: [...g.times, now - Date.parse(g.last_at)].map((x) => Math.min(x, 2e9)) })
        if (g.moves.length >= 2) p[side === 'w' ? 'white_ms' : 'black_ms'] = Math.round(left) + g.inc * 1000
        if (g.draw_by === foe) p.draw_by = null
      }
      if (s.over) Object.assign(p, over(s.over.winner, s.over.reason))
      const { data, error } = await db.rpc('save_game', { g: g.id, v: g.version, p })
      if (error) throw error
      if (!data) return again < 3 ? act(me, { ...b, again: again + 1 }) : no('La partie a changé entre-temps.')
      return {}
    }
    case 'move': {
      if (special(g)) no('Demande inconnue.')
      if (turn !== side) no('Ce n’est pas ton tour.')
      if (b.n !== g.moves.length) no('La partie a changé entre-temps.')
      const c = board(g), choices = c.moves().length
      const move = (() => { try { return c.move(String(b.move)) } catch { return no('Coup illégal.') } })()
      const p: Partial<Game> = { moves: [...g.moves, move.san], last_at: new Date(now).toISOString(), times: [...g.times, now - Date.parse(g.last_at)].map((x) => Math.min(x, 2e9)) }
      if (g.moves.length >= 2 && !g.days) p[side === 'w' ? 'white_ms' : 'black_ms'] = Math.round(left) + g.inc * 1000
      if (g.mode === 'tele' && choices > 1) {
        const n = g.moves.length, { data } = await db.from('guesses').select('move').eq('game', g.id).eq('n', n).maybeSingle()
        if (data?.move === move.from + move.to) {
          p.reads = [...g.reads, n]
          if (g.reads.filter((x) => x % 2 === n % 2).length < TELE.max) p[foe === 'w' ? 'white_ms' : 'black_ms'] = (foe === 'w' ? g.white_ms : g.black_ms) + TELE.gain
        }
      }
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
