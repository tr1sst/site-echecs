import { useCallback, useEffect, useState } from 'react'
import { Icon } from './Icon'
import { ask, call, isPlus } from './server'

/** Le nom d'un joueur, doré pendant son abonnement InCheck Plus. */
export const Name = ({ p, plus }: { p: { pseudo: string; plus_until?: string | null }; plus?: boolean }) => <strong className={plus || isPlus(p) ? 'dore' : undefined} title={plus || isPlus(p) ? 'InCheck Plus' : undefined}>{p.pseudo}</strong>

/** Aucun texte libre : personne ne peut en insulter un autre. Le serveur ne connaît que les numéros. */
export const SAYS = ['Bonne partie !', 'Bien joué !', 'Quel coup !', 'Oups…', 'Merci !', 'Belle partie !', 'Une revanche ?', 'Je dois y aller.']
export function Sayings({ id, muted, onMute }: { id: string; muted: boolean; onMute: () => void }) {
  const [open, setOpen] = useState(false), [wait, setWait] = useState(false)
  const say = (k: number) => { setOpen(false); setWait(true); setTimeout(() => setWait(false), 2500); void ask('say', { id, k }).catch(() => {}) }
  return <>
    <button aria-expanded={open} disabled={wait} onClick={() => setOpen(!open)}><Icon name="send" />Message</button>
    {open && <div className="says-list" role="group" aria-label="Messages">{SAYS.map((t, k) => <button key={t} onClick={() => say(k)}>{t}</button>)}<button className="link" onClick={() => { setOpen(false); onMute() }}>{muted ? 'Afficher ses messages' : 'Masquer ses messages'}</button></div>}
  </>
}

/** Signaler ou bloquer l'adversaire. Chaque signalement est lu par une personne : rien n'est automatique. */
export function Flagging({ game, foe }: { game: string; foe: { id: string; pseudo: string } }) {
  const [open, setOpen] = useState(false), [note, setNote] = useState('')
  const act = (p: Promise<unknown>, ok: string) => { p.then(() => { setNote(ok); setOpen(false) }, (e) => setNote(e.message)) }
  const report = (p_reason: string) => act(call('report_send', { p_reason, p_game: game }), 'Merci. Une personne va regarder.')
  return <>
    <button aria-expanded={open} onClick={() => { setOpen(!open); setNote('') }}><Icon name="flag" />Signaler</button>
    {open && <div className="says-list" role="group" aria-label={`Signaler ou bloquer ${foe.pseudo}`}>
      <button onClick={() => report('triche')}>Il semble tricher</button><button onClick={() => report('comportement')}>Mauvais comportement</button><button onClick={() => report('nom')}>Pseudo ou photo choquants</button>
      <button onClick={() => act(call('block', { other: foe.id, p_on: true }), `${foe.pseudo} est bloqué : vous ne jouerez plus ensemble.`)}>Bloquer {foe.pseudo}</button>
    </div>}
    {note && <p role="status" className="soft">{note}</p>}
  </>
}
export function Blocked() {
  const [list, setList] = useState<{ id: string; pseudo: string }[]>([])
  const read = useCallback(() => { call<{ id: string; pseudo: string }[]>('blocked').then(setList, () => {}) }, [])
  useEffect(read, [read])
  return list.length ? <details className="keep"><summary>Joueurs bloqués ({list.length})</summary><ul className="people">{list.map((p) => <li key={p.id}><strong>{p.pseudo}</strong><button onClick={() => void call('block', { other: p.id, p_on: false }).then(read, () => {})}>Débloquer</button></li>)}</ul></details> : null
}
