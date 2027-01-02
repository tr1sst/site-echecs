/** Empreinte courte d'une position (pièces, trait, roques) : la même, quel que soit l'ordre des coups. */
export function print(fen: string) {
  let h = 0x811c9dc5
  for (const c of fen.split(' ').slice(0, 3).join(' ')) h = Math.imul(h ^ c.charCodeAt(0), 0x01000193) >>> 0
  return h.toString(36)
}

/** Positions connues de la théorie, avec leur nom français quand elles en ont un. */
export type Book = Map<string, string>
let book: Promise<Book> | undefined
export const openings = () => (book ??= fetch('/openings.txt').then((r) => (r.ok ? r.text() : '')).catch(() => '').then(read))
export function read(text: string): Book {
  const m: Book = new Map()
  for (const l of text.split('\n')) { const [name, prints = ''] = l.split('|'); for (const h of prints.split(' ')) if (h) m.set(h, name) }
  return m
}

/** Trop vague pour se suffire : une vraie installation de pièces dit mieux ce qui est joué. */
const VAGUE = /^(Défense indienne|Ouverture du pion|Ouverture Zukertort|Ouverture Réti|Ouverture hongroise|Ouverture anglaise|Ouverture du cavalier)/
/** Les systèmes blancs qui laissent les Noirs choisir leur défense. */
const SYSTEM = /(système de Londres|système Colle|attaque Torre|attaque Trompowsky|attaque Richter-Veresov|attaque Paleface)/i
/** L'installation d'un camp, reconnue à ses pièces, quels que soient les coups d'en face. */
function setup(fen: string, side: 'w' | 'b'): string | undefined {
  const rows = fen.split(' ')[0].split('/').map((r) => r.replace(/\d/g, (n) => '.'.repeat(+n))), at = (q: string) => rows[8 - +q[1]][q.charCodeAt(0) - 97], is = (t: string) => t.split(' ').every((x) => at(x.slice(1)) === x[0])
  if (side === 'b') {
    if (!is('nf6 pg6') || at('d5') === 'p' || at('c5') === 'p' || at('b5') === 'p' || at('f5') === 'p') return
    // Contre e4 sans c4, la même installation s'appelle la Pirc.
    return at('e4') === 'P' && at('c4') !== 'P' ? (is('pd6') ? 'Défense Pirc' : undefined) : 'Défense est-indienne'
  }
  if (is('Pd4 Bf4 Pe3') || is('Pd4 Bg3 Pe3') || is('Pd4 Bh2 Pe3')) return at('c4') === 'P' ? undefined : 'Système de Londres'
  if (is('Nf3 Pg3 Bg2 Pd3')) return 'Attaque est-indienne'
}
const family = (n: string) => n.split(' : ')[0]
/** Le nom de l'ouverture, pour chaque camp : le plus précis atteint, quel que soit celui qui vient de jouer. */
export function named(book: Book, fens: string[]): { w?: string; b?: string } {
  let name: string | undefined
  // Retomber sur le nom général de la même ouverture ne fait pas oublier la variante.
  for (const f of fens) { const n = book.get(print(f)); if (n && !(name && family(n) === family(name) && !n.includes(' : '))) name = n }
  if (!name || fens.length < 4) return { w: name, b: name }
  const early = fens.slice(0, 20), own = (c: 'w' | 'b') => { for (let i = early.length - 1; i > 2; i--) { const s = setup(early[i], c); if (s) return s } }
  const w = own('w'), b = own('b'), vague = VAGUE.test(name), system = SYSTEM.exec(name)?.[0]
  const foe = (w ?? system)?.toLowerCase().replace(/londres|colle|torre|trompowsky|veresov|richter|paleface/g, (x) => x[0].toUpperCase() + x.slice(1))
  return {
    w: vague && !system ? w ?? b ?? name : name,
b: b && (vague || system) ? b + (foe ? `, contre ${foe[0] === 'a' ? 'l’' : 'le '}${foe}` : '') : name,
  }
}
