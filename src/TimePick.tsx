import { useState } from 'react'
import type { Pace } from './Clocks'

const MINUTES = [0.5, 1, 1.5, 2, 3, 4, 5, 6, 7, 8, 10, 12, 15, 20, 25, 30, 40, 45, 60, 90, 120, 150, 180]
const FOUR = [[3, 0], [5, 0], [10, 0], [15, 10]]
const QUICK = [[1, 0], [2, 1], [3, 0], [3, 2], [5, 0], [5, 3], [10, 0], [10, 5], [15, 10], [30, 0]]
const show = (m: number) => (m === .5 ? '½' : String(m).replace('.', ','))

/** Le temps de jeu : deux curseurs et dix cadences courantes. `free` : on peut aussi jouer sans limite. */
export function TimePick({ value, onPick, free }: { value?: Pace; onPick: (p?: Pace) => void; free?: boolean }) {
  const { base, inc } = value ?? { base: 600, inc: 0 }, four = FOUR.some(([b, i]) => b * 60 === base && i === inc), [more, setMore] = useState(!four), set = (p: Partial<Pace>) => onPick({ base, inc, ...p })
  return (
    <div className="timepick">
      {free && <div className="kinds" role="group" aria-label="Temps de jeu"><button type="button" aria-pressed={!value} onClick={() => onPick()}>Sans limite</button><button type="button" aria-pressed={!!value} onClick={() => set({})}>Avec pendule</button></div>}
      {(value || !free) && <>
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
/** Deux choix côte à côte, le choisi en vert. */
export const Switch = ({ label, value, options, onPick }: { label: string; value: string; options: [string, string][]; onPick: (v: string) => void }) => (
  <fieldset className="either"><legend>{label}</legend><div role="group" aria-label={label}>{options.map(([v, n]) => <button type="button" key={v} aria-pressed={v === value} onClick={() => onPick(v)}>{n}</button>)}</div></fieldset>
)
