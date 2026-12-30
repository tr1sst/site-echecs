import { useArrows } from './keys'

/** Les quatre boutons début, précédent, suivant, fin, et leurs touches du clavier. */
export function Steps({ at, end, go }: { at: number; end: number; go: (n: number) => void }) {
  useArrows(at, end, go)
  const b = (label: string, icon: string, n: number, off: boolean) => <button aria-label={label} title={label} disabled={off} onClick={() => go(n)}><svg viewBox="0 0 24 24" aria-hidden><path d={icon} /></svg></button>
  return (
    <div className="steps">
      {b('Début', 'M6 5v14M19 5l-9 7 9 7z', 0, at === 0)}
      {b('Coup précédent', 'M16 5l-9 7 9 7z', at - 1, at === 0)}
      {b('Coup suivant', 'M8 5l9 7-9 7z', at + 1, at === end)}
      {b('Fin', 'M18 5v14M5 5l9 7-9 7z', end, at === end)}
    </div>
  )
}
