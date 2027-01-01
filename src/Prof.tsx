import { useEffect, useState, type ReactNode } from 'react'
import { Ask } from './Ask'
import { zones, type Zone } from './cases'
import { Icon } from './Icon'
import { hasServer } from './lock'
import { Tinted } from './Reflet'
import { load, save } from './settings'

type State = { on: boolean; member?: boolean; left?: number | null }
/** Ce que l'IA doit savoir. `hidden` : le coup encore à trouver, qu'elle ne doit pas révéler. */
export type Topic = { id: string; title: string; text: string; fen: string; played?: string; hidden?: string }
type Said = { id: string; fen: string; q: string; a: string }

const call = async <T,>(body: object): Promise<T> => {
  const { data, error } = await (await import('./server')).server!.functions.invoke('prof', { body })
  if (error) throw Error('Pas de réponse du serveur. Vérifie ta connexion et réessaie.')
  if (data.error) throw Error(data.error)
  return data
}

/** Une question à l'IA pendant une leçon. Rien ne s'affiche tant que le service n'est pas branché. */
export function useProf(t?: Topic): { zones?: Zone[]; node?: ReactNode } {
  const [state, setState] = useState<State>()
  const [said, setSaid] = useState(() => load<Said | null>('prof', null))
  const [wait, setWait] = useState<{ id: string; q: string }>()
  const [error, setError] = useState<{ id: string; text: string }>()
  const idle = !t
  useEffect(() => {
    if (idle || !hasServer) return
    let live = true
    call<State>({ action: 'state' }).then((x) => { save('prof-ouvert', x.on); if (live) setState(x) }, () => {})
    return () => { live = false }
  }, [idle])
  if (!t || !state?.on) return {}
  const send = (q: string) => {
    if (wait) return
    setWait({ id: t.id, q }); setError(undefined)
    call<{ answer: string; left: number | null }>({ action: 'ask', question: q, ...t }).then((x) => {
      const s = { id: t.id, fen: t.fen, q, a: x.answer }
      save('prof', s); setSaid(s); setState({ ...state, left: x.left })
    }, (e: Error) => setError({ id: t.id, text: e.message })).finally(() => setWait(undefined))
  }
  const here = said?.id === t.id && !wait ? said : undefined
  // Les cases ne s'allument que sur la position dont parle la réponse.
  const on = here?.fen === t.fen ? zones(here.a, t.fen.split(' ')[1] as 'w' | 'b') : undefined
  const node = <section className="prof" aria-label="Question à l’IA">
    <div aria-live="polite">
      {wait && <p className="soft">{wait.q}<br /><span className="cherche">L’IA réfléchit…</span></p>}
      {here && <div className="reponse"><small><Icon name="bot" />{here.q}</small><p><Tinted on={on}>{here.a}</Tinted></p></div>}
      {error?.id === t.id && <p role="alert">{error.text}</p>}
    </div>
    {!state.member ? <p className="soft">Pas compris ? <a href="#amis">Connecte-toi</a> pour poser une question à l’IA.</p>
      : state.left === 0 ? <p className="soft">Ta question du jour est posée, la prochaine arrive demain. <a href="#plus">Sans limite avec Plus</a></p>
        : !wait && <><Ask to="l’IA" max={200} onAsk={send} ideas={t.hidden ? ['Donne-moi un indice', 'Explique plus simplement'] : ['Pourquoi ce coup ?', 'Explique plus simplement']} />
          <p className="soft avis-ia">{state.left === null ? '' : 'Une question par jour. '}L’IA peut se tromper. N’écris rien de personnel.</p></>}
  </section>
  return { zones: on?.length ? on : undefined, node }
}
