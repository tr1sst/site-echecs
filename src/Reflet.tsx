import { createContext, Fragment, useContext, type ReactNode } from 'react'
import { phrases, zones, type Zone } from './cases'
import type { Cat } from './coach'
import { Icon } from './Icon'
import { load } from './settings'

export type Mood = 'calm' | 'happy' | 'wow' | 'worry' | 'think'
export const moodOf = (c?: Cat): Mood => (!c ? 'think' : c === 'brilliant' || c === 'great' ? 'wow' : c === 'mistake' || c === 'blunder' || c === 'missed' ? 'worry' : c === 'inaccuracy' ? 'calm' : 'happy')

/** Ses mots, courts : l'échiquier montre le reste. */
const WORDS: Record<Mood | 'hint' | 'win' | 'lose' | 'draw', string[]> = {
  happy: ['Bien vu.', 'Bon coup.', 'Oui, c’est ça.'], wow: ['Superbe.', 'Celui-là, je le retiens.'], calm: ['Il y avait mieux.', 'Presque.'], worry: ['Regardons ce moment.', 'Il y a mieux à trouver.'], think: ['Un instant…'],
  hint: ['Un premier indice.', 'Un indice plus précis.'], win: ['Tu t’es dépassé.'], lose: ['La prochaine sera la bonne.'], draw: ['À égalité avec toi-même.'],
}
export const line = (when: keyof typeof WORDS, n = 0) => WORDS[when][n % WORDS[when].length]
export const DOUBLE = 'Ton double', BOT = 'Ordinateur'
/** Vrai pendant une partie contre l'ordinateur : c'est lui qui parle, pas ton double. */
export const Versus = createContext(false)

/** Ton double : ta photo ou ton initiale, comme dans un miroir. */
export function Face({ live }: { live?: boolean }) {
  const bot = useContext(Versus)
  if (bot) return <span className="face bot" aria-hidden><Icon name="bot" /></span>
  const photo = load<string>('photo', ''), name = load<string>('pseudo', '')
  return <span className={'face reflet' + (live ? ' grand' : '')} aria-hidden>{photo ? <img src={photo} alt="" /> : <svg viewBox="0 0 100 100"><g>{name ? <text x="50" y="69" textAnchor="middle">{name[0].toUpperCase()}</text> : <path d="M50 20a14 14 0 0 1 8 25.500c1 9 4.500 16 11 23.500H31c6.500-7.500 10-14.500 11-23.500A14 14 0 0 1 50 20zM28 73h44v8H28z" />}</g></svg>}</span>
}
export const Says = ({ children }: { mood?: Mood; children: ReactNode; quiet?: boolean }) => <div className="says"><Face /><div className="bubble">{children}</div></div>

const KEY = /((?:[RDTFC][a-h1-8]?x?[a-h][1-8]|[a-h]x[a-h][1-8]|(?<![a-zà-ÿ])[a-h][1-8])(?:=[DTFC])?[+#]?(?![a-z0-9])|O-O(?:-O)?|mat forcé(?: en \d+ coups)?|échec et mat|tu (?:perds|gagnes) [^.,:;]+)/g
const strong = (t: string) => t.split(KEY).map((x, i) => (i % 2 ? <b key={i}>{x}</b> : x))
/** Un texte à trois niveaux : l'essentiel en gras, la suite en plus petit, le reste à la demande. */
/** Le même texte, où chaque case nommée porte la couleur qu'elle a sur l'échiquier. */
const tint = (t: string, list?: Zone[]) => {
  if (!list?.length) return strong(t)
  let at = 0
  const out: ReactNode[] = []
  for (const z of zones(t, list[0].turn)) { const same = list.find((x) => x.key === z.key); if (!same) continue; out.push(<Fragment key={at}>{strong(t.slice(at, z.at))}</Fragment>, <mark key={'z' + z.at} className={'z' + same.tone}>{t.slice(z.at, z.end)}</mark>); at = z.end }
  return [...out, <Fragment key="fin">{strong(t.slice(at))}</Fragment>]
}
export const Tinted = ({ children, on }: { children: string; on?: Zone[] }) => <>{tint(children, on)}</>
export function Talk({ children, small, keep = 1, on }: { children: string; small?: string; keep?: number; /** Les cases coloriées sur l'échiquier d'à côté. */ on?: Zone[] }) {
  const all = phrases(children), [lead, ...rest] = all, more = rest.slice(keep)
  return (
    <div className="talk">
      {small && <small className="said">{small}</small>}
      <p className={lead.length > 95 ? 'lead long' : 'lead'}>{lead.length > 95 || on?.length ? tint(lead, on) : lead}</p>
      {rest.length > 0 && <p>{tint(rest.slice(0, keep).join(' '), on)}</p>}
      {more.length > 0 && <details key={children}><summary>En savoir plus</summary><p>{tint(more.join(' '), on)}</p></details>}
    </div>
  )
}
