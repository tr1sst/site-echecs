import { Avatar } from './Avatar'
import { Brand } from './Brand'
import { useMe } from './Seat'
import { Fragment, useEffect, useRef, useState } from 'react'
import { Fire } from './Home'
import { clearOver } from './history'
import { Icon, type IconName } from './Icon'
import { hasPlus, save } from './settings'

type Item = { href: string; name: string; sub?: string; icon: IconName; on?: () => void; less?: boolean; color?: string }
type Top = { id: string; name: string; icon: IconName; color: string; href?: string; wide?: boolean; deep?: boolean; plus?: boolean; items?: Item[] }
const redo = () => save('filtre', { theme: 'revanche', level: 'mine' }), all = () => save('filtre', { theme: 'all', level: 'mine' })
/** Peu d'onglets : chacun ouvre un volet avec ses parties. */
const MENU: Top[] = [
  { id: 'accueil', name: 'Accueil', icon: 'home', color: '#e2553a', href: '#accueil' },
  { id: 'jouer', name: 'Jouer', icon: 'knight', color: '#3f74f2', items: [
    { href: '#en-ligne', name: 'En ligne', sub: 'Un adversaire de ton niveau', icon: 'globe' },
    { href: '#defier', name: 'Affronter un ami', sub: 'Choisis le jeu et le temps', icon: 'friend' },
    { href: '#double', name: 'Contre ton double', sub: 'Toi d’hier, d’aujourd’hui ou de demain', icon: 'twin' },
    { href: '#ordinateur', name: 'Contre l’ordinateur', sub: 'Règle sa force, de 100 à 3000 Elo', icon: 'bot' },
    { href: '#jeux', name: 'Jeux', sub: 'Pouvoirs, Tempête, Télépathie', icon: 'play' },
    { href: '#tournois', name: 'Tournois', icon: 'cup', less: true },
    { href: '#lentes', name: 'Parties lentes', icon: 'letter', less: true },
    { href: '#jouer=deux', name: 'Face à face', icon: 'duo', on: clearOver, less: true }] },
  { id: 'exercices', name: 'Exercices', icon: 'puzzle', color: '#7c5be6', items: [
    { href: '#seance', name: 'Ma séance', sub: '10 minutes, faites pour toi', icon: 'flag' },
    { href: '#problemes', name: 'Problèmes', sub: 'Trouve le meilleur coup', icon: 'puzzle', on: all },
    { href: '#problemes', name: 'Mes erreurs', sub: 'Rejoue les positions ratées', icon: 'undo', on: redo },
    { href: '#problemes=jour', name: 'Problème du jour', icon: 'bulb', less: true },
    { href: '#carte', name: 'La carte de mes erreurs', icon: 'board', less: true }] },
  { id: 'apprendre', name: 'Apprendre', icon: 'book', color: '#c2762f', items: [
    { href: '#apprendre=lecons', name: 'Mon parcours', sub: 'De petites leçons, dans l’ordre', icon: 'book' },
    { href: '#apprendre=ouvertures', name: 'Ouvertures', sub: 'Bien démarrer la partie', icon: 'fork' },
    { href: '#apprendre=finales', name: 'Finales', sub: 'Gagner quand il reste peu de pièces', icon: 'cup' },
    { href: '#regles', name: 'Les règles, pour débuter', icon: 'rules', less: true }] },
  { id: 'regarder', name: 'Regarder', icon: 'eye', color: '#dd4f86', deep: true, items: [
    { href: '#regarder', name: 'En direct', sub: 'Grands tournois et meilleurs joueurs', icon: 'eye' },
    { href: '#regarder=legendes', name: 'Parties de légende', icon: 'cup', less: true }] },
  { id: 'amis', name: 'Amis', icon: 'friend', color: '#e08a1e', deep: true, items: [
    { href: '#defier', name: 'Affronter un ami', sub: 'Choisis le jeu et le temps', icon: 'friend' },
    { href: '#clubs', name: 'Clubs', sub: 'Joue en équipe contre les autres clubs', icon: 'shield' },
    { href: '#amis', name: 'Ajouter ou gérer mes amis', icon: 'list', less: true }] },
  { id: 'analyse', name: 'Analyse', icon: 'search', color: '#1c97a4', deep: true, items: [
    { href: '#analyse', name: 'Échiquier libre', sub: 'Teste une position', icon: 'board' },
    { href: '#charger', name: 'Mes parties', sub: 'Charge et analyse une partie', icon: 'search' },
    { href: '#editeur', name: 'Placer les pièces', icon: 'hand', less: true },
    { href: '#ouvertures', name: 'Explorateur d’ouvertures', icon: 'fork', less: true }] },
  { id: 'plus', name: 'Plus', icon: 'list', color: '#7a81a3', plus: true, items: [
    { href: '#defier', name: 'Affronter un ami', sub: 'Choisis le jeu et le temps', icon: 'friend', color: '#e08a1e' },
    { href: '#clubs', name: 'Clubs', sub: 'Joue en équipe contre les autres clubs', icon: 'shield', color: '#3f74f2' },
    { href: '#regarder', name: 'Regarder', sub: 'Tournois en direct et parties de légende', icon: 'eye', color: '#dd4f86' },
    { href: '#analyse', name: 'Analyse', sub: 'Teste une position ou charge une partie', icon: 'search', color: '#1c97a4' },
    { href: '#amis', name: 'Gérer mes amis', icon: 'list', less: true },
    { href: '#profil', name: 'Mon profil', icon: 'cup', less: true },
    { href: '#parametres', name: 'Paramètres', icon: 'gear', less: true }] },
  { id: 'parametres', name: 'Paramètres', icon: 'gear', color: '#7a81a3', href: '#parametres', wide: true },
]
const OWN: Record<string, string> = { '#jouer': 'jouer', '#double': 'jouer', '#ordinateur': 'jouer', '#en-ligne': 'jouer', '#invitation': 'jouer', '#photos': 'jouer', '#amis': 'amis', '#defier': 'amis', '#tournois': 'jouer', '#telepathie': 'jouer', '#pouvoirs': 'jouer', '#tempete': 'jouer', '#lentes': 'jouer', '#clubs': 'amis', '#clash': 'amis', '#seance': 'exercices', '#reglement': 'amis', '#plus': 'amis', '#mentions': 'parametres', '#confidentialite': 'parametres', '#problemes': 'exercices', '#jeux': 'jouer', '#jeu': 'jouer', '#apprendre': 'apprendre', '#carte': 'exercices', '#regles': 'apprendre', '#regarder': 'regarder', '#analyse': 'analyse', '#libre': 'analyse', '#charger': 'analyse', '#editeur': 'analyse', '#ouvertures': 'analyse', '#parametres': 'parametres', '#profil': 'profil', '#trophees': 'profil' }

