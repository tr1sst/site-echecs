import { createContext, useContext, useEffect, useRef, type CSSProperties, type ReactNode, type RefObject } from 'react'
import type { Cat } from './coach'
import { coach } from './coachs'
import { hush, setVoice, speak, useTalking, useVoice } from './voice'

export type Mood = 'calm' | 'happy' | 'wow' | 'worry' | 'think'
export const moodOf = (c?: Cat): Mood => (!c ? 'think' : c === 'brilliant' || c === 'great' ? 'wow' : c === 'mistake' || c === 'blunder' || c === 'missed' ? 'worry' : c === 'inaccuracy' ? 'calm' : 'happy')

export const COLOR: Record<string, string> = { ines: '#8fb6dc', marcel: '#a9c79a', yuna: '#7fd6cb', octave: '#f0bf86', amara: '#bda4ee' }

/** Repères du dessin (sur 400) : yeux, peau des paupières, et bouche qui s'ouvre par-dessus celle du portrait. */
const mouth = (l: number, r: number, y: number, h: number, lip: string, turn = 0) => {
  const m = (l + r) / 2, w = r - l
  return <g transform={`rotate(${turn} ${m} ${y})`}><g className="jaw" style={{ transformOrigin: `${m}px ${y}px` }}>
    <path fill={lip} d={`M${l} ${y}Q${m - w * .2} ${y - 5} ${m} ${y - 1}Q${m + w * .2} ${y - 5} ${r} ${y}Q${r - w * .06} ${y + h} ${m} ${y + h}Q${l + w * .06} ${y + h} ${l} ${y}Z`} />
    <path fill="#4b1620" d={`M${l + w * .11} ${y + 2}Q${m} ${y + 6} ${r - w * .11} ${y + 2}Q${r - w * .15} ${y + h * .84} ${m} ${y + h * .84}Q${l + w * .15} ${y + h * .84} ${l + w * .11} ${y + 2}Z`} />
    <path fill="#fff" d={`M${l + w * .14} ${y + 2.4}Q${m} ${y + 6} ${r - w * .14} ${y + 2.4}L${r - w * .19} ${y + h * .3}Q${m} ${y + h * .42} ${l + w * .19} ${y + h * .3}Z`} />
    <ellipse fill="#d9606c" cx={m} cy={y + h * .74} rx={w * .2} ry={h * .12} />
  </g></g>
}
type Look = { eyes: [number, number, number, number, number]; skin: [string, string]; mouth: ReactNode }
const LOOKS: Record<string, Look> = {
  ines: { eyes: [171, 228, 178, 17, 9], skin: ['#f1bd96', '#eeb48e'], mouth: mouth(171, 227, 241, 34, '#a9434f') },
  marcel: { eyes: [170, 229, 180, 17, 8], skin: ['#eeb48d', '#e9ab84'], mouth: mouth(180, 219, 252, 27, '#b9545a') },
  yuna: { eyes: [170, 230, 182, 18, 9], skin: ['#f6d2b4', '#f3cbaa'], mouth: mouth(175, 230, 237, 30, '#b8404f', -11) },
  octave: { eyes: [155, 245, 179, 33, 33], skin: ['#8f5a3a', '#7d4c30'], mouth: <><g className="beak"><path fill="#b9561c" d="M187 212h26l-13 40z" /><path fill="#4b1620" d="M189 212h22l-11 31z" /></g><path fill="#f0943c" d="M200 185C189 191 184 199 186 207 189 220 195 229 200 233z" /><path fill="#dd7c2a" d="M200 185C211 191 216 199 214 207 211 220 205 229 200 233z" /></> },
  amara: { eyes: [170, 231, 179, 18, 10], skin: ['#915c3a', '#8a5636'], mouth: mouth(167, 233, 234, 39, '#a34653') },
}
/** Le portrait du coach : il respire, cligne des yeux, et sa bouche bouge quand il parle. */
export function Face({ mood = 'calm', who = coach().id, live }: { mood?: Mood; who?: string; live?: boolean }) {
  const talks = useTalking() && !!live, l = LOOKS[who], [a, b, y, rx, ry] = l.eyes
  return (
    <span key={who + mood} className={`face ${mood} is-${who}${talks ? ' talks' : ''}`} style={{ '--who': COLOR[who] } as CSSProperties} aria-hidden>
      <span className="bust">
        <img src={`/coachs/${who}.webp`} alt="" width="560" height="560" />
        <svg viewBox="0 0 400 400">
          <g className="lids">{[a, b].map((x, i) => <g key={x}><ellipse cx={x} cy={y} rx={rx} ry={ry} fill={l.skin[i]} /><path d={`M${x - rx + 1} ${y + ry * .25}Q${x} ${y + ry * 1.1} ${x + rx - 1} ${y + ry * .25}`} fill="none" stroke="#2b1a18" strokeWidth={who === 'octave' ? 4 : 2.6} strokeLinecap="round" /></g>)}</g>
          {live && <g className="mouth">{l.mouth}</g>}
        </svg>
      </span>
    </span>
  )
}

