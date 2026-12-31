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

/** `fuzz` : tendance à se tromper. Sous le niveau minimal de Stockfish (1320), on choisit parfois un coup moins bon. */
export type Level = { go: string; fuzz?: number; slip?: number; elo?: number; /** De 0 à 1 : à quel point il joue sans réfléchir, sous 300 Elo. */ numb?: number }
/** LOW : le plus bas contre l'ordinateur. MIN : le plus bas pour ton double. */
export const LOW = 100, MIN = 300, MAX = 3000
/** Repères mesurés en faisant jouer les réglages entre eux, à partir du 1320 officiel de Stockfish. */
/** Elo, imprécision du calcul, part de coups joués sans vérifier. */
const FUZZ: [number, number, number][] = [[300, 2, 0.97], [380, 1, 0.76], [520, 0.35, 0.63], [740, 0.15, 0.28], [1100, 0.05, 0.03], [1320, 0.04, 0.03]]
/** Le réglage de l'ordinateur pour un Elo donné. Approximatif, surtout tout en bas et tout en haut. */
export function level(elo: number): Level {
  if (elo >= MAX) return { go: 'movetime 1500' }
  if (elo >= 1320) return { go: `movetime ${elo < 2000 ? 400 : 700}`, elo }
  if (elo < MIN) return { ...level(MIN), slip: 1, numb: (MIN - elo) / (MIN - LOW) }
  const i = Math.max(1, FUZZ.findIndex(([e]) => e >= elo))
  const [[e0, f0, s0], [e1, f1, s1]] = [FUZZ[i - 1], FUZZ[i]], t = Math.max(0, Math.min(1, (elo - e0) / (e1 - e0)))
  return { go: `depth ${elo < 450 ? 3 : elo < 650 ? 4 : 5}`, fuzz: f0 * (f1 / f0) ** t, slip: s0 + (s1 - s0) * t }
}
/** Les anciennes parties enregistraient un numéro de niveau de 0 à 6. */
export const eloOf = (n: number) => (n < 10 ? [500, 800, 1000, 1600, 2000, 2500, MAX][n] : n)
/** La pièce qui représente l'adversaire. */
export const rank = (elo: number) => 'PNBRQK'[elo < 700 ? 0 : elo < 1100 ? 1 : elo < 1500 ? 2 : elo < 2000 ? 3 : elo < 2500 ? 4 : 5]
export const options = (l: Level) => [
  `setoption name MultiPV value ${l.fuzz ? 250 : 1}`,
  `setoption name UCI_LimitStrength value ${!!l.elo}`,
  ...(l.elo ? [`setoption name UCI_Elo value ${l.elo}`] : []),
]
/** Attrait d'un coup. Le second terme aide à conclure une partie déjà gagnée, où les chances de gain ne bougent plus. */
const appeal = (s: Score) => win(s) + ('mate' in s ? Math.sign(s.mate) * (0.3 + 0.2 / Math.abs(s.mate)) : 0.3 * Math.tanh(s.cp / 1500))
/** `feel` : l'attrait naturel de chaque coup. Il rend les erreurs des petits niveaux crédibles. */
export function choose(l: Level, best: string, lines: Line[], random = Math.random, feel?: Map<string, number>) {
  if (!l.fuzz || !lines.length) return best
  const top = Math.max(...lines.map((x) => appeal(x.score)))
  const weights = lines.map((x) => Math.exp((appeal(x.score) - top) / l.fuzz! + (feel?.get(x.move) ?? 0)))
  let r = random() * weights.reduce((a, b) => a + b)
  return lines[weights.findIndex((w) => (r -= w) < 0)]?.move ?? best
}
