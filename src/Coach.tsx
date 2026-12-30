import type { ReactNode } from 'react'
import type { Cat } from './coach'
import { coach } from './coachs'

export type Mood = 'calm' | 'happy' | 'wow' | 'worry' | 'think'
export const moodOf = (c?: Cat): Mood => (!c ? 'think' : c === 'brilliant' || c === 'great' ? 'wow' : c === 'mistake' || c === 'blunder' || c === 'missed' ? 'worry' : c === 'inaccuracy' ? 'calm' : 'happy')

const COLOR: Record<string, string> = { gaston: '#4ab4fe', filou: '#14c9ac', hector: '#a689fb', bruno: '#fece3c', zip: '#fd7079', mina: '#68e794', leo: '#6fb6fd', tao: '#fd9e5c' }
/** Le portrait du coach. Son humeur se lit dans son mouvement et dans ses mots. */
export const Face = ({ mood = 'calm', who = coach().id }: { mood?: Mood; who?: string }) => <img key={who + mood} className={'face ' + mood} src={`/coachs/${who}.webp`} alt="" width="316" height="316" />

export const Says = ({ mood, children }: { mood?: Mood; children: ReactNode }) => <div className="says"><Face mood={mood} /><div className="bubble">{children}</div></div>
export const tint = (who: string) => `color-mix(in srgb, ${COLOR[who]} 42%, #fff)`

const KEY = /((?:[RDTFC][a-h1-8]?x?[a-h][1-8]|[a-h]x[a-h][1-8]|(?<![a-zà-ÿ])[a-h][1-8])(?:=[DTFC])?[+#]?(?![a-z0-9])|O-O(?:-O)?|mat forcé(?: en \d+ coups)?|échec et mat|tu (?:perds|gagnes) [^.,:;]+)/g
const strong = (t: string) => t.split(KEY).map((x, i) => (i % 2 ? <b key={i}>{x}</b> : x))
/** Un texte à trois niveaux : l'essentiel en gras, la suite en plus petit, le reste à la demande. */
export function Talk({ children, small, keep = 1 }: { children: string; small?: string; keep?: number }) {
  const all = (children.match(/[^]+?(?:[.!?…]+(?=\s+[A-ZÀ-ÝŒ«])|$)/g) ?? [children]).map((x) => x.trim()).filter(Boolean), [lead, ...rest] = all, more = rest.slice(keep)
  return (
    <div className="talk">
      {small && <small>{small}</small>}
      <p className={lead.length > 95 ? 'lead long' : 'lead'}>{lead.length > 95 ? strong(lead) : lead}</p>
      {rest.length > 0 && <p>{strong(rest.slice(0, keep).join(' '))}</p>}
      {more.length > 0 && <details key={children}><summary>En savoir plus</summary><p>{strong(more.join(' '))}</p></details>}
    </div>
  )
}
