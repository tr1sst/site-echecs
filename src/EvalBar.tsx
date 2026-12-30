import { useMemo, useState, type ReactNode } from 'react'
import { FACTORS, split } from './factors'
import { win, type Score } from './levels'
import type { Settings } from './settings'

export type Eval = { fen: string; pv: string[]; score: Score } // score vu des Blancs
const num = (tenths: number) => (tenths > 0 ? '+' : tenths < 0 ? '−' : '') + (Math.abs(tenths) / 10).toFixed(1).replace('.', ',')
const Icon = ({ i }: { i: number }) =>
  i === 0 || i === 3 ? (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={i ? 'M9 9 4 4m0 4V4h4m7 5 5-5m0 4V4h-4M9 15l-5 5m0-4v4h4m7-5 5 5m0-4v4h-4' : 'M12 4v16m-5 0h10M4 7h16M4 7l-2 7h5L4 7m16 0-3 7h5l-2-7'} />
    </svg>
  ) : <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d={i === 1 ? 'M11 2h2v2h2v2h-2v2c4-2 8 0 7.500 4-.3 2-1.500 3.500-3 5h-11C5 15.500 3.800 14 3.500 12 3 8 7 6 11 8V6H9V4h2zM6 18.500h12V21H6z' : i === 2 ? 'M12 3a4 4 0 0 1 2.500 7.100c1 .2 1.500.7 1.500 1.400s-.6 1.100-1.500 1.200c.3 2.500 1.500 3.800 3 4.800V21h-11v-3.500c1.500-1 2.700-2.300 3-4.800-.9-.1-1.500-.5-1.500-1.200s.5-1.200 1.500-1.400A4 4 0 0 1 12 3z' : 'M7 21c0-5 4.500-6 4-9.500-1.500 2-3.500 2.500-5 3L4 12.500 7 7l.500-4L10 5c6 .5 8.500 4.500 8.500 10v6z'} /></svg>

/** Les cinq thèmes, toujours lisibles sous les boutons. Vu du camp `me`. */
export function Factors({ ev, me, head, neutral }: { ev?: Eval; me: 'w' | 'b'; head?: ReactNode; neutral?: boolean }) {
  const sign = me === 'w' ? 1 : -1, cp = ev && 'cp' in ev.score ? ev.score.cp : undefined, mate = ev && 'mate' in ev.score ? ev.score.mate * sign : 0
  const parts = useMemo(() => (ev && cp !== undefined ? split(ev.fen, ev.pv, cp).map((v) => v * sign || 0) : undefined), [ev?.fen, cp, sign]) // eslint-disable-line
  if (!ev && !head) return null
  const them = me === 'w' ? ['Les Blancs', 'Les Noirs'] : ['Les Noirs', 'Les Blancs']
  const total = cp === undefined ? 0 : Math.round((cp * sign) / 10)
  return (
    <section className="factors" aria-label="Détail de l’évaluation">
      {head}
      <p><strong>{neutral && (mate || Math.abs(total) > 3) ? `${them[(mate || total) > 0 ? 0 : 1]} ${mate ? 'ont un mat forcé' : 'ont l’avantage'}` : mate ? `Mat forcé ${mate > 0 ? 'pour toi' : 'contre toi'}` : total > 3 ? 'Tu as l’avantage' : total < -3 ? 'Ton adversaire a l’avantage' : 'Position équilibrée'}</strong>{!mate && <b>{total ? num(total) : 'égal'}</b>}</p>
      <ul>{FACTORS.map((f, i) => {
        const v = parts?.[i] ?? 0
        return (
          <li key={i} title={f.text}><em style={{ background: f.color }}><Icon i={i} /></em><span>{f.name}</span>
            <span className="gauge" aria-hidden><i style={{ background: f.color, transform: `scaleX(${Math.tanh(v / 25)})` }} /></span><b>{v ? num(v) : 'égal'}</b></li>
        )
      })}</ul>
      <p className="soft">La hauteur de la barre dit qui est mieux, les couleurs disent pourquoi. Chaque chiffre est une part du total, en pions. La répartition est une estimation.</p>
    </section>
  )
}

/** `classic` : noir et blanc quoi qu'il arrive. `me` : le camp dont la barre à cinq couleurs parle. `plain` : sans la fenêtre d'explication. */
export function EvalBar({ ev, ended, flipped, s, set, classic, me, plain }: {
  classic?: boolean; me?: 'w' | 'b'; plain?: boolean
  ev?: Eval; ended: boolean; flipped: boolean; s: Settings; set: (p: Partial<Settings>) => void
}) {
  const [open, setOpen] = useState(false)
  const [hot, setHot] = useState(0)
  const [side, setSide] = useState<'w' | 'b'>()
  const five = s.bar === 'five' && !classic, view = five ? side ?? me ?? s.barSide : 'w', sign = view === 'w' ? 1 : -1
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
      {open && !plain && (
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
              <button onClick={() => { const v = view === 'w' ? 'b' : 'w'; setSide(v); if (!me) set({ barSide: v }) }}>Vu des {who} : changer</button>
            </>
          )}
        </div>
      )}
    </div>
  )
}
