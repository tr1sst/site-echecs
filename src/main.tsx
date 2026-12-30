import '@fontsource-variable/red-hat-display'
import { lazy, Suspense, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Options } from './Options'
import { Play } from './Play'
import { Puzzles } from './Puzzles'
import { hasServer, locked } from './lock'
import { useSettings } from './settings'
import './style.css'

const Online = lazy(() => import('./Online').then((m) => ({ default: m.Online })))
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
  const [at, id] = page.split('='), online = hasServer && (['#en-ligne', '#invitation'].includes(at) || (fromMail && /[#&](access_token|error)/.test(page)))
  const here = ['#problemes', '#analyse', '#parametres'].includes(at) ? at : '#jouer'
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
        {[['#jouer', 'Jouer'], ['#problemes', 'Problèmes'], ['#analyse', 'Analyse'], ['#parametres', 'Paramètres']].map(([h, n]) => (
          <a key={h} href={h} aria-current={here === h ? 'page' : undefined}>{n}</a>
        ))}
      </nav>
      <Suspense>
      {closed ? (
        <main className="page"><h1>Partie en ligne en cours</h1><p>Le coach, les problèmes et l’analyse reviennent dès qu’elle est finie.</p><p><a className="button main" href="#en-ligne">Revenir à ma partie</a></p></main>
      ) : online ? <Online s={s} invite={at === '#invitation' ? id : undefined} />
      : here === '#analyse' ? <Analysis key={id} s={s} set={set} id={id} />
      : here === '#parametres' ? <Options s={s} set={set} /> : here === '#problemes' ? <Puzzles s={s} /> : <Play s={s} set={set} />}
      </Suspense>
    </>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
