import { show } from './Fx'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Board } from './Board'
import { CATS } from './coach'
import { line, Says } from './Reflet'
import { moments } from './judge'
import type { Judged } from './progress'
import { french, replay } from './rules'
import type { Settings } from './settings'
import { Share, type Shot } from './Share'
import { buzz } from './sound'

/** Le moment fort, rejoué en boucle comme un ralenti. */
function Clip({ all, at, s, flipped }: { all: Judged[]; at: number; s: Settings; flipped: boolean }) {
  const from = Math.max(0, at - 3), to = Math.min(all.length - 1, at + 1)
  const [n, setN] = useState(from - 1), key = n === at, x = all[at]
  useEffect(() => {
    const t = setTimeout(() => setN(n >= to ? from - 1 : n + 1), key ? 2200 : n >= to ? 1600 : n < from ? 900 : 750)
    return () => clearTimeout(t)
  }, [n]) // eslint-disable-line
  const m = all[n]?.move
  return (
    <figure className={'clip' + (key ? ' key' : '')}>
      <Board fen={m?.after ?? all[from].move.before} last={m} flipped={flipped} s={{ ...s, coords: false, speed: s.speed && (n === at ? 520 : 300) }} badge={key && x.verdict ? { sq: x.move.to, cat: x.verdict.cat } : undefined} />
      <figcaption><strong>Moment fort</strong><span>{french(x.move.san)}, {CATS[x.verdict!.cat].name.toLowerCase()}</span></figcaption>
    </figure>
  )
}

/** Le menu de fin de partie, posé sur l'échiquier. */
export function End({ title, why, share, elo, delta, all, total, me, s, flipped, won, onReview, onClose, children, bot, extra }: { bot?: boolean; extra?: ReactNode;
  title: string; why: string; share?: { sans: string[]; foe?: string }; elo?: number; delta?: number; all: Judged[]; total: number; me?: 'w' | 'b'; s: Settings; flipped: boolean; won?: boolean
  onReview?: () => void; onClose: () => void; children: ReactNode
}) {
  const ready = all.filter((x) => x.verdict).length, done = ready === total && total > 0
  const { best } = done ? moments(all, me) : { best: undefined }
  const last = useMemo(() => (total > 0 && share ? replay(share.sans) : undefined), [total, share?.sans.length])
  const [sharing, setSharing] = useState(false), kinds: Shot[] = !share || (won === undefined && !best) ? [] : [
    ...(won && me && share.sans.length ? [{ name: 'Ma victoire', title: 'Victoire !', text: `${share.sans.at(-1)!.endsWith('#') ? `Échec et mat en ${Math.ceil(share.sans.length / 2)} coups` : why.replace(/^Tu as gagné /, 'Gagné ').replace(/\.$/, '')}${share.foe ? `, contre ${share.foe}` : ''}`, sans: share.sans }] : []),
    ...(best ? [{ name: me ? 'Mon plus beau coup' : 'Le plus beau coup', title: me ? 'Mon plus beau coup' : 'Le plus beau coup', text: `${french(best.move.san)}${share.foe ? `, contre ${share.foe}` : ''}`, sans: share.sans.slice(0, best.i + 1) }] : [])]
  useEffect(() => { if (won && me && s.buzz) buzz('win') }, []) // eslint-disable-line
  useEffect(() => {
    const f = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    addEventListener('keydown', f)
    return () => removeEventListener('keydown', f)
  }, []) // eslint-disable-line
  // Avec un effet InCheck Plus, on laisse d'abord voir le final sur l'échiquier.
  const [up, setUp] = useState(s.effect === 'aucun')
  useEffect(() => {
    if (up) return
    let t = window.setTimeout(() => { const w = show.until - performance.now(); if (w > 0) t = window.setTimeout(() => setUp(true), w); else setUp(true) }, 40)
    return () => clearTimeout(t)
  }, []) // eslint-disable-line
  if (!up) return null
  return (
    <div className="veil" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <section className="end" role="dialog" aria-modal="true" aria-label="Fin de partie">
        <button className="x" aria-label="Fermer" onClick={onClose}>×</button>
        <h2>{title}</h2><p className="soft">{why}</p>
        {elo !== undefined && <p className="elo"><b>{elo}</b>{!!delta && <span>{delta < 0 ? '−' : '+'}{Math.abs(delta)}</span>}</p>}
        {extra}
        {/* La position finale tient la place du moment fort : rien ne bouge sous le doigt quand il arrive. */}
        {best ? <Clip all={all} at={best.i} s={s} flipped={flipped} /> : last && <figure className="clip"><Board fen={last.fen()} last={last.history({ verbose: true }).at(-1)} flipped={flipped} s={{ ...s, coords: false }} /><figcaption><strong>Position finale</strong></figcaption></figure>}
        {total > 0 && <Says mood={won === false ? 'calm' : 'happy'}>{!me ? 'Belle partie à tous les deux.' : bot && !won ? won === false ? 'La prochaine sera la bonne.' : 'Tu lui as tenu tête.' : bot ? 'Bien joué.' : line(won ? 'win' : won === false ? 'lose' : 'draw', total)}</Says>}
        {onReview && <button className="main big" onClick={onReview}>Bilan</button>}
        <div className="row three">{children}</div>
        {kinds.length > 0 && <button className="link" onClick={() => setSharing(true)}>Partager en image</button>}
      </section>
      {sharing && <Share kinds={kinds} flipped={me === 'b'} s={s} onClose={() => setSharing(false)} />}
    </div>
  )
}
