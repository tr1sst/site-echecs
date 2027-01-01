import { Art } from './Art'
import { CALM, ROUNDS } from './pouvoirs'

export type Kind = 'tele' | 'pouvoirs'
/** Les deux vrais jeux. En ligne ou contre ton double, jamais classés. */
export const GAMES: Record<Kind, { name: string; page: string; lead: string; pace: string; how: string[] }> = {
  tele: { name: 'Télépathie', page: 'telepathie', lead: 'Devine le coup de l’autre avant qu’il le joue.', pace: '5 minutes chacun',
    how: ['Pendant que l’adversaire réfléchit, joue à sa place le coup que tu devines.', 'S’il le joue vraiment : tu l’as lu, et tu gagnes 5 secondes.', 'Lui aussi essaie de te lire. Surprends-le.'] },
  pouvoirs: { name: 'Pouvoirs', page: 'pouvoirs', lead: 'De vrais échecs, et trois pouvoirs mystères à découvrir en les jouant.', pace: '10 minutes chacun',
    how: [`Tire une carte mystère au départ, puis une autre après ${ROUNDS.w[1]} et ${ROUNDS.w[2]} coups. Les deux joueurs choisissent parmi les mêmes.`, `Dès que tu as joué ${CALM.w} coups, tu peux t’en servir, une seule fois chacune. Tu découvres son pouvoir en la jouant.`, 'Un pouvoir ne met jamais le roi en échec, et ne prend jamais une dame ni une tour. Le mat, c’est à toi de le trouver.'] },
}
export const How = ({ kind }: { kind: Kind }) => <ol className="how">{GAMES[kind].how.map((t) => <li key={t}>{t}</li>)}</ol>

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
