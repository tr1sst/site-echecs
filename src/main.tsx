import '@fontsource-variable/red-hat-display'
import { lazy, Suspense, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Editor, Free } from './Free'
import { Icon } from './Icon'
import { Options } from './Options'
import { Play } from './Play'
import { Puzzles } from './Puzzles'
import { hasServer, locked } from './lock'
import { useSettings } from './settings'
import './style.css'

const Online = lazy(() => import('./Online').then((m) => ({ default: m.Online })))
const Alerts = lazy(() => import('./Alerts'))
const Learn = lazy(() => import('./Learn').then((m) => ({ default: m.Learn })))
const Analysis = lazy(() => import('./Analysis').then((m) => ({ default: m.Analysis })))

/** Les liens reçus par e-mail reviennent avec un jeton dans l'adresse. */
const fromMail = /[#&](access_token|error)/.test(location.hash)

function App() {
  const [s, set] = useSettings()
  const [page, setPage] = useState(location.hash)
  useEffect(() => {
    const f = () => {
      if (fromMail && !location.hash) history.replaceState(null, '', '#en-ligne')
      setPage(location.hash); scrollTo(0, 0)
    }
    addEventListener('hashchange', f)
    return () => removeEventListener('hashchange', f)
  }, [])
  const [at, id] = page.split('='), online = hasServer && (['#en-ligne', '#invitation', '#amis'].includes(at) || (fromMail && /[#&](access_token|error)/.test(page)))
  const free = at === '#libre' || at === '#editeur', start = id && decodeURIComponent(id)
  const here = ['#problemes', '#apprendre', '#analyse', '#parametres'].includes(at) ? at : '#jouer'
  // Pendant une partie en ligne, tout ce qui utilise Stockfish est fermé, dans tous les onglets.
  const [playing, setPlaying] = useState(locked)
  useEffect(() => {
    const t = setInterval(() => setPlaying(locked()), 1000)
    return () => clearInterval(t)
  }, [])
  const closed = hasServer && playing && !online && here !== '#parametres'
  return (
    <>
      <nav>
        {([['#jouer', 'Jouer', 'knight'], ['#problemes', 'Problèmes', 'puzzle'], ['#apprendre', 'Apprendre', 'book'], ['#analyse', 'Analyse', 'search'], ['#parametres', 'Paramètres', 'gear']] as const).map(([h, n, i]) => (
          <a key={h} href={h} aria-current={(free ? '#analyse' : here) === h ? 'page' : undefined}><Icon name={i} />{n}</a>
        ))}
      </nav>
      <Suspense>
      {closed ? (
        <main className="page"><h1>Partie en ligne en cours</h1><p>Le coach, les problèmes, les ouvertures et l’analyse reviennent dès qu’elle est finie.</p><p><a className="button main" href="#en-ligne">Revenir à ma partie</a></p></main>
      ) : online ? <Online s={s} social={at === '#amis'} invite={at === '#invitation' ? id : undefined} />
      : at === '#libre' ? <Free key={id} s={s} set={set} start={start} />
      : at === '#editeur' ? <Editor key={id} s={s} start={start} />
      : here === '#apprendre' ? <Learn key={id} s={s} at={start} />
      : here === '#analyse' ? <Analysis key={id} s={s} set={set} id={id} />
      : here === '#parametres' ? <Options s={s} set={set} /> : here === '#problemes' ? <Puzzles s={s} /> : <Play s={s} set={set} />}
      </Suspense>
      {hasServer && localStorage.getItem('compte') && <Suspense><Alerts page={page} /></Suspense>}
    </>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
