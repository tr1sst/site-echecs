import { Chess, type Square } from 'chess.js'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Avatar } from './Avatar'
import { Board } from './Board'
import { zones } from './cases'
import type { Cat } from './coach'
import { Icon, type IconName } from './Icon'
import { Face } from './Reflet'
import { useMe } from './Seat'
import { load, type Settings } from './settings'

type Shot = { fen: string; last?: { from: Square; to: Square }; badge?: { sq: Square; cat: Cat }; arrow?: { from: Square; to: Square; bad: boolean }; told?: string }
const play = (fen: string, sans: string[]) => { const g = new Chess(fen); return [{ fen } as Shot, ...sans.map((m) => { const x = g.move(m); return { fen: x.after, last: { from: x.from, to: x.to } } })] }
const START = new Chess().fen(), SLIP = play(START, ['e4', 'e5', 'Qh5', 'Nf6', 'Qxe5+'])
const OPEN = play(START, ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'O-O'])
/** La faute, ce qu'elle coûte, puis le bon coup. */
const REVIEW: Shot[] = [SLIP[3], { ...SLIP[4], badge: { sq: 'f6', cat: 'blunder' } }, { ...SLIP[4], arrow: { from: 'h5', to: 'e5', bad: true } }, SLIP[5], { ...SLIP[3], arrow: { from: 'b8', to: 'c6', bad: false } }]
const FORK = play('r3k3/8/8/1N6/8/8/5PPP/6K1 w q - 0 1', ['Nc7+']), LESSON: Shot[] = [FORK[0], { ...FORK[1], told: 'c7, e8, a8' }]
const MORE: [IconName, string, string, string][] = [['play', '#7c5be6', 'Trois autres jeux', 'Pouvoirs, Tempête, Télépathie'], ['cup', '#3f74f2', 'Tournois', 'Un blitz et un rapide chaque soir'], ['friend', '#e08a1e', 'Amis et clubs', 'Défie-les, ou jouez en équipe'], ['eye', '#dd4f86', 'En direct', 'Les grands tournois et les parties de légende']]

/** Un vrai échiquier qui rejoue la scène en boucle. */
function Film({ shots, s, flipped = false, pace = 1100 }: { shots: Shot[]; s: Settings; flipped?: boolean; pace?: number }) {
  const [i, setI] = useState(0), x = shots[i]
  useEffect(() => { const t = setTimeout(() => setI((i + 1) % shots.length), i === shots.length - 1 ? pace * 2.4 : pace); return () => clearTimeout(t) }, [i]) // eslint-disable-line
  return <div className="film-visite" aria-hidden inert><Board fen={x.fen} last={x.last} flipped={flipped} s={{ ...s, coords: !!x.told }} badge={x.badge} arrow={x.arrow} zones={x.told ? zones(x.told, 'w') : undefined} /></div>
}

/** La présentation du site, une fois après le choix du niveau, puis à la demande. `tabs` : les onglets allumés dans le menu. */
export function Visite({ s, onDone }: { s: Settings; onDone: () => void }) {
  const [at, setAt] = useState(0), me = useMe(), title = useRef<HTMLHeadingElement>(null), touch = useRef(0)
  const steps: { tabs: string[]; title: string; text: ReactNode; view: ReactNode }[] = [
    { tabs: ['jouer'], title: 'Joue quand tu veux', text: 'En ligne contre quelqu’un de ton niveau, contre l’ordinateur, ou avec un ami. Choisis ton temps, et c’est parti.', view: <Film key="a" shots={OPEN} s={s} pace={800} /> },
    { tabs: ['jouer'], title: 'Affronte ton double', text: 'Il joue comme toi et vise tes points faibles. Plus tu joues, plus il te ressemble. Bats-le, et tu progresses.', view: <div className="duo-visite" aria-hidden>{me.photo || me.name !== 'Toi' ? <Avatar src={me.photo} name={me.name} /> : <span className="avatar"><img src={`/pieces/${s.pieces}/wP.svg`} alt="" /></span>}<Face live /></div> },
    { tabs: ['analyse'], title: 'Comprends tes erreurs', text: 'Après ta partie, le bilan rejoue les moments importants : ce qui n’allait pas, et le coup à trouver. Dans Analyse, tu étudies la partie ou la position que tu veux.', view: <Film key="b" shots={REVIEW} s={s} flipped pace={1500} /> },
    { tabs: ['exercices', 'apprendre'], title: 'Progresse en 10 minutes', text: `Ta séance du jour, des problèmes, des leçons, des ouvertures et des finales.${load('prof-ouvert', false) ? ' Un doute ? Demande à l’IA.' : ''}`, view: <Film key="c" shots={LESSON} s={s} pace={1700} /> },
    { tabs: ['amis', 'regarder'], title: 'Et ce n’est pas tout', text: 'Tout est rangé dans le menu. Tu peux commencer par une partie.', view: <ul className="plus-visite">{MORE.map(([icon, color, name, sub]) => <li key={name}><Icon name={icon} color={color} /><span><strong>{name}</strong><small>{sub}</small></span></li>)}</ul> },
  ]
  const x = steps[at], end = at === steps.length - 1, go = (n: number) => { if (n >= 0 && n < steps.length) setAt(n) }
  useEffect(() => { dispatchEvent(new CustomEvent('visite', { detail: x.tabs })); title.current?.focus({ preventScroll: true }); scrollTo(0, 0) }, [at]) // eslint-disable-line
  useEffect(() => () => { dispatchEvent(new CustomEvent('visite', { detail: undefined })) }, [])
  useEffect(() => {
    const f = (e: KeyboardEvent) => { if (e.key === 'ArrowRight') go(at + 1); else if (e.key === 'ArrowLeft') go(at - 1); else if (e.key === 'Escape') onDone() }
    addEventListener('keydown', f); return () => removeEventListener('keydown', f)
  })
  return (
    <main className="visite" aria-label="Présentation" onTouchStart={(e) => { touch.current = e.touches[0].clientX }} onTouchEnd={(e) => { const d = e.changedTouches[0].clientX - touch.current; if (Math.abs(d) > 60) go(at + (d < 0 ? 1 : -1)) }}>
      <button className="link passer" onClick={onDone}>Passer</button>
      <div className="scene" key={at}>{x.view}<div><h1 ref={title} tabIndex={-1}>{x.title}</h1><p>{x.text}</p></div></div>
      <footer>
        <ol aria-label={`Écran ${at + 1} sur ${steps.length}`}>{steps.map((_, i) => <li key={i} className={i === at ? 'on' : ''} />)}</ol>
        {at > 0 && <button onClick={() => go(at - 1)}>Retour</button>}
        <button className="main" onClick={() => (end ? onDone() : go(at + 1))}>{end ? 'Commencer' : 'Suivant'}</button>
      </footer>
    </main>
  )
}
