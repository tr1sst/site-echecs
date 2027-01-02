import { useEffect, useState, type ReactNode } from 'react'
import { Board } from './Board'
import { BOARDS, EFFECTS, FINE, FINE_PIECES, load, pieceSrc, MATS, PIECES, save, SKINS, type Settings } from './settings'
import { signedIn } from './games'
import { Keep, Reminders } from './Keep'
import { hasServer } from './lock'
import { Portrait } from './photo'
import { canBuzz, play } from './sound'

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

/** L'abonnement : gratuit, Plus jusqu'à une date, ou Plus à vie. Rien ne se paie pour l'instant, donc rien à résilier. */
function Plan({ until }: { until: number }) {
  const on = until > Date.now(), life = until > Date.UTC(2900, 0)
  return (
    <fieldset><legend>Ton abonnement</legend>
      {!signedIn() ? <p className="soft">Connecte-toi pour voir ton abonnement.</p> : <div className="plan">
        <p><strong className={on ? 'dore' : undefined}>{life ? 'InCheck Plus, à vie' : on ? 'InCheck Plus' : 'Gratuit'}</strong>
          <span>{life ? 'Il t’a été offert. Tu n’as rien à payer.' : on ? `Jusqu’au ${new Date(until).toLocaleDateString('fr', { day: 'numeric', month: 'long', year: 'numeric' })}. Il s’arrête tout seul : rien à payer, rien à annuler.` : 'Tu ne paies rien. InCheck Plus n’est pas encore en vente.'}</span></p>
        <a className="button" href="#plus">{on ? 'Ce que tu as' : 'Découvrir Plus'}</a></div>}
    </fieldset>
  )
}

/** Le compte en ligne : se connecter, se déconnecter, tout effacer. */
function Account() {
  const [sure, setSure] = useState(false), [note, setNote] = useState(''), [, redraw] = useState(0)
  const out = () => void import('./server').then((m) => m.server!.auth.signOut()).then(() => { save('plus', 0); dispatchEvent(new Event('plus')) }).then(() => redraw((n) => n + 1), (e) => setNote((e as Error).message))
  const erase = () => {
    if (!sure) return setSure(true)
    void import('./server').then((m) => m.ask('delete')).then(() => { for (const k of ['compte', 'pseudo', 'sync']) localStorage.removeItem(k); location.reload() }, (e) => setNote((e as Error).message))
  }
  return (
    <fieldset><legend>Ton compte</legend>
      {signedIn() ? <div className="row"><button onClick={out}>Se déconnecter</button><button className="link" onBlur={() => setSure(false)} onClick={erase}>{sure ? 'Effacer définitivement mon compte ?' : 'Supprimer mon compte'}</button></div>
        : <p className="soft">Tu n’es pas connecté. <a href="#en-ligne">Se connecter ou créer un compte</a></p>}
      {note && <p role="alert">{note}</p>}
    </fieldset>
  )
}

