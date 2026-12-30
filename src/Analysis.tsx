import { Chess } from 'chess.js'
import { useEffect, useState } from 'react'
import { past, scores } from './history'
import { Icon } from './Icon'
import { LEVELS } from './levels'
import { Play, type Review } from './Play'
import { outcome, server, type OnlineGame } from './server'
import type { Settings } from './settings'

const cadence = (base: number, inc: number) => `${base / 60}+${inc}`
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
      const r = await server!.from('games').select('*, w:profiles!games_white_fkey(pseudo), b:profiles!games_black_fkey(pseudo)').eq('status', 'over').not('reason', 'in', '(cancelled,declined)').order('created_at', { ascending: false }).limit(20)
      if (r.error) setNote('Tes parties en ligne n’ont pas pu être chargées. Recharge la page.')
      setRows((r.data as Row[] | null) ?? [])
    })
  }, [])
  const local = past().map((p) => {
    const who: [string, string] = p.level === undefined ? ['Blancs', 'Noirs'] : p.me === 'w' ? ['Toi', 'Ordinateur'] : ['Ordinateur', 'Toi']
    return { id: String(p.id), at: p.id, names: who, kind: p.level === undefined ? 'À deux' : `Niveau ${LEVELS[p.level].name}`, review: { id: String(p.id), sans: p.sans, me: p.me, names: who, result: p.result } as Review }
  })
  const online = (rows ?? []).map((r) => {
    const side = r.white === me ? 'w' : 'b', who: [string, string] = [name(r.w), name(r.b)]
    return { id: r.id, at: Date.parse(r.created_at), names: who, kind: `En ligne, ${cadence(r.base, r.inc)}`, review: { id: r.id, sans: r.moves, me: side, names: who, result: outcome(r, side) } as Review }
  })
  const list = [...local, ...online].sort((a, b) => b.at - a.at).slice(0, 40), score = scores()
  const review = list.find((x) => x.id === id)?.review ?? pasted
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
    <main className="page wide">
      <h1>Analyse</h1>
      <div className="cards two">
        <a className="card" href="#libre"><Icon name="board" /><span><strong>Analyse libre</strong><small>Joue des coups depuis le début</small></span></a>
        <a className="card" href="#editeur"><Icon name="hand" /><span><strong>Placer les pièces</strong><small>Pars d’un échiquier vide</small></span></a>
      </div>
      <h2>Tes dernières parties</h2>
      {list.length ? (
        <ul className="games">{list.map((x) => (
          <li key={x.id}><a href={`#analyse=${x.id}`}>
            <span><strong>{x.names[0]} – {x.names[1]}</strong><span>{x.review.result}</span><span className="soft">{x.kind}{x.at > 0 && `, le ${new Date(x.at).toLocaleDateString('fr')}`}</span></span>
            {score[x.id] !== undefined ? <b title="Ta précision">{score[x.id]}</b> : <span className="button">Bilan</span>}
          </a></li>
        ))}</ul>
      ) : <p className="soft">Termine une partie : elle apparaîtra ici avec son bilan.</p>}
      <h2>Une partie d’un autre site</h2>
      <label className="field">Colle une partie au format PGN (le texte qu’exportent les autres sites d’échecs)
        <textarea rows={6} value={text} onChange={(e) => setText(e.target.value)} placeholder="1. e4 e5 2. Nf3 Nc6" />
      </label>
      {note && <p role="alert">{note}</p>}
      <button className="main" disabled={!text.trim()} onClick={read}>Analyser</button>
    </main>
  )
}
