import { useState, type ReactNode } from 'react'
import { Board } from './Board'
import { Face } from './Coach'
import { COACHS, DOUBLE, named } from './coachs'
import { BOARDS, MATS, PIECES, SKINS, type Settings } from './settings'
import { Keep } from './Keep'
import { Portrait } from './photo'
import { canBuzz, play } from './sound'
import { setVoice, useVoice } from './voice'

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
  const [moved, setMoved] = useState(false), voice = useVoice()
  const onOff: [boolean, string][] = [[true, 'Oui'], [false, 'Non']]
  return (
    <main className="options">
      <div className="preview">
        <Board fen={moved ? B : A} last={moved ? { from: 'b5', to: 'c6' } : undefined} flipped={s.side === 'b'} s={s} />
        <button onClick={() => { setMoved(!moved); if (s.sound) play(moved ? 'move' : 'capture') }}>{moved ? 'Revenir en arrière' : 'Essayer un coup'}</button>
      </div>
      <div>
        <h1>Paramètres</h1>
        <Portrait />
        <Keep />
        <Group label="Plateau">
          {Object.entries(BOARDS).map(([n, [l, d]]) => (
            <button key={n} className="swatch" aria-label={n} title={n} aria-pressed={s.light === l && s.dark === d} onClick={() => set({ light: l, dark: d })}>
              <i style={{ background: l }} /><i style={{ background: d }} />
            </button>
          ))}
        </Group>
        <Pick label="Matière du plateau" value={s.mat} options={MATS as [string, string][]} onPick={(mat) => set({ mat })} />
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
        <Pick label="Fond du site" value={s.skin} options={Object.keys(SKINS).map((k) => [k, k])} onPick={(skin) => set({ skin })} />
        <Pick label="Orientation, à deux sur le même écran" value={s.side} options={[['w', 'Blancs en bas'], ['b', 'Noirs en bas'], ['turn', 'Tourne à chaque coup']]} onPick={(side) => set({ side })} />
        <Pick label="Barre d’évaluation" value={s.bar} options={[['five', '5 couleurs (bilans et analyses)'], ['classic', 'Noir et blanc'], ['off', 'Masquée']]} onPick={(bar) => set({ bar })} />
        <Group label="Ton adversaire d’entraînement">
          {[DOUBLE, ...COACHS].map((c) => <button key={c.id} className="set mate-of" aria-pressed={named(s.guide).id === c.id} onClick={() => set({ guide: c.id })}><Face who={c.id} />{c.name}</button>)}
        </Group>
        <Pick label="Échiquier vivant : les dangers tremblent et chauffent (jamais en ligne)" value={s.living} options={onOff} onPick={(living) => set({ living })} />
        <Pick label="Note et analyse de mes coups" value={s.coach} options={onOff} onPick={(coach) => set({ coach })} />
        {canBuzz() && <Pick label="Vibrations quand une pièce se pose" value={s.buzz} options={onOff} onPick={(buzz) => set({ buzz })} />}
        <Pick label="Animations" value={s.speed} options={[[0, 'Aucune'], [110, 'Rapides'], [170, 'Normales'], [260, 'Douces']]} onPick={(speed) => set({ speed })} />
        <Pick label="Coordonnées" value={s.coords} options={onOff} onPick={(coords) => set({ coords })} />
        {named(s.guide).id !== 'double' && <Pick label="Voix du coach" value={voice} options={onOff} onPick={setVoice} />}
        <Pick label="Sons" value={s.sound} options={onOff} onPick={(sound) => set({ sound })} />
        <Pick label="Apparence" value={s.mode} options={[['auto', 'Automatique'], ['light', 'Clair'], ['dark', 'Sombre']]} onPick={(mode) => set({ mode })} />
        <a className="soft small" href="/licences.txt" target="_blank" rel="noreferrer">Mentions légales</a>
      </div>
    </main>
  )
}