const Within = createContext(false)
/** Ce que le coach dit : le texte affiché, sans les boutons ni les parties repliées. */
const words = (el: HTMLElement) => {
  const c = el.cloneNode(true) as HTMLElement
  c.querySelectorAll('details, button, .fine, small').forEach((x) => { if (x.tagName !== 'SMALL' || /\d/.test(x.textContent!)) x.remove() })
  c.querySelectorAll('p, small').forEach((x) => x.append(' '))
  return c.textContent!.trim()
}
function useSpoken(ref: RefObject<HTMLElement | null>, quiet: boolean) {
  const last = useRef('')
  useEffect(() => {
    if (quiet || !ref.current) return
    const t = words(ref.current)
    if (t && t !== last.current) { last.current = t; speak(t, coach().id) }
  })
  useEffect(() => () => { if (last.current) hush() }, [])
}
/** Coupe ou remet la voix, là où le coach parle. */
export const Mute = () => {
  const on = useVoice(), label = on ? 'Couper la voix' : 'Remettre la voix'
  return <button className="mute" aria-label={label} title={label} onClick={() => setVoice(!on)}><svg className="icon" viewBox="0 0 24 24" aria-hidden><path d={'M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z' + (on ? 'M15.500 9a4 4 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11' : 'M16 9.500l5 5M21 9.500l-5 5')} /></svg></button>
}
/** `quiet` : il s'affiche sans parler. */
export function Says({ mood, children, quiet }: { mood?: Mood; children: ReactNode; quiet?: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  useSpoken(ref, !!quiet || mood === 'think')
  return (
    <div className="says">
      <div className="speaker"><button className="again-say" aria-label="Réécouter le coach" title="Réécouter" onClick={() => speak(words(ref.current!), coach().id)}><Face mood={mood} live /></button><Mute /></div>
      <div className="bubble" ref={ref}><Within value>{children}</Within></div>
    </div>
  )
}
export const tint = (who: string) => `color-mix(in srgb, ${COLOR[who]} 70%, #fff)`

const KEY = /((?:[RDTFC][a-h1-8]?x?[a-h][1-8]|[a-h]x[a-h][1-8]|(?<![a-zà-ÿ])[a-h][1-8])(?:=[DTFC])?[+#]?(?![a-z0-9])|O-O(?:-O)?|mat forcé(?: en \d+ coups)?|échec et mat|tu (?:perds|gagnes) [^.,:;]+)/g
const strong = (t: string) => t.split(KEY).map((x, i) => (i % 2 ? <b key={i}>{x}</b> : x))
/** Un texte à trois niveaux : l'essentiel en gras, la suite en plus petit, le reste à la demande. */
export function Talk({ children, small, keep = 1, quiet }: { children: string; small?: string; keep?: number; quiet?: boolean }) {
  const ref = useRef<HTMLDivElement>(null), within = useContext(Within)
  useSpoken(ref, within || !!quiet)
  const all = (children.match(/[^]+?(?:[.!?…]+(?=\s+[A-ZÀ-ÝŒ«])|$)/g) ?? [children]).map((x) => x.trim()).filter(Boolean), [lead, ...rest] = all, more = rest.slice(keep)
  return (
    <div className="talk" ref={ref}>
      {small && <small>{small}</small>}
      <p className={lead.length > 95 ? 'lead long' : 'lead'}>{lead.length > 95 ? strong(lead) : lead}</p>
      {rest.length > 0 && <p>{strong(rest.slice(0, keep).join(' '))}</p>}
      {more.length > 0 && <details key={children}><summary>En savoir plus</summary><p>{strong(more.join(' '))}</p></details>}
    </div>
  )
}
