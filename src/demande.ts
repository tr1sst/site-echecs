import { REPERTOIRE } from './repertoire'
import type { Taste } from './rival'

/** Ce qu'on peut demander à ton double. Il comprend des phrases simples, sans intelligence artificielle en ligne. */
export type Wish = { open?: string; mine?: boolean; color?: 'w' | 'b'; level?: number; by?: number; taste?: Taste; ask?: 'edge' | 'plan' | 'hint' | 'undo' | 'draw' | 'vary' }
export const plain = (t: string) => ` ${t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim()} `

/** Du plus précis au plus général : le premier trouvé gagne. */
const NAMES: [RegExp, string][] = [
  [/gambit dame accepte/, 'accepte'], [/gambit dame refuse/, 'refuse'], [/gambit (de la )?dame|queen s gambit/, 'gambit-dame'], [/gambit (du )?roi/, 'gambit-roi'], [/gambit ecossais/, 'ecossaise/2'], [/gambit viennois/, 'viennoise/0'],
  [/evans/, 'italienne/3'], [/fegatello|foie/, 'italienne/2'], [/berlin/, 'espagnole/2'], [/najdorf/, 'sicilienne/0'], [/dragon/, 'sicilienne/1'], [/alapin/, 'sicilienne/2'], [/winawer/, 'francaise/1'], [/stonewall/, 'hollandaise/0'], [/leningrad/, 'hollandaise/1'],
  [/francaise|french/, 'francaise'], [/sicilien/, 'sicilienne'], [/caro/, 'caro-kann'], [/scandinave/, 'scandinave'], [/pirc/, 'pirc'], [/petrov|russe/, 'russe'], [/nimzo/, 'nimzo'], [/slave/, 'slave'], [/hollandais/, 'hollandaise'], [/ouest indien/, 'ouest-indienne'], [/bogo/, 'bogo'], [/est indien|king s indian/, 'est-indienne'],
  [/italien|giuoco/, 'italienne'], [/espagnol|ruy|lopez/, 'espagnole'], [/londres|london/, 'londres'], [/ecossais/, 'ecossaise'], [/viennois/, 'viennoise'], [/anglais/, 'anglaise'], [/catalan/, 'catalane'],
  [/alekhine/, 'alekhine'], [/philidor/, 'philidor'], [/grunfeld/, 'grunfeld'], [/benoni/, 'benoni'], [/benko|volga/, 'benko'], [/budapest/, 'budapest'], [/tarrasch/, 'tarrasch-noirs'], [/defense moderne|la moderne/, 'moderne'], [/ reti /, 'reti'], [/quatre cavaliers/, 'quatre-cavaliers'], [/trompowsky/, 'trompowsky'], [/ colle /, 'colle'], [/ bird /, 'bird'], [/larsen/, 'larsen'], [/danois/, 'danois'], [/ponziani/, 'ponziani'], [/partie du fou/, 'fou'],
]
export function understand(text: string): Wish | undefined {
  const t = plain(text), w: Wish = {}, open = NAMES.find(([r]) => r.test(t))?.[1]
  if (open) {
    w.open = open
    // « je veux jouer la française » : c'est moi qui la joue. Sinon, c'est ton double.
    w.mine = / (je|j) (la |l )?(veux |voudrais |vais |aimerais |peux |prends |commence |ai envie de )*(la |l )?(jouer|joue|prends|travailler|reviser) /.test(t) && !/ contre /.test(t)
    const side = REPERTOIRE.find((o) => o.id === open.split('/')[0])!.side
    w.color = w.mine ? side : side === 'w' ? 'b' : 'w'
    return w
  }
  if (/ (les |avec les |prendre les |suis )?(blancs?) /.test(t)) w.color = 'w'; else if (/ noirs? /.test(t)) w.color = 'b'
  if (w.color && / (tu|toi) (prends|joues|as|avec) /.test(t)) w.color = w.color === 'w' ? 'b' : 'w'
  const elo = t.match(/ (\d{3,4}) /)
  if (elo) w.level = +elo[1]
  else if (/plus (facile|doucement|faible|simple)|moins (fort|dur|difficile)|trop (fort|dur|difficile)|doucement/.test(t)) w.by = -200
  else if (/plus (fort|dur|difficile)|moins (facile|faible)|trop (facile|faible|simple)/.test(t)) w.by = 200
  if (/attaqu|agressi|offensi/.test(t)) w.taste = 'attack'; else if (/solide|defensi|prudent|prudemment/.test(t)) w.taste = 'solid'; else if (/echange/.test(t)) w.taste = 'trade'
  if (/surpren|surprise|varie|autre ouverture|au hasard|nouvelle ouverture/.test(t)) w.ask = 'vary'
  else if (/qui (est|a|gagne|mene)|avantage|je (gagne|perds)|suis je (mieux|bien|mal)/.test(t)) w.ask = 'edge'
  else if (/ plan | idee|que faire|quoi faire|je fais quoi|strategie/.test(t)) w.ask = 'plan'
  else if (/indice|aide|conseil|quel coup|meilleur coup/.test(t)) w.ask = 'hint'
  else if (/annule|reprendre|retour|en arriere|rejouer/.test(t)) w.ask = 'undo'
  else if (/ nulle? /.test(t)) w.ask = 'draw'
  return Object.keys(w).length ? w : undefined
}
/** Une vraie question va à l'IA ; un ordre (« joue la française ») reste ici, gratuit et immédiat. */
export const wonders = (text: string) => / (pourquoi|comment|expliqu\w*|conseil\w*|que (penses?|faire|dois)|quoi faire|c est quoi) /.test(plain(text)) || !understand(text)
export const LOST = 'Là, je ne te suis pas. Demande-moi une ouverture (« joue la française »), de jouer plus fort ou plus doucement, d’attaquer, ou un plan.'
