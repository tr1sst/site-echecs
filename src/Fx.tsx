import { useEffect, useRef } from 'react'

/** Les effets de prise d'InCheck Plus, dessinés sur une seule toile au-dessus de l'échiquier. Rien ne tourne entre deux prises. */
type Ctx = CanvasRenderingContext2D
type Act = { start: number; last: number; draw: (c: Ctx, t: number) => void }
/** Ce qui vient de se passer. Cases comptées depuis le coin en haut à gauche de l'écran. */
export type Hit = { key: string; x: number; y: number; img?: string; king?: { x: number; y: number } }

const TAU = Math.PI * 2, rnd = (a: number, b: number) => a + Math.random() * (b - a), out = (t: number) => 1 - (1 - t) ** 3, clamp = (t: number) => Math.max(0, Math.min(1, t))

function ring(c: Ctx, x: number, y: number, r: number, w: number, color: string, a: number) {
  if (a <= 0 || w <= 0) return
  c.globalAlpha = a; c.strokeStyle = color; c.lineWidth = w; c.beginPath(); c.arc(x, y, r, 0, TAU); c.stroke()
}
/** Les cases s'allument l'une après l'autre quand l'onde les traverse. */
function tiles(c: Ctx, n: number, x: number, y: number, r: number, color: string, a: number) {
  c.fillStyle = color
  for (let i = 0; i < 64; i++) {
    const q = i % 8, p = i >> 3, d = Math.hypot(q + .5 - x / n, p + .5 - y / n) - r, k = Math.exp(-d * d * 2.2) * a
    if (k > .02) { c.globalAlpha = k; c.fillRect(q * n, p * n, n, n) }
  }
}
/** Les couleurs de la pièce prise, pour que sa poussière lui ressemble. */
function grains(img: HTMLImageElement | undefined) {
  if (!img) return []
  const e = document.createElement('canvas'), m = 26; e.width = e.height = m
  const k = e.getContext('2d', { willReadFrequently: true })!; k.drawImage(img, 0, 0, m, m)
  const d = k.getImageData(0, 0, m, m).data
  return Array.from({ length: m * m }, (_, i) => ({ u: (i % m) / m, v: ((i / m) | 0) / m, a: d[i * 4 + 3], color: `rgb(${d[i * 4]},${d[i * 4 + 1]},${d[i * 4 + 2]})` })).filter((g) => g.a > 120)
}
type Scene = { n: number; x: number; y: number; h: Hit; img?: HTMLImageElement }

