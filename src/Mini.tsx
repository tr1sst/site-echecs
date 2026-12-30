import { Chess } from 'chess.js'
import { useMemo } from 'react'
import { load, type Settings } from './settings'

const set = () => load<Partial<Settings>>('reglages', {}).pieces ?? 'lisse'
/** Une pièce sur sa case, aux couleurs du plateau du joueur. */
export const Cell = ({ k, dark }: { k: string; dark?: boolean }) => <span className={'cell' + (dark ? ' dark' : '')} aria-hidden><img src={`/pieces/${set()}/${k}.svg`} alt="" /></span>

/** Un petit échiquier immobile. */
export function Mini({ fen, flipped }: { fen: string; flipped?: boolean }) {
  const men = useMemo(() => new Chess(fen).board().flat().filter((p) => p !== null), [fen]), dir = set()
  return (
    <span className="mini" aria-hidden>{men.map((p) => {
      const x = p.square.charCodeAt(0) - 97, y = 8 - +p.square[1]
      return <img key={p.square} src={`/pieces/${dir}/${p.color}${p.type.toUpperCase()}.svg`} alt="" style={{ left: (flipped ? 7 - x : x) * 12.5 + '%', top: (flipped ? 7 - y : y) * 12.5 + '%' }} />
    })}</span>
  )
}
