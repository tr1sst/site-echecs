import type { Mood } from './Coach'
import { lips } from './voice'

/** Ce qui anime un portrait. Toutes les positions sont dans un dessin de 400 sur 400. */
export type Look = {
  /** Yeux : gauche, droite, hauteur, demi-largeur, demi-hauteur ; peau des paupières ; haut du cou, autour duquel la tête tourne ; hauteur des sourcils. */
  eyes: [number, number, number, number, number]; skin: [string, string]; neck: number; brow: number
  /** Bouche : centre, demi-largeur, ouverture la plus grande, sourire, inclinaison ; couleur des lèvres. Le hibou a un bec. */
  mouth?: [number, number, number, number, number, number]; lip?: string
  /** Manche et bord de manche ; pour le hibou, l'aile. */
  arm: [string, string]
  /** Caractère : inclinaison (degrés), rotation de la tête, secondes entre deux gestes, souplesse (1 posé, 2 vif). */
  move: [number, number, number, number]
}
export const LOOKS: Record<string, Look> = {
  ines: { eyes: [171, 228, 178, 17, 9], skin: ['#f1bd96', '#eeb48e'], neck: 293, brow: 153, mouth: [199, 244, 26, 24, 3, 0], lip: '#ab4450', arm: ['#345a8c', '#f4f1ea'], move: [2.6, .7, 1.5, 1.5] },
  marcel: { eyes: [170, 229, 180, 17, 8], skin: ['#eeb48d', '#e9ab84'], neck: 291, brow: 157, mouth: [199.5, 256, 18, 19, 1, 0], lip: '#b9545a', arm: ['#6d8a5f', '#f4f1ea'], move: [3.6, .8, 2.2, .8] },
  yuna: { eyes: [170, 230, 182, 18, 9], skin: ['#f6d2b4', '#f3cbaa'], neck: 284, brow: 153, mouth: [203, 238, 25, 22, 4, -9], lip: '#c04a58', arm: ['#1fa28f', '#17806f'], move: [5.6, .95, 1.5, 1.3] },
  octave: { eyes: [155, 245, 179, 33, 33], skin: ['#8f5a3a', '#7d4c30'], neck: 277, brow: 125, arm: ['#8a5a3c', '#6e432b'], move: [6.4, 1, 1.9, 1.7] },
  amara: { eyes: [170, 231, 179, 18, 10], skin: ['#915c3a', '#8a5636'], neck: 296, brow: 155, mouth: [200, 241, 30, 26, 6, 0], lip: '#a34653', arm: ['#7b58bd', '#69489f'], move: [4.4, .95, 1.2, 1.6] },
}

