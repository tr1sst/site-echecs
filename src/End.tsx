import { useEffect, useState, type ReactNode } from 'react'
import { Board } from './Board'
import { CATS, isError, type Cat } from './coach'
import { line, Says } from './Reflet'
import { Badge, strength } from './Panneau'
import { moments } from './judge'
import { streaks, type Judged } from './progress'
import { french } from './rules'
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
export function End({ title, why, share, elo, delta, all, total, me, s, flipped, won, inquiry, onReview, onClose, children, bot, extra }: { bot?: boolean; extra?: ReactNode;
  title: string; why: string; share?: { sans: string[]; foe?: string }; elo?: number; delta?: number; all: Judged[]; total: number; me?: 'w' | 'b'; s: Settings; flipped: boolean; won?: boolean
  inquiry?: boolean; onReview?: () => void; onClose: () => void; children: ReactNode
}) {
  const ready = all.filter((x) => x.verdict).length, done = ready === total && total > 0, mine = all.filter((x) => (!me || x.move.color === me) && x.verdict)
  const { best } = done ? moments(all, me) : { best: undefined }
  const count = (Object.keys(CATS) as Cat[]).filter((c) => !isError(c) && c !== 'book').map((c) => [c, mine.filter((x) => x.verdict!.cat === c).length] as const).filter(([, n]) => n).slice(0, 3)
  const [sharing, setSharing] = useState(false), kinds: Shot[] = !share || (won === undefined && !best) ? [] : [
    ...(won && me ? [{ name: 'Ma victoire', title: 'Victoire !', text: `${share.sans.at(-1)!.endsWith('#') ? `Échec et mat en ${Math.ceil(share.sans.length / 2)} coups` : why.replace(/^Tu as gagné /, 'Gagné ').replace(/\.$/, '')}${share.foe ? `, contre ${share.foe}` : ''}`, sans: share.sans }] : []),
    ...(best ? [{ name: me ? 'Mon plus beau coup' : 'Le plus beau coup', title: me ? 'Mon plus beau coup' : 'Le plus beau coup', text: `${french(best.move.san)}${share.foe ? `, contre ${share.foe}` : ''}`, sans: share.sans.slice(0, best.i + 1) }] : [])]
  useEffect(() => { if (won && me && s.buzz) buzz('win') }, []) // eslint-disable-line
  useEffect(() => {
    const f = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    addEventListener('keydown', f)
    return () => removeEventListener('keydown', f)
  }, []) // eslint-disable-line
  return (
    <div className="veil" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <section className="end" role="dialog" aria-modal="true" aria-label="Fin de partie">
        <button className="x" aria-label="Fermer" onClick={onClose}>×</button>
        <h2>{title}</h2><p className="soft">{why}</p>
        {elo !== undefined && <p className="elo"><b>{elo}</b>{!!delta && <span>{delta < 0 ? '−' : '+'}{Math.abs(delta)}</span>}</p>}
        {extra}
        {best && <Clip all={all} at={best.i} s={s} flipped={flipped} />}
        {total > 0 && <Says mood={!done ? 'think' : won === false ? 'calm' : 'happy'}>{!done ? <>Je regarde ta partie… {ready} sur {total}</> : <>{me && <><strong>{bot && !won ? won === false ? 'La prochaine sera la bonne.' : 'Tu lui as tenu tête.' : bot ? 'Bien joué.' : line(won ? 'win' : won === false ? 'lose' : 'draw', total)}</strong> </>}{me ? strength(mine.map((x) => x.verdict!), streaks(mine).top) : 'Belle partie à tous les deux.'}</>}</Says>}
        {done && count.length > 0 && <ul className="counts">{count.map(([c, n]) => <li key={c}><span><Badge cat={c} /><b>{n}</b></span>{CATS[c].name}</li>)}</ul>}
        {onReview && <button className="main big" onClick={onReview}>{inquiry ? 'Mener l’enquête' : 'Voir le film de la partie'}</button>}
        <div className="row three">{children}</div>
        {kinds.length > 0 && <button className="link" onClick={() => setSharing(true)}>Partager en image</button>}
      </section>
      {sharing && <Share kinds={kinds} flipped={me === 'b'} s={s} onClose={() => setSharing(false)} />}
    </div>
  )
}
