import { Chess, validateFen } from 'chess.js'
import { useState } from 'react'
import { Games } from './Past'
import { star, stars, useGames } from './games'
import { Tabs } from './Free'
import { Play, type Review } from './Play'
import type { Settings } from './settings'

export function Analysis({ s, set, id }: { s: Settings; set: (p: Partial<Settings>) => void; id?: string }) {
  const [pasted, setPasted] = useState<Review>()
  if (pasted) return <Play s={s} set={set} review={pasted} onClose={() => setPasted(undefined)} />
  return id ? <One key={id} s={s} set={set} id={id} /> : <Pick onPaste={setPasted} />
}

function One({ s, set, id }: { s: Settings; set: (p: Partial<Settings>) => void; id: string }) {
  const { list, ready } = useGames(), x = list.find((x) => x.id === id)
  const [kept, setKept] = useState(() => stars().some((x) => x.id === id))
  if (!x) return <main className="page">{ready ? <><h1>Partie introuvable</h1><p>Elle a peut-être été jouée dans un autre navigateur ou avec un autre compte.</p><a href="#charger">Tes parties</a></> : <p className="soft">Chargement…</p>}</main>
  return <Play s={s} set={set} review={x.review} onClose={() => { location.hash = 'charger' }}
    extra={<button className="link" onClick={() => { star(x); setKept(!kept) }}>{kept ? 'Retirer des favoris' : 'Mettre en favori'}</button>} />
}

function Pick({ onPaste }: { onPaste: (r: Review) => void }) {
  const [text, setText] = useState('')
  const [note, setNote] = useState('')
  const read = () => {
    if (validateFen(text.trim()).ok) { location.hash = 'libre=' + encodeURIComponent(text.trim()); return }
    try {
      const g = new Chess()
      g.loadPgn(text)
      if (!g.history().length || g.getHeaders().FEN) throw Error()
      const h = g.getHeaders(), who = (x: string | null | undefined, d: string) => (x && x !== '?' ? x : d)
      setNote('')
      onPaste({ sans: g.history(), names: [who(h.White, 'Blancs'), who(h.Black, 'Noirs')], result: 'Partie collée' })
    } catch { setNote('Ce texte n’est pas une partie valide au format PGN, ni une position FEN.') }
  }
  return (
    <main className="page wide">
      <Tabs at="charger" />
      <h1>Charger une partie</h1>
      <Games />
      <h2>Une partie d’un autre site</h2>
      <label className="field">Colle une partie (PGN) ou une position (FEN), le texte qu’exportent les autres sites d’échecs
        <textarea rows={6} value={text} onChange={(e) => setText(e.target.value)} placeholder="1. e4 e5 2. Nf3 Nc6" />
      </label>
      {note && <p role="alert">{note}</p>}
      <button className="main" disabled={!text.trim()} onClick={read}>Analyser</button>
    </main>
  )
}
