import data from './joueurs.json'

const PHOTOS = data as Record<string, { file: string; by: string; licence: string; url: string }>
/** Le portrait d'un grand joueur, ou ses initiales quand aucune image libre n'existe. */
export const Champion = ({ name }: { name: string }) => <span className="champion" aria-hidden>{PHOTOS[name] ? <img src={`/joueurs/${PHOTOS[name].file}`} alt="" loading="lazy" /> : name.split(' ').map((x) => x[0]).filter((x) => /[A-Z]/.test(x)).slice(0, 2).join('')}</span>
export const Credits = ({ names }: { names: string[] }) => {
  const l = names.filter((n) => PHOTOS[n])
  return l.length ? <p className="soft credit">Photos : {l.map((n, i) => <span key={n}>{i > 0 && ' ; '}<a href={PHOTOS[n].url} target="_blank" rel="noreferrer">{n}</a>, {PHOTOS[n].by}, {PHOTOS[n].licence}</span>)}</p> : null
}
