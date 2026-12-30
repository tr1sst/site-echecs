import { Chess, type Move } from 'chess.js'
import { describe, exchange, intent, loose, material, pass, VALUE } from './facts'
import { negate, win, type Line, type Score } from './levels'
import { french } from './rules'

export const CATS = {
  brilliant: { name: 'Brillant', icon: '!!', color: '#7f66a3' },
  great: { name: 'Très bon', icon: '!', color: '#2583a6' },
  best: { name: 'Meilleur', icon: '★', color: '#0b1354' },
  excellent: { name: 'Excellent', icon: '✦', color: '#1c8a71' },
  good: { name: 'Bon', icon: '✓', color: '#3a5fcd' },
  book: { name: 'Théorique', icon: '≡', color: '#8a6a4f' },
  inaccuracy: { name: 'Imprécision', icon: '?!', color: '#c08b0c' },
  missed: { name: 'Occasion manquée', icon: '×', color: '#b02963' },
  mistake: { name: 'Erreur', icon: '?', color: '#d9661c' },
  blunder: { name: 'Gaffe', icon: '??', color: '#cf4437' },
}
export type Cat = keyof typeof CATS
export const isError = (c: Cat) => ['inaccuracy', 'missed', 'mistake', 'blunder'].includes(c)

/** `before`, `after` : chances de gain du joueur avec le meilleur coup, et avec le coup joué. */
export type Verdict = { cat: Cat; loss: number; before: number; after: number; score: Score }

/** Lignes de Stockfish d'une position finie, au même format que les autres. */
export const ended = (g: Chess): Line[] => [{ move: '', pv: [], depth: 0, score: g.isCheckmate() ? { mate: -1 } : { cp: 0 } }]

/** Un sacrifice : l'adversaire peut gagner nettement une pièce qui n'était pas déjà perdue. */
function sacrifice(m: Move) {
  const taken = m.captured ? VALUE[m.captured] : 0
  const free = pass(m.before)
  if (!free) return false
  const old = new Set(loose(free).map((p) => p.square))
  return loose(new Chess(m.after)).some((p) => p.gain - taken >= 2 && (p.square === m.to ? !old.has(m.from) : !old.has(p.square)))
}

export function judge(m: Move, pre: Line[], post: Line[], prev: { move: Move; verdict: Verdict } | undefined, book: boolean): Verdict {
  const isBest = m.lan === pre[0].move
  const score = isBest ? pre[0].score : negate(post[0].score)
  const before = win(pre[0].score), after = Math.min(before, win(score)), loss = before - after
  const v = (cat: Cat): Verdict => ({ cat, loss, before, after, score })
  if (loss <= 0.02 && after >= 0.5 && (!pre[1] || win(pre[1].score) < 0.95) && sacrifice(m)) return v('brilliant')
  if (book && loss < 0.1 && !m.san.endsWith('#')) return v('book')
  const retake = prev?.move.captured && m.captured && prev.move.to === m.to
  if (isBest && pre[1] && !retake && before >= 0.4 && before - win(pre[1].score) >= 0.15) return v('great')
  // L'adversaire venait de se tromper, et ce coup lui rend simplement l'avantage offert.
  if (prev && prev.verdict.loss >= 0.1 && loss >= 0.1 && after >= 1 - prev.verdict.before - 0.05) return v('missed')
  return v(loss < 0.0005 ? 'best' : loss <= 0.02 ? 'excellent' : loss <= 0.05 ? 'good' : loss <= 0.1 ? 'inaccuracy' : loss <= 0.2 ? 'mistake' : 'blunder')
}

/** Précision de 0 à 100 : moyenne des coups, selon la courbe publiée par Lichess. */
export function accuracy(v: Verdict[]) {
  if (!v.length) return 0
  const one = (x: Verdict) => Math.max(0, Math.min(100, 103.1668 * Math.exp(-4.354 * x.loss) - 3.1669))
  return Math.round(v.reduce((a, x) => a + one(x), 0) / v.length)
}

