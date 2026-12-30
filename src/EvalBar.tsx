import { useState } from 'react'
import { FACTORS, split } from './factors'
import { win, type Score } from './levels'
import type { Settings } from './settings'

export type Eval = { fen: string; pv: string[]; score: Score } // score vu des Blancs
const num = (tenths: number) => (tenths > 0 ? '+' : tenths < 0 ? '−' : '') + (Math.abs(tenths) / 10).toFixed(1).replace('.', ',')
const Icon = ({ i }: { i: number }) =>
  i === 0 || i === 3 ? (
    <svg viewBox="0 0 24 24" fill="none" stroke="#0b1354" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={i ? 'M9 9 4 4m0 4V4h4m7 5 5-5m0 4V4h-4M9 15l-5 5m0-4v4h4m7-5 5 5m0-4v4h-4' : 'M12 4v16m-5 0h10M4 7h16M4 7l-2 7h5L4 7m16 0-3 7h5l-2-7'} />
    </svg>
  ) : <img src={`/pieces/cburnett/b${i === 1 ? 'K' : i === 2 ? 'P' : 'N'}.svg`} alt="" />

export function EvalBar({ ev, ended, flipped, s, set }: {
  ev?: Eval; ended: boolean; flipped: boolean; s: Settings; set: (p: Partial<Settings>) => void
}) {
  const [open, setOpen] = useState(false)
  const [hot, setHot] = useState(0)
  const five = s.bar === 'five', view = five ? s.barSide : 'w', sign = view === 'w' ? 1 : -1
  const white = ev ? win(ev.score) : 0.5
  const mate = ev && 'mate' in ev.score ? ev.score.mate : undefined
  const parts = five && ev && 'cp' in ev.score ? split(ev.fen, ev.pv, ev.score.cp).map((v) => v * sign || 0) : undefined
  const weights = parts?.map((v) => Math.exp(1.6 * Math.tanh(v / 10))) ?? [1, 1, 1, 1, 1]
  const all = weights.reduce((a, b) => a + b), share = view === 'w' ? white : 1 - white
  const label = !ev ? '' : mate !== undefined ? (ended ? 'Mat' : `M${Math.abs(mate)}`) : num(Math.round((ev.score as { cp: number }).cp / 10))
  const who = view === 'w' ? 'Blancs' : 'Noirs'

  return (
    <div className={'eval' + (flipped ? ' flip' : '')} onMouseLeave={() => setOpen(false)} onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}>
      <button className={'bar view-' + view} aria-expanded={open} aria-label={`Évaluation : ${label || 'calcul en cours'}`}
        onPointerEnter={(e) => e.pointerType === 'mouse' && setOpen(true)} onClick={() => setOpen(!open || matchMedia('(hover: hover)').matches)}>
        {!ev ? null : five
          ? FACTORS.map((f, i) => (
            <span key={i} className="part" style={{ flexGrow: (share * weights[i]) / all, background: f.color }} onPointerEnter={() => setHot(i)} onPointerDown={() => setHot(i)}>
              {parts && <b><Icon i={i} />{parts[i] ? num(parts[i]) : 'égal'}</b>}
            </span>
          ))
          : <span className="part" style={{ flexGrow: share, background: '#fff' }} />}
        {ev && <span className="rest" style={{ flexGrow: 1 - share }} />}
        <i />
        <em className={five ? (view === 'w' ? 'b chip' : 'w chip') : white >= 0.5 ? 'w' : 'b'}>{label}</em>
      </button>
      {open && (
        <div className="legend">
          <p>{!ev ? 'Stockfish calcule…' : mate !== undefined ? (ended ? 'Échec et mat.' : `Les ${mate > 0 ? 'Blancs' : 'Noirs'} ont un mat forcé en ${Math.abs(mate)}.`)
            : label === '0,0' ? 'Position égale.' : `Avantage aux ${white > 0.5 ? 'Blancs' : 'Noirs'}. 1,0 vaut environ un pion.`}</p>
          {five && (
            <>
              {parts && (
                <ul>{FACTORS.map((f, i) => (
                  <li key={i} className={i === hot ? 'hot' : ''} onPointerEnter={() => setHot(i)}>
                    <i style={{ background: f.color }} />{f.name}<b>{parts[i] ? num(parts[i]) : 'égal'}</b>
                  </li>))}
                </ul>
              )}
              <p><strong>{FACTORS[hot].name}.</strong> {FACTORS[hot].text}</p>
              <p className="soft">Le total vient de Stockfish. La répartition est une estimation.</p>
              <button onClick={() => set({ barSide: view === 'w' ? 'b' : 'w' })}>Vu des {who} : changer</button>
            </>
          )}
        </div>
      )}
    </div>
  )
}
