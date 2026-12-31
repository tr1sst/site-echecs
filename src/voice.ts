import { useSyncExternalStore } from 'react'
import { load, save } from './settings'
import CLIPS from './voix.json'

/** La voix des coachs : des répliques enregistrées, livrées avec le site (public/voix, environ 25 Ko chacune).
 *  Pour chacune : le fichier, sa durée, et la forme des lèvres 25 fois par seconde. */
type Clip = [string, number, string]
const plain = (t: string) => t.replace(/\s+/g, ' ')
const BOOK: Record<string, [string, Clip][]> = Object.fromEntries(Object.entries(CLIPS as unknown as Record<string, Record<string, Clip>>).map(([who, l]) => [who, Object.entries(l).map(([t, c]): [string, Clip] => [plain(t), c]).sort((a, b) => b[0].length - a[0].length)]))
/** Ce coach a-t-il une voix ? */
export const voiced = (who: string) => !!BOOK[who]
/** La réplique enregistrée que contient ce texte. */
export const recorded = (text: string, who: string) => { const t = plain(text); return BOOK[who]?.find(([l]) => t.includes(l)) }

let on = load('voix', true)
const subs = new Set<() => void>()
export const useVoice = () => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f) } }, () => on)
export function setVoice(v: boolean) { on = v; save('voix', v); hush(); subs.forEach((f) => f()) }

let ctx: AudioContext | undefined, node: AudioBufferSourceNode | undefined, wake: (() => void) | undefined
/** Les navigateurs n'autorisent le son qu'après un geste : le premier clic ou la première touche l'ouvre. */
function unlock() {
  if (!on || typeof AudioContext === 'undefined') return
  // Sur iPhone, le bouton « silencieux » ne coupe pas une voix que l'on a demandée.
  const nav = navigator as Navigator & { audioSession?: { type: string } }
  if (nav.audioSession) nav.audioSession.type = 'playback'
  ctx ??= new AudioContext()
  if (ctx.state !== 'running') void ctx.resume().then(() => wake?.(), () => {})
}
if (typeof window !== 'undefined') for (const e of ['pointerdown', 'pointerup', 'keydown']) addEventListener(e, unlock, { capture: true, passive: true })

const files = new Map<string, Promise<ArrayBuffer>>()
/** Un fichier n'est demandé qu'une fois ; le navigateur le garde ensuite d'une visite à l'autre. */
function file(name: string) {
  let f = files.get(name)
  if (!f) { f = fetch(`/voix/${name}`).then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.arrayBuffer() }); files.set(name, f); f.catch(() => files.delete(name)) }
  return f
}
/** Va chercher les répliques d'un coach pendant un temps mort, pour qu'il réponde sans attendre. */
export function prepare(who: string) {
  if (!on || (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData) return
  setTimeout(async () => { for (const [, c] of BOOK[who] ?? []) await file(c[0]).catch(() => {}) }, 600)
}

/* Ce qui se dit en ce moment */
let turn = 0, timer = 0, queued = false, now: { who: string; t0: number; track: string } | undefined
/** Quelqu'un est-il en train de parler, ou sur le point de le faire ? */
export const speaking = () => queued || !!now
const end = (n: number) => { if (n === turn) now = undefined }
export function hush() {
  turn++; queued = false; clearTimeout(timer); wake = undefined; now = undefined
  try { node?.stop() } catch { /* déjà fini */ }
  node = undefined
}
/** Sans enregistrement, les lèvres suivent le texte le temps qu'il s'écrive. */
const SHAPE: [RegExp, string][] = [[/[aàâ]/, 'A'], [/[eéèêiîy]/, 'e'], [/[oô]/, 'O'], [/[uùûœ]/, 'u'], [/[mbp]/, 'm'], [/[fv]/, 'f'], [/[ ,;:.!?…]/, '.']]
const mimed = (text: string) => [...plain(text).toLowerCase()].filter((c, i, a) => c !== a[i - 1]).map((c) => { const s = SHAPE.find(([r]) => r.test(c))?.[1] ?? 'l'; return s === 'm' || s === '.' ? s + s : s + s.toLowerCase() }).join('')
/** Le temps que met un texte à s'écrire, en secondes : jamais assez long pour faire attendre. */
export const pace = (text: string) => Math.min(.5, .08 + text.length * .004)
/** Le temps de le dire, sans enregistrement : ses lèvres bougent jusque-là. */
const said = (text: string) => Math.min(1.7, .3 + text.length * .016)

/** Le coach prend la parole : sa réplique enregistrée si le texte en contient une, sinon seulement ses lèvres. */
export function speak(text: string, who: string) {
  hush()
  if (who === 'double') return // ton double ne parle pas : l'échiquier montre
  const n = turn, clip = recorded(text, who)?.[1]
  const mime = () => { if (n !== turn) return; now = { who, t0: performance.now(), track: clip?.[2] ?? mimed(text).slice(0, Math.round(said(text) * 25)) }; queued = false; timer = window.setTimeout(() => end(n), now.track.length * 40) }
  queued = true
  // Un court délai : si on avance vite dans la partie, seule la dernière phrase est dite.
  timer = window.setTimeout(async () => {
    if (!clip || !on || typeof AudioContext === 'undefined') return mime()
    unlock()
    try {
      const data = await file(clip[0]), sound = await ctx!.decodeAudioData(data.slice(0))
      const go = () => {
        if (n !== turn) return
        clearTimeout(timer); wake = undefined
        node = ctx!.createBufferSource(); node.buffer = sound; node.connect(ctx!.destination); node.onended = () => end(n); node.start(); queued = false
        now = { who, t0: performance.now() + (ctx!.outputLatency || .02) * 1000, track: clip[2] }
      }
      if (ctx!.state === 'running') go(); else { mime(); wake = go }
    } catch { mime() }
  }, 60)
}
/** La forme des lèvres à cet instant pour ce coach, ou rien s'il se tait. Une majuscule marque une syllabe forte. */
export const lips = (who: string) => (now?.who === who ? now.track[Math.floor((performance.now() + 45 - now.t0) / 40)] ?? '.' : undefined)