const SAY: Record<Cat, string[]> = {
  brilliant: ['Quel sacrifice ! Tu donnes une pièce, et ça marche.', 'Brillant. Peu de joueurs osent ce sacrifice.'],
  great: ['Bien vu : c’était le seul bon coup.', 'Tous les autres coups étaient nettement moins bons. Bravo !', 'Le coup qu’il fallait trouver, et tu l’as trouvé.'],
  best: ['Parfait. Stockfish aurait joué pareil.', 'Le meilleur coup, tout simplement.', 'Rien à redire. Continue !', 'Exactement ça.', 'Tu lis bien la position.'],
  excellent: ['Presque parfait.', 'Très solide.', 'Excellent choix.', 'Tu gardes la main.'],
  good: ['Bon coup. Il y avait un tout petit peu mieux.', 'Ça tient bien la route.', 'Un coup sain.'],
  book: ['Un coup d’ouverture connu.', 'Tu suis les grands classiques.', 'Début de partie dans les règles de l’art.'],
  inaccuracy: ['Pas grave, mais il y avait mieux.', 'Un peu imprécis. Viens voir pourquoi.', 'Presque ! Un autre coup était plus fort.'],
  missed: ['L’adversaire s’était trompé. Regarde ce que tu pouvais faire !', 'Il y avait une occasion à saisir ici.'],
  mistake: ['Celui-ci coûte un peu. On regarde ensemble ?', 'Ce coup aide l’adversaire. Il y a une leçon à prendre.'],
  blunder: ['Aïe. Ça arrive à tout le monde : regarde, c’est instructif.', 'Ce coup coûte cher, mais il va t’apprendre quelque chose.'],
}
export function say(cat: Cat, m: Move, n: number) {
  if (m.san.endsWith('#')) return 'Échec et mat ! Superbe conclusion.'
  if (!isError(cat) && (m.isKingsideCastle() || m.isQueensideCastle())) return 'Ton roi est à l’abri. Bon réflexe.'
  return SAY[cat][(n >> 1) % SAY[cat].length]
}

export type Cause = 'mate' | 'missedMate' | 'fork' | 'pin' | 'unsafe' | 'hanging' | 'tactic' | 'missedTake' | 'missedTactic' | 'unclear'
export const LESSON: Record<Cause, string> = {
  mate: 'Avant de jouer, regarde tous les échecs que l’adversaire peut te donner.',
  missedMate: 'Quand le roi adverse est exposé, commence par examiner tous tes échecs.',
  fork: 'Méfie-toi des coups qui attaquent deux pièces à la fois.',
  pin: 'Évite d’aligner deux pièces importantes face à un fou, une tour ou une dame.',
  unsafe: 'Avant de poser une pièce, vérifie qui peut la prendre sur sa case d’arrivée.',
  hanging: 'Avant de jouer, vérifie que ton coup ne laisse aucune pièce sans défense suffisante.',
  tactic: 'Imagine la réponse la plus gênante de l’adversaire avant de lâcher ta pièce.',
  missedTake: 'À chaque tour, regarde d’abord ce que tu peux prendre.',
  missedTactic: 'À chaque tour, examine dans l’ordre tes échecs, tes prises et tes menaces.',
  unclear: 'Quand rien n’est urgent, améliore ta pièce la moins active.',
}

/** Une suite jouable : `texts[0]` présente la position de départ, puis un texte par coup. */
export type Track = { fen: string; moves: Move[]; texts: string[] }
export type Explanation = { cause: Cause; punish: Track; best: Track }

