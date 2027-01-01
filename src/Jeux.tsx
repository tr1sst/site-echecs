import { Art } from './Art'
import { CALM, POWERS, ROUNDS, type Power } from './pouvoirs'
import { Sign } from './Arene'
import { EVERY } from './tempete'

export type Kind = 'pouvoirs' | 'tempete' | 'tele'
/** Les trois vrais jeux. En ligne ou contre ton double, jamais classés. */
export const GAMES: Record<Kind, { name: string; page: string; lead: string; pace: string; how: string[] }> = {
  pouvoirs: { name: 'Pouvoirs', page: 'pouvoirs', lead: 'De vrais échecs, et trois pouvoirs à placer au bon moment.', pace: '10 minutes chacun',
    how: [`Choisis un pouvoir au départ, puis un autre après ${ROUNDS.w[1]} et ${ROUNDS.w[2]} coups. Les deux joueurs ont les mêmes choix.`, `Ils s’ouvrent après ${CALM.w} coups, et chacun ne sert qu’une fois.`, 'Un pouvoir ne met jamais le roi en échec, et ne prend jamais une dame ni une tour. Le mat, c’est à toi de le trouver.'] },
  tempete: { name: 'Tempête', page: 'tempete', lead: 'De vrais échecs, mais l’échiquier change sous vos pièces.', pace: '10 minutes chacun',
    how: [`Tous les ${EVERY} coups, les deux joueurs comptés ensemble, une tempête tombe et change l’échiquier pour tout le monde.`, 'Elle est annoncée à l’avance, avec les cases qu’elle vise. À toi de t’y préparer mieux que l’autre.', 'Une tempête ne met jamais un roi en échec. Si une partie d’elle le ferait, cette partie ne passe pas.'] },
  tele: { name: 'Télépathie', page: 'telepathie', lead: 'Devine le coup de l’autre avant qu’il le joue.', pace: '5 minutes chacun',
    how: ['Pendant que l’adversaire réfléchit, joue à sa place le coup que tu devines.', 'S’il le joue vraiment : tu l’as lu, et tu gagnes 5 secondes.', 'Lui aussi essaie de te lire. Un coup préparé à l’avance part donc après 2 secondes, pour lui laisser sa chance.'] },
}
export const How = ({ kind }: { kind: Kind }) => <ol className="how">{GAMES[kind].how.map((t) => <li key={t}>{t}</li>)}</ol>
export const AllPowers = () => <details className="allpowers"><summary>Voir les {Object.keys(POWERS).length} pouvoirs</summary><ul>{(Object.keys(POWERS) as Power[]).map((k) => <li key={k}><Sign k={k} /><span><strong>{POWERS[k].name}</strong><small>{POWERS[k].text}</small></span></li>)}</ul></details>

/** L'onglet Jeux. */
export function Jeux() {
  return (
    <main className="page wide">
      <h1>Jeux</h1>
      <p className="soft">Ici, rien n’est classé : ton Elo ne bouge pas.</p>
      <div className="games">{(Object.keys(GAMES) as Kind[]).map((k) => (
        <section key={k}>
          <Art name={k} /><h2>{GAMES[k].name}</h2><p>{GAMES[k].lead}</p>
          <div className="row"><a className="button main" href={`#${GAMES[k].page}=vite`}>En ligne</a><a className="button" href={`#${GAMES[k].page}=double`}>Contre ton double</a></div>
          <details><summary>Comment on joue</summary><How kind={k} /></details>
        </section>
      ))}</div>
    </main>
  )
}
