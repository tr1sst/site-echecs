import { Chess } from 'chess.js'
import { useEffect, useState } from 'react'
import { cadence } from './Online'
import { Play, type Review } from './Play'
import { outcome, server, type OnlineGame } from './server'
import type { Settings } from './settings'

type Row = OnlineGame & { w: { pseudo: string } | null; b: { pseudo: string } | null }
const name = (p: Row['w']) => p?.pseudo ?? 'Compte supprimé'

export function Analysis({ s, set, id }: { s: Settings; set: (p: Partial<Settings>) => void; id?: string }) {
  const [rows, setRows] = useState<Row[]>()
  const [me, setMe] = useState<string>()
  const [pasted, setPasted] = useState<Review>()
  const [text, setText] = useState('')
  const [note, setNote] = useState('')
  useEffect(() => {
    void server?.auth.getSession().then(async ({ data }) => {
      const uid = data.session?.user.id
      if (!uid) return setRows([])
      setMe(uid)
      const r = await server!.from('games').select('*, w:profiles!games_white_fkey(pseudo), b:profiles!games_black_fkey(pseudo)').eq('status', 'over').neq('reason', 'cancelled').order('created_at', { ascending: false }).limit(20)
      if (r.error) setNote('Tes parties en ligne n’ont pas pu être chargées. Recharge la page.')
      setRows((r.data as Row[] | null) ?? [])
    })
  }, [])
  const open = rows?.find((r) => r.id === id)
  const review: Review | undefined = open ? { sans: open.moves, me: open.white === me ? 'w' : 'b', names: [name(open.w), name(open.b)], result: outcome(open, open.white === me ? 'w' : 'b') } : pasted
  if (review) return <Play key={id ?? 'pgn'} s={s} set={set} review={review} onClose={() => { setPasted(undefined); location.hash = 'analyse' }} />

  const read = () => {
    try {
      const g = new Chess()
      g.loadPgn(text)
      if (!g.history().length || g.getHeaders().FEN) throw Error()
      const h = g.getHeaders(), who = (x: string | null | undefined, d: string) => (x && x !== '?' ? x : d)
      setNote('')
      setPasted({ sans: g.history(), names: [who(h.White, 'Blancs'), who(h.Black, 'Noirs')], result: 'Partie collée' })
    } catch { setNote('Ce texte n’est pas une partie valide au format PGN.') }
  }
  return (
    <main className="page">
      <h1>Analyse</h1>
      {rows && rows.length > 0 && (
        <ul className="games">{rows.map((r) => (
          <li key={r.id}><a href={`#analyse=${r.id}`}><strong>{name(r.w)} – {name(r.b)}</strong><span className="soft">{cadence(r.base, r.inc)}, {new Date(r.created_at).toLocaleDateString('fr')}</span><span>{outcome(r, r.white === me ? 'w' : 'b')}</span></a></li>
        ))}</ul>
      )}
      <label className="field">Colle une partie au format PGN (le texte qu’exportent les autres sites d’échecs)
        <textarea rows={6} value={text} onChange={(e) => setText(e.target.value)} placeholder="1. e4 e5 2. Nf3 Nc6" />
      </label>
      {note && <p role="alert">{note}</p>}
      <button className="main" disabled={!text.trim()} onClick={read}>Analyser</button>
    </main>
  )
}