/** Garde la suite jusqu'au dernier coup marquant, sans s'arrêter au milieu d'un échange. */
function follow(fen: string, pv: string[]): Move[] {
  const g = new Chess(fen)
  const all: Move[] = []
  for (const u of pv) { try { all.push(g.move(u)) } catch { break } }
  let n = 0
  all.forEach((m, i) => { if (i < 8 ? m.captured || m.promotion || /[+#]/.test(m.san) : n === i && m.captured) n = i + 1 })
  return all.slice(0, Math.max(n, 3))
}
const pct = (x: number) => `${Math.round(x * 100)}\u00a0%`

export function explain(m: Move, pre: Line[], post: Line[], v: Verdict): Explanation {
  const me = m.color, top = pre[0].score
  const punish = follow(m.after, post[0].pv), best = follow(m.before, pre[0].pv)
  const bad = material([m, ...punish], me), good = material(best, me)
  const reply = punish[0] && describe(punish[0], me, m)
  const mated = 'mate' in v.score && v.score.mate < 0 ? -v.score.mate : 0
  const missedMate = 'mate' in top && top.mate > 0 ? top.mate : 0
  const costs = good.net - bad.net >= 1

  let cause: Cause = 'unclear'
  if (mated) cause = 'mate'
  else if (missedMate) cause = 'missedMate'
  else if (costs && bad.net <= -1) {
    const lost = punish[0]?.captured
    cause = reply?.tag === 'fork' ? 'fork' : reply?.tag === 'pin' ? 'pin' : lost ? (punish[0].to === m.to ? 'unsafe' : exchange(new Chess(m.after), punish[0].to) > 0 ? 'hanging' : 'tactic') : 'tactic'
  } else if (costs) cause = best[0]?.captured ? 'missedTake' : 'missedTactic'

  const trade = (x: typeof bad) => x.net < 0 ? `tu perds ${x.lost || 'du matériel'}${x.won ? ` contre ${x.won}` : ''}` : `tu gagnes ${x.won || 'du matériel'}${x.lost ? ` contre ${x.lost}` : ''}`
  const chances = `Tes chances de gain passent de ${pct(v.before)} à ${pct(v.after)}.`
  const why =
    cause === 'mate' ? `Mais l’adversaire a maintenant un mat forcé${mated > 1 ? ` en ${mated} coups : quoi que tu répondes, il finit par mater` : ' au prochain coup'}.`
    : cause === 'missedMate' ? `Mais tu avais un mat forcé${missedMate > 1 ? ` en ${missedMate} coups` : ' tout de suite'}, et ce coup le laisse passer.`
    : cause === 'missedTake' || cause === 'missedTactic' ? `Au total, tu ne perds pas de matériel, mais tu passes à côté de mieux : avec le meilleur coup, ${trade(good)}.`
    : cause === 'unclear' && bad.net <= -1 ? `Tu étais déjà en difficulté : au bout de la suite, ${trade(bad)}, et même le meilleur coup coûte du matériel. Il limite seulement les dégâts.`
    : cause === 'unclear' ? 'Au total, la suite calculée ne te fait pas perdre de matériel. Stockfish juge ta position moins bonne, mais je ne vois pas de raison simple à te donner.'
    : `Mais au bout de la suite, ${trade(bad)}.`
  const idea = intent(m) ?? (cause === 'unclear' ? '' : 'Je ne devine pas l’idée de ton coup.')
  const punishTexts = [`${idea} ${why} ${chances}`.trim(), ...punish.map((x, i) => describe(x, me, punish[i - 1] ?? m).text)]
  if (bad.net <= -1 && !mated && punish.length) punishTexts[punish.length] += ` Bilan : ${trade(bad)}.`

  const result = missedMate ? `C’est un mat forcé${missedMate > 1 ? ` en ${missedMate} coups` : ''}.`
    : good.net >= 1 ? `Au bout de la suite, ${trade(good)}.`
    : mated ? 'Il évite le mat forcé.'
    : good.net <= -1 ? `Au bout de la suite, ${trade(good)}, mais tu gardais ${pct(v.before)} de chances de gain.`
    : costs ? 'Il évite de perdre autant de matériel.'
    : `Tu gardais ${pct(v.before)} de chances de gain.`
  const bestTexts = [`Le meilleur coup était ${best[0] ? french(best[0].san) : 'introuvable'}. ${result}`, ...best.map((x, i) => describe(x, me, best[i - 1]).text)]
  return { cause, punish: { fen: m.after, moves: punish, texts: punishTexts }, best: { fen: m.before, moves: best, texts: bestTexts } }
}
