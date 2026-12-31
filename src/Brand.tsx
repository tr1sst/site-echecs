import { useId } from 'react'

import { BODY, TICK, WORD } from './marque'

export const HALF = <><circle cx="50" cy="9" r="8" /><path d={BODY} /><rect x="29" y="75" width="42" height="8" rx="4" /><rect x="17" y="87" width="66" height="12" rx="6" /></>
/** Le logo InCheck. Ses couleurs suivent le thème clair ou sombre. */
export function Brand() {
  const id = useId()
  return (
    <a className="brand" href="#accueil" aria-label="InCheck, accueil">
      <svg viewBox="0 0 784 238" aria-hidden>
        <defs>
          <clipPath id={id + 'g'}><rect width="50" height="100" /></clipPath><clipPath id={id + 'd'}><rect x="50" width="50" height="100" /></clipPath>
          <mask id={id + 'm'} maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="100"><rect width="100" height="100" fill="#fff" /><path d={TICK} stroke="#000" strokeWidth="6.5" strokeLinecap="round" strokeLinejoin="round" fill="none" /></mask>
        </defs>
        <g transform="translate(-22 4) scale(2.3)"><g mask={`url(#${id}m)`}><g className="left" clipPath={`url(#${id}g)`}>{HALF}</g><g className="right" clipPath={`url(#${id}d)`}>{HALF}</g></g></g>
        <path className="in" d={WORD[0]} />
        <path className="check" d={WORD[1]} />
      </svg>
    </a>
  )
}
