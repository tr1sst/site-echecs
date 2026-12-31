import { createContext, useContext, useEffect, useId, useRef, useState, type ReactNode, type RefObject } from 'react'
import type { Cat } from './coach'
import { coach } from './coachs'
import { load } from './settings'
import { hush, lips, setVoice, speak, talking, useLoading, useVoice } from './voice'

export type Mood = 'calm' | 'happy' | 'wow' | 'worry' | 'think'
export const moodOf = (c?: Cat): Mood => (!c ? 'think' : c === 'brilliant' || c === 'great' ? 'wow' : c === 'mistake' || c === 'blunder' || c === 'missed' ? 'worry' : c === 'inaccuracy' ? 'calm' : 'happy')

export const COLOR: Record<string, string> = { ines: '#8fb6dc', marcel: '#a9c79a', yuna: '#7fd6cb', octave: '#f0bf86', amara: '#bda4ee' }

type Look = {
  /** Yeux : gauche, droite, hauteur, demi-largeur, demi-hauteur ; peau des paupières ; haut du cou, autour duquel la tête tourne. */
  eyes: [number, number, number, number, number]; skin: [string, string]; neck: number
  /** Bouche : centre, demi-largeur, ouverture la plus grande, sourire, inclinaison ; couleur des lèvres. Le hibou a un bec. */
  mouth?: [number, number, number, number, number, number]; lip?: string
  /** Gestes : raideur du mouvement, inclinaison (degrés), hochement, élan du corps, secondes entre deux gestes. */
  move: [number, number, number, number, number]
}
const LOOKS: Record<string, Look> = {
  ines: { eyes: [171, 228, 178, 17, 9], skin: ['#f1bd96', '#eeb48e'], neck: 293, mouth: [199, 244, 26, 26, 3, 0], lip: '#ab4450', move: [70, 1.6, 3.2, .5, 1.1] },
  marcel: { eyes: [170, 229, 180, 17, 8], skin: ['#eeb48d', '#e9ab84'], neck: 291, mouth: [199.5, 256, 18, 21, 1, 0], lip: '#b9545a', move: [16, 2.6, 2.2, .7, 1.9] },
  yuna: { eyes: [170, 230, 182, 18, 9], skin: ['#f6d2b4', '#f3cbaa'], neck: 284, mouth: [203, 238, 25, 23, 4, -9], lip: '#c04a58', move: [44, 4.6, 2.4, .8, 1.2] },
  octave: { eyes: [155, 245, 179, 33, 33], skin: ['#8f5a3a', '#7d4c30'], neck: 277, move: [120, 5.6, 2.6, .5, 1.5] },
  amara: { eyes: [170, 231, 179, 18, 10], skin: ['#915c3a', '#8a5636'], neck: 296, mouth: [200, 241, 30, 29, 6, 0], lip: '#a34653', move: [58, 2.8, 4, 1.5, .8] },
}
/** Les lèvres, l'intérieur, les dents et la langue pour une ouverture et une largeur données. */
function draw(g: SVGGElement, [x, y, half, deep, smile]: NonNullable<Look['mouth']>, open: number, wide: number) {
  const w = half * (.9 + wide * .16 - open * .05), h = deep * open, up = smile * (1 - open * .35), t = 3.4, low = 5.5
  const lip = `M${x - w} ${y - up}Q${x - w * .45} ${y - t - 1.6} ${x} ${y - t + 1}Q${x + w * .45} ${y - t - 1.6} ${x + w} ${y - up}Q${x + w * .74} ${y + h + low} ${x} ${y + h + low}Q${x - w * .74} ${y + h + low} ${x - w} ${y - up}Z`
  const a = w * .86, hole = `M${x - a} ${y - up * .8}Q${x} ${y + 1.6 + up * .3} ${x + a} ${y - up * .8}Q${x + a * .72} ${y + h + 1.2} ${x} ${y + h + 1.2}Q${x - a * .72} ${y + h + 1.2} ${x - a} ${y - up * .8}Z`
  const [p, i, teeth] = g.children[1].children
  p.setAttribute('d', lip); i.setAttribute('d', hole); g.querySelector('clipPath path')!.setAttribute('d', hole)
  teeth.firstElementChild!.setAttribute('d', `M${x - a} ${y - up - 4}H${x + a}V${y - up * .4}Q${x} ${y + 4 + h * .16} ${x - a} ${y - up * .4}Z`)
  const o = teeth.lastElementChild!
  o.setAttribute('cx', String(x)); o.setAttribute('cy', String(y + h + 3)); o.setAttribute('rx', String(a * .56)); o.setAttribute('ry', String(Math.max(0, h * .38)))
}
/** Un ressort amorti : il rejoint sa cible sans à-coup, avec un léger dépassement vivant. */
const spring = (s: number[], to: number, k: number, dt: number) => { s[1] += ((to - s[0]) * k - s[1] * 2 * .78 * Math.sqrt(k)) * dt; s[0] += s[1] * dt }

