import { useEffect, useState } from 'react'
import { HALF } from './Brand'
import { local } from './games'
import { Icon, type IconName } from './Icon'
import { locked } from './lock'
import { award, type Trophy } from './trophees'

const METAL = [['#d39a68', '#a8683a'], ['#cfd9de', '#8b9ba4'], ['#f1c85a', '#bf8a1c']]
const around = (n: number, f: (i: number) => number) => Array.from({ length: n }, (_, i) => { const a = (i / n) * 2 * Math.PI - Math.PI / 2, r = f(i); return `${(50 + r * Math.cos(a)).toFixed(1)},${(50 + r * Math.sin(a)).toFixed(1)}` }).join(' ')
/** Bronze rond, argent à six côtés, or dentelé : le métal se reconnaît aussi à la forme. */
const SHAPE = [<circle cx="50" cy="50" r="45" />, <polygon points={around(6, () => 43)} strokeWidth="8" strokeLinejoin="round" />, <polygon points={around(28, (i) => (i % 2 ? 42 : 47))} strokeWidth="2" strokeLinejoin="round" />]
/** Un trophée : le pion du logo, sur sa médaille. */
export function Medal({ t, off }: { t: Trophy; off?: boolean }) {
  const [a, b] = METAL[t.metal], text = /^\d/.test(t.mark)
  return (
    <span className={'medal' + (off ? ' off' : '')} aria-hidden>
      <svg viewBox="0 0 100 100">
        <g fill={a} stroke={a} className="metal">{SHAPE[t.metal]}</g><circle cx="50" cy="50" r="35" className="well" stroke={b} strokeWidth="2.5" />
        <g transform="translate(24.500 21) scale(.51)"><g className="pawn">{HALF}</g><g className="pawn half" style={{ clipPath: 'inset(0 0 0 50%)' }}>{HALF}</g></g>
      </svg>
      <i style={off ? undefined : { background: a }}>{text ? <b>{t.mark}</b> : <Icon name={t.mark as IconName} />}</i>
    </span>
  )
}

/** Vérifie les trophées quand quelque chose vient de changer, et annonce les nouveaux. Jamais pendant une partie en ligne. */
export function Toast() {
  const [list, setList] = useState<Trophy[]>([])
  useEffect(() => {
    let t = 0
    const look = () => { clearTimeout(t); t = window.setTimeout(() => { if (locked()) look(); else award(local()) }, 1200) }, show = (e: Event) => setList((l) => [...l, ...(e as CustomEvent<Trophy[]>).detail])
    look()
    addEventListener('progres', look); addEventListener('progression', look); addEventListener('trophee', show)
    return () => { clearTimeout(t); removeEventListener('progres', look); removeEventListener('progression', look); removeEventListener('trophee', show) }
  }, [])
  useEffect(() => { if (!list.length) return; const t = setTimeout(() => setList([]), 7000); return () => clearTimeout(t) }, [list])
  const x = list[0]
  return <div role="status">{x && <a className="toast" key={x.id} href="#trophees" onClick={() => setList([])}><Medal t={x} /><span><strong>{list.length > 1 ? `${list.length} trophées gagnés` : x.name}</strong><small>{list.length > 1 ? list.slice(0, 3).map((t) => t.name).join(', ') + (list.length > 3 ? '…' : '') : 'Nouveau trophée'}</small></span></a>}</div>
}
