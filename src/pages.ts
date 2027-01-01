import { Chess } from 'chess.js'
import { CHAPTERS, PLANS } from './cours'
import { LECONS, OUVERTURES, PARTIES, REGLES, type Fiche } from './fiches'
import { LEGENDS } from './legendes'
import { LESSONS, type Lesson } from './lessons'
import { BODY, TICK, WORD } from './marque'
import { OPENINGS, portrait } from './openings'
import { comment, TALES } from './recits'
import { RULES } from './regles'
import { french } from './rules'

/** L'adresse publique du site. À changer ici, et nulle part ailleurs, le jour où incheck.fr est branché. */
export const SITE = 'https://site-echecs.vercel.app'
type Page = { path: string; title: string; lead: string; html: string }

const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
  .replace(/ ([?!:;»])/g, '\u00a0$1').replace(/« /g, '«\u00a0') // jamais de « ? » seul en début de ligne
/** Une description tient dans un résultat de recherche : on coupe entre deux phrases, sinon entre deux mots. */
const short = (t: string, n = 158) => {
  if (t.length <= n) return t
  const cut = t.slice(0, n), end = cut.lastIndexOf('. ')
  return end > 70 ? cut.slice(0, end + 1) : cut.slice(0, cut.lastIndexOf(' ')) + '…'
}
const NAMES: Record<string, string> = { k: 'roi', q: 'dame', r: 'tour', b: 'fou', n: 'cavalier', p: 'pion' }

/** Un échiquier fixe. La position est aussi décrite en mots, pour les lecteurs d'écran. */
function board(fen: string, flipped = false, last?: { from: string; to: string }) {
  const cells = new Chess(fen, { skipValidation: true }).board(), say: Record<string, string[]> = { w: [], b: [] }
  const at = (sq: string) => { const x = sq.charCodeAt(0) - 97, y = 8 - +sq[1]; return flipped ? [7 - x, 7 - y] : [x, y] }
  let out = last ? [last.from, last.to].map((q) => { const [x, y] = at(q); return `<rect class="vu" x="${x}" y="${y}" width="1" height="1"/>` }).join('') : ''
  for (const row of cells) for (const c of row) if (c) {
    const [x, y] = at(c.square)
    say[c.color].push(`${NAMES[c.type]} ${c.square}`)
    out += `<image href="/pieces/lisse/${c.color}${c.type.toUpperCase()}.svg" x="${x}" y="${y}" width="1" height="1"/>`
  }
  const files = flipped ? 'hgfedcba' : 'abcdefgh'
  for (let i = 0; i < 8; i++) out += `<text class="${i % 2 ? 's' : 'c'}" x="${i + .9}" y="7.94" text-anchor="end">${files[i]}</text><text class="${i % 2 ? 'c' : 's'}" x=".06" y="${i + .25}">${flipped ? i + 1 : 8 - i}</text>`
  return `<svg class="ech" viewBox="0 0 8 8" role="img" aria-label="Position. Blancs : ${say.w.join(', ')}. Noirs : ${say.b.join(', ')}.">${out}</svg>`
}
/** Une suite de coups numérotée, en notation française. */
function line(fen: string, sans: string[]) {
  const g = new Chess(fen); let out = '', last: { from: string; to: string } | undefined
  sans.forEach((m, i) => { const w = g.turn() === 'w'; out += (w ? `${g.moveNumber()}. ` : i ? '' : `${g.moveNumber()}… `) + french((last = g.move(m)).san) + ' ' })
  return { text: out.trim(), fen: g.fen(), last }
}
const link = (href: string, name: string, sub = '') => `<a href="${href}"><strong>${esc(name)}</strong>${sub && `<span>${esc(sub)}</span>`}</a>`
const play = (href: string, name: string) => `<p class="go"><a class="jouer" href="/${href}">${name}</a></p>`
const faq = (x: Fiche) => x.faq ? `<h2>Questions fréquentes</h2>${x.faq.map(([q, a]) => `<h3>${esc(q)}</h3><p>${esc(a)}</p>`).join('')}` : ''

function steps(l: Lesson) {
  return l.steps.map((s) => {
    const flip = s.fen.split(' ')[1] === 'b', done = s.moves.length ? line(s.fen, s.moves) : undefined
    return `<section class="pas">${board(s.fen, flip)}<div><p>${esc(s.text)}</p>${done ? `<details><summary>Voir la réponse</summary><p class="coups">${done.text}</p>${board(done.fen, flip, done.last)}</details>` : ''}</div></section>`
  }).join('')
}

const SECTIONS = [
  { path: '/regles', name: 'Règles', title: 'Les règles des échecs, expliquées simplement', lead: 'Comment bouge chaque pièce, le roque, l’échec et mat, le pat : toutes les règles des échecs, avec des échiquiers et des exemples.' },
  { path: '/lecons', name: 'Leçons', title: 'Leçons d’échecs : tactique, stratégie et finales', lead: 'Des leçons courtes en français pour progresser aux échecs : fourchette, clouage, mats, plans et finales, avec des positions à résoudre.' },
  { path: '/ouvertures', name: 'Ouvertures', title: 'Les ouvertures aux échecs : idées, plans et coups', lead: 'Partie italienne, défense sicilienne, système de Londres : l’idée, le plan et les coups de chaque ouverture, expliqués simplement.' },
  { path: '/parties-celebres', name: 'Parties célèbres', title: 'Les parties d’échecs les plus célèbres, commentées', lead: 'L’Immortelle, la partie de l’Opéra, la partie du siècle : les plus belles parties de l’histoire, commentées coup par coup en français.' },
]

