import { Chess, type Move } from 'chess.js'
import { between, describe, exchange, fem, harm, intent, label, loose, material, pass, VALUE, worth, type Tag } from './facts'
import { split } from './factors'
import { negate, win, type Line, type Score } from './levels'
import { french } from './rules'

export const CATS = {
  brilliant: { name: 'Brillant', icon: '!!', color: '#7f66a3' },
  great: { name: 'Très bon', icon: '!', color: '#2583a6' },
  best: { name: 'Meilleur', icon: '★', color: '#0b5f63' },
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

/** Ce qu'un joueur peut raisonnablement voir : plus l'Elo est bas, plus il faut perdre gros pour que ce soit une erreur. */
export const slack = (elo: number) => (elo >= 2200 ? 1 : elo <= 600 ? 2.2 : 1 + (1.2 * (2200 - elo)) / 1600)
/** Un coup de développement sain au début : pièce sortie de sa case de départ, roque ou pion du centre, sans rien donner. */
function natural(m: Move) {
  if (+m.before.split(' ')[5] > 10 || m.captured) return false
  const home = m.from[1] === (m.color === 'w' ? '1' : '8')
  if (!(m.isKingsideCastle() || m.isQueensideCastle() || ('nb'.includes(m.piece) && home) || (m.piece === 'p' && 'cde'.includes(m.to[0])))) return false
  return !loose(new Chess(m.after)).some((p) => p.gain >= 1)
}

/** Un sacrifice : l'adversaire peut gagner nettement une pièce qui n'était pas déjà perdue. */
function sacrifice(m: Move) {
  const taken = m.captured ? VALUE[m.captured] : 0
  const free = pass(m.before)
  if (!free) return false
  const old = new Set(loose(free).map((p) => p.square))
  return loose(new Chess(m.after)).some((p) => p.gain - taken >= 2 && (p.square === m.to ? !old.has(m.from) : !old.has(p.square)))
}

/** Un bon coup que tout le monde voit : une prise qui gagne nettement, le seul coup légal, une promotion simple. */
function obvious(m: Move) {
  const g = new Chess(m.before)
  if (g.moves().length === 1 || m.promotion === 'q' || m.san.endsWith('#')) return true
  return !!m.captured && VALUE[m.captured] - Math.max(0, exchange(new Chess(m.after), m.to)) >= 1
}

export function judge(m: Move, pre: Line[], post: Line[], prev: { move: Move; verdict: Verdict } | undefined, book: boolean, elo = 2200): Verdict {
  const k = slack(elo)
  // Même recherche pour les deux premiers coups : leurs notes se comparent sans bruit.
  const isBest = m.lan === pre[0].move, twin = pre.find((l) => l.move === m.lan)
  const score = m.san.endsWith('#') ? { mate: 1 } : twin?.score ?? negate(post[0].score)
  const before = win(pre[0].score), after = Math.min(before, win(score)), loss = before - after
  const v = (cat: Cat): Verdict => ({ cat, loss, before, after, score })
  const retake = !!prev?.move.captured && !!m.captured && prev.move.to === m.to
  // Reprendre, prendre une pièce offerte, répondre au seul coup possible ou faire une dame : juste, mais pas un exploit.
  const plainGood = retake || obvious(m)
  if (!plainGood && loss <= 0.02 && after >= 0.5 && (!pre[1] || win(pre[1].score) < 0.95) && sacrifice(m)) return v('brilliant')
  if (book && loss < 0.1 && !m.san.endsWith('#')) return v('book')
  if (isBest && pre[1] && !plainGood && before >= 0.4 && before - win(pre[1].score) >= 0.15) return v('great')
  // L'adversaire venait de se tromper, et ce coup lui rend simplement l'avantage offert.
  if (prev && prev.verdict.loss >= 0.1 && loss >= 0.1 * k && after >= 1 - prev.verdict.before - 0.05) return v('missed')
  if (elo < 2000 && loss > 0.02 && loss <= 0.07 * k && natural(m)) return v('good')
  // Toujours gagnant : un détour n'est pas une faute.
  if (after >= 0.93 && loss > 0.05 * k) return v('good')
  return v(isBest || (twin && loss < 0.0005) ? 'best' : loss <= 0.02 * k ? 'excellent' : loss <= 0.05 * k ? 'good' : loss <= 0.1 * k ? 'inaccuracy' : loss <= Math.min(0.3, 0.2 * k) ? 'mistake' : 'blunder')
}

/** Précision de 0 à 100 : moyenne des coups, selon la courbe publiée par Lichess. */
export function accuracy(v: Verdict[]) {
  if (!v.length) return 0
  const one = (x: Verdict) => Math.max(0, Math.min(100, 103.1668 * Math.exp(-4.354 * x.loss) - 3.1669))
  return Math.round(v.reduce((a, x) => a + one(x), 0) / v.length)
}

export type Cause = 'mate' | 'missedMate' | 'fork' | 'pin' | 'skewer' | 'unsafe' | 'hanging' | 'tactic' | 'missedTake' | 'missedTactic' | 'unclear'
export const LESSON: Record<Cause, string> = {
  mate: 'Avant de jouer, regarde tous les échecs que l’adversaire peut te donner.',
  missedMate: 'Quand le roi adverse est exposé, commence par examiner tous tes échecs.',
  fork: 'Méfie-toi des coups qui attaquent deux pièces à la fois.',
  pin: 'Évite d’aligner deux pièces importantes face à un fou, une tour ou une dame.',
  skewer: 'Ne laisse pas ta pièce la plus précieuse devant une autre, sur la même ligne.',
  unsafe: 'Avant de poser une pièce, vérifie qui peut la prendre sur sa case d’arrivée.',
  hanging: 'Avant de jouer, vérifie que ton coup ne laisse aucune pièce sans défense suffisante.',
  tactic: 'Imagine la réponse la plus gênante de l’adversaire avant de lâcher ta pièce.',
  missedTake: 'À chaque tour, regarde d’abord ce que tu peux prendre.',
  missedTactic: 'À chaque tour, examine dans l’ordre tes échecs, tes prises et tes menaces.',
  unclear: 'Quand rien n’est urgent, améliore ta pièce la moins active.',
}

/** Le mécanisme derrière chaque erreur : son nom, comment il marche, un exemple à regarder, et le thème pour s'entraîner. */
export const MECH: Record<Cause, { name: string; weak: string; text: string; look: string; theme?: string; fen?: string; moves?: string }> = {
  mate: { name: 'Le roi sans issue', weak: 'les mats que tu ne vois pas venir', theme: '1', text: 'Un mat arrive quand un échec tombe sur un roi qui n’a plus de case libre. Souvent, ce sont ses propres pions qui l’enferment.', look: 'Compte les cases libres autour de ton roi. S’il n’y en a aucune, crée-lui une sortie.' },
  missedMate: { name: 'Mater en premier', weak: 'les mats que tu laisses passer', theme: '2', text: 'Un échec laisse très peu de réponses à l’adversaire. C’est ce qui permet de calculer jusqu’au mat.', look: 'Liste tous tes échecs, même ceux qui ont l’air absurdes, et cherche où le roi peut fuir.' },
  fork: { name: 'La fourchette', weak: 'les fourchettes', theme: 'f', text: 'Une seule pièce en attaque deux. Tu n’as qu’un coup pour répondre : tu ne peux en sauver qu’une.', look: 'Repère les cases d’où un cavalier ou un pion adverse toucherait deux de tes pièces.' },
  pin: { name: 'Le clouage', weak: 'les clouages', theme: 'c', text: 'Une pièce est coincée devant une autre plus importante. Elle ne peut plus bouger, et donc plus vraiment défendre.', look: 'Regarde les lignes et les diagonales qui mènent à ton roi et à ta dame.' },
  skewer: { name: 'L’enfilade', weak: 'les enfilades', theme: 'e', text: 'C’est le clouage à l’envers : ta pièce la plus précieuse est devant. Elle s’écarte, et celle de derrière tombe.', look: 'Vérifie que ton roi et ta dame ne cachent pas une autre pièce sur la même ligne.' },
  unsafe: { name: 'La case dangereuse', weak: 'les cases où tu poses tes pièces', text: 'Avant d’arriver sur une case, on compte : combien de pièces adverses la visent, combien des tiennes la défendent ? S’il y a plus d’attaquants, ou un attaquant moins cher, tu perds au change.', look: 'Imagine ta pièce sur sa case d’arrivée, puis cherche qui peut la prendre.', fen: '4k3/8/3p4/8/8/3N4/8/4K3 w - - 0 1', moves: 'd3e5 d6e5' },
  hanging: { name: 'La pièce abandonnée', weak: 'les pièces laissées sans défense', theme: 'r', text: 'Chaque pièce en protège d’autres. Quand elle part, tout ce qu’elle gardait se retrouve seul.', look: 'Demande-toi ce que défendait la pièce que tu viens de lever.', fen: '4k3/8/8/2b5/8/4N3/8/2K1R3 w - - 0 1', moves: 'e1h1 c5e3' },
  tactic: { name: 'Le coup intermédiaire', weak: 'les réponses que tu n’attends pas', theme: 'v', text: 'L’adversaire n’est pas obligé de jouer ce que tu as prévu. Un échec ou une menace peut passer avant et tout changer.', look: 'Pour chaque coup, cherche sa réponse la plus méchante, pas la plus naturelle.' },
  missedTake: { name: 'La pièce offerte', weak: 'les pièces que tu oublies de prendre', theme: 'r', text: 'Une pièce attaquée plus de fois qu’elle n’est défendue est à toi. Encore faut-il la voir.', look: 'À chaque tour, passe en revue les pièces adverses sans défense.' },
  missedTactic: { name: 'La combinaison', weak: 'les combinaisons', theme: 'd', text: 'Une combinaison commence par un coup qui force la réponse : un échec, une prise ou une menace. La suite devient alors prévisible.', look: 'Échecs, prises, menaces : regarde-les toujours dans cet ordre.' },
  unclear: { name: 'Le plan tranquille', weak: 'les coups sans plan', text: 'Il n’y a pas toujours de tactique. Dans ce cas, un bon coup améliore ta pièce la moins utile ou gêne celles de l’adversaire.', look: 'Trouve ta pièce la plus passive et cherche-lui une meilleure case.' },
}

/** Une suite jouable : `texts[0]` présente la position de départ, puis un texte par coup. */
export type Track = { fen: string; moves: Move[]; texts: string[] }
/** `brief` : le constat en une phrase courte, affiché après le coup. `why` : ce que le coup provoque, quand on demande une explication. */
export type Explanation = { brief: string; cause: Cause; tactic?: Cause; why: string; punish: Track; best: Track }

/** Garde la suite jusqu'au dernier coup marquant, sans s'arrêter au milieu d'un échange. */
function follow(fen: string, pv: string[]): Move[] {
  const g = new Chess(fen)
  const all: Move[] = []
  for (const u of pv) { try { all.push(g.move(u)) } catch { break } }
  let n = 0
  all.forEach((m, i) => { if (i < 8 ? m.captured || m.promotion || /[+#]/.test(m.san) : n === i && m.captured) n = i + 1 })
  return all.slice(0, Math.max(n, 3))
}

const FALLS = ['le matériel', 'la sécurité de ton roi', 'la solidité de tes pions', 'l’espace que tu contrôles', 'l’activité de tes pièces']
/** Sans tactique à montrer : le thème qui baisse le plus entre le meilleur coup et celui joué. */
function drop(m: Move, pre: Line[], post: Line[]) {
  const good = pre[0], bad = post[0]
  if (!good.move || !bad.move || 'mate' in good.score || 'mate' in bad.score) return
  const g = new Chess(m.before), sign = m.color === 'w' ? 1 : -1
  g.move(good.move)
  const a = split(g.fen(), good.pv.slice(1), good.score.cp * sign), b = split(m.after, bad.pv, -bad.score.cp * sign)
  const loss = a.map((v, i) => (v - b[i]) * sign), top = loss.indexOf(Math.max(...loss))
  return loss[top] >= 2 ? FALLS[top] : undefined
}

/** La nature d'une faute, sans les textes : bien plus rapide qu'une explication entière. */
export function causeOf(m: Move, pre: Line[], post: Line[], v: Pick<Verdict, 'score'>) {
  const me = m.color, top = pre[0].score
  const punish = follow(m.after, post[0].pv), best = follow(m.before, pre[0].pv)
  const bad = material([m, ...punish], me), good = material(best, me)
  const mated = 'mate' in v.score && v.score.mate < 0 ? -v.score.mate : 0
  const missedMate = 'mate' in top && top.mate > 0 ? top.mate : 0
  const costs = good.net - bad.net >= 1

  let cause: Cause = 'unclear'
  if (mated) cause = 'mate'
  else if (missedMate) cause = 'missedMate'
  else if (costs && bad.net <= -1) {
    const lost = punish[0]?.captured, reply = punish[0] && describe(punish[0], me, m)
    cause = reply?.tag === 'fork' ? 'fork' : reply?.tag === 'pin' ? 'pin' : reply?.tag === 'skewer' ? 'skewer' : lost ? (punish[0].to === m.to ? 'unsafe' : exchange(new Chess(m.after), punish[0].to) > 0 ? 'hanging' : 'tactic') : 'tactic'
  } else if (costs) cause = best[0]?.captured ? 'missedTake' : 'missedTactic'
  return { cause, me, punish, best, bad, good, mated, missedMate, costs }
}

const cap = (t: string) => t[0].toUpperCase() + t.slice(1)
/** Ce qui se passe vraiment : quelle pièce, sur quelle case, et pourquoi ce coup n'y répond pas. */
function concrete(m: Move, x: ReturnType<typeof causeOf>): string {
  const { cause, me, punish, best, mated, missedMate } = x, hit = punish[0], top = best[0], after = new Chess(m.after), foe = me === 'w' ? 'b' : 'w'
  const act = (n: Move, by?: Move) => describe(n, me, by).text.match(/Ce coup (.+)\.$/)?.[1]
  if (cause === 'mate' && hit) {
    const free = mated > 1 || after.isCheck() ? '' : pass(m.before) && new Chess(pass(m.before)!.fen()).moves().includes(hit.san) ? 'L’adversaire menaçait déjà ce mat, et ton coup ne l’empêche pas. ' : ''
    return `${free}${mated > 1 ? `Il commence par ${french(hit.san)}, et ton roi n’a plus d’issue : mat en ${mated} coups, quoi que tu répondes.` : `Il joue ${french(hit.san)} : ton roi ne peut ni fuir, ni se protéger, ni prendre la pièce qui l’attaque.`}`
  }
  if (cause === 'missedMate' && top) return missedMate > 1 ? `${french(top.san)} menait au mat en ${missedMate} coups. ${/\+/.test(top.san) ? 'C’est un échec : il ne laisse presque aucun choix à l’adversaire.' : 'Ce n’est pas un échec, c’est pour ça qu’il est difficile à voir : il enferme d’abord le roi.'}` : `${french(top.san)} était mat tout de suite.`
  if (cause === 'missedTake' && top?.captured) {
    const kept = new Chess(top.before).attackers(top.to, foe).length, what = label(top.captured, false), it = fem(top.captured) ? 'la' : 'le'
    return `Tu pouvais prendre ${what} en ${top.to} avec ${label(top.piece, true)} : ${!kept ? `rien ne ${it} défendait` : VALUE[top.captured] > VALUE[top.piece] ? `${fem(top.captured) ? 'elle' : 'il'} vaut plus que ce que tu risquais` : `${fem(top.captured) ? 'elle' : 'il'} n’était pas assez défendu${fem(top.captured) ? 'e' : ''}`}.`
  }
  if (cause === 'missedTactic' && top) { const a = act(top); return a ? `Le coup à trouver était ${french(top.san)}. Il ${a}.` : `Le coup à trouver était ${french(top.san)}. ${best[2] ? `L’idée est de jouer ensuite ${french(best[2].san)}${best[2].captured ? `, qui prend ${label(best[2].captured, false)}` : ''}.` : worth(top) ?? ''}` }
  if (cause === 'unsafe' && hit?.captured) {
    const mine = after.attackers(m.to, me).length, it = fem(hit.captured) ? 'elle' : 'il', guard = !mine ? `et rien ne ${it === 'elle' ? 'la' : 'le'} défend` : VALUE[hit.piece] < VALUE[hit.captured] ? `et ${it} vaut bien plus que cette pièce` : `et ${it} y est plus attaqué${it === 'elle' ? 'e' : ''} que défendu${it === 'elle' ? 'e' : ''}`
    return `En ${m.to}, ${label(hit.captured, true)} est à portée ${hit.piece === 'q' || hit.piece === 'r' ? 'de la' : 'du'} ${label(hit.piece, false).replace(/^l[ea] /, '')} en ${hit.from}, ${guard}.`
  }
  if (cause === 'hanging' && hit?.captured) {
    const old = new Chess(m.before), free = pass(m.before), sq = hit.to, what = `${label(hit.captured, true)} en ${sq}`, f = fem(hit.captured), by = `${hit.piece === 'q' || hit.piece === 'r' ? 'la' : 'le'} ${label(hit.piece, false).replace(/^l[ea] /, '')}`
    if (free && exchange(free, sq) > 0) return `${cap(what)} était déjà attaqué${f ? 'e' : ''} par ${by}. Ton coup ne s’en occupe pas, et ${f ? 'elle' : 'il'} tombe.`
    if (old.attackers(sq, me).includes(m.from)) return `${cap(label(m.piece, true))} défendait ${what}. En partant, ${fem(m.piece) ? 'elle' : 'il'} ${f ? 'la' : 'le'} laisse sans défense suffisante.`
    if (between(hit.from, sq).includes(m.from)) return `${cap(label(m.piece, true))} fermait le passage. En partant, ${fem(m.piece) ? 'elle' : 'il'} ouvre la ligne entre ${by} et ${what}.`
    return `Après ton coup, ${by} peut prendre ${what}.`
  }
  if (hit) { const a = act(hit, m); return a ? `L’adversaire a ${french(hit.san)}. Ce coup ${a}.` : `L’adversaire a une réponse forte : ${french(hit.san)}.` }
  return ''
}

const told = new WeakMap<Verdict, { pre: Line[]; post: Line[]; x: Explanation }>()
/** L'explication d'une erreur. Le bilan la demande plusieurs fois : elle n'est cherchée qu'une. */
export function explain(m: Move, pre: Line[], post: Line[], v: Verdict): Explanation {
  const old = told.get(v)
  if (old?.pre === pre && old.post === post) return old.x
  const x = work(m, pre, post, v)
  told.set(v, { pre, post, x })
  return x
}
function work(m: Move, pre: Line[], post: Line[], v: Verdict): Explanation {
  const found = causeOf(m, pre, post, v), { cause, me, punish, best, bad, good, mated, missedMate, costs } = found

  // La tactique que le joueur pouvait jouer : c'est elle qu'on montre alors.
  const seen = best[0] && describe(best[0], me).tag as Tag | undefined
  const tactic = cause === 'missedTactic' && (seen === 'fork' || seen === 'pin' || seen === 'skewer') ? seen : undefined
  const fall = cause === 'unclear' ? drop(m, pre, post) : undefined
  const trade = (x: typeof bad) => x.net < 0 ? `tu perds ${x.lost || 'du matériel'}${x.won ? ` contre ${x.won}` : ''}` : `tu gagnes ${x.won || 'du matériel'}${x.lost ? ` contre ${x.lost}` : ''}`
  const marks = cause === 'unclear' ? harm(m, punish, best) : [], aim = best[0] && worth(best[0], best[2])
  const why =
    cause === 'mate' || cause === 'missedMate' ? concrete(m, found)
    : cause === 'missedTake' || cause === 'missedTactic' ? `${concrete(m, found)} Au bout de la suite, ${trade(good)}.`
    : cause === 'unclear' && bad.net <= -1 ? `Tu étais déjà en difficulté : au bout de la suite, ${trade(bad)}, et même le meilleur coup coûte du matériel. Il limite seulement les dégâts.`
    : cause === 'unclear' ? (marks.length ? '' : `Rien ne tombe tout de suite, mais ${best[0] ? french(best[0].san) : 'un autre coup'} était plus utile${fall ? ` : ici, c’est ${fall} qui en souffre` : ''}. ${aim ?? ''}`.trim())
    : `${concrete(m, found)} Au bout de la suite, ${trade(bad)}.`
  const trap = { fork: 'une fourchette', pin: 'un clouage', skewer: 'une enfilade' }[cause as 'fork']
  const net = (a?: string, b?: string) => (a || 'du matériel') + (a && b ? ` contre ${b}` : '')
  const brief =
    cause === 'mate' ? (mated > 1 ? `Attention, l’adversaire a maintenant un mat en ${mated} coups.` : 'Attention, l’adversaire peut te mater au prochain coup.')
    : cause === 'missedMate' ? (missedMate > 1 ? `Tu avais l’occasion de mater en ${missedMate} coups.` : 'Tu avais l’occasion de mater tout de suite.')
    : cause === 'missedTake' || cause === 'missedTactic' ? `Tu avais l’occasion de gagner ${net(good.won, good.lost)}.`
    : trap ? `Attention, l’adversaire a ${trap} : tu vas perdre ${net(bad.lost, bad.won)}.`
    : cause !== 'unclear' ? `Avec ce coup, tu vas perdre ${net(bad.lost, bad.won)}.`
    : bad.net <= -1 ? 'La position était déjà difficile, mais il y avait mieux.'
    : fall && fall !== FALLS[0] ? `Ce coup affaiblit ${fall}.` : 'Il y avait un coup plus utile ici.'
  const traces = marks.map((x) => x[0].toUpperCase() + x.slice(1)).join('. ')
  const full = [why, traces && (cause === 'unclear' ? `${traces}.` : '')].filter(Boolean).join(' ')
  const idea = intent(m) ?? ''
  const punishTexts = [`${idea} ${full}`.trim(), ...punish.map((x, i) => describe(x, me, punish[i - 1] ?? m).text)]
  if (bad.net <= -1 && !mated && punish.length) punishTexts[punish.length] += ` Bilan : ${trade(bad)}.`

  const gains = aim ?? 'C’est un coup d’attente solide : il ne crée aucune faiblesse.'
  const result = missedMate ? `C’est un mat forcé${missedMate > 1 ? ` en ${missedMate} coups` : ''}.`
    : good.net >= 1 ? `Au bout de la suite, ${trade(good)}.`
    : mated ? 'Il évite le mat forcé.'
    : good.net <= -1 ? `Au bout de la suite, ${trade(good)}, mais tu limitais les dégâts.`
    : costs ? 'Il évite de perdre autant de matériel.'
    : gains
  const bestTexts = [`Le meilleur coup était ${best[0] ? french(best[0].san) : 'introuvable'}. ${result}`, ...best.map((x, i) => describe(x, me, best[i - 1]).text)]
  return { brief, cause, tactic, why: full, punish: { fen: m.after, moves: punish, texts: punishTexts }, best: { fen: m.before, moves: best, texts: bestTexts } }
}
