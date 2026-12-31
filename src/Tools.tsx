import { useState } from 'react'
import { Icon } from './Icon'

/** Les trois gros boutons sous l'échiquier : abandonner, demander un indice, revenir en arrière. */
export function Tools({ onQuit, onHint, hints = 0, busy, onBack }: { onQuit?: () => void; onHint?: () => void; hints?: number; busy?: boolean; onBack?: () => void }) {
  const [sure, setSure] = useState(false), next = ['Un indice', 'Un deuxième indice', 'Montre-moi le coup', 'Tout est montré'][hints]
  return (
    <div className="big3">
      {onQuit && <button className={sure ? 'sure' : ''} aria-label="Abandonner" title="Abandonner" onBlur={() => setSure(false)} onClick={() => (sure ? (setSure(false), onQuit()) : setSure(true))}>{sure ? 'Abandonner ?' : <Icon name="flag" />}</button>}
      {onHint && <button className="lamp" aria-label={next} title={next} disabled={busy || hints > 2} onClick={onHint}><Icon name="bulb" /><i aria-hidden>{[0, 1, 2].map((i) => <b key={i} className={i < hints ? 'on' : ''} />)}</i></button>}
      {onBack && <button aria-label="Revenir en arrière" title="Revenir en arrière" onClick={onBack}><Icon name="undo" /></button>}
    </div>
  )
}