/** Sur téléphone, ces onglets sont rangés dans « Plus ». */
const HIDDEN = ['regarder', 'amis', 'analyse', 'profil', 'parametres']

/** À la souris, un volet s'ouvre au survol. Au doigt et au clavier, il s'ouvre au clic. */
export function Menu({ page, flame }: { page: string; flame: number }) {
  const [open, setOpen] = useState<string>(), mouse = useRef(false), leave = useRef(0), box = useRef<HTMLElement>(null)
  const me = useMe(), tab = OWN[page.split('=')[0]] ?? 'accueil', [tour, setTour] = useState<string[]>(), group = MENU.find((x) => x.id === open)
  useEffect(() => { setOpen(undefined) }, [page])
  // Pendant la présentation, le menu montre où se trouve ce dont on parle.
  useEffect(() => { const f = (e: Event) => setTour((e as CustomEvent<string[] | undefined>).detail ?? undefined); addEventListener('visite', f); return () => removeEventListener('visite', f) }, [])
  useEffect(() => { const t = setTimeout(() => void import('./Prof').then((m) => m.probe(() => {})), 4000); return () => clearTimeout(t) }, [])
  useEffect(() => { const f = (e: Event) => setOpen((e as CustomEvent<string>).detail); addEventListener('menu', f); return () => removeEventListener('menu', f) }, [])
  useEffect(() => {
    if (!open) return
    const key = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(undefined), out = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(undefined)
    addEventListener('keydown', key); addEventListener('pointerdown', out)
    return () => { removeEventListener('keydown', key); removeEventListener('pointerdown', out) }
  }, [open])
  useEffect(() => () => clearTimeout(leave.current), [])
  return (
    <nav ref={box} aria-label="Menu" onPointerEnter={() => clearTimeout(leave.current)} onPointerLeave={(e) => { if (e.pointerType === 'mouse') { mouse.current = false; leave.current = window.setTimeout(() => setOpen(undefined), 180) } }}>
      <Brand />
      {MENU.map((x) => {
        const now = tour ? tour.some((t) => t === x.id || (x.plus && HIDDEN.includes(t))) : tab === x.id || (x.plus && HIDDEN.includes(tab))
        const inside = <><Icon name={x.icon} color={now ? undefined : x.color} />{x.name}</>, over = (e: React.PointerEvent) => { if (e.pointerType === 'mouse') { mouse.current = true; setOpen(x.items && x.id) } }
        return x.items
          ? <button key={x.id} className={'top' + (x.deep ? ' deep' : x.plus ? ' plus' : '')} aria-expanded={open === x.id} aria-current={now ? (tour ? 'true' : 'page') : undefined} onPointerEnter={over} onClick={() => setOpen(mouse.current || open !== x.id ? x.id : undefined)}>{inside}</button>
          : <a key={x.id} className={x.wide ? 'top wide' : 'top'} href={x.href} aria-current={now ? (tour ? 'true' : 'page') : undefined} onPointerEnter={over}>{inside}</a>
      })}
      <a className="top wide whoami" href="#profil" aria-label={`Mon profil, ${flame} jour${flame > 1 ? 's' : ''} de suite`} aria-current={tab === 'profil' ? 'page' : undefined} onPointerEnter={() => setOpen(undefined)}><Avatar src={me.photo} name={me.name} /><strong>{me.name === 'Toi' ? 'Mon profil' : me.name}</strong><span><Fire />{flame}</span></a>
      {group && <div className="fly" key={group.id}><h2>{group.name}</h2>{group.items!.filter((x) => x.href !== '#carte' || hasPlus()).map((x, i, l) => <Fragment key={x.name}>{x.less && !l[i - 1]?.less && <hr />}<a className={x.less ? 'less' : undefined} href={x.href} onClick={() => { x.on?.(); setOpen(undefined); if (location.hash === x.href) dispatchEvent(new HashChangeEvent('hashchange')) }}><Icon name={x.icon} color={x.color ?? group.color} /><span><strong>{x.name}</strong>{x.sub && <small>{x.sub}</small>}</span></a></Fragment>)}</div>}
    </nav>
  )
}