const PARTS = [['compte', 'Compte'], ['echiquier', 'Échiquier'], ['jeu', 'Jeu'], ['rappels', 'Rappels']] as const
/** Quatre rubriques courtes. Les styles les moins courants attendent derrière « Voir plus ». */
export function Options({ s, set }: { s: Settings; set: (p: Partial<Settings>) => void }) {
  const [moved, setMoved] = useState(false), [until, setUntil] = useState(() => load('plus', 0)), plus = until > Date.now(), [more, setMore] = useState(false)
  const [part, setPart] = useState<string>(() => sessionStorage.getItem('rubrique') ?? 'compte'), onOff: [boolean, string][] = [[true, 'Oui'], [false, 'Non']]
  useEffect(() => {
    let on = true
    const f = () => { if (on) setUntil(load('plus', 0)) }
    addEventListener('plus', f)
    if (hasServer && signedIn()) void import('./server').then((m) => m.readPlus()).then(f, () => {})
    return () => { on = false; removeEventListener('plus', f) }
  }, [])
  // Un plateau Plus remplace le plateau de base : choisir l'un quitte l'autre.
  const fine = FINE.some(([k]) => k === s.mat), leave = fine ? { mat: 'uni' } : {}
  const demo = (effect: string) => { set({ effect }); setMoved(false); if (effect !== 'aucun') setTimeout(() => { setMoved(true); if (s.sound) play('capture') }, 450) }
  const show = part === 'echiquier' || part === 'jeu'
  return (
    <main className={'options' + (show ? '' : ' alone')}>
      <header><h1>Paramètres</h1>
        <div className="bench" role="group" aria-label="Rubriques">{PARTS.filter(([k]) => hasServer || k !== 'rappels').map(([k, n]) => <button key={k} aria-pressed={part === k} onClick={() => { setPart(k); sessionStorage.setItem('rubrique', k); scrollTo(0, 0) }}>{n}</button>)}</div></header>
      {show && <div className="preview">
        <Board fen={moved ? B : A} last={moved ? { from: 'b5', to: 'c6' } : undefined} flipped={s.side === 'b'} s={s} />
        <button onClick={() => { setMoved(!moved); if (s.sound) play(moved ? 'move' : 'capture') }}>{moved ? 'Revenir en arrière' : 'Essayer un coup'}</button>
      </div>}
      <div>
        {part === 'compte' && <>
          <Portrait />
          {hasServer && <Plan until={until} />}
          {hasServer && <Account />}
          <Keep />
          <p className="row small"><a className="soft" href="#visite">Revoir la présentation</a><a className="soft" href="#mentions">Mentions légales</a><a className="soft" href="#confidentialite">Confidentialité</a></p>
        </>}
        {part === 'rappels' && <Reminders />}
        {part === 'echiquier' && <>
        <Pick label="Apparence" value={s.mode} options={[['auto', 'Automatique'], ['light', 'Clair'], ['dark', 'Sombre']]} onPick={(mode) => set({ mode })} />
        <Group label="Plateau">
          {Object.entries(BOARDS).filter(([, [l, d]], i) => more || i < 6 || (!fine && s.light === l && s.dark === d)).map(([n, [l, d]]) => (
            <button key={n} className="swatch" aria-label={n} title={n} aria-pressed={!fine && s.light === l && s.dark === d} onClick={() => set({ light: l, dark: d, ...leave })}>
              <i style={{ background: l }} /><i style={{ background: d }} />
            </button>
          ))}
        </Group>
        <Group label="Pièces">
          {PIECES.filter((p, i) => more || i < 4 || s.pieces === p.id).map((p) => (
            <button key={p.id} className="set" aria-pressed={s.pieces === p.id} onClick={() => set({ pieces: p.id })}>
              <img src={`/pieces/${p.id}/wN.svg`} alt="" />{p.name}
            </button>
          ))}
        </Group>
        <Pick label="Coordonnées" value={s.coords} options={onOff} onPick={(coords) => set({ coords })} />
        <div className="luxe"><p><strong className="dore">InCheck Plus</strong>{!plus && <a href="#plus">Comment l’obtenir ?</a>}</p>
          <Group label="Pièces">{FINE_PIECES.map(([k, n]) => <button key={k} className="duo" aria-label={n} title={n} disabled={!plus} aria-pressed={s.pieces === k} onClick={() => set({ pieces: k })}><img src={pieceSrc(k, 'wN')} alt="" /><img src={pieceSrc(k, 'bN')} alt="" /></button>)}</Group>
          <Group label="Plateau">{FINE.map(([k, n]) => <button key={k} className="dalle" aria-label={n} title={n} disabled={!plus} aria-pressed={s.mat === k} onClick={() => set({ mat: s.mat === k ? 'uni' : k })}><i style={{ backgroundImage: `url(/plateaux/${k}.webp)` }} /></button>)}</Group>
          <Group label="Quand une pièce est prise">{EFFECTS.map(([k, n]) => <button key={k} disabled={!plus} aria-pressed={s.effect === k} onClick={() => demo(k)}>{n}</button>)}</Group>
        </div>
        {more ? <>
        <Pick label="Matière du plateau" value={s.mat} options={MATS as [string, string][]} onPick={(mat) => set({ mat })} />
        <Group label="Couleurs libres">
          <label><input type="color" value={s.light} onChange={(e) => set({ light: e.target.value, ...leave })} /> Cases claires</label>
          <label><input type="color" value={s.dark} onChange={(e) => set({ dark: e.target.value, ...leave })} /> Cases foncées</label>
        </Group>
        <Pick label="Fond du site" value={s.skin} options={Object.keys(SKINS).map((k) => [k, k])} onPick={(skin) => set({ skin })} />
        </> : <button onClick={() => setMore(true)}>Voir plus de styles</button>}
        </>}
        {part === 'jeu' && <>
        <Pick label="Sons" value={s.sound} options={onOff} onPick={(sound) => set({ sound })} />
        {canBuzz() && <Pick label="Vibrations quand une pièce se pose" value={s.buzz} options={onOff} onPick={(buzz) => set({ buzz })} />}
        <Pick label="Animations" value={s.speed} options={[[0, 'Aucune'], [110, 'Rapides'], [170, 'Normales'], [260, 'Douces']]} onPick={(speed) => set({ speed })} />
        <Pick label="Échiquier vivant : les cases risquées chauffent, les bons coups s’allument (seulement contre ton double)" value={s.living} options={onOff} onPick={(living) => set({ living })} />
        <Pick label="Note et analyse de mes coups" value={s.coach} options={onOff} onPick={(coach) => set({ coach })} />
        <Pick label="Barre d’évaluation" value={s.bar} options={[['five', '5 couleurs (bilans et analyses)'], ['classic', 'Noir et blanc'], ['off', 'Masquée']]} onPick={(bar) => set({ bar })} />
        <Pick label="Orientation, à deux sur le même écran" value={s.side} options={[['w', 'Blancs en bas'], ['b', 'Noirs en bas'], ['turn', 'Tourne à chaque coup']]} onPick={(side) => set({ side })} />
        </>}
      </div>
    </main>
  )
}
