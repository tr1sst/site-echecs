import { useEffect, useState } from 'react'
import { installed, iphone, useInstall } from './app'
import { signedIn } from './games'
import { hasServer } from './lock'
import type { Link } from './sync'
import { load } from './settings'

type Device = { hour: number; daily: boolean; duels: boolean; week: boolean }
const FRESH: Device = { hour: 18, daily: true, duels: true, week: true }
const call = async <T,>(body: object) => {
  const { server } = await import('./server'), { data, error } = await server!.functions.invoke('rappels', { body })
  if (error) throw Error('Pas de réponse du serveur. Vérifie ta connexion et réessaie.')
  if (data.error) throw Error(data.error)
  return data as T
}
const bytes = (k: string) => Uint8Array.from(atob(k.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))
const works = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window

function Reminders() {
  const [d, setD] = useState<Device | null>(), [note, setNote] = useState(''), [busy, setBusy] = useState(false)
  const current = async () => (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription() ?? null
  useEffect(() => {
    if (!works() || !signedIn()) return
    void (async () => { const sub = await current(); setD(sub && Notification.permission === 'granted' ? (await call<{ device: Device | null }>({ action: 'key', endpoint: sub.endpoint })).device : null) })().catch((e) => { setD(null); setNote((e as Error).message) })
  }, [])
  const act = (f: () => Promise<void>) => { setBusy(true); setNote(''); void f().catch((e) => setNote((e as Error).message)).finally(() => setBusy(false)) }
  const send = async (sub: PushSubscription, x: Device) => { const k = sub.toJSON().keys!; await call({ action: 'on', endpoint: sub.endpoint, p256dh: k.p256dh, auth: k.auth, tz: Intl.DateTimeFormat().resolvedOptions().timeZone, ...x }); setD(x) }
  const on = () => act(async () => {
    if (await Notification.requestPermission() !== 'granted') throw Error('Ton navigateur bloque les rappels. Autorise-les dans ses réglages pour ce site, puis réessaie.')
    const { key } = await call<{ key: string }>({ action: 'key' }), reg = await Promise.race([navigator.serviceWorker.ready, new Promise<never>((_, no) => setTimeout(() => no(Error('L’app n’est pas encore prête. Recharge la page et réessaie.')), 8000))])
    let sub: PushSubscription
    try { sub = await current() ?? await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(key) }) } catch { throw Error('Ce navigateur a refusé les rappels.') }
    await send(sub, FRESH)
  })
  const change = (p: Partial<Device>) => act(async () => { const sub = await current(); if (sub) await send(sub, { ...d!, ...p }) })
  const off = () => act(async () => { const sub = await current(); if (sub) { await call({ action: 'off', endpoint: sub.endpoint }); await sub.unsubscribe() } setD(null) })
  const Line = ({ k, name, sub }: { k: 'daily' | 'duels' | 'week'; name: string; sub: string }) => <button className="switch" role="switch" aria-checked={d![k]} disabled={busy} onClick={() => change({ [k]: !d![k] })}><i aria-hidden /><span>{name}<small>{sub}</small></span></button>
  return (
    <fieldset className="remind"><legend>Rappels</legend>
      {!works() ? <p className="soft">{iphone() && !installed() ? 'Sur iPhone, ajoute d’abord InCheck à ton écran d’accueil, puis ouvre-le depuis son icône pour activer les rappels.' : 'Ce navigateur ne permet pas les rappels.'}</p>
        : !signedIn() ? <p className="soft">Il faut un compte pour recevoir des rappels. <a href="#en-ligne">Se connecter</a></p>
        : d === undefined ? <p className="soft">Un instant…</p>
        : d === null ? <><p className="soft">Au plus un par jour, et les défis de tes amis. Ils s’arrêtent tout seuls si tu ne viens plus.</p><button className="main" disabled={busy} onClick={on}>Activer les rappels</button></>
        : <>
          <Line k="daily" name="Problème du jour" sub="Seulement si tu ne l’as pas encore résolu" />
          <Line k="week" name="Bilan de la semaine" sub="Le dimanche" />
          <Line k="duels" name="Défis d’amis" sub="Quand un ami te défie ou rejoint ta partie" />
          <label className="field">Heure du rappel<select value={d.hour} disabled={busy} onChange={(e) => change({ hour: +e.target.value })}>{Array.from({ length: 16 }, (_, i) => i + 7).map((h) => <option key={h} value={h}>{h} h</option>)}</select></label>
          <div className="row"><button disabled={busy} onClick={() => act(async () => { await call({ action: 'test', endpoint: (await current())?.endpoint }); setNote('Rappel d’essai envoyé : il arrive dans quelques secondes.') })}>Envoyer un essai</button><button disabled={busy} onClick={off}>Tout désactiver</button></div>
        </>}
      {note && <p role="status">{note}</p>}
    </fieldset>
  )
}

/** Dans les paramètres : progression sauvegardée, installation, rappels. */
export function Keep() {
  const [l, setL] = useState(() => load<Link | null>('sync', null)), { can, install } = useInstall()
  useEffect(() => { const f = () => setL(load('sync', null)); addEventListener('sauvegarde', f); return () => removeEventListener('sauvegarde', f) }, [])
  const at = l?.at && new Date(l.at), today = at && at.toDateString() === new Date().toDateString()
  return <>
    {hasServer && <fieldset><legend>Ta progression</legend>
      {!signedIn() ? <p className="soft">Elle n’est gardée que sur cet appareil. <a href="#en-ligne">Connecte-toi</a> pour la retrouver partout.</p>
        : l?.failed ? <p role="alert">Pas de connexion au serveur : ta progression est gardée ici, et sera envoyée dès que possible.</p>
        : at ? <p className="soft">Sauvegardée dans ton compte {today ? `aujourd’hui à ${at.toLocaleTimeString('fr', { hour: '2-digit', minute: '2-digit' })}` : `le ${at.toLocaleDateString('fr', { day: 'numeric', month: 'long' })}`}. Tu la retrouves sur tous tes appareils.</p>
        : <p className="soft">Sauvegarde en cours…</p>}
    </fieldset>}
    <fieldset><legend>L’app InCheck</legend>
      {installed() ? <p className="soft">InCheck est installé sur cet appareil. Ton double et les exercices marchent aussi sans connexion.</p>
        : can ? <><p className="soft">Une icône sur ton écran d’accueil, et ton double et les exercices même sans connexion.</p><button className="main" onClick={() => void install()}>Installer InCheck</button></>
        : <p className="soft">{iphone() ? 'Pour l’installer : dans Safari, touche Partager, puis « Sur l’écran d’accueil ».' : 'Pour l’installer : ouvre le menu de ton navigateur, puis « Installer » ou « Ajouter à l’écran d’accueil ».'}</p>}
    </fieldset>
    {hasServer && <Reminders />}
  </>
}
