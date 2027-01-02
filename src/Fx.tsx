import { useEffect, useRef } from 'react'

/** Les effets de prise d'InCheck Plus, dessinés sur une seule toile au-dessus de l'échiquier. Rien ne tourne entre deux prises. */
type Ctx = CanvasRenderingContext2D
type Act = { start: number; last: number; draw: (c: Ctx, t: number) => void }
/** Ce qui vient de se passer. Cases comptées depuis le coin en haut à gauche de l'écran. */
export type Hit = { key: string; x: number; y: number; from: { x: number; y: number }; img?: string; king?: { x: number; y: number } }

const TAU = Math.PI * 2, rnd = (a: number, b: number) => a + Math.random() * (b - a), out = (t: number) => 1 - (1 - t) ** 3, clamp = (t: number) => Math.max(0, Math.min(1, t))
const many = <T,>(n: number, f: (i: number) => T) => Array.from({ length: n }, (_, i) => f(i)), one = <T,>(l: T[]) => l[(Math.random() * l.length) | 0]

const glows = new Map<string, HTMLCanvasElement>()
/** Un halo doux, dessiné une fois par couleur. */
function glow(c: Ctx, color: string, x: number, y: number, r: number, a: number) {
  if (a <= .01 || r <= 0) return
  let g = glows.get(color)
  if (!g) {
    g = document.createElement('canvas'); g.width = g.height = 64
    const k = g.getContext('2d')!, f = k.createRadialGradient(32, 32, 0, 32, 32, 32)
    f.addColorStop(0, color); f.addColorStop(.35, color + '8c'); f.addColorStop(1, color + '00'); k.fillStyle = f; k.fillRect(0, 0, 64, 64); glows.set(color, g)
  }
  c.globalAlpha = Math.min(1, a); c.drawImage(g, x - r, y - r, r * 2, r * 2)
}
function star(c: Ctx, x: number, y: number, r: number, turn: number, color: string, a: number) {
  c.globalAlpha = a; c.fillStyle = color; c.beginPath()
  for (let i = 0; i < 8; i++) { const q = turn + (i * TAU) / 8, d = i % 2 ? r * .2 : r; c.lineTo(x + Math.cos(q) * d, y + Math.sin(q) * d) }
  c.fill()
}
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
  return many(m * m, (i) => ({ u: (i % m) / m, v: ((i / m) | 0) / m, a: d[i * 4 + 3], color: `rgb(${d[i * 4]},${d[i * 4 + 1]},${d[i * 4 + 2]})` })).filter((g) => g.a > 120)
}
type Scene = { n: number; x: number; y: number; h: Hit; img?: HTMLImageElement }

