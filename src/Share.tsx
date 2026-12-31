import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { drawShot } from './image'
import type { Settings } from './settings'

export type Shot = { name: string; title: string; text: string; sans: string[] }
/** Aperçu de l'image, puis partage par le téléphone ou enregistrement. */
export function Share({ kinds, flipped, s, onClose }: { kinds: Shot[]; flipped: boolean; s: Settings; onClose: () => void }) {
  const [i, setI] = useState(0), [file, setFile] = useState<File>(), [url, setUrl] = useState(''), [note, setNote] = useState('')
  useEffect(() => {
    let on = true, u = ''
    setNote('')
    drawShot(kinds[i], flipped, s).then((b) => { if (!on) return; u = URL.createObjectURL(b); setFile(new File([b], 'incheck.png', { type: 'image/png' })); setUrl(u) }, () => on && setNote('L’image n’a pas pu être créée. Réessaie.'))
    return () => { on = false; if (u) setTimeout(() => URL.revokeObjectURL(u), 1000) }
  }, [i]) // eslint-disable-line
  useEffect(() => { const f = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopImmediatePropagation(); onClose() } }; addEventListener('keydown', f, true); return () => removeEventListener('keydown', f, true) }, []) // eslint-disable-line
  const can = !!file && !!navigator.canShare?.({ files: [file] })
  const send = () => void navigator.share({ files: [file!] }).catch((e: Error) => { if (e.name !== 'AbortError') setNote('Le partage n’a pas marché. Enregistre l’image à la place.') })
  return createPortal(
    <div className="veil shots" onClick={(e) => { e.stopPropagation(); if (e.target === e.currentTarget) onClose() }}>
      <section className="end" role="dialog" aria-modal="true" aria-label="Partager en image">
        <button className="x" aria-label="Fermer" onClick={onClose}>×</button>
        {kinds.length > 1 ? <div className="tabs">{kinds.map((k, n) => <button key={k.name} aria-pressed={n === i} onClick={() => setI(n)}>{k.name}</button>)}</div> : <h2>Partager</h2>}
        <div className="shot">{url && <img src={url} alt={`${kinds[i].title} ${kinds[i].text}`} />}</div>
        {note && <p role="alert">{note}</p>}
        <div className="row">{can && <button className="main" autoFocus onClick={send}>Partager</button>}<a className={'button' + (can ? '' : ' main')} href={url || undefined} download="incheck.png">Enregistrer l’image</a></div>
      </section>
    </div>, document.body)
}
