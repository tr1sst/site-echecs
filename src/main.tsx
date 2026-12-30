import '@fontsource-variable/red-hat-display'
import { lazy, Suspense, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Editor, Free } from './Free'
import { Fire, Home } from './Home'
import { Jeu, Jeux } from './Jeux'
import { DUELS, GAMES, SOLOS, type Kind } from './catalogue'
import { Icon, type IconName } from './Icon'
import { Options } from './Options'
import { Play } from './Play'
import { Puzzles } from './Puzzles'
import { hasServer, locked } from './lock'
import { visit } from './player'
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

const NAV: [string, string, IconName, string, string?][] = [
  ['', 'Jouer', 'knight', '#e2553a'], ['#coach', 'Coach', 'coach', '#d18a00', 'wide'], ['#en-ligne', 'En ligne', 'globe', '#3f74f2'], ['#amis', 'Amis', 'friend', '#dd4f86', 'wide'], ['#tournois', 'Tournois', 'cup', '#d18a00', 'wide'],
  ['#regarder', 'Regarder', 'eye', '#7c5be6', 'wide'], ['#jeux', 'Jeux', 'play', '#2b9a69'], ['#problemes', 'Problèmes', 'puzzle', '#7c5be6'], ['#apprendre', 'Apprendre', 'book', '#a9713f'], ['#regles', 'Règles', 'rules', '#1c97a4', 'wide'],
  ['#analyse', 'Analyse', 'search', '#1c97a4'], ['#parametres', 'Paramètres', 'gear', '#7a81a3', 'wide'],
]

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
  const [at, id] = page.split('='), online = ['#en-ligne', '#invitation', '#amis', '#tournois', '#photos'].includes(at) || (fromMail && /[#&](access_token|error)/.test(page))
  const free = ['#libre', '#editeur', '#charger', '#ouvertures'].includes(at), start = id && decodeURIComponent(id)
  const here = ['#jouer', '#problemes', '#apprendre', '#regles', '#analyse', '#parametres', '#jeu', '#jeux', '#coach', '#regarder'].includes(at) ? at : ''
  const tab = free ? '#analyse' : ['#en-ligne', '#invitation'].includes(at) || at === '#amis' || at === '#tournois' ? at : online ? '#en-ligne' : here === '#jeu' ? '#jeux' : here === '#jouer' ? '' : here
  // Une flamme par jour de visite, même si l'onglet reste ouvert jusqu'au lendemain.
  const [fire, setFire] = useState(visit)
  useEffect(() => {
    const f = () => { if (!document.hidden) setFire(visit()) }
    document.addEventListener('visibilitychange', f)
    return () => document.removeEventListener('visibilitychange', f)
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
      <nav>
        {NAV.map(([h, n, i, color, c]) => (
          <a key={h} className={c} href={h || '#accueil'} aria-current={tab === h ? 'page' : undefined}><Icon name={i} color={tab === h ? undefined : color} />{n}</a>
        ))}
        <p className="flame wide" title={`${fire.n} jour${fire.n > 1 ? 's' : ''} de suite`}><Fire />{fire.n}</p>
      </nav>
      <Suspense>
      {closed ? (
        <main className="page"><h1>Partie en ligne en cours</h1><p>Le coach, les problèmes, les ouvertures et l’analyse reviennent dès qu’elle est finie.</p><p><a className="button main" href="#en-ligne">Revenir à ma partie</a></p></main>
      ) : online && !hasServer ? (
        <main className="page"><h1>{at === '#tournois' ? 'Tournois' : at === '#amis' ? 'Jouer avec un ami' : 'Jouer en ligne'}</h1><p>Le jeu en ligne n’est pas encore activé à cette adresse. Tout le reste du site fonctionne.</p>
          <p className="soft">Pour la personne qui gère le site : il manque les deux réglages VITE_SUPABASE_URL et VITE_SUPABASE_KEY dans Vercel, puis un nouveau déploiement.</p></main>
      ) : online ? <Online key={at === '#invitation' ? '#en-ligne' : page} s={s} admin={at === '#photos'} cup={at === '#tournois' ? id || true : undefined} social={at === '#amis'} invite={at === '#invitation' ? id : undefined} />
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
      : here === '#coach' ? <Play key="coach" s={s} set={set} pick />
      : here === '#regarder' ? <Watch key={id} s={s} id={id} />
      : here === '#jouer' ? <Play key={id} s={s} set={set} two={id === 'deux'} /> : <Home key={page} />}
      </Suspense>
      {hasServer && localStorage.getItem('compte') && <Suspense><Alerts page={page} /></Suspense>}
    </>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