/** Douze traits fins. */
function sparks({ n, x, y }: Scene): Omit<Act, 'start'> {
  return { last: 480, draw: (c, t) => {
    c.lineCap = 'round'; c.strokeStyle = '#e0a93a'; c.lineWidth = n * .028 * (1 - t * .6); c.globalAlpha = 1 - t * t
    for (let i = 0; i < 12; i++) { const a = (i * TAU) / 12, d = n * (i % 2 ? .78 : .92), r = .42 + .58 * out(t), e = .42 + .58 * out(Math.max(0, t * 1.5 - .5)); c.beginPath(); c.moveTo(x + Math.cos(a) * d * e, y + Math.sin(a) * d * e); c.lineTo(x + Math.cos(a) * d * r, y + Math.sin(a) * d * r); c.stroke() }
  } }
}
/** Un seul cercle, qui s'ouvre. */
const wave = ({ n, x, y }: Scene): Omit<Act, 'start'> => ({ last: 560, draw: (c, t) => ring(c, x, y, n * (.42 + .72 * out(t)), n * .06 * (1 - t), '#22c1b7', 1 - t) })
/** La pièce s'ouvre en deux, et s'efface. */
const split = ({ n, x, y, img }: Scene): Omit<Act, 'start'> => ({ last: 460, draw: (c, t) => {
  if (!img) return
  for (const k of [-1, 1]) {
    c.save(); c.globalAlpha = 1 - t * t; c.translate(x + k * n * .24 * out(t), y + n * .16 * t * t); c.rotate(k * .28 * out(t)); c.beginPath()
    c.moveTo(n * .1, -n / 2); c.lineTo(k * n, -n / 2); c.lineTo(k * n, n / 2); c.lineTo(-n * .1, n / 2); c.closePath(); c.clip(); c.drawImage(img, -n / 2, -n / 2, n, n); c.restore()
  }
} })
/** La pièce part en poussière, de ses propres couleurs. */
function dust({ n, x, y, img }: Scene): Omit<Act, 'start'> {
  const P = grains(img).map((g) => ({ ...g, at: g.u * .28 + rnd(0, .08), dx: rnd(.15, .55), dy: rnd(-.4, .05) }))
  return { last: 760, draw: (c, t) => {
    for (const p of P) { const q = clamp((t - p.at) / .52); if (q >= 1) continue; const e = q * q, r = n * .028 * (1 - q * .6); c.globalAlpha = 1 - q; c.fillStyle = p.color; c.beginPath(); c.arc(x + (p.u - .48 + p.dx * e) * n, y + (p.v - .48 + p.dy * e) * n, r, 0, TAU); c.fill() }
  } }
}
/** Le final d'un mat : une onde calme traverse l'échiquier depuis le roi. */
function finale({ n }: Scene, k: { x: number; y: number }): Omit<Act, 'start'> {
  const x = (k.x + .5) * n, y = (k.y + .5) * n
  return { last: 1100, draw: (c, t) => tiles(c, n, x, y, t * 11, '#22c1b7', .34 * (1 - t)) }
}
const MAKE: Record<string, (s: Scene) => Omit<Act, 'start'>> = { etincelles: sparks, onde: wave, eclat: split, poussiere: dust }

/** Jusqu'à quand le final d'un mat joue : la fenêtre de fin de partie attend ce moment. */
export const show = { until: 0 }

export function Fx({ effect, hit, wait }: { effect: string; hit?: Hit; wait: number }) {
  const el = useRef<HTMLCanvasElement>(null), acts = useRef<Act[]>([]), raf = useRef(0), first = useRef(true)
  useEffect(() => {
    // À l'ouverture d'une position déjà jouée, rien n'éclate.
    if (first.current) { first.current = false; return }
    const e = el.current, c = e?.getContext('2d')
    if (!hit || !e || !c || !MAKE[effect] || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    if (hit.king) show.until = performance.now() + wait + 1000
    let on = true
    const go = (img?: HTMLImageElement) => {
      if (!on) return
      const box = e.clientWidth, px = Math.min(2, devicePixelRatio || 1), size = Math.round(box * px); if (!size) return
      if (e.width !== size) e.width = e.height = size
      const n = size / 8, scene = { n, x: (hit.x + .5) * n, y: (hit.y + .5) * n, h: hit, img }, now = performance.now()
      if (hit.img) acts.current.push({ start: now + wait, ...MAKE[effect](scene) })
      if (hit.king) acts.current.push({ start: now + wait + 180, ...finale(scene, hit.king) })
      const loop = (now: number) => {
        c.globalAlpha = 1; c.clearRect(0, 0, e.width, e.height)
        acts.current = acts.current.filter((a) => now < a.start + a.last)
        for (const a of acts.current) if (now >= a.start) a.draw(c, (now - a.start) / a.last)
        raf.current = acts.current.length ? requestAnimationFrame(loop) : 0
      }
      if (!raf.current) raf.current = requestAnimationFrame(loop)
    }
    if (!hit.img) go()
    else { const i = new Image(); i.onload = () => go(i); i.onerror = () => go(); i.src = hit.img }
    return () => { on = false }
  }, [hit?.key]) // eslint-disable-line
  useEffect(() => () => { cancelAnimationFrame(raf.current); raf.current = 0; acts.current = [] }, [])
  return <canvas className="fx" ref={el} aria-hidden />
}
