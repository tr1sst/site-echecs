import type { ReactNode } from 'react'
import type { Cat } from './coach'
import { coach } from './coachs'

export type Mood = 'calm' | 'happy' | 'wow' | 'worry' | 'think'
export const moodOf = (c?: Cat): Mood => (!c ? 'think' : c === 'brilliant' || c === 'great' ? 'wow' : c === 'mistake' || c === 'blunder' || c === 'missed' ? 'worry' : c === 'inaccuracy' ? 'calm' : 'happy')

const O = { strokeLinejoin: 'round', strokeLinecap: 'round' } as const, N = { ...O, fill: 'none', stroke: '#3a2f4a', strokeWidth: 3 } as const
const MOUTH: Record<Mood, ReactNode> = {
  calm: <path {...N} d="M-8 0q8 6 16 0" />, happy: <path {...O} fill="#a53a4a" d="M-10-2q10 3 20 0-2 13-10 13T-10-2z" />, wow: <ellipse {...O} fill="#a53a4a" cy="4" rx="6" ry="8" />,
  worry: <path {...N} d="M-8 5q8-8 16 0" />, think: <path {...N} d="M-6 2q7-2 12 1" />,
}
const BROW: Record<Mood, string> = { calm: 'M36 41q8-4 15-1M69 40q7-3 15 1', happy: 'M36 39q8-6 15-1M69 38q7-5 15 1', wow: 'M36 34q8-7 15-2M69 32q7-5 15 2', worry: 'M36 43q7-2 15-7M69 36q8 5 15 7', think: 'M36 42h15M69 35q8-5 15 0' }
type Look = { bg: string; coat: string; back?: ReactNode; head: ReactNode; front?: ReactNode; mouth?: [number, number]; iris?: string; bare?: boolean }
/** Chaque coach : couleurs, oreilles, tête, vêtements. */
const LOOK: Record<string, Look> = {
  gaston: { bg: '#8fb8ff', coat: '#e9efff', mouth: [87, .7],
    head: <><circle {...O} cx="60" cy="58" r="34" fill="#f8e6c4" /><circle cx="33" cy="68" r="6" fill="#f5a98f" /><circle cx="87" cy="68" r="6" fill="#f5a98f" /></>,
    front: <><path {...O} fill="#d9443f" d="M24 36C24 10 62 6 86 14c18 6 16 22 8 24-22-8-50-8-70-2z" /><path {...N} stroke="#b8322f" d="m62 10 3-8" strokeWidth="5" /><path {...O} fill="#7a4a2b" d="M60 72c-8-6-14 0-20 0-4 0-6-2-8-4 0 12 18 18 28 10 10 8 28 2 28-10-2 2-4 4-8 4-6 0-12-6-20 0z" /><path fill="none" stroke="#3565d6" strokeWidth="6" d="M22 112h76M26 124h68" /><path {...O} fill="#d9443f" d="M34 92q26 12 52 0l3 11q-29 12-58 0z" /></> },
  filou: { bg: '#5fd0c5', coat: '#e8762b', mouth: [86, .7], iris: '#2f9e5f',
    back: <><path {...O} fill="#f0802f" d="M25 50 20 4l34 22zM95 50l5-46-34 22z" /><path fill="#3a2a3f" d="m29 32-4-19 15 11zM91 32l4-19-15 11z" /></>,
    head: <><path {...O} fill="#f0802f" d="M22 46c10-28 66-28 76 0 6 22-18 48-38 50C40 94 16 68 22 46z" /><path fill="#fff" d="M23 56c18-2 30 6 37 20 7-14 19-22 37-20-2 22-22 38-37 38S25 78 23 56z" /><ellipse {...O} cx="60" cy="77" rx="6" ry="4.500" fill="#2a2340" /></>,
    front: <><path {...O} fill="#2f9e5f" d="M34 94q26 12 52 0l4 11q-30 13-60 0z" /><path {...O} fill="#2f9e5f" d="m76 106 14 18-18 2-6-17z" /></> },
  hector: { bg: '#b49cf5', coat: '#8a5a3b', iris: '#f5a623', bare: true,
    back: <path {...O} fill="#6f452c" d="M28 44 18 6l32 14zM92 44l10-38-32 14z" />,
    head: <><ellipse {...O} cx="60" cy="58" rx="40" ry="38" fill="#9a6640" /><path fill="#f3dcb5" d="M60 40c-10-14-36-8-34 16 2 20 24 26 34 12 10 14 32 8 34-12 2-24-24-30-34-16z" /></>,
    front: <><g {...N} stroke="#f2c230" strokeWidth="4"><circle cx="43" cy="57" r="15" /><circle cx="77" cy="57" r="15" /></g><path {...O} fill="#f7a93b" d="M52 66q8-5 16 0l-8 17z" /><path fill="none" stroke="#f3dcb5" strokeWidth="4" d="m40 112 6 5 6-5M54 122l6 5 6-5M68 112l6 5 6-5" /><path {...O} fill="#d9443f" d="m60 100-18-9v18zM60 100l18-9v18z" /></> },
  bruno: { bg: '#ffd257', coat: '#4378e0', mouth: [82, .8],
    back: <><circle {...O} cx="29" cy="28" r="15" fill="#a56a3c" /><circle {...O} cx="91" cy="28" r="15" fill="#a56a3c" /><circle cx="29" cy="28" r="7" fill="#eec79a" /><circle cx="91" cy="28" r="7" fill="#eec79a" /></>,
    head: <><circle {...O} cx="60" cy="58" r="38" fill="#a56a3c" /><ellipse {...O} cx="60" cy="78" rx="20" ry="16" fill="#f3d9b2" /><ellipse cx="60" cy="69" rx="7" ry="5" fill="#2a2340" /></>,
    front: <><path {...O} fill="#f3d9b2" d="M44 104h32v26H44z" /><circle {...O} cx="37" cy="104" r="4" fill="#ffe37a" /><circle {...O} cx="83" cy="104" r="4" fill="#ffe37a" /></> },
  zip: { bg: '#ff8fae', coat: '#43b581', mouth: [84, .8], iris: '#5b8cff',
    back: <><g transform="rotate(-10 42 20)"><ellipse {...O} cx="42" cy="10" rx="11" ry="30" fill="#fbf4ec" /><ellipse cx="42" cy="12" rx="5" ry="20" fill="#ffb3c6" /></g><g transform="rotate(14 78 20)"><ellipse {...O} cx="78" cy="10" rx="11" ry="30" fill="#fbf4ec" /><ellipse cx="78" cy="12" rx="5" ry="20" fill="#ffb3c6" /></g></>,
    head: <><circle {...O} cx="60" cy="62" r="35" fill="#fbf4ec" /><circle cx="35" cy="76" r="7" fill="#ffc2d1" /><circle cx="85" cy="76" r="7" fill="#ffc2d1" /><path {...O} fill="#ff7d9c" d="M55 72h10l-5 6z" /></>,
    front: <><path {...O} fill="#ffcf3f" d="M28 47q32-18 64 0v-10q-32-20-64 0z" /><path {...O} fill="#ffcf3f" d="m92 40 16-6-4 12-12 1z" /><path fill="none" stroke="#fff" strokeWidth="5" d="M38 104v22M82 104v22" /></> },
  mina: { bg: '#8edb7d', coat: '#7f86a3', mouth: [83, .7], iris: '#8bd450',
    back: <><path {...O} fill="#8f96b3" d="M24 50 22 6l32 22zM96 50l2-44-32 22z" /><path fill="#ffb3c6" d="m29 33-1-16 14 11zM91 33l1-16-14 11z" /></>,
    head: <><ellipse {...O} cx="60" cy="60" rx="39" ry="35" fill="#8f96b3" /><path {...N} stroke="#5d637f" strokeWidth="5" d="M60 27v13M48 29l2 9M72 29l-2 9" /><ellipse cx="50" cy="80" rx="12" ry="9" fill="#fff" /><ellipse cx="70" cy="80" rx="12" ry="9" fill="#fff" /><path {...O} fill="#ff7d9c" d="M55 71h10l-5 6z" /></>,
    front: <><path {...N} strokeWidth="2" d="M36 77 12 72M36 82l-22 5M84 77l24-5M84 82l22 5" /><path {...O} fill="#c94fd0" d="M35 94q25 10 50 0l1 8q-26 11-52 0z" /><circle {...O} cx="60" cy="107" r="7" fill="#ffd84d" /></> },
  leo: { bg: '#74c6ff', coat: '#f4b544', mouth: [82, .8],
    back: <g {...O} fill="#c2571f">{[...Array(12)].map((_, i) => <circle key={i} cx={60 + 38 * Math.sin((i * Math.PI) / 6)} cy={60 - 38 * Math.cos((i * Math.PI) / 6)} r="15" />)}<circle cx="60" cy="60" r="38" stroke="none" /></g>,
    head: <><circle {...O} cx="60" cy="60" r="33" fill="#f8c251" /><ellipse cx="51" cy="80" rx="11" ry="8" fill="#fff1cf" /><ellipse cx="69" cy="80" rx="11" ry="8" fill="#fff1cf" /><path {...O} fill="#7a3b1f" d="M53 69h14l-7 8z" /></>,
    front: <><path {...O} fill="#ffe04d" d="m38 24-6-24 16 11L60-6l12 17L88 0l-6 24z" /><circle cx="60" cy="14" r="4" fill="#e0482f" /></> },
  tao: { bg: '#ffb45c', coat: '#7cc36a', mouth: [78, 1],
    back: <><ellipse {...O} cx="60" cy="112" rx="58" ry="48" fill="#8a6a3c" /><path {...N} stroke="#5f4726" d="m16 92 18-14M104 92 86 78M12 114h16M108 114H92" /></>,
    head: <><ellipse {...O} cx="60" cy="56" rx="34" ry="37" fill="#8bd078" /><circle cx="34" cy="70" r="6" fill="#f5a98f" /><circle cx="86" cy="70" r="6" fill="#f5a98f" /><path {...N} strokeWidth="2.500" d="M57 68v1M63 68v1" /></>,
    front: <><g {...O} fill="#ff9ec4"><path d="M60 24C44 22 40 10 42 4c10 2 16 8 18 20zM60 24c16-2 20-14 18-20-10 2-16 8-18 20z" /><path fill="#ffc6dc" d="M60 24C50 14 54 2 60-4c6 6 10 18 0 28z" /></g><path {...O} fill="#fff" d="M38 94q22 12 44 0l3 9q-25 12-50 0z" /></> },
}
/** Le coach : il cligne des yeux, regarde le plateau et réagit à tes coups. */
export const Face = ({ mood = 'calm', who = coach().id }: { mood?: Mood; who?: string }) => {
  const c = LOOK[who], [y, k] = c.mouth ?? [0, 0]
  return (
    <svg key={who + mood} className={'face ' + mood} viewBox="0 0 120 120" aria-hidden>
      <circle cx="60" cy="60" r="60" fill={`color-mix(in srgb, ${c.bg} 62%, #fff)`} />
      <clipPath id={'rond-' + who}><path d="M-10-20h140v80a60 60 0 0 1-140 0z" transform="translate(8.400 8.400) scale(.86)" /><path d="M0-10h120v70a60 60 0 0 1-120 0z" /></clipPath>
      <g clipPath={`url(#rond-${who})`}><g transform="translate(9 15) scale(.85)">
        {c.back}
        <path {...O} fill={c.coat} d="M14 140c0-30 14-44 46-44s46 14 46 44z" />
        <ellipse cx="60" cy="97" rx="27" ry="9" fill="#2a2340" opacity=".18" />
        {c.head}
        {k > 0 && <g transform={`translate(60 ${y}) scale(${k})`}>{MOUTH[mood]}</g>}
        {c.front}
        <g className="eyes">{[44, 76].map((x) => <g key={x} className="look">
          {who === 'hector' && <circle cx={x - 1 + (x > 60 ? 2 : 0)} cy="57" r="11" fill="#ffd84d" />}
          <ellipse cx={x} cy="57" rx={mood === 'wow' ? 6 : 5} ry={mood === 'wow' ? 7.500 : 6} fill="#2a2340" /><circle cx={x + 1.800} cy="54.500" r="1.700" fill="#fff" />
        </g>)}</g>
        {who !== 'gaston' && mood !== 'calm' && mood !== 'happy' && <path {...N} d={BROW[mood]} />}
      </g></g>
    </svg>
  )
}
export const Says = ({ mood, children }: { mood?: Mood; children: ReactNode }) => <div className="says"><Face mood={mood} /><div className="bubble">{children}</div></div>
export const tint = (who: string) => `color-mix(in srgb, ${LOOK[who].bg} 45%, #fff)`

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
