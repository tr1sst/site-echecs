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

/** Dernier nom atteint après un coup de chaque camp. */
export function named(book: Book, fens: string[]): { w?: string; b?: string } {
  const out: { w?: string; b?: string } = {}
  fens.forEach((f, i) => { const n = book.get(print(f)); if (n) out[i % 2 ? 'b' : 'w'] = n })
  return out
}
