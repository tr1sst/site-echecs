import { useEffect, useState } from 'react'
import { ask, server, type Profile } from './server'

/** Photo de profil, ou l'initiale du pseudo. */
export const Avatar = ({ src, name }: { src?: string | null; name: string }) => <span className="avatar" aria-hidden>{src ? <img src={src} alt="" /> : name[0]?.toUpperCase()}</span>

/** Réduit l'image à un carré de 128 pixels. Le fichier d'origine, et le lieu qu'il peut contenir, ne quittent pas l'appareil. */
async function shrink(file: File) {
  const b = await createImageBitmap(file), n = Math.min(b.width, b.height), c = document.createElement('canvas')
  c.width = c.height = 128
  c.getContext('2d')!.drawImage(b, (b.width - n) / 2, (b.height - n) / 2, n, n, 0, 0, 128, 128)
  return c.toDataURL('image/jpeg', 0.82)
}

export function Photo({ me, onDone }: { me: Profile; onDone: () => void }) {
  const [wait, setWait] = useState<string>(), [note, setNote] = useState('')
  const read = () => void server!.from('photos').select('image').eq('id', me.id).maybeSingle().then(({ data }) => setWait(data?.image))
  useEffect(read, [me.id]) // eslint-disable-line
  const pick = async (f?: File) => {
    if (!f) return
    setNote('')
    let image = ''
    try { image = await shrink(f) } catch { return setNote('Ce fichier n’est pas une image lisible.') }
    try { await ask('avatar', { image }); read() } catch (e) { setNote((e as Error).message) }
  }
  return (
    <div className="photo">
      <Avatar src={wait ?? me.avatar} name={me.pseudo} />
      <div><label className="button">{me.avatar || wait ? 'Changer de photo' : 'Ajouter une photo'}<input type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => { void pick(e.target.files?.[0]); e.target.value = '' }} /></label>
        {(me.avatar || wait) && <button className="link" onClick={() => void ask('avatar-remove').then(() => { setWait(undefined); onDone() }, (e) => setNote(e.message))}>Retirer</button>}
        <p className="soft">{wait ? 'En attente de vérification : les autres joueurs ne la voient pas encore.' : 'Chaque photo est vérifiée avant d’être visible. Une photo choquante entraîne un bannissement.'}</p>
        {note && <p role="alert">{note}</p>}</div>
    </div>
  )
}

type Pending = { id: string; image: string; p: { pseudo: string } }
/** Page de l'administrateur : une photo n'est publique qu'après son accord. */
export function Moderate() {
  const [list, setList] = useState<Pending[]>(), [note, setNote] = useState(''), [sure, setSure] = useState('')
  const read = () => void ask<{ list: Pending[] }>('photos').then((r) => setList(r.list), (e) => setNote(e.message))
  useEffect(read, [])
  const act = (x: Pending, verdict: string) => { setSure(''); setNote(''); void ask('photo', { player: x.id, image: x.image, verdict }).then(read, (e) => { setNote(e.message); read() }) }
  return (
    <section>
      {note && <p role="alert">{note}</p>}
      {list && !list.length && <p>Aucune photo à vérifier.</p>}
      <ul className="people check">{list?.map((x) => <li key={x.id}><img src={x.image} alt={`Photo de ${x.p.pseudo}`} /><span><strong>{x.p.pseudo}</strong><span className="row"><button className="main" onClick={() => act(x, 'ok')}>Accepter</button><button onClick={() => act(x, 'no')}>Refuser</button>
        <button onBlur={() => setSure('')} onClick={() => (sure === x.id ? act(x, 'ban') : setSure(x.id))}>{sure === x.id ? 'Bannir ce joueur ?' : 'Refuser et bannir'}</button></span></span></li>)}</ul>
    </section>
  )
}
