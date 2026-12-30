import { useState, type ReactNode } from 'react'
import { Board } from './Board'
import { BOARDS, PIECES, type Settings } from './settings'
import { play } from './sound'

const A = 'r1bqkbnr/pppp1ppp/2n5/1B2p3/4P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 0 1'
const B = 'r1bqkbnr/pppp1ppp/2B5/4p3/4P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 0 1'

function Pick<T extends string | number | boolean>({ label, value, options, onPick }: { label: string; value: T; options: [T, string][]; onPick: (v: T) => void }) {
  return (
    <fieldset>
      <legend>{label}</legend>
      <div className="row">
        {options.map(([v, n]) => <button key={String(v)} aria-pressed={v === value} onClick={() => onPick(v)}>{n}</button>)}
      </div>
    </fieldset>
  )
}
const Group = ({ label, children }: { label: string; children: ReactNode }) => <fieldset><legend>{label}</legend><div className="row">{children}</div></fieldset>

export function Options({ s, set }: { s: Settings; set: (p: Partial<Settings>) => void }) {
  const [moved, setMoved] = useState(false)
  const onOff: [boolean, string][] = [[true, 'Oui'], [false, 'Non']]
  return (
    <main className="options">
      <div className="preview">
        <Board fen={moved ? B : A} last={moved ? { from: 'b5', to: 'c6' } : undefined} flipped={s.side === 'b'} s={s} />
        <button onClick={() => { setMoved(!moved); if (s.sound) play(moved ? 'move' : 'capture') }}>{moved ? 'Revenir en arrière' : 'Essayer un coup'}</button>
      </div>
      <div>
        <h1>Paramètres</h1>
        <Group label="Plateau">
          {Object.entries(BOARDS).map(([n, [l, d]]) => (
            <button key={n} className="swatch" aria-label={n} title={n} aria-pressed={s.light === l && s.dark === d} onClick={() => set({ light: l, dark: d })}>
              <i style={{ background: l }} /><i style={{ background: d }} />
            </button>
          ))}
        </Group>
        <Group label="Couleurs libres">
          <label><input type="color" value={s.light} onChange={(e) => set({ light: e.target.value })} /> Cases claires</label>
          <label><input type="color" value={s.dark} onChange={(e) => set({ dark: e.target.value })} /> Cases foncées</label>
        </Group>
        <Group label="Pièces">
          {PIECES.map((p) => (
            <button key={p.id} className="set" aria-pressed={s.pieces === p.id} onClick={() => set({ pieces: p.id })}>
              <img src={`/pieces/${p.id}/wN.svg`} alt="" />{p.name}
            </button>
          ))}
        </Group>
        <Pick label="Orientation, à deux sur le même écran" value={s.side} options={[['w', 'Blancs en bas'], ['b', 'Noirs en bas'], ['turn', 'Tourne à chaque coup']]} onPick={(side) => set({ side })} />
        <Pick label="Barre d’évaluation" value={s.bar} options={[['five', '5 couleurs (bilans et analyses)'], ['classic', 'Noir et blanc'], ['off', 'Masquée']]} onPick={(bar) => set({ bar })} />
        <Pick label="Coach" value={s.coach} options={onOff} onPick={(coach) => set({ coach })} />
        <Pick label="Animations" value={s.speed} options={[[0, 'Aucune'], [110, 'Rapides'], [170, 'Normales'], [260, 'Douces']]} onPick={(speed) => set({ speed })} />
        <Pick label="Coordonnées" value={s.coords} options={onOff} onPick={(coords) => set({ coords })} />
        <Pick label="Sons" value={s.sound} options={onOff} onPick={(sound) => set({ sound })} />
        <Pick label="Apparence" value={s.mode} options={[['auto', 'Automatique'], ['light', 'Clair'], ['dark', 'Sombre']]} onPick={(mode) => set({ mode })} />
        <details>
          <summary>À propos</summary>
          <p>Site libre, sous licence GPL-3.0 : <a href="https://github.com/tr1sst/site-echecs">voir son code source</a>. Les règles utilisent chess.js (BSD-2-Clause). Police Red Hat Display (OFL).</p>
          <p>L’ordinateur et l’évaluation utilisent <a href="https://stockfishchess.org">Stockfish 19</a>, sous licence <a href="/engine/LICENSE.txt">GPL-3.0</a>, dans sa version web <a href="https://github.com/nmrugg/stockfish.js">stockfish.js</a> 19.0.2 (code source sur cette page).</p>
          <p>Tes données : réglages, progrès, flamme, favoris et parties contre l’ordinateur restent dans ce navigateur, comme tes révisions et tes brouillons de leçons. Un compte en ligne enregistre ton e-mail, ton pseudo, ton pays, tes parties, tes amis et les leçons que tu publies. Tu peux le supprimer depuis la page En ligne.</p>
          <p>Drapeaux : <a href="https://github.com/lipis/flag-icons">flag-icons</a> (MIT). Jeu en ligne : supabase-js (MIT).</p>
          <p>Problèmes : sélection de la <a href="https://database.lichess.org/#puzzles">base de Lichess</a> (CC0, domaine public). Le thème « surcharge » est repéré par nos soins.</p>
          <p>Classements : ceux de l’ordinateur sont approximatifs, et le tien contre lui ne vaut que sur ce site.</p>
          <p>Ouvertures connues : base <a href="https://github.com/lichess-org/chess-openings">chess-openings</a> de Lichess (domaine public).</p>
          <p>Pièces :</p>
          <ul>{PIECES.map((p) => <li key={p.id}>{p.credit}</li>)}</ul>
        </details>
      </div>
    </main>
  )
}
