// Le contrôle anti-triche : la base envoie une partie finie, Stockfish la rejoue, la réponse retourne à la base.
// Aucun nom ni compte ne passe ici, seulement les coups. Rien n'est gardé.
import { spawn } from 'node:child_process'
import { createHash, timingSafeEqual } from 'node:crypto'
import { copyFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Chess } from 'chess.js'

export const config = { maxDuration: 60 }
/** Empreinte du mot de passe que seule la base connaît : elle ne permet pas de le retrouver. */
const EMPREINTE = '067debbeb1d949feb988f1d4358cf4561e8d18fba03eae748f019b2fc42597b0'
const ENGINE = 'stockfish-19-lite-single'
/** Réflexion par position, et premier demi-coup regardé : avant, c'est de l'ouverture apprise. */
const NODES = 25_000, FROM = 12

export type Side = { n: number; loss: number; hard: number; same: number }
type Eval = { best: string; win: number; gap: number }
/** Chances de gagner, de 0 à 1, pour le joueur au trait. */
const chance = (kind: string, v: number) => (kind === 'mate' ? (v > 0 ? 1 : 0) : 1 / (1 + Math.exp(-0.00368208 * v)))

/** Le moteur est recopié dans un dossier à lui : il se charge comme un ancien module, ce que le projet n'est pas. */
function engine(from: string) {
  const dir = join(tmpdir(), 'arbitre')
  if (!existsSync(join(dir, 'package.json'))) { mkdirSync(dir, { recursive: true }); for (const x of ['.js', '.wasm']) copyFileSync(join(from, ENGINE + x), join(dir, ENGINE + x)); writeFileSync(join(dir, 'package.json'), '{"type":"commonjs"}') }
  return spawn(process.execPath, [join(dir, ENGINE + '.js')], { stdio: ['pipe', 'pipe', 'ignore'] })
}

/** Ce que chaque camp a perdu par coup, et combien de fois il a trouvé le premier choix quand il y avait un vrai choix. */
export async function analyse(sans: string[], from = join(process.cwd(), 'public/engine'), until = Date.now() + 50_000) {
  const c = new Chess(), spots: { fen: string; move: string; n: number }[] = []
  for (const s of sans.slice(0, 160)) { const fen = c.fen(), n = c.moves().length, m = c.move(s); spots.push({ fen, move: m.lan, n }) }
  const list = spots.slice(FROM - 1), p = engine(from), evals: Eval[] = []
  try {
    let text = '', lines: { kind: string; v: number; move: string }[] = [], give: ((e: Eval) => void) | undefined
    p.stdin.on('error', () => {})
    p.stdout.on('data', (d) => {
      text += d
      for (let i; (i = text.indexOf('\n')) >= 0; text = text.slice(i + 1)) {
        const l = text.slice(0, i), m = /multipv (\d) score (cp|mate) (-?\d+).* pv (\S+)/.exec(l)
        if (m) lines[+m[1] - 1] = { kind: m[2], v: +m[3], move: m[4] }
        else if (l.startsWith('bestmove')) { const [a, b] = lines, win = a ? chance(a.kind, a.v) : 0.5; give?.({ best: l.split(' ')[1].trim(), win, gap: b ? win - chance(b.kind, b.v) : 1 }); lines = [] }
      }
    })
    const dead = new Promise<never>((_, no) => { p.on('error', no); p.on('exit', () => no(new Error('moteur arrêté'))) })
    dead.catch(() => {})
    p.stdin.write('uci\nsetoption name Hash value 16\nsetoption name MultiPV value 2\n')
    for (const x of list) {
      if (Date.now() > until) break
      evals.push(await Promise.race([dead, new Promise<Eval>((ok) => { give = ok; p.stdin.write(`position fen ${x.fen}\ngo nodes ${NODES}\n`) })]))
    }
  } finally { p.kill() }
  const out = { w: { n: 0, loss: 0, hard: 0, same: 0 } as Side, b: { n: 0, loss: 0, hard: 0, same: 0 } as Side }
  for (let i = 1; i < evals.length - 1; i++) {
    const x = list[i], e = evals[i], side = out[x.fen.split(' ')[1] as 'w' | 'b'], same = e.best === x.move
    // Partie déjà jouée, ou coup presque obligé : cela ne dit rien du joueur.
    if (e.win < 0.1 || e.win > 0.9 || x.n < 4) continue
    side.n++
    side.loss += same ? 0 : Math.max(0, e.win - (1 - evals[i + 1].win))
    if (e.gap < 0.1) { side.hard++; side.same += +same }
  }
  for (const k of ['w', 'b'] as const) out[k].loss = Math.round(out[k].loss * 1e4) / 1e4
  return out
}

export default async function handler(req: { method?: string; headers: Record<string, string | string[] | undefined>; body?: { moves?: unknown } }, res: { status: (n: number) => { json: (x: unknown) => void } }) {
  const hash = createHash('sha256').update(String(req.headers['x-arbitre'] ?? '')).digest(), good = Buffer.from(EMPREINTE, 'hex')
  if (req.method !== 'POST' || good.length !== hash.length || !timingSafeEqual(hash, good)) return res.status(403).json({ error: 'non' })
  const moves = req.body?.moves
  if (!Array.isArray(moves) || moves.length > 600 || !moves.every((x) => typeof x === 'string' && x.length < 10)) return res.status(400).json({ error: 'coups' })
  try { res.status(200).json(await analyse(moves)) } catch (e) { console.error(e); res.status(500).json({ error: 'moteur' }) }
}
