import { Chess } from 'chess.js'
import { DRILLS } from './cours'
import { past } from './history'
import { done, LESSONS } from './lessons'
import { memory } from './openings'
import { RULES } from './regles'

/** Une étape du parcours. `!x` : série d'exercices, `>x` : finale contre Stockfish, `*n` : avoir fini n parties. */
export const UNITS: { name: string; text: string; color: string; ids: string }[] = [
  { name: 'Les pièces', text: 'Comment chacune se déplace.', color: '#2b8a5e', ids: 'regles-but regles-pion regles-tour regles-fou regles-dame regles-cavalier regles-roi valeur gratuit regles-defense' },
  { name: 'Ta première partie', text: 'L’échec, le mat et les coups spéciaux.', color: '#3f74f2', ids: 'regles-echec parer regles-mat !couloir regles-pat regles-roque regles-promotion regles-passant debut sortir *1' },
  { name: 'Les bons réflexes', text: 'Ce qui fait gagner le plus de parties au début.', color: '#c2762f', ids: 'regards !regards menace compter !compter temps f7 couloir mats >deux-tours *3' },
  { name: 'Les premières tactiques', text: 'Gagner une pièce en un ou deux coups.', color: '#7c5be6', ids: 'fourchette !fourchette fourchette-dame clouage !clouage enfilade !enfilade double-menace piegee *5' },
  { name: 'Les mats à connaître', text: 'Des images à garder en tête.', color: '#c94a3f', ids: 'soutien etouffe arabe !mats anastasie boden opera mat-dame >dame' },
  { name: 'Les pièges d’ouverture', text: 'À tendre, et surtout à éviter.', color: '#dd4f86', ids: 'imbecile legal foie russe caro elephant shilling *8' },
  { name: 'Les tactiques fortes', text: 'Quand la prise directe ne marche pas.', color: '#1c97a4', ids: 'decouverte !decouverte double !double deviation !deviation attirer surcharge !surcharge defenseur !defenseur perpetuel promotion-cavalier' },
  { name: 'La stratégie', text: 'Quoi faire quand il n’y a rien à prendre.', color: '#3d8b3d', ids: 'plan avant-poste colonne septieme pions passe fou echanger *12' },
  { name: 'Les finales', text: 'Transformer un avantage en victoire.', color: '#6a6fd1', ids: 'mat-tour >tour opposition >pion carre percee derriere mauvais-fou lucena >lucena philidor >philidor >fous' },
]
export type Node = { id: string; name: string; text: string; href: string; ok: boolean; piece?: string; icon?: 'puzzle' | 'cup' | 'knight'; action: string }

function node(id: string): Node {
  const k = id[0], x = id.slice(1), over = done()
  if (k === '*') return { id, name: `Avoir fini ${x} partie${+x > 1 ? 's' : ''}`, text: 'Mets en pratique ce que tu viens d’apprendre.', href: '#coach', ok: past().length >= +x, icon: 'knight', action: 'Jouer une partie' }
  if (k === '!') { const l = LESSONS.find((y) => y.id === x)!; return { id, name: `Exercices : ${l.title}`, text: 'Six positions tirées de vraies parties, à ton niveau.', href: `#apprendre=serie/${x}`, ok: (memory()['lecon/' + x]?.box ?? -1) >= 0, icon: 'puzzle', action: 'M’entraîner' } }
  if (k === '>') { const d = DRILLS.find((y) => y.id === x)!; return { id, name: d.name, text: 'À jouer jusqu’au bout contre Stockfish.', href: `#apprendre=finale/${x}`, ok: over.includes('finale-' + x), icon: 'cup', action: 'Jouer la finale' } }
  const rule = RULES.find((y) => y.id === id), l = rule ?? LESSONS.find((y) => y.id === id)!, s = l.steps.find((y) => y.moves.length)
  const m = s && new Chess(s.fen).move(s.moves[0])
  return { id, name: l.title, text: l.steps[0].text.split(/(?<=[.!?]) /)[0], href: rule ? `#regles=${id}` : `#apprendre=lecon/${id}`, ok: over.includes(id), piece: m ? m.color + m.piece.toUpperCase() : 'wK', action: 'Commencer' }
}
export const units = () => UNITS.map((u) => ({ ...u, nodes: u.ids.split(' ').map(node) }))
/** Ce qui vient après une leçon dans le parcours. */
export function following(id: string) {
  const all = UNITS.flatMap((u) => u.ids.split(' ')), i = all.indexOf(id)
  return i >= 0 && all[i + 1] ? node(all[i + 1]) : undefined
}
