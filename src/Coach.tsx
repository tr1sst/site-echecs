import type { ReactNode } from 'react'
import type { Cat } from './coach'
import { coach } from './coachs'

export type Mood = 'calm' | 'happy' | 'wow' | 'worry' | 'think'
export const moodOf = (c?: Cat): Mood => (!c ? 'think' : c === 'brilliant' || c === 'great' ? 'wow' : c === 'mistake' || c === 'blunder' || c === 'missed' ? 'worry' : c === 'inaccuracy' ? 'calm' : 'happy')

const MOUTH: Record<Mood, string> = { calm: 'M43 47q7 3 14 0', happy: 'M40 45q10 12 20 0', wow: 'M46 47a4 5 0 1 0 8 0a4 5 0 1 0-8 0', worry: 'M42 50q8-6 16 0', think: 'M45 48h9' }
const BROW: Record<Mood, string> = { calm: 'M34 25h9M57 25h9', happy: 'M33 24q5-4 10 0M57 24q5-4 10 0', wow: 'M33 20q5-5 10 0M57 20q5-5 10 0', worry: 'M33 26l10-4M57 22l10 4', think: 'M33 25h10M57 21q5-4 10 0' }
/** Ce qui distingue chaque animal : derrière la tête, puis devant. */
const LOOK: Record<string, [ReactNode, ReactNode]> = {
  gaston: [null, null],
  filou: [<path className="body" d="M23 34 20-3l27 15zM77 34l3-37-27 15z" />, <><path className="tone" d="M23 40q17 0 27 9 10-9 27 0-6 19-27 19T23 40z" /><circle className="ink" cx="50" cy="43" r="3" /></>],
  hector: [<path className="body" d="M23 32 24 2l24 10zM77 32 76 2 52 12z" />, <><circle className="tone" cx="38" cy="35" r="13" /><circle className="tone" cx="62" cy="35" r="13" /><path className="ink" d="m45 43 5 11 5-11z" /></>],
  bruno: [<><circle className="body" cx="27" cy="14" r="12" /><circle className="body" cx="73" cy="14" r="12" /><circle className="tone" cx="27" cy="14" r="6" /><circle className="tone" cx="73" cy="14" r="6" /></>, <><ellipse className="tone" cx="50" cy="48" rx="15" ry="12" /><ellipse className="ink" cx="50" cy="42" rx="4" ry="3" /></>],
  zip: [<><ellipse className="body" cx="38" cy="0" rx="8" ry="21" transform="rotate(-9 38 0)" /><ellipse className="body" cx="62" cy="0" rx="8" ry="21" transform="rotate(12 62 0)" /><ellipse className="tone" cx="38" cy="0" rx="3.500" ry="14" transform="rotate(-9 38 0)" /><ellipse className="tone" cx="62" cy="0" rx="3.500" ry="14" transform="rotate(12 62 0)" /></>, <path className="ink" d="m47 41 3 3 3-3z" />],
  mina: [<path className="body" d="M24 32 25 4l20 9zM76 32 75 4l-20 9z" />, <><path className="ink" d="m47 41 3 3 3-3z" /><path className="line thin" d="M36 46l-19-3M36 50l-18 4M64 46l19-3M64 50l18 4" /></>],
  leo: [<path className="tone" d="M50-4 61 1l12-2 5 11 11 6-1 12 7 10-8 9-1 12-12 3-8 9H34l-8-9-12-3-1-12-8-9 7-10-1-12 11-6 5-11 12 2z" />, <path className="ink" d="m45 40 5 5 5-5z" />],
  tao: [<><ellipse className="tone" cx="50" cy="88" rx="47" ry="27" /><path className="line thin" d="M20 84 36 66M80 84 64 66" /></>, null],
}
/** Le coach : il cligne des yeux, regarde le plateau et réagit à tes coups. */
export const Face = ({ mood = 'calm', who = coach().id }: { mood?: Mood; who?: string }) => (
  <svg key={who + mood} className={'face ' + mood} viewBox="0 0 100 100" aria-hidden>
    {LOOK[who][0]}
    <path className="body" d="M22 98c2-16 12-20 17-32h22c5 12 15 16 17 32z" /><rect className="body" x="29" y="60" width="42" height="9" rx="4.500" />
    <circle className="body" cx="50" cy="36" r="27" />
    {LOOK[who][1]}
    <g className="eyes"><circle cx="39" cy="35" r="5" /><circle cx="61" cy="35" r="5" /></g>
    {who !== 'hector' && <path className="line" d={MOUTH[mood]} transform={who === 'gaston' || who === 'tao' ? undefined : 'translate(10 13) scale(.8)'} />}<path className="line" d={BROW[mood]} />
  </svg>
)
export const Says = ({ mood, children }: { mood?: Mood; children: ReactNode }) => <div className="says"><Face mood={mood} /><div className="bubble">{children}</div></div>
