import type { SupabaseClient } from '@supabase/supabase-js'
import { RULES, same, together } from './merge'
import { load } from './settings'

/** La progression, gardée dans le compte. `t` : moment du dernier changement de chaque clé. */
type Cloud = Record<string, { t: number; v: unknown }>
/** Où en est cet appareil : à quel compte il est lié, ce qu'il a déjà reçu, et ce qu'il doit encore envoyer. */
export type Link = { user: string; base: Record<string, number>; dirty: string[]; at?: number; failed?: boolean }
export const link = () => load<Link | null>('sync', null)
const store = (l: Link) => { localStorage.setItem('sync', JSON.stringify(l)); dispatchEvent(new Event('sauvegarde')) }
const KEYS = Object.keys(RULES), raw = (k: string) => localStorage.getItem(k), read = (k: string) => { try { return JSON.parse(raw(k) ?? '') as unknown } catch { return undefined } }

let db: SupabaseClient, user = '', version = 0, rest: Cloud = {}, busy = false, again = false, timer = 0, pulled = 0

/** Reçoit la version du compte et la réunit avec celle d'ici. */
async function pull() {
  const { data, error } = await db.from('saves').select('data, version').eq('id', user).maybeSingle()
  if (error) throw error
  const cloud = (data?.data ?? {}) as Cloud
  let l = link(), changed = false
  // Un autre compte s'est connecté sur cet appareil : on n'y mélange pas la progression du précédent.
  if (l && l.user !== user) { for (const k of KEYS) localStorage.removeItem(k); l = null; changed = true }
  const now: Link = l ?? { user, base: {}, dirty: KEYS.filter((k) => raw(k) !== null) }
  version = data?.version ?? 0
  rest = Object.fromEntries(Object.entries(cloud).filter(([k]) => !RULES[k]))
  const dirty = new Set(now.dirty)
  // Premier lien avec ce compte : les réglages du compte valent mieux que ceux d'un appareil neuf.
  if (!l) for (const k of KEYS) if (RULES[k] === same && cloud[k]) dirty.delete(k)
  for (const k of KEYS) {
    const c = cloud[k], mine = read(k)
    if (!c || (c.t === now.base[k] && mine !== undefined)) { if (mine !== undefined && !c) dirty.add(k); continue }
    const v = dirty.has(k) && mine !== undefined ? together(k, mine, c.v) : c.v, text = JSON.stringify(v)
    now.base[k] = c.t
    if (text === JSON.stringify(c.v)) dirty.delete(k)
    if (text !== raw(k)) { localStorage.setItem(k, text); changed = true }
  }
  now.dirty = [...dirty]
  store(now); pulled = Date.now()
  if (changed) dispatchEvent(new Event('progression'))
}
/** Envoie ce qui a changé. Renvoie faux si un autre appareil a écrit entre-temps. */
async function push() {
  const l = link()!, t = Date.now(), sent = l.dirty, texts = Object.fromEntries(sent.map((k) => [k, raw(k)]))
  if (!sent.length) return true
  const data: Cloud = { ...rest }
  for (const k of KEYS) { const v = read(k); if (v !== undefined) data[k] = { t: sent.includes(k) ? t : l.base[k] ?? t, v } }
  const row = { data, version: version + 1, updated_at: new Date(t).toISOString() }
  const { data: ok, error } = version ? await db.from('saves').update(row).eq('id', user).eq('version', version).select('version') : await db.from('saves').insert({ id: user, ...row }).select('version')
  if (error && error.code !== '23505') throw error
  if (!ok?.length) return false
  version++
  // Ce qui a encore bougé pendant l'envoi repartira au prochain.
  const after = link()!
  store({ ...after, base: { ...after.base, ...Object.fromEntries(Object.entries(data).filter(([k]) => RULES[k]).map(([k, x]) => [k, x.t])) }, dirty: after.dirty.filter((k) => !sent.includes(k) || raw(k) !== texts[k]), at: t, failed: false })
  return true
}
async function run(fresh: boolean) {
  if (!user) return
  if (busy) { again = true; return }
  busy = true
  try {
    if (fresh || !pulled) await pull()
    for (let i = 0; i < 4 && !(await push()); i++) await pull()
  } catch { const l = link(); if (l) store({ ...l, failed: true }); again = false } finally { busy = false }
  if (again) { again = false; void run(false) }
}
const soon = () => { clearTimeout(timer); timer = window.setTimeout(() => void run(false), 6000) }
const look = () => { if (document.hidden) { if (link()?.dirty.length) void run(false) } else if (Date.now() - pulled > 60_000) void run(true) }

/** Relie cet appareil au compte connecté. */
export function start(client: SupabaseClient, id?: string) {
  if (id === user || (!id && !user)) return
  if (!user) { addEventListener('touche', soon); document.addEventListener('visibilitychange', look); addEventListener('online', () => void run(true)) }
  db = client; user = id ?? ''; pulled = 0
  if (user) void run(true)
}
