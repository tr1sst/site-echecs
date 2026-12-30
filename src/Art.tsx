import type { ReactNode } from 'react'

const C = { coral: '#ff7d5c', amber: '#f7b733', green: '#43b581', teal: '#2bb0bd', blue: '#5b8cff', violet: '#9474f0', pink: '#f0709f', brown: '#c08a5c' }
const INK = '#2a2340', line = { fill: 'none', stroke: INK, strokeWidth: 3, strokeLinecap: 'round', strokeLinejoin: 'round' } as const, solid = { stroke: INK, strokeWidth: 3, strokeLinejoin: 'round' } as const
/** « pièce x y taille angle », séparées par des virgules. */
const put = (l: string) => l.split(',').filter(Boolean).map((t, i) => {
  const [k, x, y, s, r = 0] = t.trim().split(' ')
  return <image key={i} href={`/pieces/lisse/${k}.svg`} x={+x - +s / 2} y={+y - +s / 2} width={s} height={s} transform={`rotate(${r} ${x} ${y})`} />
})
const Star = ({ x, y, r = 8, f = 'currentColor' }: { x: number; y: number; r?: number; f?: string }) => <path fill={f} d={`M${x} ${y - r}q${r * .2} ${r * .8} ${r} ${r}q${-r * .8} ${r * .2} ${-r} ${r}q${-r * .2} ${-r * .8} ${-r} ${-r}q${r * .8} ${-r * .2} ${r} ${-r}z`} />
const Go = ({ d }: { d: string }) => <><path d={d} fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" strokeDasharray="1 9" /></>
const Hit = ({ x, y, r = 15, f = 'currentColor' }: { x: number; y: number; r?: number; f?: string }) => <path fill={f} d={[...Array(16)].map((_, i) => { const a = (i * Math.PI) / 8, k = i % 2 ? r * .55 : r; return `${i ? 'L' : 'M'}${(x + k * Math.sin(a)).toFixed(1)} ${(y - k * Math.cos(a)).toFixed(1)}` }).join('') + 'z'} />
const Ring = ({ x, y, r = 19 }: { x: number; y: number; r?: number }) => <circle cx={x} cy={y} r={r} fill="none" stroke="currentColor" strokeWidth="5" />
const Bar = ({ d }: { d: string }) => <path d={d} fill="none" stroke="currentColor" strokeWidth="6" strokeLinecap="round" />
const Say = ({ x, y, t, w = 34 }: { x: number; y: number; t: string; w?: number }) => <g><path fill="#fff" {...solid} d={`M${x - w / 2} ${y - 12}h${w}v24h${-w / 2 + 4}l-8 8v-8h${-w / 2 + 4}z`} /><text x={x} y={y + 7} textAnchor="middle" fontSize="19" fontWeight="800" fill={INK}>{t}</text></g>
const Heart = ({ x, y, s = 1 }: { x: number; y: number; s?: number }) => <path transform={`translate(${x} ${y}) scale(${s})`} fill="#ff4d6d" {...solid} d="M0 14C-18 2-16-12-7-12c4 0 6 2 7 6 1-4 3-6 7-6 9 0 11 14-7 26z" />
const Watch = ({ x, y }: { x: number; y: number }) => <g {...solid}><path fill="#ffd84d" d={`M${x - 5} ${y - 32}h10v9h-10z`} /><circle cx={x} cy={y} r="23" fill="#fff" /><path d={`M${x} ${y}V${y - 13}M${x} ${y}l9 6`} strokeLinecap="round" /></g>

