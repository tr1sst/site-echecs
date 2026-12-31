// Les rappels sur le téléphone : inscription d'un appareil, et envoi. Rien n'est envoyé à qui ne l'a pas demandé.
import { createClient } from 'npm:@supabase/supabase-js@2'
import webpush from 'npm:web-push@3.6.7'

const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type' }
const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } })
const SITE = 'https://site-echecs.vercel.app'
/** Les seuls services d'envoi des navigateurs : on n'écrit jamais ailleurs. */
const HOSTS = /^(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|[a-z0-9-]+\.notify\.windows\.com|web\.push\.apple\.com)$/
type Device = { endpoint: string; player: string; p256dh: string; auth: string; tz: string; hour: number; daily: boolean; duels: boolean; week: boolean; sent: string | null }
type Note = { title: string; body: string; url: string; tag: string }
type Keys = { public: string; private: string; secret: string }

/** Les clés d'envoi naissent ici au premier appel et ne sortent jamais du serveur. */
async function keys(): Promise<Keys> {
  const read = async () => { const { data, error } = await db.from('push_keys').select('public, private, secret').single(); if (error) throw error; return data as Keys }
  const k = await read()
  if (k.public) return k
  const v = webpush.generateVAPIDKeys()
  await db.from('push_keys').update({ public: v.publicKey, private: v.privateKey }).is('public', null).eq('one', true)
  return read()
}
async function send(k: Keys, d: Device, n: Note): Promise<boolean> {
  try {
    const r = webpush.generateRequestDetails({ endpoint: d.endpoint, keys: { p256dh: d.p256dh, auth: d.auth } }, JSON.stringify(n), { vapidDetails: { subject: SITE, publicKey: k.public, privateKey: k.private }, TTL: n.tag === 'defi' ? 120 : 14_400, urgency: n.tag === 'defi' ? 'high' : 'normal' })
    const a = await fetch(r.endpoint, { method: 'POST', headers: r.headers as Record<string, string>, body: r.body, redirect: 'error', signal: AbortSignal.timeout(8000) })
    // L'appareil a retiré son autorisation : on l'oublie.
    if (a.status === 404 || a.status === 410) await db.from('devices').delete().eq('endpoint', d.endpoint)
    else if (!a.ok) console.error('envoi refusé', a.status, (await a.text()).slice(0, 200))
    return a.ok
  } catch (e) { console.error('envoi raté', e); return false }
}
/** La date et l'heure sur l'appareil. `day` : même calcul que le site pour « aujourd'hui ». */
function local(tz: string, now = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' }).formatToParts(now).map((x) => [x.type, x.value]))
  const date = `${p.year}-${p.month}-${p.day}`, utc = Date.parse(date + 'T00:00:00Z')
  return { date, hour: +p.hour, day: utc / 86_400_000, sunday: new Date(utc).getUTCDay() === 0 }
}
/** Toutes les heures : un seul rappel par jour, à l'heure choisie, et plus rien après dix jours d'absence. */
async function tick(k: Keys) {
  const { data, error } = await db.from('devices').select().or('daily.eq.true,week.eq.true').limit(5000)
  if (error) throw error
  const due = (data as Device[]).flatMap((d) => { try { const l = local(d.tz); return l.hour === d.hour && d.sent !== l.date ? [{ d, l }] : [] } catch { return [] } })
  if (!due.length) return { due: 0, sent: 0 }
  const saves = new Map<string, { solved: number; at: string }>(), ids = [...new Set(due.map((x) => x.d.player))]
  for (let i = 0; i < ids.length; i += 100) {
    const { data } = await db.from('saves').select('id, updated_at, solved:data->jour->v').in('id', ids.slice(i, i + 100))
    for (const s of data ?? []) saves.set(s.id, { solved: Number(s.solved), at: s.updated_at })
  }
  let sent = 0
  const jobs = due.map(({ d, l }) => async () => {
    const s = saves.get(d.player)
    if (!s || Date.now() - Date.parse(s.at) > 10 * 86_400_000) return
    const n: Note | undefined = l.sunday && d.week ? { title: 'Ton bilan de la semaine est prêt', body: 'Tes parties, tes progrès et une chose à travailler.', url: '/#bilan', tag: 'jour' }
      : d.daily && s.solved !== l.day ? { title: 'Ton problème du jour est prêt', body: 'Une position à résoudre, quand tu veux.', url: '/#problemes=jour', tag: 'jour' } : undefined
    if (!n) return
    // Marqué avant l'envoi : mieux vaut un rappel perdu qu'un rappel en double.
    const { data: mine } = await db.from('devices').update({ sent: l.date }).eq('endpoint', d.endpoint).or(`sent.is.null,sent.neq.${l.date}`).select('endpoint')
    if (mine?.length && await send(k, d, n)) sent++
  })
  while (jobs.length) await Promise.all(jobs.splice(0, 20).map((f) => f()))
  return { due: due.length, sent }
}
const text = (x: unknown, max: number) => (typeof x === 'string' && x.length > 0 && x.length <= max ? x : undefined)

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  const reply = (body: unknown, status = 200) => Response.json(body, { status, headers: cors })
  try {
    const k = await keys(), b = await req.json() as Record<string, unknown>
    // Appels venant de la base elle-même.
    if (req.headers.has('x-rappels')) {
      if (req.headers.get('x-rappels') !== k.secret) return reply({ error: 'non' }, 403)
      if (b.tick) return reply(await tick(k))
      const { data } = await db.from('devices').select().eq('player', String(b.player)).eq('duels', true).limit(10)
      const done = await Promise.all((data as Device[] ?? []).map((d) => send(k, d, { title: String(b.title), body: String(b.body), url: String(b.url), tag: String(b.tag) })))
      return reply({ sent: done.filter(Boolean).length })
    }
    const { data } = await db.auth.getUser((req.headers.get('Authorization') ?? '').replace('Bearer ', ''))
    if (!data.user) return reply({ error: 'Connecte-toi d’abord.' }, 401)
    const me = data.user.id, endpoint = text(b.endpoint, 999)
    if (b.action === 'key') {
      const { data: d } = endpoint ? await db.from('devices').select('hour, daily, duels, week').eq('endpoint', endpoint).eq('player', me).maybeSingle() : { data: null }
      return reply({ key: k.public, device: d })
    }
    if (!endpoint || !HOSTS.test(URL.canParse(endpoint) && endpoint.startsWith('https://') ? new URL(endpoint).host : '')) return reply({ error: 'Ce navigateur ne permet pas les rappels.' })
    if (b.action === 'off') { await db.from('devices').delete().eq('endpoint', endpoint).eq('player', me); return reply({}) }
    if (b.action === 'on') {
      const p256dh = text(b.p256dh, 200), auth = text(b.auth, 100), tz = text(b.tz, 60), hour = Number(b.hour)
      if (!p256dh || !auth || !tz || !Number.isInteger(hour) || hour < 0 || hour > 23) return reply({ error: 'Réglage impossible.' })
      try { local(tz) } catch { return reply({ error: 'Fuseau horaire inconnu.' }) }
      const { data: mine } = await db.from('devices').select('endpoint').eq('player', me)
      if ((mine?.length ?? 0) >= 10 && !mine!.some((x) => x.endpoint === endpoint)) return reply({ error: 'Trop d’appareils : désactive les rappels sur l’un d’eux.' })
      const { error } = await db.from('devices').upsert({ endpoint, player: me, p256dh, auth, tz, hour, daily: b.daily !== false, duels: b.duels !== false, week: b.week !== false })
      if (error) throw error
      return reply({})
    }
    if (b.action === 'test') {
      const { data: d } = await db.from('devices').select().eq('endpoint', endpoint).eq('player', me).maybeSingle()
      if (!d) return reply({ error: 'Active d’abord les rappels.' })
      return reply(await send(k, d as Device, { title: 'Les rappels marchent', body: 'Tu les recevras ici, au plus un par jour, plus les défis de tes amis.', url: '/#parametres', tag: 'essai' }) ? {} : { error: 'L’envoi n’a pas marché. Réessaie plus tard.' })
    }
    return reply({ error: 'Demande inconnue.' })
  } catch (e) {
    console.error(e)
    return reply({ error: 'Le serveur a rencontré un problème. Réessaie.' }, 500)
  }
})
