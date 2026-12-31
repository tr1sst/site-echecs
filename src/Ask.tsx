import { useState } from 'react'
import { call, coach } from './coachs'
import { Icon } from './Icon'

/** Une demande au coach, en une phrase. Les exemples n'apparaissent que quand on clique dans le champ. */
export function Ask({ ideas, onAsk, open }: { ideas: string[]; onAsk: (text: string) => void; open?: boolean }) {
  const [text, setText] = useState(''), send = (t: string) => { if (t.trim()) { onAsk(t); setText(''); (document.activeElement as HTMLElement | null)?.blur() } }
  return (
    <form className={'ask' + (open ? ' open' : '')} onSubmit={(e) => { e.preventDefault(); send(text) }}>
      <input value={text} maxLength={120} onChange={(e) => setText(e.target.value)} placeholder={`Demande à ${call(coach())}…`} aria-label={`Demander quelque chose à ${call(coach())}`} enterKeyHint="send" />
      <button aria-label="Envoyer" disabled={!text.trim()}><Icon name="send" /></button>
      <div className="ideas-row">{ideas.map((x) => <button type="button" key={x} onMouseDown={(e) => e.preventDefault()} onClick={() => send(x)}>{x}</button>)}</div>
    </form>
  )
}
