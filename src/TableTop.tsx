import { useEffect, useState, type ReactNode } from 'react'
import { showTime } from './Clocks'
import { Icon } from './Icon'

type Side = 'w' | 'b'
/** Le téléphone posé à plat entre deux joueurs : chacun a ses pièces, sa pendule et ses boutons dans son sens. */
export function TableTop({ board, turn, check, over, time, n, onUndo, onDraw, onResign, onNew, children }: {
  board: ReactNode; turn: Side; check: boolean; over?: string; time?: (c: Side) => { ms: number; on: boolean }; n: number
  onUndo: () => void; onDraw: () => void; onResign: (c: Side) => void; onNew: () => void; children?: ReactNode
}) {
  const [ask, setAsk] = useState<{ to: Side; what: 'draw' | 'resign' }>()
  useEffect(() => setAsk(undefined), [n, over])
  // L'écran reste allumé pendant qu'on réfléchit.
  useEffect(() => {
    let lock: { release(): Promise<void> } | undefined, on = true
    const hold = () => { if (!document.hidden) navigator.wakeLock?.request('screen').then((l) => { if (on) lock = l; else void l.release() }, () => {}) }
    hold(); document.addEventListener('visibilitychange', hold)
    return () => { on = false; document.removeEventListener('visibilitychange', hold); void lock?.release(); if (document.fullscreenElement) void document.exitFullscreen() }
  }, [])
  const rim = (c: Side) => {
    const t = time?.(c), other = c === 'w' ? 'b' : 'w', asked = ask?.to === c && !over
    return (
      <section className={'rim' + (c === 'b' ? ' far' : '') + (turn === c && !over ? ' on' : '')} aria-label={c === 'w' ? 'Blancs' : 'Noirs'}>
        <p><strong>{c === 'w' ? 'Blancs' : 'Noirs'}</strong><span>{over ?? (asked ? (ask.what === 'draw' ? 'Nulle proposée. Tu acceptes ?' : 'Tu abandonnes vraiment ?') : turn === c ? (check ? 'Échec au roi !' : 'À toi de jouer') : ' ')}</span></p>
        {t && <time className={(t.on ? 'on' : '') + (t.ms < 20_000 ? ' low' : '')}>{showTime(t.ms)}</time>}
        <div className="acts">
          {asked ? <><button className="main" onClick={() => { setAsk(undefined); if (ask.what === 'draw') onDraw(); else onResign(c) }}>Oui</button><button onClick={() => setAsk(undefined)}>Non</button></>
            : over ? <button className="main" onClick={onNew}><Icon name="plus" />Nouvelle partie</button> : <>
              <button disabled={!n} onClick={onUndo}><Icon name="undo" />Retour</button>
              <button disabled={n < 2} onClick={() => setAsk({ to: other, what: 'draw' })}><Icon name="draw" />Nulle</button>
              <button disabled={n < 2} onClick={() => setAsk({ to: c, what: 'resign' })}><Icon name="flag" />Abandon</button></>}
          {c === 'w' && <a className="button" href="#accueil"><Icon name="close" />Quitter</a>}
        </div>
      </section>
    )
  }
  return <main className="tabletop">{rim('b')}<div className="flat">{board}</div>{rim('w')}{children}</main>
}