function sparks({ n, x, y }: Scene): Omit<Act, 'start'> {
  const P = many(54, () => { const a = rnd(0, TAU), v = rnd(.5, 2.6) * n; return { a, vx: Math.cos(a) * v, vy: Math.sin(a) * v - n * .9, life: rnd(.5, 1), w: rnd(.018, .045) * n, color: one(['#fff3c2', '#ffd24a', '#ffab1f', '#ff7a1c']) } })
  const T = many(9, () => ({ x: rnd(-.95, .95) * n, y: rnd(-.95, .75) * n, at: rnd(.12, .6), r: rnd(.09, .2) * n, s: rnd(-2, 2) }))
  return { last: 1150, draw: (c, t) => {
    glow(c, '#ffe9a8', x, y, n * (.5 + 1.1 * out(clamp(t * 4))), 1 - t * 4.5); ring(c, x, y, n * (.2 + 1.15 * out(clamp(t * 2.4))), n * .07 * (1 - clamp(t * 2.4)), '#ffcf52', 1 - t * 2.4)
    c.lineCap = 'round'
    for (const p of P) {
      const q = t / p.life; if (q >= 1) continue
      const at = (s: number) => [x + p.vx * out(s) * .62, y + p.vy * out(s) * .62 + n * 1.9 * s * s] as const, [a, b] = at(t), [d, e] = at(Math.max(0, t - .055))
      c.globalAlpha = Math.min(1, (1 - q) * 2); c.strokeStyle = p.color; c.lineWidth = p.w * (1 - q * .7); c.beginPath(); c.moveTo(d, e); c.lineTo(a, b); c.stroke()
      glow(c, '#ffb52e', a, b, p.w * 4, (1 - q) * .55)
    }
    for (const s of T) { const q = (t - s.at) / .36; if (q > 0 && q < 1) { const k = Math.sin(q * Math.PI); glow(c, '#ffdf80', x + s.x, y + s.y, s.r * 1.6 * k, .7); star(c, x + s.x, y + s.y, s.r * k, s.s * q, '#fffbe6', 1) } }
  } }
}
function wave({ n, x, y }: Scene): Omit<Act, 'start'> {
  const P = many(26, () => ({ a: rnd(0, TAU), v: rnd(.7, 1.7) * n, r: rnd(.03, .075) * n, life: rnd(.5, .95) }))
  return { last: 1250, draw: (c, t) => {
    tiles(c, n, x, y, out(t) * 7.5, '#4ff0e2', .5 * (1 - t)); tiles(c, n, x, y, out(clamp(t - .12)) * 6.5, '#ffffff', .3 * (1 - t))
    glow(c, '#b9fff6', x, y, n * (.4 + out(t) * 1.2), 1 - t * 3)
    for (const [at, w, col] of [[0, .13, '#17b3a8'], [.1, .07, '#eafffb'], [.2, .05, '#17b3a8']] as const) { const q = clamp((t - at) * 1.5); if (q > 0) ring(c, x, y, n * (.15 + 2.5 * out(q)), n * w * (1 - q), col, (1 - q) * 1.2) }
    for (const p of P) { const q = t / p.life; if (q < 1) { const d = p.v * out(q), a = x + Math.cos(p.a) * d, b = y + Math.sin(p.a) * d; glow(c, '#22c1b7', a, b, p.r * 2.6, (1 - q) * .8); c.globalAlpha = 1 - q; c.fillStyle = '#eafffb'; c.beginPath(); c.arc(a, b, p.r * (1 - q * .6), 0, TAU); c.fill() } }
  } }
}
function shatter({ n, x, y, img }: Scene): Omit<Act, 'start'> {
  // Une grille tordue, coupée en triangles : chaque éclat garde son morceau de la pièce.
  const m = 4, G = many((m + 1) ** 2, (i) => { const u = i % (m + 1), v = (i / (m + 1)) | 0, e = (k: number) => (k > 0 && k < m ? rnd(-.34, .34) : 0); return [(u + e(u)) / m - .5, (v + e(v)) / m - .5] })
  const S = many(m * m * 2, (i) => {
    const q = (i / 2) | 0, a = ((q / m) | 0) * (m + 1) + (q % m), tri = (i % 2 ? [a + 1, a + m + 2, a + m + 1] : [a, a + 1, a + m + 1]).map((k) => G[k]), cx = (tri[0][0] + tri[1][0] + tri[2][0]) / 3, cy = (tri[0][1] + tri[1][1] + tri[2][1]) / 3, d = Math.hypot(cx, cy) + .12
    return { tri, cx, cy, vx: (cx / d) * rnd(.7, 1.7) + rnd(-.25, .25), vy: (cy / d) * rnd(.6, 1.4) - rnd(.3, 1), s: rnd(-7, 7), flip: rnd(3, 11) }
  })
  const D = many(34, () => ({ a: rnd(0, TAU), v: rnd(.4, 1.9) * n, r: rnd(.012, .035) * n, life: rnd(.35, .8) }))
  return { last: 1150, draw: (c, t) => {
    glow(c, '#ffffff', x, y, n * (.5 + out(clamp(t * 5)) * .6), 1 - t * 6)
    if (t < .2) { c.globalAlpha = 1 - t * 5; c.strokeStyle = '#ffffff'; c.lineWidth = n * .022; for (let i = 0; i < 11; i++) { const a = (i * TAU) / 11 + .3, r = out(clamp(t * 7)); c.beginPath(); c.moveTo(x + Math.cos(a) * n * .3 * r, y + Math.sin(a) * n * .3 * r); c.lineTo(x + Math.cos(a) * n * (.95 + (i % 3) * .2) * r, y + Math.sin(a) * n * (.95 + (i % 3) * .2) * r); c.stroke() } }
    for (const p of D) { const q = t / p.life; if (q < 1) { const d = p.v * out(q); c.globalAlpha = (1 - q) * .9; c.fillStyle = '#dfe7ec'; c.beginPath(); c.arc(x + Math.cos(p.a) * d, y + Math.sin(p.a) * d + n * q * q * .5, p.r, 0, TAU); c.fill() } }
    if (!img) return
    for (const p of S) {
      const q = out(t), a = clamp((1 - t) * 2.4); if (!a) continue
      c.save(); c.globalAlpha = a; c.translate(x + (p.cx + p.vx * q) * n, y + (p.cy + p.vy * q + 2.1 * t * t) * n); c.rotate(p.s * t); c.scale(1 - t * .25, (1 - t * .25) * (.35 + .65 * Math.abs(Math.cos(p.flip * t))))
      c.beginPath(); for (const [u, v] of p.tri) c.lineTo((u - p.cx) * n, (v - p.cy) * n); c.closePath(); c.clip(); c.drawImage(img, (-.5 - p.cx) * n, (-.5 - p.cy) * n, n, n); c.restore()
    }
  } }
}
function flames({ n, x, y, img }: Scene): Omit<Act, 'start'> {
  const wob = many(9, () => rnd(-.07, .07)), F = many(120, (i) => { const u = rnd(-1, 1); return { x: u * .4, at: (i / 120) * .5, h: rnd(.7, 1.75) * (1.15 - Math.abs(u) * .6), r: rnd(.13, .27), life: rnd(.24, .42), s: rnd(-.16, .16) } })
  const E = many(46, () => ({ x: rnd(-.38, .38), at: rnd(.05, .55), h: rnd(.9, 2.3), d: rnd(-.5, .5), r: rnd(.012, .03), w: rnd(4, 9), life: rnd(.35, .6) }))
  return { last: 1500, draw: (c, t) => {
    const k = clamp(t / .36), line = (u: number) => .5 - k * 1.16 + wob[Math.min(8, ((u + .5) * 8) | 0)] * (k > 0 ? 1 : 0)
    glow(c, '#ff7a1c', x, y, n * 1.7, .75 * Math.sin(clamp(t * 1.5) * Math.PI))
    // La pièce se consume de bas en haut, derrière un liseré de braise.
    if (img && k < 1) {
      c.save(); c.globalAlpha = 1; c.beginPath(); c.moveTo(x - n / 2, y - n / 2); c.lineTo(x + n / 2, y - n / 2)
      for (let i = 8; i >= 0; i--) c.lineTo(x + (i / 8 - .5) * n, y + line(i / 8 - .5) * n)
      c.closePath(); c.clip(); c.drawImage(img, x - n / 2, y - n / 2, n, n); c.restore()
      for (let i = 1; i < 8; i++) glow(c, '#ffc14d', x + (i / 8 - .5) * n * .8, y + line(i / 8 - .5) * n, n * .11, .85 * (1 - k))
    }
    for (const f of F) { const q = (t - f.at) / f.life; if (q > 0 && q < 1) { const r = f.r * n * (1 - q * .75), a = x + (f.x * (1 - q * .55) + f.s * Math.sin(q * 6)) * n, b = y + (.38 - f.h * q) * n; glow(c, q < .5 ? '#ff6a1a' : '#c92a12', a, b, r * 1.55, (1 - q) * .9); glow(c, q < .4 ? '#fff0a0' : '#ffb02e', a, b + r * .25, r * .85, (1 - q * 1.5) * .95) } }
    for (const e of E) { const q = (t - e.at) / e.life; if (q > 0 && q < 1) { const a = x + (e.x + e.d * q + Math.sin(q * e.w) * .07) * n, b = y + (.25 - e.h * q) * n; glow(c, '#ff8a2a', a, b, e.r * n * 3.4, (1 - q) * .9); c.globalAlpha = 1 - q; c.fillStyle = '#fff0b8'; c.beginPath(); c.arc(a, b, e.r * n * (1 - q * .5), 0, TAU); c.fill() } }
  } }
}
function dust({ n, x, y, img }: Scene): Omit<Act, 'start'> {
  const P = grains(img).map((g) => { const u = g.u - .48, v = g.v - .48; return { ...g, u, v, at: (g.v * .22 + rnd(0, .12)), turn: rnd(1.6, 4.4), rise: rnd(.5, 1.7), far: rnd(.4, 1.5), r: rnd(.016, .03), life: rnd(.5, .72) } })
  const T = many(16, () => ({ a: rnd(0, TAU), d: rnd(.3, 1.35), rise: rnd(.2, 1.3), at: rnd(.1, .62), r: rnd(.06, .17), color: one(['#ffffff', '#cfe0ff', '#ffe6a8', '#e7c9ff']) }))
  return { last: 1500, draw: (c, t) => {
    glow(c, '#8fa8ff', x, y, n * (.6 + out(t) * .9), .7 * (1 - t) * clamp(t * 8))
    // Ce qui n'a pas encore été soufflé reste la vraie pièce.
    const cut = t / .22; if (img && cut < 1) { c.save(); c.globalAlpha = 1; c.beginPath(); c.rect(x - n / 2, y + (cut - .5) * n, n, n * (1 - cut)); c.clip(); c.drawImage(img, x - n / 2, y - n / 2, n, n); c.restore() }
    for (const p of P) {
      const q = (t - p.at) / p.life; if (q >= 1 || p.v + .48 > cut) continue
      const k = Math.max(0, q), e = k * k * (3 - 2 * k), a = Math.atan2(p.v, p.u) + p.turn * e, d = Math.hypot(p.u, p.v) + p.far * e * .8
      const X = x + Math.cos(a) * d * n, Y = y + (Math.sin(a) * d * .75 - p.rise * e) * n
      c.globalAlpha = 1 - e; c.fillStyle = k > .45 ? '#f4f1ff' : p.color; const r = (k ? p.r * (1 - e * .5) : .022) * n; c.fillRect(X - r, Y - r, r * 2, r * 2)
    }
    for (const s of T) { const q = (t - s.at) / .34; if (q > 0 && q < 1) { const k = Math.sin(q * Math.PI), a = s.a + q, X = x + Math.cos(a) * s.d * n, Y = y + (Math.sin(a) * s.d * .8 - s.rise * t) * n; glow(c, '#a9b8ff', X, Y, s.r * n * 2 * k, .8); star(c, X, Y, s.r * n * k, q, s.color, 1) } }
  } }
}
function bolt({ n, x, y, h, img }: Scene): Omit<Act, 'start'> {
  const A = { x: (h.from.x + .5) * n, y: (h.from.y + .5) * n }, L = Math.hypot(x - A.x, y - A.y)
  const path = (a: { x: number; y: number }, b: { x: number; y: number }, jag: number) => { let l = [a, b]; for (let k = jag; k > n * .03; k /= 2) l = l.flatMap((p, i) => { const q = l[i + 1]; return q ? [p, { x: (p.x + q.x) / 2 + rnd(-k, k), y: (p.y + q.y) / 2 + rnd(-k, k) }] : [p] }); return l }
  // Quatre éclairs différents, l'un après l'autre : il vibre au lieu de rester figé.
  const Z = many(4, () => { const m = path(A, { x, y }, Math.min(n * .5, L * .16)), p = m[(m.length * rnd(.3, .7)) | 0], a = rnd(0, TAU); return [m, path(p, { x: p.x + Math.cos(a) * n * .9, y: p.y + Math.sin(a) * n * .9 }, n * .14)] })
  const C = many(7, (i) => path({ x, y }, { x: x + Math.cos((i * TAU) / 7 + rnd(-.3, .3)) * n * rnd(.6, 1.25), y: y + Math.sin((i * TAU) / 7 + rnd(-.3, .3)) * n * rnd(.6, 1.25) }, n * .12))
  const P = many(40, () => ({ a: rnd(0, TAU), v: rnd(.6, 2.2) * n, r: rnd(.014, .032) * n, life: rnd(.35, .9) }))
  const trace = (c: Ctx, l: { x: number; y: number }[], w: number, a: number) => { c.lineJoin = c.lineCap = 'round'; for (const [k, col, o] of [[5, '#3d6bff', .28], [2.3, '#7fb0ff', .7], [1, '#ffffff', 1]] as const) { c.globalAlpha = a * o; c.strokeStyle = col; c.lineWidth = w * k; c.beginPath(); for (const p of l) c.lineTo(p.x, p.y); c.stroke() } }
  return { last: 1100, draw: (c, t) => {
    if (img && t < .4) { c.save(); c.globalAlpha = 1 - t / .4; c.filter = `brightness(${t < .1 ? 3 : .25})`; c.drawImage(img, x - n / 2, y - n / 2, n, n); c.restore() }
    if (t < .07) { c.globalAlpha = .32 * (1 - t / .07); c.fillStyle = '#cfe0ff'; c.fillRect(0, 0, n * 8, n * 8) }
    glow(c, '#7fb0ff', x, y, n * (.7 + out(t) * .8), 1 - t * 1.8)
    if (t < .34) { const z = Z[Math.min(3, (t / .085) | 0)], a = t > .25 ? (.34 - t) / .09 : 1; trace(c, z[0], n * .035, a); trace(c, z[1], n * .016, a * .8) }
    for (const l of C) { const m = l.slice(0, Math.max(2, Math.ceil(l.length * clamp(t * 7)))); trace(c, m, n * .013, clamp(1 - (t - .12) * 2.4)) }
    for (const p of P) { const q = t / p.life; if (q < 1) { const d = p.v * out(q), a = x + Math.cos(p.a) * d, b = y + Math.sin(p.a) * d + n * .6 * q * q; glow(c, '#5b8cff', a, b, p.r * 4, (1 - q) * .8); c.globalAlpha = 1 - q; c.fillStyle = '#f0f6ff'; c.beginPath(); c.arc(a, b, p.r, 0, TAU); c.fill() } }
  } }
}
const HUES: Record<string, [string, string, string]> = { etincelles: ['#ffd24a', '#ff9a1f', '#fff6d0'], onde: ['#4ff0e2', '#17b3a8', '#eafffb'], bris: ['#dfe7ec', '#9fb4c2', '#ffffff'], flammes: ['#ffb02e', '#ff6a1a', '#fff0a0'], poussiere: ['#a9b8ff', '#c9a6ff', '#ffffff'], foudre: ['#7fb0ff', '#3d6bff', '#f0f6ff'] }
/** Le final d'un mat : une vague autour du roi tombé, puis des gerbes sur tout l'échiquier. */
function finale({ n }: Scene, k: { x: number; y: number }, effect: string): Omit<Act, 'start'> {
  const x = (k.x + .5) * n, y = (k.y + .5) * n, [a, b, w] = HUES[effect]
  const J = many(5, (i) => ({ x: i ? rnd(.8, 7.2) * n : x, y: i ? rnd(1, 4.5) * n : y, at: i ? .16 + i * .11 : 0, P: many(30, (j) => ({ q: (j * TAU) / 30 + rnd(-.1, .1), v: rnd(.7, 1.9) * n * (i ? 1 : 1.3), r: rnd(.02, .045) * n, c: j % 3 ? (j % 3 === 1 ? a : b) : w })) }))
  return { last: 2600, draw: (c, t) => {
    tiles(c, n, x, y, out(clamp(t * 1.7)) * 11, a, .7 * (1 - clamp(t * 1.7))); ring(c, x, y, n * 5 * out(clamp(t * 1.8)), n * .12 * (1 - clamp(t * 1.8)), b, 1 - t * 1.8)
    for (const s of J) {
      const q = (t - s.at) / .44; if (q <= 0 || q >= 1) continue
      glow(c, w, s.x, s.y, n * .9 * out(clamp(q * 3)), 1 - q * 3.5)
      for (const p of s.P) { const d = p.v * out(q), X = s.x + Math.cos(p.q) * d, Y = s.y + Math.sin(p.q) * d + n * .7 * q * q, f = (1 - q) * (q > .6 ? .6 + .4 * Math.sin(q * 60 + p.q * 9) : 1); glow(c, p.c, X, Y, p.r * 3.4, f); c.globalAlpha = f; c.fillStyle = w; c.beginPath(); c.arc(X, Y, p.r * (1 - q * .5), 0, TAU); c.fill() }
    }
  } }
}
const MAKE: Record<string, (s: Scene) => Omit<Act, 'start'>> = { etincelles: sparks, onde: wave, bris: shatter, flammes: flames, poussiere: dust, foudre: bolt }

