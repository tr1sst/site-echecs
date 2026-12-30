export type Score = { cp: number } | { mate: number }
export type Line = { move: string; score: Score; pv: string[]; depth: number }

/** Chances de gain (0 à 1) pour le camp dont on lit le score. */
export const win = (s: Score) => ('mate' in s ? (s.mate > 0 ? 1 : 0) : 1 / (1 + Math.exp(-0.00368208 * s.cp)))
export const negate = (s: Score): Score => ('mate' in s ? { mate: -s.mate } : { cp: -s.cp })

export function parseInfo(l: string): { n: number; line: Line } | undefined {
  const m = /\bdepth (\d+).* multipv (\d+) .*score (cp|mate) (-?\d+) (?!lowerbound|upperbound).*? pv (.+)/.exec(l)
  if (!m) return
  const pv = m[5].trim().split(' '), v = +m[4]
  return { n: +m[2], line: { move: pv[0], pv, depth: +m[1], score: m[3] === 'cp' ? { cp: v } : { mate: v } } }
}

/** `fuzz` : tendance à se tromper. Sous le niveau minimal de Stockfish, on choisit parfois un coup moins bon. */
type Level = { name: string; go: string; fuzz?: number; elo?: number }
export const LEVELS: Level[] = [
  { name: 'Débutant', go: 'depth 4', fuzz: 0.2 },
  { name: 'Novice', go: 'depth 5', fuzz: 0.1 },
  { name: 'Amateur', go: 'depth 5', fuzz: 0.05 },
  { name: 'Intermédiaire', go: 'movetime 400', elo: 1600 },
  { name: 'Avancé', go: 'movetime 500', elo: 2000 },
  { name: 'Expert', go: 'movetime 700', elo: 2500 },
  { name: 'Maximum', go: 'movetime 1500' },
]
export const options = (l: Level) => [
  `setoption name MultiPV value ${l.fuzz ? 250 : 1}`,
  `setoption name UCI_LimitStrength value ${!!l.elo}`,
  ...(l.elo ? [`setoption name UCI_Elo value ${l.elo}`] : []),
]
/** Attrait d'un coup. Le second terme aide à conclure une partie déjà gagnée, où les chances de gain ne bougent plus. */
const appeal = (s: Score) => win(s) + ('mate' in s ? Math.sign(s.mate) * (0.3 + 0.2 / Math.abs(s.mate)) : 0.3 * Math.tanh(s.cp / 1500))
export function choose(l: Level, best: string, lines: Line[], random = Math.random) {
  if (!l.fuzz || !lines.length) return best
  const top = Math.max(...lines.map((x) => appeal(x.score)))
  const weights = lines.map((x) => Math.exp((appeal(x.score) - top) / l.fuzz!))
  let r = random() * weights.reduce((a, b) => a + b)
  return lines[weights.findIndex((w) => (r -= w) < 0)]?.move ?? best
}
