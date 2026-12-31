import { useSyncExternalStore } from 'react'
import { load, save } from './settings'

/** La voix du coach. Elle est calculée sur l'appareil (public/voix) : gratuite, la même partout, pour n'importe quelle phrase.
 *  Deux voix de départ, une femme et un homme ; `pitch` change le timbre et `pace` le débit, pour cinq personnes différentes. */
type Tone = { man: boolean; pitch: number; pace: number }
const TONES: Record<string, Tone> = {
  ines: { man: false, pitch: .95, pace: 1.02 }, marcel: { man: true, pitch: .88, pace: .86 }, yuna: { man: false, pitch: 1.19, pace: 1.06 },
  octave: { man: true, pitch: 1.15, pace: .92 }, amara: { man: false, pitch: 1.07, pace: 1.18 },
}
type Clip = { pcm: Float32Array; env: Float32Array; wide: Float32Array }
type State = { talking: boolean; loading: number | undefined; on: boolean }
let st: State = { talking: false, loading: undefined, on: load('voix', true) }
const subs = new Set<() => void>()
const set = (p: Partial<State>) => { if ((Object.keys(p) as (keyof State)[]).some((k) => st[k] !== p[k])) { st = { ...st, ...p }; subs.forEach((f) => f()) } }
const listen = (f: () => void) => { subs.add(f); return () => { subs.delete(f) } }
export const useVoice = () => useSyncExternalStore(listen, () => st.on)
/** Part déjà téléchargée, de 0 à 1, ou rien quand la voix est prête ou pas encore demandée. */
export const useLoading = () => useSyncExternalStore(listen, () => st.loading)
export const talking = () => st.talking
export function setVoice(on: boolean) { save('voix', on); hush(); set({ on }) }

