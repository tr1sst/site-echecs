import { useEffect, useRef, useState } from 'react'
import { load, save } from './settings'

export type Pace = { base: number; inc: number }
export const showTime = (ms: number) => `${Math.floor(ms / 60000)}:${ms < 20_000 ? (Math.floor(ms / 100) % 600 / 10).toFixed(1).padStart(4, '0').replace('.', ',') : String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`
type Left = { id: number; w: number; b: number }

/** Les deux pendules d'une partie sur cet écran. Elles s'arrêtent quand la page est fermée. */
export function useClocks(id: number, pace: Pace | undefined, n: number, on: boolean, onFlag: (c: 'w' | 'b') => void, key = 'pendule') {
  const make = (): Left => { const l = load<Left | null>(key, null); return l?.id === id ? l : { id, w: (pace?.base ?? 0) * 1000, b: (pace?.base ?? 0) * 1000 } }
  const [left, setLeft] = useState<Left>(make)
  if (pace && left.id !== id) setLeft(make())
  const turn = n % 2 ? 'b' : 'w', seen = useRef(n), flag = useRef(onFlag), inc = pace?.inc ?? 0
  flag.current = onFlag
  useEffect(() => {
    if (n === seen.current + 1 && n > 1) setLeft((l) => ({ ...l, [turn === 'w' ? 'b' : 'w']: l[turn === 'w' ? 'b' : 'w'] + inc * 1000 }))
    seen.current = n
  }, [n]) // eslint-disable-line
  // Le temps part après le premier coup.
  const run = !!pace && on && n > 0
  useEffect(() => {
    if (!run) return
    let t = Date.now()
    const i = setInterval(() => { const now = Date.now(), d = now - t; t = now; setLeft((l) => ({ ...l, [turn]: Math.max(0, l[turn] - d) })) }, 100)
    return () => clearInterval(i)
  }, [run, turn, id])
  useEffect(() => { if (!pace) return; save(key, left); if (run && left.id === id && left[turn] === 0) flag.current(turn) }, [left]) // eslint-disable-line
  return pace ? Object.assign((c: 'w' | 'b') => ({ ms: left[c], on: run && turn === c }), { gain: (c: 'w' | 'b', ms: number) => setLeft((l) => ({ ...l, [c]: l[c] + ms })) }) : undefined
}
/** La pendule de `lost` est à zéro. Il faut que l'autre ait encore de quoi mater. */
export function flagged(fen: string, lost: 'w' | 'b'): { winner: 'w' | 'b' | null; reason: string } {
  const own = [...fen.split(' ')[0]].filter((x) => /[a-z]/i.test(x) && x.toLowerCase() !== 'k' && (x < 'a') === (lost === 'b')), enough = own.length > 1 || own.some((x) => /[pqr]/i.test(x))
  return enough ? { winner: lost === 'w' ? 'b' : 'w', reason: 'time' } : { winner: null, reason: 'time-draw' }
}
