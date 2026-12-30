import type { ReactNode } from 'react'
import type { Cat } from './coach'

export type Mood = 'calm' | 'happy' | 'wow' | 'worry' | 'think'
export const moodOf = (c?: Cat): Mood => (!c ? 'think' : c === 'brilliant' || c === 'great' ? 'wow' : c === 'mistake' || c === 'blunder' || c === 'missed' ? 'worry' : c === 'inaccuracy' ? 'calm' : 'happy')

const MOUTH: Record<Mood, string> = { calm: 'M43 47q7 3 14 0', happy: 'M40 45q10 12 20 0', wow: 'M46 47a4 5 0 1 0 8 0a4 5 0 1 0-8 0', worry: 'M42 50q8-6 16 0', think: 'M45 48h9' }
const BROW: Record<Mood, string> = { calm: 'M34 25h9M57 25h9', happy: 'M33 24q5-4 10 0M57 24q5-4 10 0', wow: 'M33 20q5-5 10 0M57 20q5-5 10 0', worry: 'M33 26l10-4M57 22l10 4', think: 'M33 25h10M57 21q5-4 10 0' }
/** Le coach : un pion qui cligne des yeux, regarde le plateau et réagit à tes coups. */
export const Face = ({ mood = 'calm' }: { mood?: Mood }) => (
  <svg key={mood} className={'face ' + mood} viewBox="0 0 100 100" aria-hidden>
    <path className="body" d="M22 98c2-16 12-20 17-32h22c5 12 15 16 17 32z" /><rect className="body" x="29" y="60" width="42" height="9" rx="4.500" />
    <circle className="body" cx="50" cy="36" r="27" />
    <g className="eyes"><circle cx="39" cy="35" r="5" /><circle cx="61" cy="35" r="5" /></g>
    <path className="line" d={MOUTH[mood]} /><path className="line" d={BROW[mood]} />
  </svg>
)
export const Says = ({ mood, children }: { mood?: Mood; children: ReactNode }) => <div className="says"><Face mood={mood} /><div className="bubble">{children}</div></div>
