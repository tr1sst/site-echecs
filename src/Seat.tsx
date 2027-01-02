import type { Move } from 'chess.js'
import { useEffect, useState, type ReactNode } from 'react'
import { Avatar } from './Avatar'
import { Champion } from './Champion'
import { showTime } from './Clocks'
import { VALUE } from './facts'
import { load, pieceSrc, save, type Settings } from './settings'

const names = new Intl.DisplayNames('fr', { type: 'region' })
export const Flag = ({ c }: { c: string }) => <img className="flag" src={`/flags/${c}.svg`} alt={names.of(c.toUpperCase())} title={names.of(c.toUpperCase())} />
/** Pays des joueurs de légende. */
const LAND: Record<string, string> = { 'Bobby Fischer': 'us', 'Donald Byrne': 'us', 'Paul Morphy': 'us', 'Frank Marshall': 'us', 'Garry Kasparov': 'ru', 'Stepan Levitsky': 'ru', 'Veselin Topalov': 'bg', 'Adolf Anderssen': 'de', 'Jean Dufresne': 'de', 'Edward Lasker': 'de', 'Lionel Kieseritzky': 'ee', 'Akiba Rubinstein': 'pl', 'Georg Rotlewi': 'pl', 'Savielly Tartakower': 'pl', 'Miguel Najdorf': 'pl', Glucksberg: 'pl', 'George Alan Thomas': 'gb', 'Nigel Short': 'gb', 'Jan Timman': 'nl', 'Richard Réti': 'cz', 'Sire de Légal': 'fr', 'Saint-Brie': 'fr' }

/** Mon nom, ma photo et mon pays. Sans compte : « Toi », et la photo choisie ici. */
export function useMe() {
  const read = () => ({ name: load('pseudo', '') || 'Toi', photo: load('photo', ''), flag: load('pays', '') })
  const [me, setMe] = useState(read)
  useEffect(() => {
    if (me.flag || !localStorage.getItem('compte')) return
    let on = true
    void import('./server').then((m) => m.myself()).then((p) => { if (p) { save('pseudo', p.pseudo); save('pays', p.country); if (on) setMe(read()) } }, () => {})
    return () => { on = false }
  }, []) // eslint-disable-line
  return me
}

/** Au-dessus et au-dessous de l'échiquier : photo, nom, drapeau, prises et pendule. */
export function Seat({ name, face, flag, sub, side, moves = [], s, time, children }: { name: string; face?: ReactNode; flag?: string; sub?: ReactNode; side: 'w' | 'b'; moves?: Move[]; s: Settings; time?: { ms: number; on: boolean }; children?: ReactNode }) {
  const taken = moves.filter((m) => m.color === side && m.captured).map((m) => m.captured!).sort((a, b) => VALUE[b] - VALUE[a]), land = flag || LAND[name]
  return (
    <div className="player">
      {face ?? <Avatar name={name} />}<strong>{name}</strong>{land && <Flag c={land} />}{sub && <span className="soft">{sub}</span>}
      <span className="taken" aria-label={taken.length ? `${taken.length} pièces prises` : undefined}>{taken.map((t, i) => <img key={i} src={pieceSrc(s.pieces, (side === 'w' ? 'b' : 'w') + t.toUpperCase())} alt="" />)}</span>
      {time && <time className={(time.on ? 'on' : '') + (time.ms < 20_000 ? ' low' : '')}>{showTime(time.ms)}</time>}{children}
    </div>
  )
}
export const legend = (name: string) => <Champion name={name} />
