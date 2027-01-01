import { useEffect, useState } from 'react'
import { call } from './server'

/** Page de l'administrateur : offrir InCheck Plus à vie, par pseudo. */
export function Gifts() {
  const [list, setList] = useState<string[]>([]), [name, setName] = useState(''), [note, setNote] = useState(''), [sure, setSure] = useState('')
  const fail = (e: Error) => setNote(e.message), read = () => void call<string[]>('plus_list').then(setList, fail)
  useEffect(read, [])
  const give = (p_pseudo: string, p_on: boolean) => { setSure(''); setNote(''); void call<string>('plus_give', { p_pseudo, p_on }).then((n) => { setNote(p_on ? `C’est fait : ${n} a InCheck Plus à vie.` : `${n} n’a plus InCheck Plus.`); if (p_on) setName(''); read() }, fail) }
  return (
    <>
      <h2>Offrir InCheck Plus à vie</h2>
      <form className="row" onSubmit={(e) => { e.preventDefault(); give(name, true) }}>
        <label className="field">Pseudo du joueur<input value={name} maxLength={30} autoCapitalize="off" autoCorrect="off" onChange={(e) => setName(e.target.value)} /></label>
        <button className="main" disabled={!name.trim()}>Offrir</button>
      </form>
      {note && <p role="status">{note}</p>}
      {list.length > 0 && <ul className="people">{list.map((n) => <li key={n}><strong className="dore">{n}</strong><button onBlur={() => setSure('')} onClick={() => (sure === n ? give(n, false) : setSure(n))}>{sure === n ? 'Confirmer' : 'Retirer'}</button></li>)}</ul>}
    </>
  )
}
