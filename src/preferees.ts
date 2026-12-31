import type { Entry } from './games'
import { named, type Book } from './names'
import { replay } from './rules'
import { scoreOf } from './semaine'

type Played = { review: { sans: string[]; me?: 'w' | 'b'; result?: string } }
/** Les ouvertures jouées le plus souvent, d'après leurs premiers coups. */
export function favourites(book: Book, list: Played[], me: 'w' | 'b') {
  const m = new Map<string, { n: number; won: number }>()
  for (const g of list.filter((x) => x.review.me === me).slice(0, 80)) {
    const fens = replay(g.review.sans.slice(0, 16)).history({ verbose: true }).map((x) => x.after)
    let name: string | undefined
    for (let i = fens.length; i && !name; i--) { const k = named(book, fens.slice(i - 1, i)); name = k.w }
    if (name) { const o = m.get(name) ?? { n: 0, won: 0 }; m.set(name, { n: o.n + 1, won: o.won + +(!!g.review.result && scoreOf(g as Entry) === 1) }) }
  }
  return [...m].sort((a, b) => b[1].n - a[1].n).slice(0, 3)
}
