import { useEffect, useRef } from 'react'

/** Flèches du clavier : gauche et droite d'un coup, haut pour le début, bas pour la fin. */
export function useArrows(at: number, end: number, go: (n: number) => void, on = true) {
  const f = useRef({ at, end, go })
  f.current = { at, end, go }
  useEffect(() => {
    if (!on) return
    const key = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || (e.target as HTMLElement).closest?.('input, select, textarea')) return
      const { at, end, go } = f.current
      const n = { ArrowLeft: at - 1, ArrowRight: at + 1, ArrowUp: 0, ArrowDown: end }[e.key]
      if (n === undefined) return
      e.preventDefault()
      if (n >= 0 && n <= end && n !== at) go(n)
    }
    addEventListener('keydown', key)
    return () => removeEventListener('keydown', key)
  }, [on])
}
