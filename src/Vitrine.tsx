import { useEffect, useState } from 'react'
import { Board } from './Board'
import { EFFECTS, FINE, FINE_PIECES, pieceSrc, type Settings } from './settings'

const A = 'r1bqkbnr/pppp1ppp/2n5/1B2p3/4P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 0 1', B = 'r1bqkbnr/pppp1ppp/2B5/4p3/4P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 0 1'
// Des ensembles qui vont bien : plateau, pièces, effet.
const SETS = [['palissandre', 'ebene', 'flammes'], ['etoiles', 'cristal', 'poussiere'], ['royal', 'marbre', 'bris'], ['glacier', 'argent', 'foudre'], ['velours', 'rubis', 'etincelles'], ['aurore', 'or', 'onde']]
const find = (l: readonly (readonly string[])[], k: string) => l.find(([x]) => x === k)![1]

/** Ce qu'InCheck Plus change à l'écran : le vrai échiquier, avec les vrais effets, un ensemble après l'autre. */
export function Vitrine({ s }: { s: Settings }) {
  const [i, setI] = useState(0), [hit, setHit] = useState(false), [auto, setAuto] = useState(true), [mat, pieces, effect] = SETS[i]
  useEffect(() => {
    const t = setTimeout(() => { if (!hit) setHit(true); else { setHit(false); if (auto) setI((n) => (n + 1) % SETS.length) } }, hit ? 2300 : 1100)
    return () => clearTimeout(t)
  }, [hit, i, auto])
  return (
    <div className="salon-plus">
      <div inert><Board key={i} fen={hit ? B : A} last={hit ? { from: 'b5', to: 'c6' } : undefined} flipped={false} s={{ ...s, mat, pieces, effect, speed: 260, coords: false, light: '', dark: '' }} /></div>
      <div>
        <p aria-live="off"><strong>{find(FINE, mat)}</strong><small>Pièces {find(FINE_PIECES, pieces)}, effet {find(EFFECTS, effect)}</small></p>
        <div className="ensembles" role="group" aria-label="Ensembles">{SETS.map(([m, p], k) => <button key={m} aria-pressed={k === i} aria-label={find(FINE, m)} style={{ backgroundImage: `url(/plateaux/${m}-320.webp)` }} onClick={() => { setAuto(false); setHit(false); setI(k) }}><img src={pieceSrc(p, 'wN')} alt="" /></button>)}</div>
      </div>
    </div>
  )
}