/** Fait vivre un portrait : respiration, regard qui se ferme, tête, corps et lèvres, à chaque image de l'écran. */
function animate(root: HTMLElement, look: Look, mood: () => Mood) {
  const q = <T extends Element>(s: string) => root.querySelector(s) as unknown as T
  const body = q<HTMLElement>('.corps'), head = q<HTMLElement>('.tete'), plain = q<HTMLElement>('.nue'), lids = [...root.querySelectorAll<SVGElement>('.lid')], g = q<SVGGElement>('.lips'), beak = q<SVGGElement>('.jaw')
  const [stiff, tilt, nod, swing, every] = look.move, pose = { r: [0, 0], x: [0, 0], y: [0, 0], b: [0, 0], o: [0, 0], w: [0, 0] }
  let to = { r: 0, x: 0, y: 0 }, next = 0, blink = 1 + Math.random() * 2, shut = -1, twice = false, last = performance.now(), t = Math.random() * 9, mix = 0, felt: Mood | undefined, since = 0, frame = 0, was = false
  const any = (n: number) => (Math.random() * 2 - 1) * n
  const step = (at: number) => {
    frame = requestAnimationFrame(step)
    const dt = Math.min(.04, (at - last) / 1000); last = at; t += dt; next -= dt; blink -= dt; since += dt
    const live = talking(), m = lips(), md = mood()
    if (md !== felt) { felt = md; since = 0; if (md === 'wow') { pose.y[1] = -90; pose.b[1] = -40 } else if (md === 'happy') pose.y[1] = 45 }
    if (live !== was) { was = live; next = live ? -1 : .25 }
    if (next < 0) {
      // Une nouvelle pose, ample quand il parle, à peine visible quand il écoute.
      const f = live ? 1 : .3
      const turn = (Math.random() < .5 ? -1 : 1) * (.45 + Math.random() * .55)
      to = { r: turn * tilt * f + (md === 'think' ? tilt * .7 : 0), x: any(2.4) * f, y: any(nod * .6) * f }
      next = (live ? every : 3) * (.7 + Math.random() * .7)
    }
    const say = live ? m.open : 0, shake = md === 'worry' && since < 1 ? Math.sin(since * 13) * 2.2 * (1 - since) : 0
    for (let i = 0; i < 2; i++) {
      const h = dt / 2
      spring(pose.r, to.r + shake, live ? stiff : 14, h); spring(pose.x, to.x + shake * 1.4, live ? stiff : 14, h)
      spring(pose.y, to.y + say * nod, live ? stiff * 1.6 : 14, h); spring(pose.b, say * swing, 26, h)
      spring(pose.o, say, 620, h); spring(pose.w, live ? m.wide : 0, 260, h)
    }
    const air = Math.sin(t * 1.55), k = 1.035 + air * .006
    body.style.transform = `translate(${(pose.x[0] * .09).toFixed(3)}%,${(1.2 - pose.b[0] * .4).toFixed(3)}%) rotate(${(pose.r[0] * .13).toFixed(3)}deg) scale(1.035,${k.toFixed(4)})`
    head.style.transform = `translate(${(pose.x[0] * .25).toFixed(3)}%,${(1.2 + pose.y[0] * .25 - pose.b[0] * .4 - air * .17).toFixed(3)}%) rotate(${pose.r[0].toFixed(3)}deg) scale(1.035)`
    // Clignement : la paupière descend vite et remonte plus lentement, parfois deux fois.
    if (blink < 0 && shut < 0) { shut = 0; twice = Math.random() < .2 }
    let lid = 0
    if (shut >= 0) { shut += dt; lid = shut < .08 ? shut / .08 : shut < .12 ? 1 : 1 - (shut - .12) / .15; lid = Math.max(0, lid * lid * (3 - 2 * lid)); if (shut > .27) { shut = -1; blink = twice ? .08 : 2.2 + Math.random() * 3.5 } }
    lids.forEach((l) => { l.style.transform = `scaleY(${lid.toFixed(3)})`; l.style.opacity = lid > .02 ? '1' : '0' })
    mix += ((live ? 1 : 0) - mix) * Math.min(1, dt * 14)
    if (look.mouth) { plain.style.opacity = g.style.opacity = mix < .01 ? '0' : mix.toFixed(3); if (mix > .01) draw(g, look.mouth, Math.max(0, Math.min(1, pose.o[0])), Math.max(-1, Math.min(1, pose.w[0]))) }
    else { g.style.opacity = mix < .01 ? '0' : mix.toFixed(3); beak.style.transform = `translateY(${(-13 + Math.max(0, pose.o[0]) * 14).toFixed(2)}px)` }
  }
  frame = requestAnimationFrame(step)
  return () => cancelAnimationFrame(frame)
}
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches || load<{ speed?: number }>('reglages', {}).speed === 0

