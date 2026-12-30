import '@fontsource-variable/red-hat-display'
import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Options } from './Options'
import { Play } from './Play'
import { Puzzles } from './Puzzles'
import { useSettings } from './settings'
import './style.css'

function App() {
  const [s, set] = useSettings()
  const [page, setPage] = useState(location.hash)
  useEffect(() => {
    const f = () => { setPage(location.hash); scrollTo(0, 0) }
    addEventListener('hashchange', f)
    return () => removeEventListener('hashchange', f)
  }, [])
  const here = ['#problemes', '#parametres'].includes(page) ? page : '#jouer'
  return (
    <>
      <nav>
        {[['#jouer', 'Jouer'], ['#problemes', 'Problèmes'], ['#parametres', 'Paramètres']].map(([h, n]) => (
          <a key={h} href={h} aria-current={here === h ? 'page' : undefined}>{n}</a>
        ))}
      </nav>
      {here === '#parametres' ? <Options s={s} set={set} /> : here === '#problemes' ? <Puzzles s={s} /> : <Play s={s} set={set} />}
    </>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