export function pages(): Page[] {
  const out: Page[] = []
  const next = (base: string, list: { slug: string; title: string }[], i: number) => {
    const around = [list[i + 1], list[i + 2], list[i - 1]].filter(Boolean)
    return `<h2>Continuer</h2><div class="liens">${around.map((x) => link(`${base}/${x.slug}`, x.title)).join('')}</div>`
  }

  const rules = RULES.map((l) => ({ l, ...REGLES[l.id] }))
  rules.forEach((x, i) => out.push({ path: '/regles/' + x.slug, title: x.title, lead: x.lead, html: steps(x.l) + play(`#regles=${x.l.id}`, 'Jouer cette leçon sur l’échiquier') + faq(x) + next('/regles', rules, i) }))

  const order = CHAPTERS.flatMap((c) => c.ids), lessons = order.map((id) => ({ l: LESSONS.find((l) => l.id === id)!, ...LECONS[id] }))
  lessons.forEach((x, i) => out.push({ path: '/lecons/' + x.slug, title: x.title, lead: x.lead, html: steps(x.l) + play(`#apprendre=lecon/${x.l.id}`, 'Jouer cette leçon sur l’échiquier') + next('/lecons', lessons, i) }))

  const books = OPENINGS.map((o) => ({ o, slug: OUVERTURES[o.id] ?? o.id, title: o.name }))
  books.forEach(({ o, slug }, i) => {
    const flip = o.side === 'b', plan = PLANS[o.id], first = line(new Chess().fen(), portrait(o))
    const html = `<section class="pas">${board(first.fen, flip, first.last)}<div><h2>Les premiers coups</h2><p class="coups">${first.text}</p><p>${flip ? 'Une ouverture à jouer avec les Noirs.' : 'Une ouverture à jouer avec les Blancs.'}</p></div></section>`
      + (plan ? `<h2>Le plan</h2><p>${esc(plan.goal)}</p><ul>${plan.keys.map((k) => `<li>${esc(k)}</li>`).join('')}</ul>` : '')
      + `<h2>Les variantes, coup par coup</h2>` + o.lines.map((v) => {
        const all = line(new Chess().fen(), v.moves), said = v.moves.flatMap((_, k) => { const note = o.notes.get(v.moves.slice(0, k + 1).join(' ')); if (!note) return []; const g = new Chess(); let m = ''; v.moves.slice(0, k + 1).forEach((s, j) => { m = `${Math.floor(j / 2) + 1}${j % 2 ? '…' : '.'} ${french(g.move(s).san)}` }); return [`<li><strong>${m}</strong> : ${esc(note)}</li>`] })
        return `<section class="pas">${board(all.fen, flip, all.last)}<div><h3>${esc(v.name)}</h3><p class="coups">${all.text}</p>${said.length ? `<ul>${said.join('')}</ul>` : ''}</div></section>`
      }).join('') + play(`#apprendre=ouverture/${o.id}`, 'M’entraîner sur cette ouverture') + next('/ouvertures', books, i)
    out.push({ path: '/ouvertures/' + slug, title: `${o.name} : idée, plan et coups`, lead: o.idea, html })
  })

  const games = LEGENDS.map((g) => ({ g, slug: PARTIES[g.id], title: `${g.title} (${g.year})` }))
  games.forEach(({ g, slug, title }, i) => {
    const c = new Chess(), rows: string[] = [], shots = new Set([...Object.keys(TALES[g.id].notes).map(Number).filter((n) => n > g.key - 12), g.key])
    let prev: ReturnType<Chess['move']> | undefined
    g.moves.forEach((san, k) => {
      const m = c.move(san), n = k + 1
      rows.push(`<li><strong>${Math.ceil(n / 2)}${n % 2 ? '.' : '…'} ${french(m.san)}</strong> ${esc(comment(g.id, n, m, prev).replace(/^Les (Blancs|Noirs) jouent \S+ ?/, '').replace(/^C’est pour/, 'Pour'))}${n === g.key || n === g.moves.length || (shots.has(n) && n % 4 === 0) ? board(c.fen(), false, m) : ''}</li>`)
      prev = m
    })
    out.push({ path: '/parties-celebres/' + slug, title: `${title}, ${g.white} contre ${g.black.replace(/^Duc/, 'le duc').replace('et comte', 'et le comte')}`, lead: g.text, html: `<p>${esc(TALES[g.id].why)}</p>${play(`#regarder=${g.id}`, 'Revoir la partie sur l’échiquier')}<h2>La partie, coup par coup</h2><ol class="recit">${rows.join('')}</ol><p><strong>${esc(g.end)}</strong></p>${next('/parties-celebres', games, i)}` })
  })

  const list = (base: string, xs: { slug: string; title: string; lead?: string }[]) => `<div class="liens">${xs.map((x) => link(`${base}/${x.slug}`, x.title, x.lead && x.lead.split(/(?<=[.?!]) /)[0])).join('')}</div>`
  const bodies = [
    list('/regles', rules) + play('#regles', 'Apprendre en jouant'),
    CHAPTERS.map((c) => `<h2>${esc(c.name)}</h2><p>${esc(c.text)}</p>${list('/lecons', c.ids.map((id) => LECONS[id]))}`).join('') + play('#apprendre', 'Commencer le parcours'),
    (['w', 'b'] as const).map((s) => `<h2>Avec les ${s === 'w' ? 'Blancs' : 'Noirs'}</h2>${list('/ouvertures', books.filter((b) => b.o.side === s).map((b) => ({ ...b, lead: b.o.idea })))}`).join('') + play('#apprendre=ouvertures', 'Apprendre une ouverture'),
    list('/parties-celebres', games.map((x) => ({ ...x, lead: x.g.text }))) + play('#regarder=legendes', 'Revoir ces parties sur l’échiquier'),
  ]
  SECTIONS.forEach((s, i) => out.push({ path: s.path, title: s.title, lead: s.lead, html: bodies[i] }))
  return out
}

const logo = `<svg viewBox="0 0 784 238" aria-hidden="true"><defs><clipPath id="g"><rect width="50" height="100"/></clipPath><clipPath id="d"><rect x="50" width="50" height="100"/></clipPath><mask id="m" maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="100"><rect width="100" height="100" fill="#fff"/><path d="${TICK}" stroke="#000" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round" fill="none"/></mask></defs><g transform="translate(-22 4) scale(2.3)"><g mask="url(#m)">${['g', 'd'].map((k) => `<g class="l${k}" clip-path="url(#${k})"><circle cx="50" cy="9" r="8"/><path d="${BODY}"/><rect x="29" y="75" width="42" height="8" rx="4"/><rect x="17" y="87" width="66" height="12" rx="6"/></g>`).join('')}</g></g><path class="in" d="${WORD[0]}"/><path class="ck" d="${WORD[1]}"/></svg>`
/** Ce que lisent Google et les messageries quand on partage un lien. */
export const social = (title: string, lead: string, path: string) => `<link rel="canonical" href="${SITE}${path}"><meta property="og:site_name" content="InCheck"><meta property="og:locale" content="fr_FR"><meta property="og:type" content="website"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(lead)}"><meta property="og:url" content="${SITE}${path}"><meta property="og:image" content="${SITE}/marque/partage.png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image">`

const shell = (title: string, head: string, main: string, at = '') => `<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title>${head}<link rel="icon" href="/marque/favicon.ico" sizes="32x32"><link rel="icon" href="/marque/favicon.svg" type="image/svg+xml"><link rel="stylesheet" href="/pages.css"><script>try{var r=JSON.parse(localStorage.getItem('reglages')||'{}');if(r.mode&&r.mode!=='auto')document.documentElement.style.colorScheme=r.mode}catch(e){}</script></head>
<body><header><a class="logo" href="/" aria-label="InCheck, accueil">${logo}</a><nav aria-label="Rubriques">${SECTIONS.map((s) => `<a href="${s.path}"${at.startsWith(s.path) ? ' aria-current="true"' : ''}>${s.name}</a>`).join('')}</nav></header>
<main>${main}</main>
<footer><a href="/">Jouer aux échecs sur InCheck</a><a href="/#mentions">Mentions légales</a><a href="/#confidentialite">Confidentialité</a><a href="/licences.txt">Licences</a></footer></body></html>`

export function html(p: Page) {
  const up = SECTIONS.find((s) => p.path.startsWith(s.path + '/')), lead = short(p.lead)
  const ld = up ? `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [{ name: up.name, item: SITE + up.path }, { name: p.title, item: SITE + p.path }].map((x, i) => ({ '@type': 'ListItem', position: i + 1, ...x })) })}</script>` : ''
  return shell(p.title.length > 50 ? p.title : `${p.title} | InCheck`, `<meta name="description" content="${esc(lead)}">${social(p.title, lead, p.path)}${ld}`,
    `${up ? `<p class="fil"><a href="${up.path}">${up.name}</a></p>` : ''}<h1>${esc(p.title)}</h1><p class="chapo">${esc(p.lead)}</p>${p.html}`, p.path)
}
export const lost = () => shell('Page introuvable | InCheck', '<meta name="robots" content="noindex">', '<h1>Cette page n’existe pas</h1><p class="chapo">L’adresse est peut-être mal écrite, ou la page a changé de place.</p><p class="go"><a class="jouer" href="/">Retour à l’accueil</a></p>')
export const sitemap = (all: Page[]) => `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${['/', ...all.map((p) => p.path)].map((p) => `<url><loc>${SITE}${p}</loc></url>`).join('\n')}\n</urlset>\n`
export const robots = () => `User-agent: *\nAllow: /\nDisallow: /api/\n\nSitemap: ${SITE}/sitemap.xml\n`