const PIECE: Record<string, string> = { R: 'roi', D: 'dame', T: 'tour', F: 'fou', C: 'cavalier' }
/** « Cxe5+ » devient « cavalier prend e 5, échec ». */
export const aloud = (t: string) => t
  .replace(/O-O-O/g, 'grand roque').replace(/O-O/g, 'petit roque')
  .replace(/(?<![\p{L}\d])([RDTFC])?([a-h]?[1-8]?)(x?)([a-h])([1-8])(?:=([DTFC]))?([+#]?)(?![\p{L}\d])/gu, (_, p, from, x, f, r, up, end) =>
    [p && PIECE[p], from && from.split('').join(' '), x && 'prend', f, r, up && `promotion en ${PIECE[up]}`].filter(Boolean).join(' ') + (end === '#' ? ', échec et mat' : end ? ', échec' : ''))
  .replace(/[«»]/g, '').replace(/\s+/g, ' ').trim()
const phrases = (t: string) => (t.match(/[^.!?…]+[.!?…]*/g) ?? [t]).map((x) => x.trim()).filter((x) => /[\p{L}\d]/u.test(x))

/* Le son */
const RATE = 22050
let ctx: AudioContext | undefined, node: AudioBufferSourceNode | undefined
/** Les navigateurs n'autorisent le son qu'après un geste : le premier clic ou la première touche l'ouvre. */
function unlock() {
  if (!st.on || typeof AudioContext === 'undefined') return
  // Sur iPhone, le bouton « silencieux » ne coupe pas une voix que l'on a demandée.
  const nav = navigator as Navigator & { audioSession?: { type: string } }
  if (nav.audioSession) nav.audioSession.type = 'playback'
  ctx ??= new AudioContext()
  if (ctx.state !== 'running') void ctx.resume().then(() => wake?.())
}
if (typeof window !== 'undefined') for (const e of ['pointerdown', 'pointerup', 'keydown']) addEventListener(e, unlock, { capture: true, passive: true })
let wake: (() => void) | undefined

/* Le calcul de la voix */
let worker: Worker | undefined, broken = false, count = 0
const waiting = new Map<number, { done: (c: Clip) => void; fail: () => void }>(), kept = new Map<string, Promise<Clip>>()
function analyse(pcm: Float32Array): Clip {
  // Volume et brillance, 60 fois par seconde : la bouche s'ouvre avec l'un et s'étire avec l'autre.
  const step = RATE / 60, n = Math.ceil(pcm.length / step), env = new Float32Array(n), wide = new Float32Array(n)
  let top = .01
  for (let i = 0; i < n; i++) {
    let sum = 0, cross = 0
    const a = Math.floor(i * step), b = Math.min(pcm.length, Math.floor(a + step * 1.6))
    for (let j = a + 1; j < b; j++) { sum += pcm[j] ** 2; if (pcm[j] * pcm[j - 1] < 0) cross++ }
    env[i] = Math.sqrt(sum / (b - a || 1)); wide[i] = Math.min(1, cross / (b - a || 1) / .16); top = Math.max(top, env[i])
  }
  // Même volume pour tous, bien audible.
  const peak = pcm.reduce((m, v) => Math.max(m, Math.abs(v)), .05), loud = Math.min(6, .92 / peak)
  for (let i = 0; i < pcm.length; i++) pcm[i] *= loud
  for (let i = 0; i < n; i++) env[i] = Math.min(1, (env[i] / top) * 1.25)
  return { pcm, env, wide }
}
function start() {
  if (worker || broken) return
  worker = new Worker('/voix/worker.js', { type: 'module' })
  set({ loading: 0 })
  const fail = () => { broken = true; waiting.forEach((w) => w.fail()); waiting.clear(); kept.clear(); set({ loading: undefined }) }
  worker.onerror = fail
  worker.onmessage = ({ data }) => {
    if (data.progress !== undefined) return set({ loading: data.progress })
    set({ loading: undefined })
    const w = waiting.get(data.id); waiting.delete(data.id)
    if (data.error) { console.warn('Voix indisponible :', data.error); w?.fail(); return fail() }
    if (data.pcm) w?.done(analyse(data.pcm))
  }
}
/** Prépare la voix en avance, pour que le coach réponde tout de suite. Pas sur une connexion en économie de données. */
export function prepare() {
  if (!st.on || worker || broken || (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData) return
  start(); worker!.postMessage({ id: 0, text: '' })
}
function make(text: string, who: string) {
  const key = who + text, tone = TONES[who]
  let c = kept.get(key)
  if (!c) {
    start()
    c = new Promise<Clip>((done, fail) => {
      if (broken) return fail()
      const id = ++count
      waiting.set(id, { done, fail })
      worker!.postMessage({ id, text, sid: tone.man ? 1 : 0, slow: tone.pitch / tone.pace })
    })
    c.catch(() => {})
    kept.set(key, c)
    if (kept.size > 40) kept.delete(kept.keys().next().value!)
  }
  return c
}

/* Ce qui se dit en ce moment */
let turn = 0, timer = 0, now: { t0: number; clip?: Clip; pitch: number; text: string; pace: number } | undefined
const quiet = () => { now = undefined; set({ talking: false }) }
export function hush() {
  turn++; clearTimeout(timer); wake = undefined
  try { node?.stop() } catch { /* déjà fini */ }
  node = undefined
  if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel()
  quiet()
}
/** Sans son possible, la bouche bouge quand même le temps de lire. */
function mime(text: string, n: number) {
  if (n !== turn) return
  now = { t0: performance.now(), pitch: 1, text, pace: 1 }; set({ talking: true })
  timer = window.setTimeout(() => { if (n === turn) quiet() }, Math.min(6000, 500 + text.length * 55))
}
/** Si le calcul échoue sur cet appareil : la voix du système, quand elle parle français. */
function system(list: string[], who: string, n: number) {
  const s = typeof speechSynthesis === 'undefined' ? undefined : speechSynthesis, v = s?.getVoices().filter((x) => /^fr/i.test(x.lang)) ?? []
  if (!s || (s.getVoices().length && !v.length)) return mime(list.join(' '), n)
  list.forEach((text, i) => {
    const u = new SpeechSynthesisUtterance(text), t = TONES[who]
    u.lang = 'fr-FR'; u.pitch = t.man ? t.pitch * .8 : t.pitch; u.rate = t.pace; if (v[0]) u.voice = v[0]
    u.onstart = () => { if (n === turn) { now = { t0: performance.now(), pitch: 1, text, pace: t.pace }; set({ talking: true }) } }
    u.onend = () => { if (n === turn && i === list.length - 1) quiet() }
    s.speak(u)
  })
}
export function speak(text: string, who: string) {
  hush()
  const list = phrases(aloud(text)), n = turn, tone = TONES[who]
  if (!list.length || !tone) return
  if (!st.on || typeof AudioContext === 'undefined') return mime(list.join(' '), n)
  unlock()
  const pace = tone.pace
  const run = async (i: number): Promise<void> => {
    if (n !== turn) return
    if (i === list.length) return quiet()
    let clip: Clip
    try { clip = await make(list[i], who) } catch { if (n === turn) system(list.slice(i), who, n); return }
    if (n !== turn || !ctx) return
    if (i + 1 < list.length) void make(list[i + 1], who)
    const b = ctx.createBuffer(1, clip.pcm.length, RATE); b.copyToChannel(clip.pcm as Float32Array<ArrayBuffer>, 0)
    const go = () => {
      if (n !== turn || !ctx) return
      wake = undefined
      node = ctx.createBufferSource(); node.buffer = b; node.playbackRate.value = tone.pitch
      node.connect(ctx.destination)
      node.onended = () => { if (n === turn) { now = undefined; timer = window.setTimeout(() => void run(i + 1), 130 / pace) } }
      node.start()
      now = { t0: performance.now() + (ctx.outputLatency || .02) * 1000, clip, pitch: tone.pitch, text: list[i], pace }; set({ talking: true })
    }
    if (ctx.state === 'running') go()
    else { mime(list.join(' '), n); wake = () => { clearTimeout(timer); go() } }
  }
  // Un court délai : si on avance vite dans la partie, seule la dernière phrase est dite.
  timer = window.setTimeout(() => void run(0), 90)
}

/** La bouche à cet instant : ouverture (0 à 1) et largeur (-1 ronde, 1 étirée). */
export function lips(): { open: number; wide: number } {
  if (!now) return { open: 0, wide: 0 }
  const t = (performance.now() - now.t0) / 1000
  if (now.clip) { const i = Math.floor(t * 60 * now.pitch), e = now.clip.env[i] ?? 0; return { open: e < .07 ? 0 : e, wide: (now.clip.wide[i] ?? 0) * 1.6 - .5 } }
  const c = now.text[Math.floor(t * 15 * now.pace)]?.toLowerCase() ?? ' '
  return /[aàâ]/.test(c) ? { open: .9, wide: .2 } : /[oô]/.test(c) ? { open: .6, wide: -.9 } : /[uùû]/.test(c) ? { open: .35, wide: -1 } : /[eéèêiî]/.test(c) ? { open: .5, wide: .8 } : /[mbp ,.!?]/.test(c) ? { open: 0, wide: 0 } : { open: .25, wide: .1 }
}
