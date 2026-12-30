import type { Move } from 'chess.js'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Board } from './Board'
import { french, replay, status } from './rules'
import { load, save, type Settings } from './settings'
import { play } from './sound'

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'
const saved = () => {
  const m = load<string[]>('partie', [])
  try { replay(m); return m } catch { return [] }
}

export function Play({ s, set }: { s: Settings; set: (p: Partial<Settings>) => void }) {
  const [sans, setSans] = useState<string[]>(saved)
  const [ply, setPly] = useState(sans.length)
  const [sure, setSure] = useState(false)
  const g = useMemo(() => replay(sans), [sans])
  const moves = useMemo(() => g.history({ verbose: true }) as Move[], [g])
  const st = status(g)
  const live = ply === sans.length
  const last = moves[ply - 1]
  const list = useRef<HTMLOListElement>(null)
  useEffect(() => save('partie', sans), [sans])
  useEffect(() => {
    const ol = list.current, el = ol?.querySelector<HTMLElement>('[aria-current]')
    if (ol && el) ol.scrollTop = el.offsetTop - ol.clientHeight / 2
  }, [ply])

  const change = (m: string[]) => { setSans(m); setPly(m.length); setSure(false) }
  const turn = live ? g.turn() : ply % 2 ? 'b' : 'w'
  const flipped = s.side === 'turn' ? turn === 'b' : s.side === 'b'

  return (
    <main className="play">
      <Board fen={last?.after ?? START} last={last} flipped={flipped} s={s}
        onMove={live && !st.over ? (m) => {
          const next = replay(sans), done = next.move(m)
          change([...sans, done.san])
          if (s.sound) play(status(next).over ? 'end' : next.isCheck() ? 'check' : done.captured ? 'capture' : 'move')
        } : undefined} />
      <aside>
        <p className="status" role="status">{live ? st.text : `Coup ${ply} sur ${sans.length}`}</p>
        {sans.length > 0 && (
          <>
            <ol className="moves" ref={list}>
              {sans.map((m, i) => (
                <li key={i}>
                  {i % 2 === 0 && <span>{i / 2 + 1}.</span>}
                  <button aria-current={i === ply - 1 || undefined} onClick={() => setPly(i + 1)}>{french(m)}</button>
                </li>
              ))}
            </ol>
            <div className="row">
              <button aria-label="Coup précédent" disabled={!ply} onClick={() => setPly(ply - 1)}>←</button>
              <button aria-label="Coup suivant" disabled={live} onClick={() => setPly(ply + 1)}>→</button>
              {!live && <button onClick={() => setPly(sans.length)}>Revenir à la partie</button>}
            </div>
          </>
        )}
        <div className="row">
          {sans.length > 0 && live && <button onClick={() => change(sans.slice(0, -1))}>Annuler le coup</button>}
          <button onClick={() => set({ side: flipped ? 'w' : 'b' })}>Retourner</button>
          {sans.length > 0 && (
            <button className={sure || st.over ? 'main' : ''} onBlur={() => setSure(false)} onClick={() => (sure || st.over ? change([]) : setSure(true))}>
              {sure ? 'Effacer cette partie ?' : 'Nouvelle partie'}
            </button>
          )}
        </div>
      </aside>
    </main>
  )
}
