import { useState } from 'react'
import { Icon } from './Icon'

/** Une demande à ton double, en une phrase. Les exemples n'apparaissent que quand on clique dans le champ. */
export function Ask({ ideas, onAsk, open, to = 'ton double', max = 120, hint }: { to?: string; hint?: string; max?: number; ideas: string[]; onAsk: (text: string) => void; open?: boolean }) {
  const [text, setText] = useState(''), send = (t: string) => { if (t.trim()) { onAsk(t); setText(''); (document.activeElement as HTMLElement | null)?.blur() } }
  return (
    <form className={'ask' + (open ? ' open' : '')} onSubmit={(e) => { e.preventDefault(); send(text) }}>
      <input value={text} maxLength={max} onChange={(e) => setText(e.target.value)} placeholder={hint ?? `Demande à ${to}…`} aria-label={`Demander quelque chose à ${to}`} enterKeyHint="send" />
      <button aria-label="Envoyer" disabled={!text.trim()}><Icon name="send" /></button>
      <div className="ideas-row">{ideas.map((x) => <button type="button" key={x} onMouseDown={(e) => e.preventDefault()} onClick={() => send(x)}>{x}</button>)}</div>
    </form>
  )
}