/** Jusqu'à quand le final d'un mat joue : la fenêtre de fin de partie attend ce moment. */
export const show = { until: 0 }

export function Fx({ effect, hit, wait }: { effect: string; hit?: Hit; wait: number }) {
  const el = useRef<HTMLCanvasElement>(null), acts = useRef<Act[]>([]), raf = useRef(0), first = useRef(true)
  useEffect(() => {
    // À l'ouverture d'une position déjà jouée, rien n'éclate.
    if (first.current) { first.current = false; return }
    const e = el.current, c = e?.getContext('2d')
    if (!hit || !e || !c || !MAKE[effect] || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    if (hit.king) show.until = performance.now() + wait + (hit.img ? 2500 : 2200)
    let on = true
    const go = (img?: HTMLImageElement) => {
      if (!on) return
      const box = e.clientWidth, px = Math.min(2, devicePixelRatio || 1), size = Math.round(box * px); if (!size) return
      if (e.width !== size) e.width = e.height = size
      const n = size / 8, scene = { n, x: (hit.x + .5) * n, y: (hit.y + .5) * n, h: hit, img }, now = performance.now()
      if (hit.img) acts.current.push({ start: now + wait, ...MAKE[effect](scene) })
      if (hit.king) acts.current.push({ start: now + wait + (hit.img ? 420 : 180), ...finale(scene, hit.king, effect) })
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