const ART: Record<string, [string, string, ReactNode?]> = {
  // Menus
  enligne: [C.blue, 'wN 38 60 66 -6,bN 122 60 66 6', <g {...solid}><circle cx="80" cy="42" r="25" fill="#7fe0c3" /><path fill="none" d="M55 42h50M80 17c-15 15-15 35 0 50M80 17c15 15 15 35 0 50" /></g>],
  ami: [C.pink, 'wP 54 62 72 -8,bP 106 62 72 8', <Heart x={80} y={27} />],
  tournois: [C.amber, 'wP 24 76 46,bP 136 76 46', <g {...solid}><path fill="none" strokeWidth="6" d="M58 24H44c0 18 8 24 20 25M102 24h14c0 18-8 24-20 25" /><path fill="#ffe37a" d="M56 14h48v24c0 32-48 32-48 0zM74 62h12v14H74zM60 76h40v12H60z" /><path fill="#fff" d="m80 22 4 9 10 1-7 7 2 10-9-5-9 5 2-10-7-7 10-1z" strokeWidth="2" /></g>],
  deux: [C.coral, 'wK 44 56 76 -7,bK 116 56 76 7', <><Hit x={80} y={48} r={24} f="#ffe37a" /><text x="80" y="55" textAnchor="middle" fontSize="18" fontWeight="800" fill={INK}>VS</text></>],
  regarder: [C.violet, 'wN 66 48 46,bQ 98 48 46', <g {...solid}><path fill="none" strokeWidth="5" d="m66 6 14 12L98 4" /><path fill="none" strokeWidth="7" d="M34 18h92v62H34z" /><path fill={INK} d="M54 82h52v8H54z" /><circle cx="116" cy="29" r="5" fill="#ff4d4d" strokeWidth="2" /></g>],
  jour: [C.teal, 'wQ 80 66 48', <g {...solid}><path fill="#fff" d="M42 18h76v74H42z" opacity=".001" /><path fill="#fff" d="M40 38h80v54H40z" /><path fill="#ff6b5c" d="M40 16h80v24H40z" /><path d="M58 9v14M102 9v14" strokeWidth="6" strokeLinecap="round" /></g>],
  jeux: [C.green, 'wN 122 36 54 12,bP 30 72 46 -14', <g {...solid}><path fill="#fff" d="M52 40h56c18 0 26 40 12 46-10 4-16-14-22-14H62c-6 0-12 18-22 14-14-6-6-46 12-46z" /><path d="M58 50v14M51 57h14" strokeWidth="5" strokeLinecap="round" /><circle cx="98" cy="52" r="5" fill="#ff6b5c" /><circle cx="110" cy="61" r="5" fill="#5b8cff" /></g>],
  apprendre: [C.brown, 'wP 80 40 60', <g {...solid}><path fill="#fff" d="M80 66C62 54 42 54 22 60v30c20-6 40-6 58 4 18-10 38-10 58-4V60c-20-6-40-6-58 6z" /><path d="M80 66v28M34 70c12-3 22-2 34 2M126 70c-12-3-22-2-34 2" fill="none" /></g>],
  regles: [C.teal, 'wK 48 54 70 -5,wP 88 64 52,wR 124 60 58 6', <Star x={84} y={22} />],
  problemes: [C.violet, 'bK 118 58 68 8', <g {...solid}><path fill="#ffe37a" d="M52 10c-30 0-34 32-14 44v10h28V54c20-12 16-44-14-44z" /><path fill="#fff" d="M39 66h26v10H39zM44 78h16v7H44z" /><path fill="none" d="m44 38 8 8 8-8" /></g>],
  explorer: [C.amber, 'wB 128 60 62 8', <g {...solid}><circle cx="62" cy="50" r="37" fill="#fff" /><path fill="#ff6b5c" d="m62 20 9 30H53z" /><path fill="#cfd8ea" d="m62 80 9-30H53z" /><circle cx="62" cy="50" r="4" fill={INK} /></g>],
  encore: [C.coral, 'bQ 116 56 66 8', <g {...line} stroke="currentColor" strokeWidth="8"><path d="M76 34a30 30 0 1 0 6 26" /><path d="M80 14v22H58" /></g>],
  // Jeux
  sprint: [C.coral, 'wN 62 54 76 12', <><Bar d="M6 34h22M2 54h20M8 74h18" /><Watch x={124} y={56} /></>],
  mat: [C.violet, 'bK 80 62 72 72', <><Ring x={80} y={50} r={40} /><Bar d="M80 2v16M80 82v16M32 50h16M112 50h16" /></>],
  echec: [C.amber, 'bK 112 56 74,wB 34 66 58 -10', <><Hit x={72} y={30} r={24} /><text x="72" y="41" textAnchor="middle" fontSize="30" fontWeight="800" fill={INK}>!</text></>],
  lynx: [C.teal, 'bP 80 82 34', <g {...solid}><path fill="#e08a3c" d="M34 60 30 8l28 18h44l28-18-4 52c-10 18-82 18-92 0z" /><path fill="#fff4b0" d="M44 44c8-12 22-10 28 2-8 10-22 8-28-2zM116 44c-8-12-22-10-28 2 8 10 22 8 28-2z" /><path strokeWidth="6" strokeLinecap="round" d="M58 39v12M102 39v12" /></g>],
  balance: [C.blue, 'wQ 36 40 48,bR 114 54 38,bN 138 54 36', <g {...line} strokeWidth="5"><path d="M80 18v70M58 90h44M34 24l92 14" /><path fill="#ffe37a" d="M10 62h52c-4 18-48 18-52 0zM98 74h54c-4 18-50 18-54 0z" strokeWidth="3" /></g>],
  memoire: [C.pink, 'wQ 80 52 44', <g {...solid}><path fill="#7a5be0" d="m10 26 34-7 10 54-34 7zM150 26l-34-7-10 54 34 7z" /><path fill="none" stroke="currentColor" strokeWidth="4" d="M60 18h40v66H60z" /><text x="33" y="58" fontSize="28" fontWeight="800" fill="#fff" stroke="none" textAnchor="middle">?</text><text x="127" y="58" fontSize="28" fontWeight="800" fill="#fff" stroke="none" textAnchor="middle">?</text></g>],
  cases: [C.green, '', <g {...solid}><path fill="#fff" d="m80 44 58 24-58 26-58-26z" /><path fill="#2f7f5c" d="m80 44 29 12-29 13-29-13zM51 81l29-12 29 12-29 13z" /><path fill="#ff5b4d" d="M80 68C62 48 58 40 58 28a22 22 0 0 1 44 0c0 12-4 20-22 40z" /><circle cx="80" cy="28" r="8" fill="#fff" /></g>],
  survie: [C.violet, 'wK 80 66 62', <><Heart x={34} y={36} s={1.200} /><Heart x={80} y={18} s={1.200} /><Heart x={126} y={36} s={1.200} /></>],
  pions: [C.green, 'wP 22 72 44,wP 48 66 48,bP 138 72 44,bP 112 66 48', <g {...solid}><path strokeWidth="5" strokeLinecap="round" d="M80 92V12" /><path fill="#ffe37a" d="M80 12c14-8 20 8 34 0v26c-14 8-20-8-34 0z" /></g>],
  cavalerie: [C.brown, 'wN 34 62 58 -4,wN 80 52 72 -8,wN 128 62 58 -4', <g fill="currentColor" opacity=".5"><circle cx="16" cy="90" r="9" /><circle cx="58" cy="93" r="7" /><circle cx="104" cy="92" r="9" /><circle cx="148" cy="91" r="7" /></g>],
  melange: [C.teal, 'wQ 34 34 44 -24,bN 74 66 48 18,wR 112 32 42 30,bB 134 72 42 -20', <><Star x={76} y={22} /><Star x={36} y={80} r={7} /></>],
  sansdame: [C.pink, 'bQ 80 32 52 10', <g {...solid}><path fill="#ffe37a" d="M44 58h72v36H44z" /><path fill="#ff6b5c" d="M72 58h16v36H72zM38 48h84v13H38z" /></g>],
  tour: [C.blue, 'wN 34 40 60', <><Go d="M62 58c20 34 36-40 54-14 12 18-4 30 18 36" /><Star x={136} y={76} r={13} f="#ffe37a" /></>],
  dames: [C.amber, 'wQ 28 36 38,wQ 64 30 38,wQ 100 36 38,wQ 134 30 38,wQ 40 74 38,wQ 76 70 38,wQ 112 76 38,wQ 144 72 30'],
  // Leçons
  debut: [C.blue, 'wN 38 60 56,wP 80 52 60,wB 122 60 56', <Star x={80} y={16} f="#ffe37a" />],
  regards: [C.teal, 'bQ 80 54 66', <><circle cx="36" cy="40" r="24" fill="#fff" {...solid} /><circle cx="40" cy="42" r="9" fill={INK} /><circle cx="124" cy="40" r="24" fill="#fff" {...solid} /><circle cx="120" cy="42" r="9" fill={INK} /></>],
  compter: [C.amber, 'wR 34 58 54,bP 78 60 50', <Say x={122} y={42} t="1-2-3" w={62} />],
  couloir: [C.violet, 'bK 80 34 48,bP 46 74 42,bP 80 74 42,bP 114 74 42', <Bar d="M4 34h40M116 34h40" />],
  mats: [C.coral, 'bK 80 60 64 74,wQ 34 40 56,wR 130 40 52'],
  fourchette: [C.green, 'wN 80 66 60,bK 28 34 48,bR 132 34 48', <Bar d="M60 52 46 44M100 52l14-8" />],
  clouage: [C.pink, 'wB 26 66 50,bN 80 48 50,bK 134 32 52', <Bar d="M44 60 60 55M99 42l14-4" />],
  enfilade: [C.blue, 'wR 24 54 50,bK 82 50 56,bQ 136 54 50', <Bar d="M44 54h14M104 54h12" />],
  decouverte: [C.amber, 'wR 26 62 50,wN 80 30 50 10,bQ 134 62 52', <Bar d="M50 66h60" />],
  double: [C.violet, 'wR 28 66 48,wN 132 66 50,bK 80 36 58', <Bar d="m46 58 12-8M116 58l-12-8" />],
  deviation: [C.teal, 'bQ 60 52 58 -14,wB 126 66 48', <Go d="M92 40c20-20 40-20 56-8" />],
  surcharge: [C.coral, 'bR 80 62 58,wP 38 26 38,wB 122 26 38', <Hit x={80} y={20} r={14} f="#ffe37a" />],
  defenseur: [C.brown, 'bN 46 56 58,wB 86 60 52 -10,bP 132 62 46', <Hit x={66} y={28} />],
  plan: [C.blue, 'wK 128 56 58', <g {...solid}><path fill="#fff" d="m12 24 26-8 28 8 26-8v62l-26 8-28-8-26 8z" /><path fill="none" stroke="#ff5b4d" strokeDasharray="6 6" d="M22 70c12-26 28 6 38-18 4-10 10-14 22-16" /></g>],
  'avant-poste': [C.green, 'wN 80 38 58,wP 48 78 40,wP 112 78 40', <Bar d="M62 70h36" />],
  colonne: [C.amber, 'wR 80 70 54', <><path fill="currentColor" opacity=".35" d="M58 0h44v100H58z" /><Bar d="M80 38V10M70 20l10-11 10 11" /></>],
  fou: [C.violet, 'wB 46 56 66,bB 114 56 66', <Say x={80} y={22} t="?" w={28} />],
  echanger: [C.teal, 'wN 36 56 60,bB 124 56 60', <Bar d="M66 42h26l-7-7M94 66H68l7 7" />],
  'mat-dame': [C.coral, 'wQ 50 54 72,bK 116 62 56', <Star x={86} y={22} f="#ffe37a" />],
  'mat-tour': [C.blue, 'wR 44 56 62,bK 122 60 56', <Bar d="M82 10v80" />],
  opposition: [C.green, 'wK 38 54 66,bK 122 54 66', <Bar d="M74 54h12" />],
  carre: [C.amber, 'wP 32 70 42,bK 126 40 54', <path d="M54 14h44v72H54z" fill="none" stroke="currentColor" strokeWidth="5" strokeDasharray="10 8" />],
  lucena: [C.brown, 'wK 40 34 46,wR 124 38 46', <path {...solid} fill="#fff" d="M8 62h144v12h-14c0-14-24-14-24 14H92c0-20-24-20-24 0H46c0-28-24-28-24-14H8z" />],
  philidor: [C.pink, 'bR 80 40 52,bK 128 60 50', <><Bar d="M8 74h144" /><path {...solid} fill="#ffe37a" d="M14 22h36v24c0 16-18 22-18 22S14 62 14 46z" /></>],
  'deux-tours': [C.violet, 'wR 36 40 54,wR 74 64 54,bK 130 52 54'],
  tourmat: [C.teal, 'wR 34 56 58,wK 82 60 52,bK 132 56 52'],
  pion: [C.green, 'wP 40 66 48,wQ 118 48 66', <Go d="M62 56c10-18 18-20 28-14" />],
  fous: [C.coral, 'wB 34 56 60,wB 78 56 60,bK 130 58 52'],
  // Règles
  but: [C.amber, 'bK 80 56 74', <><Ring x={80} y={52} r={42} /><Star x={26} y={24} /><Star x={136} y={30} /></>],
  rpion: [C.blue, 'wP 80 66 58', <Bar d="M80 32V8M70 17 80 7l10 10" />],
  rtour: [C.coral, 'wR 80 50 52', <Bar d="M46 50H14l8-8M14 50l8 8M114 50h32l-8-8M146 50l-8 8" />],
  rfou: [C.violet, 'wB 80 50 54', <Bar d="M50 26 32 10M110 26l18-16M50 76 32 92M110 76l18 16" />],
  rdame: [C.pink, 'wQ 80 50 56', <Bar d="M46 50H18M114 50h28M52 28 36 12M108 28l16-16M52 74 36 90M108 74l16 16" />],
  rcavalier: [C.green, 'wN 40 62 60', <><Bar d="M74 80h44V34M106 46l12-13 12 13" /><Star x={136} y={18} /></>],
  roi: [C.teal, 'wK 80 50 50', <Ring x={80} y={50} r={40} />],
  defense: [C.brown, 'wN 58 54 54,wP 104 64 48', <path fill="none" stroke="currentColor" strokeWidth="6" d="M28 12h104v34c0 30-52 46-52 46S28 76 28 46z" />],
  roque: [C.blue, 'wK 58 56 62,wR 108 60 56', <Bar d="M40 16c26-12 60-12 82 0M110 8l13 8-13 7M52 24l-13-8 13-7" />],
  pat: [C.pink, 'bK 80 60 60', <><Say x={122} y={26} t="0" w={28} /><Bar d="M44 36v44M116 50v30" /></>],
  promotion: [C.amber, 'wP 34 66 46,wQ 118 48 70', <><Bar d="M58 58h20l-8-8M78 58l-8 8" /><Star x={76} y={24} /></>],
  passant: [C.violet, 'wP 48 66 52,bP 100 66 52', <Go d="M58 34C74 6 98 8 118 24" />],
}
const ALIAS: Record<string, string> = { 'regles-but': 'but', 'regles-pion': 'rpion', 'regles-tour': 'rtour', 'regles-fou': 'rfou', 'regles-dame': 'rdame', 'regles-cavalier': 'rcavalier', 'regles-roi': 'roi', 'regles-defense': 'defense', 'regles-echec': 'echec', 'regles-mat': 'mat', 'regles-pat': 'pat', 'regles-roque': 'roque', 'regles-promotion': 'promotion', 'regles-passant': 'passant',
  'finale-deux-tours': 'deux-tours', 'finale-dame': 'mat-dame', 'finale-tour': 'tourmat', 'finale-pion': 'pion', 'finale-lucena': 'lucena', 'finale-fous': 'fous', 'finale-philidor': 'philidor', 'lecon-pions': 'lpions' }
ART.lpions = [C.pink, 'wP 28 70 48,wP 62 54 48,wP 98 54 48,wP 132 70 48']
export const drawn = (name: string) => (ALIAS[name] ?? name) in ART

/** Une grande illustration en couleurs. */
export function Art({ name }: { name: string }) {
  const [color, pieces, extra] = ART[ALIAS[name] ?? name]
  // Les décors passent derrière les pièces, sauf ceux qui les tiennent.
  const over = ['sansdame', 'balance', 'regles'].includes(name)
  return <svg className="art" viewBox="0 0 160 100" preserveAspectRatio="xMidYMid slice" style={{ color, background: `color-mix(in srgb, ${color} 26%, #fff)` }} aria-hidden>{!over && extra}{put(pieces)}{over && extra}</svg>
}
