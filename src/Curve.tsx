import { useState } from 'react'

export type Point = { when: string; elo: number }
const W = 640, H = 220, L = 46, R = 56, T = 14, B = 26
/** La courbe d'Elo : une seule ligne, la valeur du jour au bout, le détail au survol ou dans le tableau. */
export function Curve({ list, name }: { list: Point[]; name: string }) {
  const [on, setOn] = useState<number>()
  if (list.length < 2) return <p className="soft">{list.length ? `Tu es à ${list[0].elo} Elo. La courbe se dessinera au fil des jours.` : 'La courbe se dessinera après tes premières parties.'}</p>
  const v = list.map((p) => p.elo), step = [10, 20, 50, 100, 200, 500, 1000].find((k) => (Math.max(...v) - Math.min(...v)) / k <= 3) ?? 1000
  const lo = Math.floor(Math.min(...v) / step) * step, hi = Math.max(lo + step, Math.ceil(Math.max(...v) / step) * step)
  const x = (i: number) => L + (i / (list.length - 1)) * (W - L - R), y = (e: number) => T + (1 - (e - lo) / (hi - lo)) * (H - T - B), at = on ?? list.length - 1, p = list[at]
  return (
    <figure className="curve">
      <div onPointerLeave={() => setOn(undefined)} onPointerMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); setOn(Math.max(0, Math.min(list.length - 1, Math.round((((e.clientX - r.left) / r.width) * W - L) / (W - L - R) * (list.length - 1))))) }}>
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${name} : de ${v[0]} à ${v.at(-1)} Elo`}>
          {Array.from({ length: Math.round((hi - lo) / step) + 1 }, (_, i) => lo + i * step).map((t) => <g key={t}><line x1={L} x2={W - R} y1={y(t)} y2={y(t)} className="grid" /><text x={L - 10} y={y(t) + 5} textAnchor="end">{t}</text></g>)}
          <text x={L} y={H - 4}>{list[0].when}</text><text x={W - R} y={H - 4} textAnchor="end">{list.at(-1)!.when}</text>
          {on !== undefined && <line x1={x(at)} x2={x(at)} y1={T} y2={H - B} className="cross" />}
          <polyline points={v.map((e, i) => `${x(i)},${y(e)}`).join(' ')} /><circle cx={x(at)} cy={y(p.elo)} r="6" />
          {on === undefined && <text x={x(at) + 12} y={y(p.elo) + 6} className="latest">{p.elo}</text>}
        </svg>
        {on !== undefined && <span className="tip" style={{ left: `${Math.max(12, Math.min(88, (x(at) / W) * 100))}%` }}><b>{p.elo}</b> {p.when}</span>}
      </div>
      <details><summary>Voir les chiffres</summary><div className="figures"><table><tbody>{[...list].reverse().map((q, i) => <tr key={i}><th scope="row">{q.when}</th><td>{q.elo}</td></tr>)}</tbody></table></div></details>
    </figure>
  )
}
