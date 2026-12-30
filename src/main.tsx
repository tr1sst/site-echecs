import '@fontsource-variable/red-hat-display'
import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Options } from './Options'
import { Play } from './Play'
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
  const options = page === '#parametres'
  return (
    <>
      <nav>
        <a href="#jouer" aria-current={options ? undefined : 'page'}>Jouer</a>
        <a href="#parametres" aria-current={options ? 'page' : undefined}>Paramètres</a>
      </nav>
      {options ? <Options s={s} set={set} /> : <Play s={s} set={set} />}
    </>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