/* Le visage : une image que l'on déforme en douceur, au lieu de la faire pivoter d'un bloc. */
const VERT = '#version 300 es\nin vec2 a;out vec2 p;void main(){p=vec2(a.x*.5+.5,.5-a.y*.5)*400.;gl_Position=vec4(a,0,1);}'
const FRAG = `#version 300 es
precision highp float;in vec2 p;out vec4 o;uniform sampler2D full,bare;uniform vec4 pose;uniform vec4 at;uniform vec3 soft;uniform vec4 eyes;uniform vec3 look;
float bump(vec2 q,vec2 c,vec2 r){vec2 d=(q-c)/r;float k=max(0.,1.-dot(d,d));return k*k*(3.-2.*k);}
void main(){
  float face=bump(p,vec2(200.,at.x+22.),vec2(88.,108.));
  vec2 d=pose.xy*face;
  d.y-=pose.z*((1.+soft.z)*bump(p,vec2(170.,at.y),vec2(34.,20.))+(1.-soft.z)*bump(p,vec2(230.,at.y),vec2(34.,20.)));
  d.y+=pose.w*smoothstep(at.z-12.,at.z+16.,p.y)*(1.-smoothstep(at.w-34.,at.w-4.,p.y))*bump(p,vec2(200.,at.z+18.),vec2(78.,90.));
  d+=look.xy*(bump(p,vec2(eyes.x,at.x),eyes.zw)+bump(p,vec2(eyes.y,at.x),eyes.zw));
  d.y-=look.z*(bump(p,vec2(166.,at.z-2.),vec2(30.,34.))+bump(p,vec2(234.,at.z-2.),vec2(30.,34.)));
  float up=clamp((at.w-p.y)/280.,0.,1.);
  d.x+=soft.x*up*up*(1.-face);
  vec2 uv=(p-d)/400.;
  o=mix(texture(full,uv,-.6),texture(bare,uv,-.6),soft.y);
}`
const bump = (x: number, y: number, cy: number) => { const k = Math.max(0, 1 - ((x - 200) / 88) ** 2 - ((y - cy) / 108) ** 2); return k * k * (3 - 2 * k) }
function warp(canvas: HTMLCanvasElement, full: HTMLImageElement, bare: HTMLImageElement, l: Look) {
  const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false }); if (!gl) return
  const prog = gl.createProgram()!
  for (const [kind, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]] as const) { const s = gl.createShader(kind)!; gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(prog, s) }
  gl.linkProgram(prog); if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return
  gl.useProgram(prog)
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  gl.enableVertexAttribArray(0); gl.bindAttribLocation(prog, 0, 'a'); gl.vertexAttribPointer(gl.getAttribLocation(prog, 'a'), 2, gl.FLOAT, false, 0, 0)
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  [full, bare].forEach((img, i) => {
    gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); gl.generateMipmap(gl.TEXTURE_2D)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  })
  const u = (n: string) => gl.getUniformLocation(prog, n), pose = u('pose'), soft = u('soft'), look = u('look')
  gl.uniform1i(u('full'), 0); gl.uniform1i(u('bare'), 1); gl.uniform4f(u('at'), l.eyes[2], l.brow, l.mouth?.[1] ?? 240, l.neck)
  gl.uniform4f(u('eyes'), l.eyes[0], l.eyes[1], l.eyes[3] * 1.15, l.eyes[4] * (l.mouth ? 1.7 : 1.1))
  return {
    paint(x: number, y: number, brow: number, jaw: number, hair: number, mix: number, arch: number, gx: number, gy: number, smile: number) {
      if (gl.isContextLost()) return
      const px = Math.min(840, Math.round(canvas.clientWidth * Math.min(3, devicePixelRatio)))
      if (px && canvas.width !== px) { canvas.width = canvas.height = px; gl.viewport(0, 0, px, px) }
      gl.uniform4f(pose, x, y, brow, jaw); gl.uniform3f(soft, hair, mix, arch); gl.uniform3f(look, gx, gy, smile); gl.drawArrays(gl.TRIANGLES, 0, 3)
    },
    end() { gl.getExtension('WEBGL_lose_context')?.loseContext() },
  }
}

