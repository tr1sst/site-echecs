import { lazy, Suspense, type ReactNode } from 'react'
import { ON } from './limites'
import { DEFAULTS, EFFECTS, FINE, FINE_PIECES, load, type Settings } from './settings'

const Vitrine = lazy(() => import('./Vitrine').then((m) => ({ default: m.Vitrine })))

type Page = 'mentions' | 'confidentialite' | 'reglement' | 'plus'
/** À remplir avant l'ouverture au public : la loi demande qui publie le site et comment le joindre. Rien n'est inventé ici. */
const EDITOR = { name: '', contact: '' }
const Missing = ({ what }: { what: string }) => <em className="vide">{what} : à compléter avant l’ouverture du site au public.</em>
const Contact = () => EDITOR.contact ? <>{EDITOR.contact}</> : <Missing what="Adresse de contact" />
const Links = ({ at }: { at: Page }) => <p className="row">{([['mentions', 'Mentions légales'], ['confidentialite', 'Confidentialité'], ['reglement', 'Règlement des clubs']] as const).filter(([k]) => k !== at).map(([k, n]) => <a key={k} href={'#' + k}>{n}</a>)}</p>

export function Legal({ page }: { page: Page }) {
  return <main className="page legal">{PAGES[page]()}<Links at={page} /></main>
}

