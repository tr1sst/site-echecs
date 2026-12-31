import { useState } from 'react'
import { COLOR } from './Coach'
import { COACHS } from './coachs'
import { signedIn } from './games'
import { load, save } from './settings'

/** Réduit l'image à un carré de 128 pixels. Le fichier d'origine, et le lieu qu'il peut contenir, ne quittent pas l'appareil. */
export async function shrink(file: Blob, back = '#fff') {
  const b = await createImageBitmap(file), n = Math.min(b.width, b.height), c = document.createElement('canvas')
  c.width = c.height = 128
  const x = c.getContext('2d')!
  x.fillStyle = back; x.fillRect(0, 0, 128, 128)
  x.drawImage(b, (b.width - n) / 2, (b.height - n) / 2, n, n, 0, 0, 128, 128)
  return c.toDataURL('image/jpeg', 0.82)
}

/** Photo de profil dans les paramètres : tout de suite sur cet appareil, et en ligne après vérification. */
export function Portrait() {
  const [photo, setPhoto] = useState(load('photo', '')), [note, setNote] = useState(''), who = load('pseudo', '')
  const keep = (image: string) => { save('photo', image); setPhoto(image) }
  const online = (action: string, body?: object, ok = '') => { if (signedIn()) void import('./server').then((m) => m.ask(action, body)).then(() => setNote(ok), (e) => setNote(`Changée ici, mais pas en ligne : ${(e as Error).message}`)) }
  const pick = async (file?: Blob, back?: string) => {
    if (!file) return
    setNote('')
    let image = ''
    try { image = await shrink(file, back) } catch { return setNote('Ce fichier n’est pas une image lisible.') }
    keep(image); online('avatar', { image }, 'Les autres joueurs la verront après vérification.')
  }
  return (
    <fieldset>
      <legend>Photo de profil</legend>
      <div className="photo">
        <span className="avatar" aria-hidden>{photo ? <img src={photo} alt="" /> : (who[0] ?? '?').toUpperCase()}</span>
        <div>
          <div className="row"><label className="button">{photo ? 'Changer de photo' : 'Choisir une photo'}<input type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => { void pick(e.target.files?.[0]); e.target.value = '' }} /></label>
            {photo && <button className="link" onClick={() => { keep(''); setNote(''); online('avatar-remove') }}>Retirer</button>}</div>
          <div className="faces" role="group" aria-label="Ou prends un coach">{COACHS.map((c) => <button key={c.id} aria-label={c.name} onClick={() => void fetch(`/coachs/${c.id}.webp`).then((r) => r.blob()).then((b) => pick(b, COLOR[c.id]), () => setNote('Image indisponible. Réessaie.'))}><img src={`/coachs/${c.id}.webp`} style={{ background: COLOR[c.id] }} alt="" /></button>)}</div>
          {note && <p role="status" className="soft">{note}</p>}
        </div>
      </div>
    </fieldset>
  )
}