/* La bouche : une forme par son. Largeur, ouverture, arrondi, dents, coins relevés. */
type Mouth = [number, number, number, number, number]
const MOUTH: Record<string, Mouth> = {
  '.': [.96, 0, 0, .5, 1], m: [.86, 0, 0, .3, .5], a: [.94, .82, .25, .3, .55], e: [1.06, .4, 0, .75, 1], o: [.66, .72, .9, .12, .1], u: [.5, .42, 1, 0, 0], f: [.86, .13, 0, 1, .4], l: [.94, .34, .1, .55, .7],
}
function draw(g: SVGGElement, [x, y, half, deep, smile]: NonNullable<Look['mouth']>, [w, open, round, teeth, lift]: number[]) {
  const a = half * w, h = Math.max(0, deep * open), up = smile * lift, t = 3.3 + round * .8, low = 5.2 + round, arch = h * round * .42, k = .74 - round * .06
  const top = y - arch, lip = `M${x - a} ${y - up}C${x - a * k} ${top - t - 1.4} ${x - a * .3} ${top - t - 2.2} ${x} ${top - t + .6}C${x + a * .3} ${top - t - 2.2} ${x + a * k} ${top - t - 1.4} ${x + a} ${y - up}C${x + a * (k + .1)} ${y + h * .8 + low * .7} ${x + a * .5} ${y + h + low} ${x} ${y + h + low}C${x - a * .5} ${y + h + low} ${x - a * (k + .1)} ${y + h * .8 + low * .7} ${x - a} ${y - up}Z`
  const b = a * (.87 - round * .06), s = up * .85, hole = `M${x - b} ${y - s}C${x - b * .6} ${top + .8} ${x - b * .3} ${top + .9} ${x} ${top + 1.1}C${x + b * .3} ${top + .9} ${x + b * .6} ${top + .8} ${x + b} ${y - s}C${x + b * .84} ${y + h * .8 + .9} ${x + b * .48} ${y + h + 1.5} ${x} ${y + h + 1.5}C${x - b * .48} ${y + h + 1.5} ${x - b * .84} ${y + h * .8 + .9} ${x - b} ${y - s}Z`
  const [outer, inner, rest] = g.children[1].children
  outer.setAttribute('d', lip); inner.setAttribute('d', hole); g.querySelector('clipPath path')!.setAttribute('d', hole)
  const edge = top + 1 + (h + 2) * (.16 + teeth * .72)
  const side = y - s + h * .24 * teeth
  rest.firstElementChild!.setAttribute('d', open < .06 ? '' : `M${x - b} ${top - up - 5}H${x + b}V${side}Q${x} ${2 * edge - side} ${x - b} ${side}Z`)
  const o = rest.lastElementChild!
  o.setAttribute('cx', String(x)); o.setAttribute('cy', String(y + h + 3.5)); o.setAttribute('rx', String(b * .6)); o.setAttribute('ry', String(h * .36 * (1 - teeth * .8)))
}

/** Un ressort amorti : il rejoint sa cible sans à-coup. `z` : 1 pour s'arrêter net, moins pour dépasser un peu. */
type Spring = [number, number]
const go = (s: Spring, to: number, k: number, dt: number, z = 1) => { s[1] += ((to - s[0]) * k - s[1] * 2 * z * Math.sqrt(k)) * dt; s[0] += s[1] * dt }
const ease = (x: number) => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t) }

