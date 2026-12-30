import { Chess } from 'chess.js'
import { useState } from 'react'
import { Games } from './Past'
import { star, stars, useGames } from './games'
import { Way } from './Home'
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
  if (!x) return <main className="page">{ready ? <><h1>Partie introuvable</h1><p>Elle a peut-être été jouée dans un autre navigateur ou avec un autre compte.</p><a href="#analyse">Tes parties</a></> : <p className="soft">Chargement…</p>}</main>
  return <Play s={s} set={set} review={x.review} onClose={() => { location.hash = 'analyse' }}
    extra={<button className="link" onClick={() => { star(x); setKept(!kept) }}>{kept ? 'Retirer des favoris' : 'Mettre en favori'}</button>} />
}

function Pick({ onPaste }: { onPaste: (r: Review) => void }) {
  const [text, setText] = useState('')
  const [note, setNote] = useState('')
  const read = () => {
    try {
      const g = new Chess()
      g.loadPgn(text)
      if (!g.history().length || g.getHeaders().FEN) throw Error()
      const h = g.getHeaders(), who = (x: string | null | undefined, d: string) => (x && x !== '?' ? x : d)
      setNote('')
      onPaste({ sans: g.history(), names: [who(h.White, 'Blancs'), who(h.Black, 'Noirs')], result: 'Partie collée' })
    } catch { setNote('Ce texte n’est pas une partie valide au format PGN.') }
  }
  return (
    <main className="page wide">
      <h1>Analyse</h1>
      <div className="ways pair">
        <Way href="#libre" k="wQ" dark title="Analyse libre" sub="Joue des coups, vois ce qu’en pense Stockfish" />
        <Way href="#editeur" k="bN" title="Placer les pièces" sub="Pars d’un échiquier vide" />
      </div>
      <Games />
      <h2>Une partie d’un autre site</h2>
      <label className="field">Colle une partie au format PGN (le texte qu’exportent les autres sites d’échecs)
        <textarea rows={6} value={text} onChange={(e) => setText(e.target.value)} placeholder="1. e4 e5 2. Nf3 Nc6" />
      </label>
      {note && <p role="alert">{note}</p>}
      <button className="main" disabled={!text.trim()} onClick={read}>Analyser</button>
    </main>
  )
}
