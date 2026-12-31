// Le classement d'un tournoi retransmis par Lichess. Leur serveur ne l'ouvre pas aux navigateurs : le nôtre le relaie, une fois par minute au plus.
export const config = { runtime: 'edge' }

type Raw = { name?: string; title?: string; rating?: number; fed?: string; score?: number; played?: number; rank?: number }
export default async function handler(request: Request) {
  const id = new URL(request.url).searchParams.get('id') ?? ''
  const send = (body: unknown, status: number) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': status === 200 ? 'public, max-age=0, s-maxage=60, stale-while-revalidate=600' : 'no-store' } })
  if (!/^[A-Za-z0-9]{8}$/.test(id)) return send({ error: 'id' }, 400)
  try {
    const r = await fetch(`https://lichess.org/broadcast/${id}/players`, { signal: AbortSignal.timeout(8000), headers: { accept: 'application/json' } })
    if (!r.ok) return send({ error: r.status }, 502)
    const list = ((await r.json()) as Raw[]).filter((p) => p.score !== undefined).slice(0, 20).map(({ name, title, rating, fed, score, played, rank }) => ({ name, title, rating, fed, score, played, rank }))
    return send(list, 200)
  } catch { return send({ error: 'réseau' }, 502) }
}
