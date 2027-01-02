import { useEffect, useState } from 'react'
import { RULES } from './merge'

export const BOARDS: Record<string, [string, string]> = {
  InCheck: ['#e9edf0', '#86a0ab'], Ardoise: ['#dfe3ee', '#8390b5'], Noyer: ['#eed9b6', '#b08560'], Forêt: ['#ebecd9', '#719367'], Océan: ['#dbe8ee', '#5f93ad'],
  Lavande: ['#e9e3f2', '#9683b8'], Sable: ['#f3ead8', '#cdb088'], Corail: ['#f6e3db', '#cb8573'], Graphite: ['#c9cbd0', '#7a7e88'],
  Menthe: ['#e6f3ec', '#6fae97'], Cerise: ['#f7e4e8', '#b9667c'], Nuit: ['#8d97bd', '#3f4a78'], Tournoi: ['#f0f1df', '#5d8a56'], Ébène: ['#d9bc94', '#6b4630'], Glace: ['#f3f8fb', '#a9c5d8'], Brique: ['#f0dccb', '#a4553d'], Encre: ['#ffffff', '#8f8f96'],
}
export const PIECES = [
  { id: 'lisse', name: 'Lisses' },
  { id: 'cburnett', name: 'Classique' },
  { id: 'merida', name: 'Merida' },
  { id: 'chessnut', name: 'Chessnut' },
  { id: 'fantasy', name: 'Fantasy' },
  { id: 'rhosgfx', name: 'Rondes' },
  { id: 'celtic', name: 'Celtique' }, { id: 'spatial', name: 'Spatial' }, { id: 'mpchess', name: 'Contour' },
  { id: 'papercut', name: 'Papier' }, { id: 'totoy', name: 'Trait' }, { id: 'pixel', name: 'Pixel' },
]
export const DEFAULTS = {
  mode: 'auto' as 'auto' | 'light' | 'dark',
  light: BOARDS.InCheck[0], dark: BOARDS.InCheck[1],
  mat: 'uni', skin: 'InCheck', effect: 'aucun',
  pieces: 'lisse', coords: true, sound: true, buzz: true, speed: 170,
  bar: 'five' as 'five' | 'classic' | 'off', barSide: 'w' as 'w' | 'b',
  coach: true, living: true,
  side: 'w' as 'w' | 'b' | 'turn',
}
export type Settings = typeof DEFAULTS
/** Matières du plateau. Les noms servent aussi de classes dans le style. */
export const MATS: [string, string][] = [['uni', 'Uni'], ['bois', 'Bois'], ['marbre', 'Marbre'], ['papier', 'Papier'], ['relief', 'Relief'], ['trait', 'Quadrillé']]
/** Plateaux d'InCheck Plus : chacun est une image entière (public/plateaux), avec ses deux couleurs moyennes. Il remplace le plateau de base, il ne s'y ajoute pas. */
export const FINE: [string, string, string, string][] = [
  ['noyer', 'Bois', '#ead6b8', '#a67c5b'], ['marbre', 'Marbre', '#f1f0ec', '#a9b3b2'], ['lin', 'Lin', '#efe9dc', '#bcae95'],
  ['brume', 'Brume', '#e6eef0', '#8fb0b6'], ['ardoise', 'Ardoise', '#d5d9dc', '#66727b'], ['nuit', 'Nuit', '#b9c1da', '#46537f'],
]
/** Ce que l'échiquier montre vraiment : le plateau Plus s'il y en a un, sinon les couleurs choisies. */
export function shades(s: Pick<Settings, 'mat' | 'light' | 'dark'>) {
  const f = FINE.find(([k]) => k === s.mat)
  return f ? { light: f[2], dark: f[3], cls: 'fine', url: `/plateaux/${f[0]}.webp` } : { light: s.light, dark: s.dark, cls: s.mat, url: undefined }
}
export const boardStyle = (s: Pick<Settings, 'mat' | 'light' | 'dark'>) => { const c = shades(s); return { '--sl': c.light, '--sd': c.dark, ...(c.url && { '--plateau': `url(${c.url})` }) } }
/** L'image d'une pièce : « wN » dans le jeu choisi. */
export const pieceSrc = (set: string, k: string) => `/pieces/${set}/${k}.svg`
/** Pièces et effets de prise d'InCheck Plus. Rien que du visuel. */
export const FINE_PIECES: [string, string][] = [['dore', 'Or et nuit'], ['ivoire', 'Ivoire et encre'], ['noyer', 'Buis et noyer'], ['sauge', 'Sauge'], ['grenat', 'Grenat']]
export const EFFECTS: [string, string][] = [['aucun', 'Aucun'], ['onde', 'Onde'], ['etincelles', 'Éclat'], ['eclat', 'Coupure'], ['poussiere', 'Poussière']]
export const hasPlus = () => load('plus', 0) > Date.now()
/** Fonds de tout le site : teinte, intensité et clarté. Le premier garde les couleurs d'origine. */
export const SKINS: Record<string, [number, number]> = { InCheck: [190, 0], Bleu: [275, 1], Neutre: [275, .001], Sable: [75, 1], Forêt: [150, 1], Océan: [215, 1], Prune: [325, 1], Terre: [40, 1.2], Menthe: [180, .9] }
function dress(root: CSSStyleDeclaration, name: string) {
  const [h, c] = SKINS[name] ?? SKINS.InCheck
  const v = (light: [number, number], dark: [number, number]) => `light-dark(oklch(${light[0]} ${light[1] * c} ${h}), oklch(${dark[0]} ${dark[1] * c} ${h}))`
  const all: Record<string, string> = { bg: v([.972, .012], [.19, .018]), text: v([.27, .06], [.93, .012]), soft: v([.5, .045], [.73, .03]), fill: v([.92, .022], [.27, .026]), accent: v([.36, .085], [.82, .08]), on: v([1, 0], [.19, .018]), line: v([.87, .028], [.33, .03]) }
  for (const k in all) if (c) root.setProperty('--' + k, all[k]); else root.removeProperty('--' + k)
}

