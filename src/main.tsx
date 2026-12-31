import '@fontsource-variable/red-hat-display'
import { lazy, Suspense, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Editor, Free } from './Free'
import { Home } from './Home'
import { Jeu, Jeux } from './Jeux'
import { DUELS, GAMES, SOLOS, type Kind } from './catalogue'
import { Options } from './Options'
import { Menu } from './Menu'
import { Play } from './Play'
import { Puzzles } from './Puzzles'
import { hasServer, locked } from './lock'
import { player, visit } from './player'
import { Toast } from './Medal'
import { boot } from './app'
import { useSettings } from './settings'
import './style.css'

const Online = lazy(() => import('./Online').then((m) => ({ default: m.Online })))
const Alerts = lazy(() => import('./Alerts'))
const Learn = lazy(() => import('./Learn').then((m) => ({ default: m.Learn })))
const Watch = lazy(() => import('./Watch').then((m) => ({ default: m.Watch })))
const Duel = lazy(() => import('./Duel').then((m) => ({ default: m.Duel })))
const Solo = lazy(() => import('./Duel').then((m) => ({ default: m.Solo })))
const Rules = lazy(() => import('./Rules').then((m) => ({ default: m.Rules })))
const Analysis = lazy(() => import('./Analysis').then((m) => ({ default: m.Analysis })))

const Bilan = lazy(() => import('./Bilan').then((m) => ({ default: m.Bilan })))
const Profile = lazy(() => import('./Profile').then((m) => ({ default: m.Profile })))
const Trophies = lazy(() => import('./Profile').then((m) => ({ default: m.Trophies })))

/** Les liens reçus par e-mail reviennent avec un jeton dans l'adresse. */
const fromMail = /[#&](access_token|error)/.test(location.hash)

function App() {
  const [s, set] = useSettings()
  const [page, setPage] = useState(location.hash === '#coach' ? '#double' : location.hash)
  useEffect(() => {
    const f = () => {
      if (fromMail && !location.hash) history.replaceState(null, '', '#en-ligne')
      if (location.hash === '#coach') history.replaceState(null, '', '#double') // ancienne adresse
      setPage(location.hash); scrollTo(0, 0)
    }
    addEventListener('hashchange', f)
    return () => removeEventListener('hashchange', f)
  }, [])
  const [at, id] = page.split('='), online = ['#en-ligne', '#invitation', '#amis', '#tournois', '#photos'].includes(at) || (fromMail && /[#&](access_token|error)/.test(page))
  const start = id && decodeURIComponent(id)
  const here = ['#jouer', '#problemes', '#apprendre', '#regles', '#analyse', '#parametres', '#jeu', '#jeux', '#double', '#ordinateur', '#regarder'].includes(at) ? at : ''
  // Une flamme par jour de visite, même si l'onglet reste ouvert jusqu'au lendemain.
  const [fire, setFire] = useState(visit)
  useEffect(() => {
    const f = () => { if (!document.hidden) setFire(visit()) }
    document.addEventListener('visibilitychange', f)
    return () => document.removeEventListener('visibilitychange', f)
  }, [])
  // La progression vient d'arriver d'un autre appareil : la page se relit, sauf si l'on est en train de jouer.
  const [gen, setGen] = useState(0)
  useEffect(() => {
    const f = () => { setFire(visit()); if (['', '#', '#accueil', '#problemes', '#apprendre', '#regles', '#jeux', '#bilan', '#parametres', '#profil', '#trophees'].includes(location.hash)) setGen((n) => n + 1) }
    addEventListener('progression', f)
    return () => removeEventListener('progression', f)
  }, [])
  // Pendant une partie en ligne, tout ce qui utilise Stockfish est fermé, dans tous les onglets.
  const [playing, setPlaying] = useState(locked)
  useEffect(() => {
    const t = setInterval(() => setPlaying(locked()), 1000)
    return () => clearInterval(t)
  }, [])
  const closed = hasServer && playing && !online && here !== '#parametres'
  return (
    <>
      <Menu page={page} flame={fire.n} />
      <Suspense key={gen}>
      {closed ? (
        <main className="page"><h1>Partie en ligne en cours</h1><p>Ton double, les problèmes, les ouvertures et l’analyse reviennent dès qu’elle est finie.</p><p><a className="button main" href="#en-ligne">Revenir à ma partie</a></p></main>
      ) : online && !hasServer ? (
        <main className="page"><h1>{at === '#tournois' ? 'Tournois' : at === '#amis' ? 'Amis' : 'Jouer en ligne'}</h1><p>Le jeu en ligne n’est pas encore activé à cette adresse. Tout le reste du site fonctionne.</p>
          <p className="soft">Pour la personne qui gère le site : il manque les deux réglages VITE_SUPABASE_URL et VITE_SUPABASE_KEY dans Vercel, puis un nouveau déploiement.</p></main>
      ) : online ? <Online key={at === '#invitation' ? '#en-ligne' : page} s={s} admin={at === '#photos'} cup={at === '#tournois' ? id || true : undefined} social={at === '#amis'} invite={at === '#invitation' ? id : undefined} quick={at === '#en-ligne' && id === 'vite'} />
      : at === '#bilan' ? <Bilan />
      : at === '#profil' && player() ? <Profile s={s} />
      : at === '#trophees' ? <Trophies />
      : at === '#ouvertures' ? <Free key="o" s={s} set={set} book />
      : at === '#charger' ? <Analysis s={s} set={set} />
      : here === '#jeu' && id && id in GAMES ? (DUELS.includes(id as Kind) ? <Duel key={id} s={s} kind={id as Kind} /> : SOLOS.includes(id as Kind) ? <Solo key={id} s={s} kind={id as Kind} /> : <Jeu key={id} s={s} kind={id as Kind} />)
      : here === '#jeu' || here === '#jeux' ? <Jeux />
      : at === '#libre' || (at === '#analyse' && !id) ? <Free key={id} s={s} set={set} start={start} />
      : at === '#editeur' ? <Editor key={id} s={s} start={start} />
      : here === '#apprendre' ? <Learn key={id} s={s} at={start} />
      : here === '#regles' ? <Rules key={id} s={s} at={start} />
      : here === '#analyse' ? <Analysis key={id} s={s} set={set} id={id} />
      : here === '#parametres' ? <Options s={s} set={set} /> : here === '#problemes' ? <Puzzles key={id} s={s} set={set} day={id === 'jour'} />
      : here === '#double' ? <Play key="double" s={s} set={set} pick />
      : here === '#ordinateur' ? <Play key="bot" s={s} set={set} pick bot />
      : here === '#regarder' ? <Watch key={id} s={s} set={set} id={id} />
      : here === '#jouer' ? <Play key={id} s={s} set={set} two={id === 'deux'} /> : <Home key={page} s={s} />}
      </Suspense>
      <Toast />
      {hasServer && localStorage.getItem('compte') && <Suspense><Alerts page={page} /></Suspense>}
    </>
  )
}
boot()
createRoot(document.getElementById('root')!).render(<App />)
