import { useSyncExternalStore } from 'react'
import { load, save } from './settings'

/** La voix du coach : celle du navigateur, gratuite, qui sait lire n'importe quelle phrase. Hauteur et débit changent d'un coach à l'autre. */
type Tone = { man?: boolean; pitch: number; rate: number; rank: number }
const TONES: Record<string, Tone> = {
  ines: { pitch: .92, rate: 1.02, rank: 0 }, marcel: { man: true, pitch: .72, rate: .84, rank: 0 }, yuna: { pitch: 1.36, rate: 1.06, rank: 1 },
  octave: { man: true, pitch: 1.28, rate: .93, rank: 1 }, amara: { pitch: 1.1, rate: 1.16, rank: 2 },
}
const MEN = /\b(thomas|paul|henri|nicolas|daniel|claude|r[ée]my|jacques|antoine|alain|j[ée]r[ôo]me|yves|maurice|lucien|fabrice|gérard|eddy|reed|rocko|grandpa|male|homme)\b/i
const synth = typeof speechSynthesis === 'undefined' ? undefined : speechSynthesis
let on = load('voix', true), talking = false, turn = 0, timer = 0, queue: SpeechSynthesisUtterance[] = []
const subs = new Set<() => void>()
const tell = () => subs.forEach((f) => f())
const listen = (f: () => void) => { subs.add(f); return () => { subs.delete(f) } }
synth?.addEventListener?.('voiceschanged', tell)
const french = () => (synth?.getVoices() ?? []).filter((v) => /^fr/i.test(v.lang))

export const useTalking = () => useSyncExternalStore(listen, () => talking)
export const useVoice = () => useSyncExternalStore(listen, () => on)
/** Faux seulement quand on est sûr que l'appareil n'a aucune voix française. */
export const useFrench = () => useSyncExternalStore(listen, () => !!synth && (!synth.getVoices().length || french().length > 0))
export function setVoice(v: boolean) { on = v; save('voix', v); hush(); tell() }

const PIECE: Record<string, string> = { R: 'roi', D: 'dame', T: 'tour', F: 'fou', C: 'cavalier' }
/** « Cxe5+ » devient « cavalier prend e 5, échec ». */
export const aloud = (t: string) => t
  .replace(/O-O-O/g, 'grand roque').replace(/O-O/g, 'petit roque')
  .replace(/(?<![\p{L}\d])([RDTFC])?([a-h]?[1-8]?)(x?)([a-h])([1-8])(?:=([DTFC]))?([+#]?)(?![\p{L}\d])/gu, (_, p, from, x, f, r, up, end) =>
    [p && PIECE[p], from && from.split('').join(' '), x && 'prend', f, r, up && `promotion en ${PIECE[up]}`].filter(Boolean).join(' ') + (end === '#' ? ', échec et mat' : end ? ', échec' : ''))
  .replace(/[«»]/g, '').replace(/\s+/g, ' ').trim()

function voice({ man, rank }: Tone) {
  const good = (v: SpeechSynthesisVoice) => (/natural|premium|enhanced|améliorée|neural/i.test(v.name) ? 2 : 0) + (/google|online|siri/i.test(v.name) ? 1 : 0) + (/fr.FR/i.test(v.lang) ? .5 : 0)
  const all = french().sort((a, b) => good(b) - good(a)), same = all.filter((v) => MEN.test(v.name) === !!man)
  return { v: same[rank % (same.length || 1)] ?? all[0], right: same.length > 0 }
}
const end = (n: number) => { if (n === turn && talking) { talking = false; tell() } }

export function hush() { turn++; clearTimeout(timer); synth?.cancel(); queue = []; if (talking) { talking = false; tell() } }
export function speak(text: string, who: string) {
  hush()
  const said = aloud(text), n = turn, tone = TONES[who]
  if (!said || !tone) return
  // Sans voix, la bouche bouge quand même le temps de lire.
  const mime = () => { if (n !== turn) return; talking = true; tell(); timer = window.setTimeout(() => end(n), Math.min(6000, 500 + said.length * 45)) }
  if (!on || !synth || (synth.getVoices().length && !french().length)) return mime()
  // Un court délai : si on avance vite dans la partie, seule la dernière phrase est dite.
  timer = window.setTimeout(() => {
    const { v, right } = voice(tone)
    // Phrase par phrase : certains navigateurs coupent les textes longs.
    queue = (said.match(/[^.!?…]+[.!?…]*/g) ?? [said]).map((t) => t.trim()).filter((t) => /[\p{L}\d]/u.test(t)).map((t) => {
      const u = new SpeechSynthesisUtterance(t)
      u.lang = 'fr-FR'; if (v) u.voice = v
      u.rate = tone.rate; u.pitch = right ? tone.pitch : tone.man ? tone.pitch * .55 : tone.pitch
      return u
    })
    if (!queue.length) return
    queue[0].onstart = () => { if (n === turn) { talking = true; tell() } }
    queue.at(-1)!.onend = () => end(n)
    queue[0].onerror = (e) => { if (n === turn && e.error !== 'canceled' && e.error !== 'interrupted') { synth.cancel(); mime() } }
    queue.forEach((u) => synth.speak(u))
  }, 90)
}