/** Le portrait du coach. `live` : il vit, et parle quand on l'entend. */
export function Face({ mood = 'calm', who = coach().id, live }: { mood?: Mood; who?: string; live?: boolean }) {
  const box = useRef<HTMLSpanElement>(null), feel = useRef(mood), l = LOOKS[who], id = useId(), [rig] = useState(() => !!live && !still())
  useEffect(() => { feel.current = mood }, [mood])
  useEffect(() => (rig ? animate(box.current!, l, () => feel.current) : undefined), [rig, l])
  const img = (kind: string, c?: string) => <img className={c} src={`/coachs/${who}${kind}.webp`} alt="" width="560" height="560" />
  if (!rig) return <span className="face" aria-hidden>{img('')}</span>
  const [a, b, y, rx, ry] = l.eyes, pivot = { transformOrigin: `50% ${l.neck / 4}%` }
  return (
    <span ref={box} key={who} className="face" aria-hidden>
      {img('-corps', 'corps')}
      <span className="tete" style={pivot}>
        {img('-tete')}{l.mouth && img('-sans', 'nue')}
        <svg viewBox="0 0 400 400">
          {[a, b].map((x, i) => <g key={x} className="lid" style={{ transformOrigin: `${x}px ${y - ry}px` }}><ellipse cx={x} cy={y} rx={rx} ry={ry} fill={l.skin[i]} /><path d={`M${x - rx + 1} ${y + ry * .25}Q${x} ${y + ry * 1.1} ${x + rx - 1} ${y + ry * .25}`} fill="none" stroke="#2b1a18" strokeWidth={l.mouth ? 2.6 : 4} strokeLinecap="round" /></g>)}
          {l.mouth ? (
            <g className="lips" transform={`rotate(${l.mouth[5]} ${l.mouth[0]} ${l.mouth[1]})`}>
              <defs><clipPath id={id}><path /></clipPath></defs>
              <g><path fill={l.lip} /><path fill="#4b1620" /><g clipPath={`url(#${id})`}><path fill="#fff" /><ellipse fill="#d9606c" /></g></g>
            </g>
          ) : (
            <g className="lips"><g className="jaw"><path fill="#b9561c" d="M187 212h26l-13 40z" /><path fill="#4b1620" d="M189 212h22l-11 31z" /></g><path fill="#f0943c" d="M200 185C189 191 184 199 186 207 189 220 195 229 200 233z" /><path fill="#dd7c2a" d="M200 185C211 191 216 199 214 207 211 220 205 229 200 233z" /></g>
          )}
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
  const on = useVoice(), wait = useLoading(), label = on && wait !== undefined ? 'La voix se télécharge, une seule fois. Appuie pour couper' : on ? 'Couper la voix' : 'Remettre la voix'
  return <button className="mute" aria-label={label} title={label} onClick={() => setVoice(!on)}><svg className="icon" viewBox="0 0 24 24" aria-hidden><path d={'M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z' + (on ? 'M15.500 9a4 4 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11' : 'M16 9.500l5 5M21 9.500l-5 5')} /></svg>{on && wait !== undefined && <small>{wait < .99 ? `${Math.round(wait * 100)} %` : '…'}</small>}</button>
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
