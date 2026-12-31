import { createContext, useContext, useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import type { Cat } from './coach'
import { coach } from './coachs'
import { load } from './settings'
import { LOOKS, rig, type Rig } from './rig'
import { hush, pace, recorded, setVoice, speak, useVoice, voiced } from './voice'

export type Mood = 'calm' | 'happy' | 'wow' | 'worry' | 'think'
export const moodOf = (c?: Cat): Mood => (!c ? 'think' : c === 'brilliant' || c === 'great' ? 'wow' : c === 'mistake' || c === 'blunder' || c === 'missed' ? 'worry' : c === 'inaccuracy' ? 'calm' : 'happy')

/** Le texte d'une bulle posée à la main, écrit au rythme de la voix. */
export function Written({ children }: { children: string }) {
  const ref = useRef<HTMLElement>(null)
  useLayoutEffect(() => write(ref.current!, children), [children])
  return <span ref={ref}>{children}</span>
}
export const COLOR: Record<string, string> = { ines: '#8fb6dc', marcel: '#a9c79a', yuna: '#7fd6cb', octave: '#f0bf86', amara: '#bda4ee' }

const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches || load<{ speed?: number }>('reglages', {}).speed === 0

/** Le portrait du coach. `live` : il cligne des yeux et parle. */
export function Face({ mood = 'calm', who = coach().id, live }: { mood?: Mood; who?: string; live?: boolean }) {
  const box = useRef<HTMLSpanElement>(null), alive = useRef<Rig>(undefined), l = LOOKS[who], id = useId(), [moves] = useState(() => !!live && !still())
  useEffect(() => {
    if (!moves) return
    const r = rig(box.current!, who, 'calm'); alive.current = r
    return r.end
  }, [moves, who]) // eslint-disable-line
  useEffect(() => { alive.current?.feel(mood) }, [mood, who])
  const img = (kind: string, c?: string) => <img className={c} src={`/coachs/${who}${kind}.webp`} alt="" width="560" height="560" />
  if (!moves) return <span className={live ? 'face free' : 'face'} aria-hidden>{img('')}</span>
  const [a, b, y, rx, ry] = l.eyes, pivot = { transformOrigin: `50% ${l.neck / 4}%` }
  return (
    <span ref={box} key={who} className="face free" aria-hidden>
      <span className="bust">
        {img('-corps', 'corps')}
        <span className="tete" style={pivot}>
          {img('-tete', l.mouth ? 'pleine' : 'pleine nue')}{l.mouth && img('-sans', 'nue')}<canvas />
          <svg viewBox="0 0 400 400">
            {[a, b].map((x, i) => <g key={x} className="hold" data-x={x} data-y={y}><g className="lid" style={{ transformOrigin: `${x}px ${y - ry}px` }}><ellipse cx={x} cy={y} rx={rx} ry={ry} fill={l.skin[i]} /><path d={`M${x - rx + 1} ${y + ry * .25}Q${x} ${y + ry * 1.1} ${x + rx - 1} ${y + ry * .25}`} fill="none" stroke="#2b1a18" strokeWidth={l.mouth ? 2.6 : 4} strokeLinecap="round" /></g></g>)}
            <g className="hold" data-x={l.mouth?.[0] ?? 200} data-y={l.mouth?.[1] ?? 210}>
              {l.mouth ? (
                <g className="lips" transform={`rotate(${l.mouth[5]} ${l.mouth[0]} ${l.mouth[1]})`}>
                  <defs><clipPath id={id}><path /></clipPath></defs>
                  <g><path fill={l.lip} /><path fill="#4b1620" /><g clipPath={`url(#${id})`}><path fill="#fff" /><ellipse fill="#d9606c" /></g></g>
                </g>
              ) : (
                <g className="lips"><g className="jaw"><path fill="#b9561c" d="M187 212h26l-13 40z" /><path fill="#4b1620" d="M189 212h22l-11 31z" /></g><path fill="#f0943c" d="M200 185C189 191 184 199 186 207 189 220 195 229 200 233z" /><path fill="#dd7c2a" d="M200 185C211 191 216 199 214 207 211 220 205 229 200 233z" /></g>
              )}
            </g>
          </svg>
        </span>
      </span>
    </span>
  )
}

/** Le texte s'écrit pendant que le coach parle. Rien ne bouge autour : la place est déjà prise, seules les lettres apparaissent. */
type Marks = Map<string, Set<Range>>
function write(el: HTMLElement, text: string) {
  const book = (CSS as unknown as { highlights?: Marks }).highlights, Mark = (globalThis as unknown as { Highlight?: new () => Set<Range> }).Highlight
  if (!book || !Mark || still()) return () => {}
  if (!book.has('reste')) book.set('reste', new Mark())
  const set = book.get('reste')!, r = document.createRange(), nodes: Text[] = [], w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
  while (w.nextNode()) if (!(w.currentNode.parentElement!.closest('details, button'))) nodes.push(w.currentNode as Text)
  const total = nodes.reduce((n, x) => n + x.length, 0); if (!total) return () => {}
  const only = recorded(text, coach().id), time = (only && only[0].length > text.length * .8 ? only[1][1] : pace(text)) * 1000, t0 = performance.now() + 60
  let id = 0; const end = () => { cancelAnimationFrame(id); set.delete(r); el.removeEventListener('click', end) }
  const step = () => {
    let left = Math.floor(Math.max(0, (performance.now() - t0) / time) * total)
    if (left >= total || !el.isConnected) return end()
    const n = nodes.find((x) => left < x.length || ((left -= x.length), false)), z = nodes[nodes.length - 1]
    // La bulle a changé entre-temps : tout s'affiche.
    if (!n || !n.isConnected || !z.isConnected) return end()
    r.setStart(n, left); r.setEndAfter(z); set.add(r); id = requestAnimationFrame(step)
  }
  step(); el.addEventListener('click', end)
  return end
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
  const last = useRef(''), stop = useRef(() => {})
  useLayoutEffect(() => {
    if (quiet || !ref.current) return
    const t = words(ref.current)
    if (t && t !== last.current) { last.current = t; stop.current(); stop.current = write(ref.current, t); speak(t, coach().id) }
  })
  useEffect(() => () => { stop.current(); if (last.current) hush() }, [])
}
/** Coupe ou remet la voix, là où le coach parle. */
export const Mute = ({ who = coach().id }: { who?: string }) => {
  const on = useVoice(), label = on ? 'Couper la voix' : 'Remettre la voix'
  if (!voiced(who)) return null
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
      {small && <small className="said">{small}</small>}
      <p className={lead.length > 95 ? 'lead long' : 'lead'}>{lead.length > 95 ? strong(lead) : lead}</p>
      {rest.length > 0 && <p>{strong(rest.slice(0, keep).join(' '))}</p>}
      {more.length > 0 && <details key={children}><summary>En savoir plus</summary><p>{strong(more.join(' '))}</p></details>}
    </div>
  )
}
