import { useEffect, useRef } from 'react'

/** Les flèches gauche et droite du clavier : -1 pour reculer, 1 pour avancer. Elles passent avant le curseur de l'échiquier. */
export function useArrows(go: (by: -1 | 1) => void) {
  const last = useRef(go)
  last.current = go
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      if ((e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return
      if ((e.target as HTMLElement).closest?.('input, textarea, select, [role=dialog]') || document.querySelector('[role=dialog]')) return
      e.preventDefault(); e.stopImmediatePropagation()
      last.current(e.key === 'ArrowLeft' ? -1 : 1)
    }
    addEventListener('keydown', f, true)
    return () => removeEventListener('keydown', f, true)
  }, [])
}