/** L'entrée de chaque coach : `t` en secondes depuis le début du geste. Bras (décalage, angle), main, tête, saut du corps, clin d'œil, sourcil. */
type Act = { x?: number; y?: number; arm?: number; hand?: number; r?: number; ty?: number; hop?: number; wink?: number; brow?: number; arch?: number; smile?: number }
const hit = (t: number, at: number, w = .16) => Math.exp(-(((t - at) / w) ** 2))
const ACTS: Record<string, [number, (t: number) => Act]> = {
  // L'index levé, deux petits coups secs : « écoute bien ».
  ines: [2.3, (t) => { const k = hit(t, .85, .11) + hit(t, 1.2, .11); return { arm: -2 + k * 9, hand: k * 7, y: k * 7, ty: k * .5, r: -1.2, brow: .5, arch: .9, smile: .4 } }],
  // Un salut lent, puis il incline la tête.
  marcel: [2.8, (t) => { const s = Math.sin((t - .5) * 4.4) * ease((t - .4) / .4) * ease((2.3 - t) / .5); return { arm: -5 + s * 6, hand: Math.sin((t - .62) * 4.4) * 6 * ease((t - .4) / .4), y: 12, ty: ease((t - 1.2) / .5) * ease((2.7 - t) / .6) * 1.1, r: s * .8, smile: .8, brow: .25 } }],
  // Le V de la victoire et un clin d'œil.
  yuna: [2.4, (t) => { const s = Math.sin(t * 10) * hit(t, .75, .4); return { arm: 5 + s * 5, hand: -6 + s * 8, x: 8, r: 4.6 * ease(t / .5), wink: t > 1.02 && t < 1.42 ? 1 : 0, smile: 1, brow: hit(t, 1.2, .3) * .5, arch: -.8 } }],
  // L'aile s'ouvre en grand, la tête bascule comme celle d'un vrai hibou.
  octave: [2.7, (t) => ({ arm: -16 + ease(t / .9) * 14, hand: -10 + ease((t - .2) / .9) * 14 + Math.sin(t * 3) * 2, x: -10 * ease(t / .8), r: 13 * ease((t - .35) / .4) * (1 - ease((t - 1.25) / .35) * 1.900) * ease((2.7 - t) / .4), brow: .7 }) ],
  // Le poing levé, deux fois, avec tout le corps.
  amara: [2.3, (t) => { const k = hit(t, .6, .13) + hit(t, 1.05, .13); return { arm: -3 + k * 4, y: 22 - k * 34, hop: k, ty: -k * .6, smile: 1, brow: .4 + k * .5, r: Math.sin(t * 5) * 1.6 } }],
}
/** L'humeur se lit sur le visage : sourcils, sourire, menton. */
const FEEL: Record<Mood, [number, number, number]> = { calm: [0, .1, 0], happy: [.18, .8, 0], wow: [.75, 1, -.25], worry: [-.35, -.35, .3], think: [.15, 0, 0] }
export type Rig = { feel: (m: Mood) => void; end: () => void }
/** Fait vivre un portrait à chaque image de l'écran : regard, tête, cheveux, sourcils, menton et lèvres. Posé : il parle, il ne fait pas de spectacle. */
export function rig(root: HTMLElement, who: string, first: Mood): Rig {
  const l = LOOKS[who], q = <T extends Element>(s: string) => root.querySelector(s) as unknown as T
  const all = q<HTMLElement>('.bust'), body = q<HTMLElement>('.corps'), head = q<HTMLElement>('.tete'), full = q<HTMLImageElement>('.pleine'), bare = q<HTMLImageElement>('.nue')
  const canvas = q<HTMLCanvasElement>('canvas'), lids = [...root.querySelectorAll<SVGElement>('.lid')], mouth = q<SVGGElement>('.lips'), beak = q<SVGGElement>('.jaw'), hold = [...root.querySelectorAll<SVGGElement>('.hold')], arm = q<SVGGElement>('.arm') as SVGGElement | null, hand = q<SVGGElement>('.hand') as SVGGElement | null
  const tilt = l.move[0] * .34, spin = l.move[1] * .42, every = l.move[2] * 1.7, quick = .7 + l.move[3] * .2, mid = l.eyes[2] + 22
  const s = { r: [0, 0], x: [0, 0], y: [0, 0], b: [0, 0], n: [0, 0], lean: [0, 0], hair: [0, 0], brow: [0, 0], jaw: [0, 0], inn: [1, 0], beat: [0, 0], gx: [0, 0], gy: [0, 0], smile: [0, 0], arch: [0, 0], arm: [0, 0], ax: [0, 0], ay: [0, 0], ar: [0, 0], ah: [0, 0], hop: [0, 0] } as Record<string, Spring>
  const lip: Spring[] = MOUTH['.'].map((v) => [v, 0])
  let waving = arm ? -.35 : 9 // le salut commence un peu après l'arrivée
  let mood = first, to = { r: 0, x: 0, y: 0, brow: 0 }, side = Math.random() < .5 ? -1 : 1, next = .4, blink = .5, shut = -1, twice = false, last = performance.now(), t = Math.random() * 9, mix = 0, was = false, frame = 0, dead = false, loud = false, dart = [0, 0], hold2 = 1
  let glass: ReturnType<typeof warp>
  const near = (a: number, b: number) => a + Math.random() * (b - a)
  void Promise.all([full.decode(), bare === full ? undefined : bare.decode()]).then(() => { if (dead) return; glass = warp(canvas, full, bare, l); if (glass) { root.classList.add('glass') } }).catch(() => {})
  const step = (at: number) => {
    frame = requestAnimationFrame(step)
    const dt = Math.max(0, Math.min(.034, (at - last) / 1000)); last = at; t += dt; next -= dt; blink -= dt; waving += dt
    const [long, play] = ACTS[who], on = waving > 0 && waving < long, a: Act = on ? play(waving) : {}, up = Math.max(0, Math.min(1.080, s.arm[0]))
    hold2 -= dt; if (hold2 < 0) { hold2 = near(.7, 2.4); dart = Math.random() < .55 ? [0, 0] : [near(-1, 1), near(-.4, .3)] }
    const say = lips(who), live = say !== undefined, low = say?.toLowerCase() ?? '.', strong = live && say !== low
    if (live !== was) { was = live; next = live ? 0 : .5 }
    if (next < 0) {
      // Il se tourne d'un côté puis de l'autre, avec des pauses, comme quelqu'un qui s'adresse à toi.
      const f = live ? 1 : .34; side = Math.random() < .72 ? -side : side
      to = { r: side * near(.35, 1) * tilt * f, x: side * near(.4, 1) * spin * f, y: near(-.3, .3) * f, brow: live && Math.random() < .3 ? near(.2, .5) : 0 }
      // Comme tout le monde, il cligne souvent des yeux en tournant la tête.
      if (Math.random() < .3) blink = Math.min(blink, .06)
      if (mood === 'think') to = { r: tilt * .8, x: .8 * spin, y: -.4, brow: .3 }
      next = (live ? every : 2.6) * near(.7, 1.35)
    }
    // Un léger hochement sur les syllabes fortes.
    if (strong && !loud) s.beat[1] += 1.8
    loud = strong
    const k = (live ? 16 : 7) * quick
    const want = live && low !== '.' ? MOUTH[low] ?? MOUTH.l : MOUTH['.']
    for (let i = 0; i < 2; i++) {
      const h = dt / 2
      go(s.r, on ? a.r ?? 0 : to.r, on ? 60 : k, h, .92); go(s.x, on ? 0 : to.x, k * .9, h, .95); go(s.y, (on ? 0 : to.y) + (a.ty ?? 0) + FEEL[mood][2], on ? 90 : k * .9, h)
      // Le regard part le premier, la tête suit, puis les yeux reviennent au centre.
      const idle = on ? 0 : 1
      go(s.gx, idle * Math.max(-1, Math.min(1, (to.x - s.x[0]) * 1.500 + dart[0] * .5 + (mood === 'think' ? .6 : 0))), 420, h); go(s.gy, idle * Math.max(-1, Math.min(1, (to.y - s.y[0]) * .8 + dart[1] * .5 - (mood === 'think' ? .7 : 0))), 420, h)
      go(s.smile, a.smile ?? FEEL[mood][1], 45, h); go(s.arch, a.arch ?? (mood === 'think' ? .8 : 0), 60, h); go(s.hop, a.hop ?? 0, 420, h, .8)
      go(s.arm, on && waving < long - .42 ? 1 : 0, 85, h, .74); go(s.ax, a.x ?? 0, 130, h, .9); go(s.ay, a.y ?? 0, 420, h, .9); go(s.ar, a.arm ?? 0, 420, h, .85); go(s.ah, a.hand ?? 0, 300, h, .6)
      go(s.beat, 0, 60, h, .8); go(s.lean, to.x * .5, 9 * quick, h); go(s.b, live ? .2 : 0, 14, h, .7)
      go(s.brow, (a.brow ?? to.brow) + FEEL[mood][0], 90, h)
      go(s.hair, -s.r[1] * .16 - s.x[1] * .5, 55, h, .34); go(s.inn, 0, 95, h)
      want.forEach((v, j) => go(lip[j], j === 1 && live ? v * (strong ? .92 : .66) : v, j === 1 ? 760 : 520, h))
      go(s.jaw, live ? lip[1][0] * (l.mouth ? 5.5 : 0) : 0, 700, h)
    }
    const air = Math.sin(t * 1.5), nod = s.beat[0] * .7, tx = s.x[0] * 9, ty = s.y[0] * 6 + nod * 1.6
    all.style.transform = `translateY(${(Math.max(0, s.inn[0]) * 7 - s.hop[0] * 2.200).toFixed(2)}%)`
    all.style.opacity = Math.min(1, (1 - s.inn[0]) * 2.2).toFixed(2)
    body.style.transform = `translate(${(s.lean[0] * .55).toFixed(3)}%,${(1.2 - s.b[0] * .5).toFixed(3)}%) rotate(${(s.r[0] * .12 + s.lean[0] * .35).toFixed(3)}deg) scale(1.035,${(1.035 + air * .007 + s.b[0] * .006).toFixed(4)})`
    head.style.transform = `translate(${(s.lean[0] * 1.05 + s.x[0] * .5).toFixed(3)}%,${(1.2 + s.y[0] * .7 + nod * .35 - s.b[0] * .9 - air * .22).toFixed(3)}%) rotate(${s.r[0].toFixed(3)}deg) scale(1.035)`
    // Clignement : la paupière descend vite et remonte plus lentement, parfois deux fois.
    if (blink < 0 && shut < 0) { shut = 0; twice = Math.random() < .18 }
    let shutter = 0
    if (shut >= 0) { shut += dt; shutter = shut < .07 ? ease(shut / .07) : shut < .11 ? 1 : 1 - ease((shut - .11) / .16); if (shut > .27) { shut = -1; blink = twice ? .07 : near(1.8, 5) } }
    lids.forEach((x, i) => { const lid = i && a.wink ? 1 : shutter; x.style.transform = `scaleY(${lid.toFixed(3)})`; x.style.opacity = lid > .03 ? '1' : '0' })
    mix += ((live ? 1 : 0) - mix) * Math.min(1, dt * (live ? 26 : 12)); if (mix < .004) mix = 0
    const gx = glass ? tx : 0, gy = glass ? ty : 0
    hold.forEach((x) => { const y = +x.dataset.y!, m = bump(+x.dataset.x!, y, mid); x.setAttribute('transform', `translate(${(gx * m).toFixed(2)} ${(gy * m).toFixed(2)})`) })
    if (l.mouth) { draw(mouth, l.mouth, lip.map((v) => v[0])); if (!glass) bare.style.opacity = mix.toFixed(3) }
    else beak.style.transform = `translateY(${(-13 + Math.max(0, lip[1][0]) * 17).toFixed(2)}px)`
    mouth.style.opacity = mix.toFixed(3)
    glass?.paint(tx, ty, s.brow[0] * 4.2, l.mouth ? s.jaw[0] : 0, s.hair[0], mix, s.arch[0], s.gx[0] * (l.mouth ? 3.400 : 8), s.gy[0] * (l.mouth ? 1.600 : 5), l.mouth && !live ? s.smile[0] * 3 : s.smile[0])
    // Le bras monte, la main balance, les doigts suivent avec un léger retard.
    if (arm && hand) {
      arm.style.visibility = up > .01 ? 'visible' : 'hidden'
      arm.setAttribute('transform', `translate(${(58 + s.ax[0] + (1 - up) * 50).toFixed(1)} ${(268 + s.ay[0] + (1 - up) * 230).toFixed(1)}) rotate(${(s.ar[0] + (1 - up) * 38).toFixed(2)})`)
      hand.setAttribute('transform', `rotate(${(s.ah[0] - s.arm[1] * 1.500).toFixed(2)})`)
    }
  }
  frame = requestAnimationFrame(step)
  return {
    feel: (m) => { if (m !== mood) { mood = m; if (m === 'wow') s.beat[1] -= 3; if (m === 'worry') s.beat[1] += 2; next = Math.min(next, .3) } },
    end: () => { dead = true; cancelAnimationFrame(frame); glass?.end() },
  }
}
