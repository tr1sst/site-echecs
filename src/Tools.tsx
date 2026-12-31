import { useState, type ReactNode } from 'react'
import { Icon } from './Icon'

/** En haut d'une partie sur téléphone : le menu se cache, il reste de quoi sortir et régler. */
export const Bar = ({ title, sub }: { title: string; sub?: string }) => (
  <header className="gamebar"><a href="#accueil" aria-label="Quitter l’écran de jeu"><svg className="icon" viewBox="0 0 24 24" aria-hidden><path d="M20 12H5M11 5l-7 7 7 7" /></svg></a><p><strong>{title}</strong>{sub && <small>{sub}</small>}</p><a href="#parametres" aria-label="Paramètres"><Icon name="gear" /></a></header>
)

/** Les gros boutons sous l'échiquier : abandonner ou proposer nulle, demander un indice, revenir en arrière. */
export function Tools({ start, onQuit, onDraw, onHint, hints = 0, busy, onBack, children }: { start?: boolean; onQuit?: () => void; onDraw?: () => void; onHint?: () => void; hints?: number; busy?: boolean; onBack?: () => void; children?: ReactNode }) {
  const [ask, setAsk] = useState(false), next = ['Un indice', 'Un deuxième indice', 'Montre-moi le coup', 'Tout est montré'][hints]
  if (ask && onQuit) return (
    <div className="big3 choice" role="group" aria-label="Finir la partie">
      <button className="sure" autoFocus onClick={() => { setAsk(false); onQuit() }}><Icon name="flag" />Abandonner</button>
      {onDraw && <button onClick={() => { setAsk(false); onDraw() }}><Icon name="draw" />Proposer nulle</button>}
      <button onClick={() => setAsk(false)}><Icon name="close" />Continuer</button>
    </div>
  )
  return (
    <div className="big3">
      {onQuit && <button aria-label={start ? 'Annuler la partie' : 'Abandonner ou proposer nulle'} onClick={() => (start ? onQuit() : setAsk(true))}><Icon name={start ? 'close' : 'flag'} />{start ? 'Annuler' : 'Abandon'}</button>}
      {onHint && <button className="lamp" aria-label={next} title={next} disabled={busy || hints > 2} onClick={onHint}><Icon name="bulb" /><span>Indice<i aria-hidden>{[0, 1, 2].map((i) => <b key={i} className={i < hints ? 'on' : ''} />)}</i></span></button>}
      {onBack && <button aria-label="Revenir en arrière" onClick={onBack}><Icon name="undo" />Retour</button>}
      {children}
    </div>
  )
}
