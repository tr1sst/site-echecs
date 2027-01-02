import { Chess } from 'chess.js'
import { BODY, TICK, WORD } from './marque'
import { replay } from './rules'
import { pieceSrc, shades, type Settings } from './settings'

const FONT = "'Red Hat Display Variable', sans-serif", W = 1080, H = 1350, B = 920, X = 80, Y = 262
const picture = (src: string) => new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(Error()); i.src = src })
function logo(c: CanvasRenderingContext2D, x: number, y: number, k: number) {
  c.save(); c.translate(x, y); c.scale(k, k)
  c.fillStyle = '#22c1b7'; c.fill(new Path2D(WORD[0])); c.fillStyle = '#fff'; c.fill(new Path2D(WORD[1]))
  c.translate(-22, 4); c.scale(2.3, 2.3)
  const pawn = new Path2D(BODY); pawn.moveTo(58, 9); pawn.arc(50, 9, 8, 0, 7); pawn.roundRect(29, 75, 42, 8, 4); pawn.roundRect(17, 87, 66, 12, 6)
  for (const [from, color] of [[0, '#fff'], [50, '#22c1b7']] as const) { c.save(); c.beginPath(); c.rect(from, 0, 50, 100); c.clip(); c.fillStyle = color; c.fill(pawn); c.restore() }
  c.strokeStyle = '#0c2b2f'; c.lineWidth = 6.5; c.lineCap = c.lineJoin = 'round'; c.stroke(new Path2D(TICK))
  c.restore()
}
/** Écrit un texte sur une ligne, en le réduisant s'il est trop long. */
function write(c: CanvasRenderingContext2D, text: string, y: number, size: number, weight: number, color: string) {
  do { c.font = `${weight} ${size}px ${FONT}`; size -= 2 } while (c.measureText(text).width > B && size > 24)
  c.fillStyle = color; c.fillText(text, X, y)
}
/** Dessine l'image à partager, entièrement sur l'appareil : la position, le dernier coup et le logo. */
export async function drawShot(x: { title: string; text: string; sans: string[] }, flipped: boolean, s: Settings): Promise<Blob> {
  await Promise.all([document.fonts.load(`800 84px ${FONT}`), document.fonts.load(`600 38px ${FONT}`)]).catch(() => {})
  const g: Chess = replay(x.sans), last = g.history({ verbose: true }).at(-1), men = g.board().flat().filter((p) => !!p)
  const art = new Map(await Promise.all([...new Set(men.map((p) => p.color + p.type.toUpperCase()))].map(async (k) => [k, await picture(pieceSrc(s.pieces, k))] as const)))
  const el = document.createElement('canvas'), c = el.getContext('2d')!, n = B / 8, tint = shades(s), wood = tint.url ? await picture(tint.url) : undefined
  el.width = W; el.height = H
  c.fillStyle = '#0c2b2f'; c.fillRect(0, 0, W, H)
  write(c, x.title, 142, 84, 800, '#fff'); write(c, x.text, 206, 38, 600, '#a9c6c8')
  c.save(); c.beginPath(); c.roundRect(X, Y, B, B, 14); c.clip()
  const at = (sq: string) => { const f = sq.charCodeAt(0) - 97, r = 8 - +sq[1]; return [X + (flipped ? 7 - f : f) * n, Y + (flipped ? 7 - r : r) * n] }
  if (wood) c.drawImage(wood, X, Y, B, B)
  else for (let i = 0; i < 64; i++) { c.fillStyle = (i + (i >> 3)) % 2 ? tint.dark : tint.light; c.fillRect(X + (i % 8) * n, Y + (i >> 3) * n, n + 1, n + 1) }
  if (last) for (const q of [last.from, last.to]) { const [a, b] = at(q); c.fillStyle = '#f2c53d80'; c.fillRect(a, b, n, n) }
  if (g.isCheckmate()) { const k = men.find((p) => p.type === 'k' && p.color === g.turn())!, [a, b] = at(k.square); c.fillStyle = '#e2473fb0'; c.fillRect(a, b, n, n) }
  for (const p of men) { const [a, b] = at(p.square); c.drawImage(art.get(p.color + p.type.toUpperCase())!, a, b, n, n) }
  c.restore()
  logo(c, X - 6, 1222, .4)
  c.font = `600 32px ${FONT}`; c.fillStyle = '#a9c6c8'; c.textAlign = 'right'; c.fillText('Joue et progresse aux échecs', X + B, 1284)
  return new Promise((ok, no) => el.toBlob((b) => (b ? ok(b) : no(Error())), 'image/png'))
}
