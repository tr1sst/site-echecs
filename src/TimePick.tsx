import { useState } from 'react'
import type { Pace } from './Clocks'
import { habit, recents } from './rythme'

const MINUTES = [0.5, 1, 1.5, 2, 3, 4, 5, 6, 7, 8, 10, 12, 15, 20, 25, 30, 40, 45, 60, 90, 120, 150, 180]
const FOUR = [[3, 0], [5, 0], [10, 0], [15, 10]]
const QUICK = [[1, 0], [2, 1], [3, 0], [3, 2], [5, 0], [5, 3], [10, 0], [10, 5], [15, 10], [30, 0]]
const show = (m: number) => (m === .5 ? '½' : String(m).replace('.', ','))

/** Le temps de jeu : deux curseurs et dix cadences courantes. `free` : on peut aussi jouer sans limite. */
export function TimePick({ value, onPick, free }: { value?: Pace; onPick: (p?: Pace) => void; free?: boolean }) {
  const { base, inc } = value ?? habit(), [last] = useState(recents), four = FOUR.some(([b, i]) => b * 60 === base && i === inc) || last.some((p) => p.base === base && p.inc === inc), [more, setMore] = useState(!four), set = (p: Partial<Pace>) => onPick({ base, inc, ...p })
  return (
    <div className="timepick">
      {free && <div className="kinds" role="group" aria-label="Temps de jeu"><button type="button" aria-pressed={!value} onClick={() => onPick()}>Sans limite</button><button type="button" aria-pressed={!!value} onClick={() => set({})}>Avec pendule</button></div>}
      {(value || !free) && <>
        {last.length > 0 && <div className="recent"><p><svg className="icon" viewBox="0 0 24 24" aria-hidden><path d="M4 5v5h5M4.500 10a8 8 0 1 1-.5 4M12 8v4.500l3 2" /></svg>Récent</p>
          <div className="paces" role="group" aria-label="Tes temps récents">{last.map((p) => <button type="button" key={p.base + '+' + p.inc} aria-pressed={p.base === base && p.inc === inc} onClick={() => { setMore(false); onPick(p) }}>{show(p.base / 60)}+{p.inc}</button>)}</div></div>}
        <div className="paces" role="group" aria-label="Temps par joueur">{FOUR.map(([b, i]) => <button type="button" key={b + '+' + i} aria-pressed={!more && b * 60 === base && i === inc} onClick={() => { setMore(false); onPick({ base: b * 60, inc: i }) }}>{b}+{i}</button>)}<button type="button" aria-pressed={more} onClick={() => setMore(true)}>Autre</button></div>
        {more && <><div className="dials">
          <label><span>Minutes par joueur <output>{show(base / 60)}</output></span><input type="range" min={0} max={MINUTES.length - 1} value={Math.max(0, MINUTES.indexOf(base / 60))} aria-valuetext={`${show(base / 60)} minutes`} onChange={(e) => set({ base: MINUTES[+e.target.value] * 60 })} /></label>
          <b aria-hidden>+</b>
          <label><span><output>{inc}</output> Secondes par coup</span><input type="range" min={0} max={60} value={inc} onChange={(e) => set({ inc: +e.target.value })} /></label>
        </div>
        <div className="paces" role="group" aria-label="Cadences courantes">{QUICK.filter(([b, i]) => !FOUR.some((x) => x[0] === b && x[1] === i)).map(([b, i]) => <button type="button" key={b + '+' + i} aria-pressed={b * 60 === base && i === inc} onClick={() => onPick({ base: b * 60, inc: i })}>{b}+{i}</button>)}</div></>}
      </>}
    </div>
  )
}
/** Compétitive ou non : un interrupteur. */
export const Rated = ({ on, set }: { on: boolean; set: (v: boolean) => void }) => (
  <div className="rated"><button type="button" className="switch" role="switch" aria-checked={on} onClick={() => set(!on)}><span>Compétitive</span><i aria-hidden /></button>
    <p className="soft">{on ? 'Ton Elo change après la partie. Les autres joueurs peuvent la regarder.' : 'Ton Elo ne bouge pas.'}</p></div>
)
/** Deux choix côte à côte, le choisi en vert. */
export const Switch = ({ label, value, options, onPick }: { label: string; value: string; options: [string, string][]; onPick: (v: string) => void }) => (
  <fieldset className="either"><legend>{label}</legend><div role="group" aria-label={label}>{options.map(([v, n]) => <button type="button" key={v} aria-pressed={v === value} onClick={() => onPick(v)}>{n}</button>)}</div></fieldset>
)