const PAGES: Record<Page, () => ReactNode> = {
  mentions: () => <>
    <h1>Mentions légales</h1>
    <h2>Qui publie ce site</h2><p>{EDITOR.name || <Missing what="Nom de l’éditeur" />}</p><p><Contact /></p>
    <h2>Où il est hébergé</h2><p>Le site : Vercel Inc., 440 N Barranca Avenue #4133, Covina, CA 91723, États-Unis.</p><p>Les comptes et les parties en ligne : Supabase, sur des serveurs situés à Paris.</p>
    <h2>Logiciel libre</h2><p>InCheck est un logiciel libre, sous licence GNU GPL version 3. Le moteur d’analyse est Stockfish. Les pièces, la police et les problèmes viennent d’auteurs qui en autorisent l’usage.</p><p><a href="/licences.txt" target="_blank" rel="noreferrer">Auteurs, licences et code source</a></p>
  </>,
  confidentialite: () => <>
    <h1>Confidentialité</h1>
    <p>Pas de publicité, pas de mesure d’audience, pas de revente. Voici tout ce qui est gardé, et pourquoi.</p>
    <h2>Sans compte</h2><p>Tes réglages, tes progrès et tes parties restent dans ton navigateur : ils ne nous sont pas envoyés. Effacer les données du site les supprime.</p>
    <h2>Avec un compte</h2>
    <ul><li><strong>Ton adresse e-mail</strong>, pour te connecter. Aucun autre joueur ne la voit. Si tu passes par Google, il nous transmet aussi ton nom et ta photo de compte : ils ne sont ni affichés ni utilisés.</li><li><strong>Ton pseudo, ton pays, ta photo, tes classements et ton club</strong>, visibles des autres joueurs connectés.</li><li><strong>Tes parties en ligne</strong> : les coups et le temps mis pour chacun, pour l’historique et pour repérer la triche. Les parties compétitives et de tournoi peuvent être regardées par les autres.</li><li><strong>Ta progression</strong>, pour la retrouver sur tous tes appareils.</li><li><strong>Tes amis, tes blocages et tes signalements.</strong> Le joueur signalé ne sait pas par qui.</li><li><strong>Les rappels</strong>, si tu les actives : une adresse technique fournie par ton navigateur, ton heure et ton fuseau horaire.</li></ul>
    <p>Ces données servent à faire marcher le jeu que tu demandes. La lutte contre la triche sert l’intérêt de tous les joueurs : un robot compare les coups des parties en ligne à ceux d’un ordinateur, sans envoyer ton pseudo, repère les résultats anormaux et peut mettre un classement en pause 14 jours. Il ne bannit jamais : une personne décide toujours, et tu peux demander qu’elle regarde ton cas.</p>
    <h2>Qui y a accès</h2><p>Supabase garde les comptes et les parties, à Paris. Vercel, aux États-Unis, sert les pages et voit ton adresse IP, comme tout hébergeur. La page « En direct » charge les parties depuis lichess.org, qui voit alors aussi ton adresse IP.</p>
    <h2>Combien de temps</h2><p>Tant que ton compte existe. Quand tu le supprimes, ton adresse, ton pseudo, ta photo, ta progression et tes rappels sont effacés tout de suite. Tes parties restent chez tes adversaires, sans ton nom.</p>
    <h2>Tes droits</h2><p>Tu peux consulter, corriger, recevoir ou effacer tes données, et t’opposer à leur usage. Pour tout effacer toi-même : <a href="#parametres">Paramètres</a>, Compte, puis « Supprimer mon compte ». Pour le reste : <Contact /></p><p>Tu peux aussi saisir la CNIL, sur cnil.fr.</p>
    <h2>Ton navigateur</h2><p>Le site n’utilise aucun cookie publicitaire. Il garde seulement ce qui est indispensable : ta connexion, tes réglages et, tant que le site est privé, le code d’accès.</p>
    <h2>Avant 15 ans</h2><p>Il faut l’accord d’un parent pour créer un compte.</p>
  </>,
  reglement: () => <>
    <h1>Le club du mois</h1>
    <p>Le concours est gratuit, sans achat ni tirage au sort : seules les parties comptent.</p>
    <h2>Comment gagner</h2><ul><li>Il faut un compte, et être membre d’un club.</li><li>Seuls les tournois officiels comptent : le mercredi et le dimanche, de 18 h à 19 h, heure de Paris.</li><li>Une victoire vaut 1 point, une nulle un demi-point. À chaque tournoi, on additionne les 5 meilleurs joueurs du club.</li><li>Le mois va du premier au dernier jour, heure de Paris.</li><li>Il faut au moins 3 joueurs différents dans le mois. À égalité, le club qui a eu besoin de moins de joueurs gagne, puis le plus ancien.</li></ul>
    <h2>Le prix</h2><p>3 mois d’InCheck Plus pour chaque membre du club gagnant qui a joué au moins un duel officiel pour lui pendant le mois, et qui en est encore membre. Il est donné tout seul, dans la nuit du 1er. Il ne peut pas être échangé contre de l’argent.</p>
    <h2>Fair-play</h2><p>Aide d’un ordinateur, parties arrangées ou plusieurs comptes : le joueur peut être banni et le prix retiré. Une personne vérifie chaque cas. Une question ou un désaccord : <Contact /></p>
  </>,
  plus: () => {
    const until = load('plus', 0)
    return <>
      <h1>InCheck Plus</h1>
      {until > Date.now() ? <p><strong>{until > Date.UTC(2900, 0) ? 'Tu l’as à vie. Merci !' : <>Tu l’as jusqu’au {new Date(until).toLocaleDateString('fr', { day: 'numeric', month: 'long', year: 'numeric' })}.</>}</strong></p> : <p>Pour l’instant, Plus ne s’achète pas : il se gagne, avec le premier club du mois.</p>}
      <h2>Pour mieux apprendre</h2>
      <ul><li><strong>La partie à l’aveugle</strong> contre l’ordinateur : les pièces deviennent des jetons, ou disparaissent. L’exercice des grands joueurs pour calculer de tête.</li><li><strong><a href="#carte">La carte de tes erreurs</a></strong> : les cases et les pièces qui te coûtent le plus.</li>{load('prof-ouvert', false) && <li><strong>L’IA sans limite</strong> pendant tes parties contre l’ordinateur ou ton double, au lieu d’une question par jour.</li>}{ON && <><li><strong>Toutes tes parties expliquées</strong>, au lieu de 3 par jour.</li><li><strong>Les problèmes sans limite</strong>, au lieu de 5 par jour.</li><li><strong>L’enquête après chaque partie</strong>, au lieu d’une par jour.</li><li><strong>Ton double d’il y a un mois ou en mieux</strong> quand tu veux, au lieu d’une partie par semaine.</li></>}</ul>
      <h2>Pour le plaisir des yeux</h2>
      <Suspense fallback={null}><Vitrine s={{ ...DEFAULTS, ...load<Partial<Settings>>('reglages', {}) }} /></Suspense>
      <ul><li><strong>{FINE_PIECES.length} jeux de pièces</strong> : or, argent, bois, marbre, cristal, rubis et néon.</li><li><strong>{FINE.length} plateaux</strong> : {FINE.map(([, n]) => n).join(', ')}.</li><li><strong>{EFFECTS.length - 1} effets quand une pièce est prise</strong>, et un final quand il y a mat.</li><li><strong>Ton nom en doré</strong>, partout où les autres joueurs le voient, et un cadre doré autour de ta photo sur ton écran.</li></ul>
      <p>{ON ? 'Plus ne donne aucun avantage en ligne. Le jeu en ligne, ton double d’aujourd’hui, l’ordinateur, l’analyse de Stockfish, les leçons, tes erreurs et les tournois restent gratuits et sans limite.' : 'Plus ne donne aucun avantage en ligne : tout le monde y joue à armes égales. Tout le jeu, les leçons, les analyses et les tournois restent gratuits pour tout le monde.'}</p>
      <a className="button main" href={until > Date.now() ? '#parametres' : '#clubs'}>{until > Date.now() ? 'Choisir mon plateau' : 'Voir les clubs'}</a>
    </>
  },
}