export function load<T>(key: string, fallback: T): T {
  try { return JSON.parse(localStorage.getItem(key) ?? '') } catch { return fallback }
}
export function save(key: string, value: unknown) {
  try {
    const text = JSON.stringify(value)
    if (localStorage.getItem(key) === text) return
    localStorage.setItem(key, text)
    if (!RULES[key]) return
    touch(key); dispatchEvent(new Event('progres'))
  } catch { /* stockage indisponible : le site marche quand même */ }
}
/** Si l'appareil est relié à un compte, note que cette clé est à envoyer. */
function touch(key: string) {
  const l = load<{ dirty: string[] } | null>('sync', null)
  if (!l) return
  if (!l.dirty.includes(key)) localStorage.setItem('sync', JSON.stringify({ ...l, dirty: [...l.dirty, key] }))
  dispatchEvent(new Event('touche'))
}

export function useSettings() {
  const [s, set] = useState<Settings>(() => {
    const old = load<Partial<Settings>>('reglages', {})
    // Une seule fois : les anciens réglages par défaut passent aux nouveaux.
    if (!load('version', 0)) {
      if (old.pieces === 'cburnett') delete old.pieces
      if (old.speed) old.speed = { 80: 110, 150: 110, 180: 260, 250: 260 }[old.speed] ?? DEFAULTS.speed
      save('version', 2)
    }
    // Une seule fois : ceux qui avaient gardé les couleurs d'origine prennent celles du logo.
    if (load('version', 0) < 3) {
      if (old.skin === 'Bleu') delete old.skin
      if (old.light === BOARDS.Ardoise[0] && old.dark === BOARDS.Ardoise[1]) { delete old.light; delete old.dark }
      save('version', 3)
    }
    if (load('version', 0) < 4) {
      if (old.dark === '#68a19e') { delete old.light; delete old.dark }
      save('version', 4)
    }
    // Une seule fois : les coachs ont laissé la place à ton double.
    if (load('version', 0) < 6) { delete (old as { guide?: string }).guide; localStorage.removeItem('voix'); save('version', 6) }
    // Les premiers styles Plus, trop chargés, ont chacun un remplaçant plus sobre.
    const now: Record<string, string> = { or: 'dore', argent: 'ivoire', ebene: 'noyer', rubis: 'grenat', palissandre: 'noyer', royal: 'marbre', nacre: 'marbre', feuille: 'lin', etoiles: 'nuit', glacier: 'brume', aurore: 'brume', braise: 'ardoise', velours: 'ardoise', bris: 'eclat', flammes: 'poussiere', foudre: 'onde' }
    if (old.pieces && old.pieces !== 'noyer') old.pieces = old.pieces === 'marbre' ? 'sauge' : now[old.pieces] ?? old.pieces
    if (old.pieces && ![...PIECES.map((p) => p.id), ...FINE_PIECES.map(([k]) => k)].includes(old.pieces)) delete old.pieces
    if (old.mat) old.mat = now[old.mat] ?? old.mat
    if (old.effect) old.effect = now[old.effect] ?? old.effect
    if (!hasPlus()) {
      if (FINE.some(([k]) => k === old.mat)) delete old.mat
      if (FINE_PIECES.some(([k]) => k === old.pieces)) delete old.pieces
      delete old.effect
    }
    return { ...DEFAULTS, ...old }
  })
  // Les réglages reçus d'un autre appareil.
  useEffect(() => { const f = () => set({ ...DEFAULTS, ...load<Partial<Settings>>('reglages', {}) }); addEventListener('progression', f); return () => removeEventListener('progression', f) }, [])
  useEffect(() => {
    save('reglages', s)
    const root = document.documentElement.style
    root.colorScheme = s.mode === 'auto' ? 'light dark' : s.mode
    dress(root, s.skin)
    const c = shades(s)
    root.setProperty('--sl', c.light)
    root.setProperty('--sd', c.dark)
    if (c.url) root.setProperty('--plateau', `url(${c.url})`); else root.removeProperty('--plateau')
    document.documentElement.classList.toggle('fin', !!c.url)
  }, [s])
  // Le cadre doré autour de ma photo, tant que Plus est actif.
  useEffect(() => { const f = () => document.documentElement.classList.toggle('plus', hasPlus()); f(); addEventListener('plus', f); return () => removeEventListener('plus', f) }, [])
  return [s, (p: Partial<Settings>) => set((o) => ({ ...o, ...p }))] as const
}
