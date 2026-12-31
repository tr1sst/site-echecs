import { Chess, type Move } from 'chess.js'
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { Board } from './Board'
import { useArrows } from './keys'
import { VALUE } from './facts'
import { Icon } from './Icon'
import { Bar, Tools } from './Tools'
import { french, replay } from './rules'
import { load, save, type Settings } from './settings'
import { lock } from './lock'
import { Friends } from './Friends'
import { Cups } from './Cups'
import { Avatar, Moderate, Photo } from './Avatar'
import { End } from './End'
import { useJudged } from './judge'
import { lean, playedToday } from './player'
import { ask, CHALLENGE_MS, googleReady, linkFailed, outcome, recovering, server, serverNow, type OnlineGame, type Profile } from './server'
import { cadence, speed } from './games'
import { player as local, STARTS } from './player'
import { play } from './sound'

const db = server!
const FLAGS = 'ad ae af ag al am ao ar at au az ba bb bd be bf bg bh bi bj bn bo br bs bt bw by bz ca cd cf cg ch ci cl cm cn co cr cu cv cy cz de dj dk dm do dz ec ee eg er es et fi fj fr ga gb gd ge gh gm gn gq gr gt gw gy hk hn hr ht hu id ie il in iq ir is it jm jo jp ke kg kh ki km kn kp kr kw kz la lb lc li lk lr ls lt lu lv ly ma mc md me mg mk ml mm mn mr mt mu mv mw mx my mz na ne ng ni nl no np nr nz om pa pe pg ph pk pl ps pt py qa ro rs ru rw sa sc sd se sg si sk sl sm sn so sr ss st sv sy sz td tg th tj tl tm tn to tr tt tw tz ua ug us uy uz vc ve vn vu ws xk ye za zm zw'.split(' ')
const names = new Intl.DisplayNames('fr', { type: 'region' })
const country = (c: string) => names.of(c.toUpperCase()) ?? c
const Flag = ({ c }: { c: string }) => <img className="flag" src={`/flags/${c}.svg`} alt={country(c)} title={country(c)} />
const message = (e: unknown) => (e instanceof Error ? e.message : 'Un problème est survenu.')

export function Online({ s, invite, social, cup, admin, quick }: { quick?: boolean; s: Settings; invite?: string; social?: boolean; cup?: string | true; admin?: boolean }) {
  const [user, setUser] = useState<string | null>()
  /** Venu de « En ligne, tout de suite » : la recherche démarre seule, une fois. */
  const [fast, setFast] = useState(quick)
  const [recovery, setRecovery] = useState(recovering)
  const [me, setMe] = useState<Profile | null>()
  const [id, setId] = useState<string>()
  const [error, setError] = useState(linkFailed ? 'Ce lien n’est plus valable, ou la connexion a été annulée. Réessaie.' : '')

  useEffect(() => {
    const { data } = db.auth.onAuthStateChange((event, session) => {
      setUser(session?.user.id ?? null)
      if (event === 'PASSWORD_RECOVERY') setRecovery(true)
    })
    return () => data.subscription.unsubscribe()
  }, [])
  const refresh = useCallback(async () => {
    if (!user) return setMe(undefined)
    const { data, error } = await db.from('profiles').select().eq('id', user).maybeSingle()
    if (error) setError('Pas de réponse du serveur. Recharge la page.')
    else { setMe(data); if (data) { save('pseudo', data.pseudo); save('pays', data.country) } }
  }, [user])
  useEffect(() => { void refresh() }, [refresh])
  // Reprend la partie en cours, ou rejoint celle du lien d'invitation.
  useEffect(() => {
    if (!me) return
    ask(invite ? 'join' : 'current', { id: invite }).then((r) => {
      if (r.id) setId(r.id)
      else lock()
      if (invite) history.replaceState(null, '', '#en-ligne')
    }, (e) => { setError(message(e)); if (invite) history.replaceState(null, '', '#en-ligne') })
  }, [me?.id, invite]) // eslint-disable-line

  if (me && id && !recovery && !admin) return <Match key={id} id={id} me={me} s={s} onNew={(next) => { setError(''); setId(next); void refresh() }} />
  return (
    <main className="page">
      <h1>{admin ? 'Photos à vérifier' : cup ? 'Tournois' : social ? 'Jouer avec un ami' : 'En ligne'}</h1>
      {error && <p role="alert">{error}</p>}
      {user === undefined ? null : recovery ? <NewPassword onDone={() => setRecovery(false)} /> : !user ? <SignIn invite={!!invite} /> : me === null ? <NewProfile onDone={refresh} />
        : me && (me.banned ? <p role="alert">Ton compte est suspendu : il ne peut plus jouer en ligne.</p> : admin ? <Moderate /> : cup ? <Cups me={me} id={cup === true ? undefined : cup} onGame={setId} /> : <Lobby me={me} onGame={setId} social={social} refresh={refresh} fast={fast} onFast={() => setFast(false)} />)}
    </main>
  )
}

function SignIn({ invite }: { invite: boolean }) {
  const [mode, setMode] = useState<'in' | 'up' | 'lost'>('in')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [google, setGoogle] = useState(false)
  useEffect(() => { void googleReady().then(setGoogle) }, [])
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const f = new FormData(e.currentTarget), email = String(f.get('email')), password = String(f.get('password'))
    setBusy(true); setNote('')
    const back = { redirectTo: location.origin, emailRedirectTo: location.origin }
    const { error, data } = mode === 'in' ? await db.auth.signInWithPassword({ email, password })
      : mode === 'up' ? await db.auth.signUp({ email, password, options: back }) : await db.auth.resetPasswordForEmail(email, back)
    setBusy(false)
    if (error) setNote(error.code === 'invalid_credentials' ? 'Adresse ou mot de passe incorrect.' : error.code === 'user_already_exists' ? 'Un compte existe déjà avec cette adresse.'
      : error.code === 'weak_password' ? 'Mot de passe trop court.' : error.code === 'email_not_confirmed' ? 'Confirme d’abord ton adresse grâce à l’e-mail reçu.'
      : error.status === 429 ? 'Trop d’essais. Attends un peu.' : 'Ça n’a pas marché. Vérifie l’adresse et réessaie.')
    else if (mode === 'lost') setNote('Si un compte existe, un e-mail vient de partir. Ouvre son lien ici.')
    else if (mode === 'up' && !(data as { session: unknown }).session) setNote('Un e-mail de confirmation vient de partir. Ouvre son lien pour continuer.')
  }
  const go = (m: typeof mode) => { setMode(m); setNote('') }
  return (
    <form onSubmit={submit}>
      <p>{invite ? 'Un ami t’invite à jouer. Connecte-toi ou crée un compte pour commencer.' : 'Un compte est nécessaire pour jouer en ligne.'}</p>
      {google && mode !== 'lost' && <>
        <button type="button" className="google" onClick={() => void db.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin } })}>
          <svg viewBox="0 0 48 48" aria-hidden><path fill="#EA4335" d="M24 9.500c3.500 0 6.700 1.200 9.200 3.600l6.900-6.900C35.900 2.400 30.500 0 24 0 14.600 0 6.500 5.400 2.600 13.200l8 6.200C12.400 13.700 17.700 9.500 24 9.500z" /><path fill="#4285F4" d="M47 24.600c0-1.600-.2-3.100-.4-4.600H24v9h12.900c-.6 3-2.200 5.500-4.800 7.200l7.700 6C44.400 38 47 31.900 47 24.600z" /><path fill="#FBBC05" d="M10.500 28.600a14.500 14.500 0 0 1 0-9.200l-8-6.200a24 24 0 0 0 0 21.600z" /><path fill="#34A853" d="M24 48c6.500 0 11.900-2.100 15.900-5.800l-7.700-6c-2.200 1.500-4.900 2.300-8.200 2.300-6.300 0-11.600-4.200-13.500-9.900l-8 6.200C6.500 42.600 14.600 48 24 48z" /></svg>
          Continuer avec Google</button>
        <p className="or"><span>ou</span></p>
      </>}
      <label className="field">Adresse e-mail<input name="email" type="email" autoComplete="email" required /></label>
      {mode !== 'lost' && <label className="field">Mot de passe<input name="password" type="password" minLength={mode === 'up' ? 8 : undefined} autoComplete={mode === 'up' ? 'new-password' : 'current-password'} required /></label>}
      {mode === 'up' && <p className="soft">8 caractères au minimum.</p>}
      {note && <p role="alert">{note}</p>}
      <div className="row">
        <button className="main" disabled={busy}>{mode === 'in' ? 'Se connecter' : mode === 'up' ? 'Créer mon compte' : 'Recevoir un lien'}</button>
        {mode === 'in' ? <button type="button" onClick={() => go('up')}>Créer un compte</button> : <button type="button" onClick={() => go('in')}>J’ai déjà un compte</button>}
      </div>
      {mode === 'in' && <button type="button" className="link" onClick={() => go('lost')}>Mot de passe oublié</button>}
    </form>
  )
}

function NewPassword({ onDone }: { onDone: () => void }) {
  const [note, setNote] = useState('')
  return (
    <form onSubmit={async (e) => {
      e.preventDefault()
      const { error } = await db.auth.updateUser({ password: String(new FormData(e.currentTarget).get('password')) })
      if (error) setNote('Ça n’a pas marché. Choisis un autre mot de passe ou redemande un lien.')
      else onDone()
    }}>
      <label className="field">Nouveau mot de passe<input name="password" type="password" minLength={8} autoComplete="new-password" required /></label>
      {note && <p role="alert">{note}</p>}
      <button className="main">Enregistrer</button>
    </form>
  )
}

function NewProfile({ onDone }: { onDone: () => void }) {
  const [note, setNote] = useState('')
  const [c, setC] = useState(() => { const r = navigator.language.split('-')[1]?.toLowerCase(); return r && FLAGS.includes(r) ? r : 'fr' })
  const [start, setStart] = useState(() => local()?.start ?? 500)
  const list = useMemo(() => FLAGS.map((f) => [f, country(f)]).sort((a, b) => a[1].localeCompare(b[1], 'fr')), [])
  return (
    <form onSubmit={(e) => {
      e.preventDefault()
      ask('profile', { pseudo: new FormData(e.currentTarget).get('pseudo'), country: c, elo: start }).then(onDone, (x) => setNote(message(x)))
    }}>
      <p>Choisis comment les autres joueurs te verront.</p>
      <label className="field">Pseudo<input name="pseudo" pattern="[A-Za-z0-9_\-]{3,16}" title="3 à 16 lettres sans accent, chiffres, - ou _" autoComplete="nickname" required /></label>
      <label className="field">Pays<span className="row"><Flag c={c} /><select value={c} onChange={(e) => setC(e.target.value)}>{list.map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></span></label>
      <label className="field">Ton niveau, corrigé très vite par tes premières parties<select value={start} onChange={(e) => setStart(+e.target.value)}>{STARTS.map((x) => <option key={x.elo} value={x.elo}>{x.name}</option>)}</select></label>
      {note && <p role="alert">{note}</p>}
      <button className="main">Continuer</button>
    </form>
  )
}

const GRID = [[60, 0], [60, 1], [120, 1], [180, 0], [180, 2], [300, 0], [300, 3], [600, 0], [600, 5], [900, 10], [1800, 0], [1800, 20]]
const MINUTES = [0.5, 1, 1.5, 2, 3, 4, 5, 6, 7, 8, 10, 12, 15, 20, 25, 30, 40, 45, 60, 90, 120, 150, 180]
type Pace = { base: number; inc: number; rated: boolean; color: 'w' | 'b' | '?' }

function Lobby({ me, onGame, social, refresh, fast, onFast }: { fast?: boolean; onFast: () => void; me: Profile; onGame: (id: string) => void; social?: boolean; refresh: () => void }) {
  const [c, setC] = useState<Pace>(() => ({ base: 600, inc: 0, rated: true, color: '?', ...load<Partial<Pace>>('rythme', {}) }))
  const { base, inc, rated, color } = c, preset = GRID.some(([b, i]) => b === base && i === inc)
  const [own, setOwn] = useState(!preset)
  const pick = (p: Partial<Pace>) => { const n = { ...c, ...p }; setC(n); save('rythme', n) }
  const [seeking, setSeeking] = useState(!!fast)
  useEffect(onFast, []) // eslint-disable-line
  const [note, setNote] = useState('')
  const [sure, setSure] = useState(false)
  useEffect(() => {
    if (!seeking) return
    if (!fast) lean(rated)
    let on = true, timer = 0
    const poll = async () => {
      try {
        const { id } = await ask('seek', { base, inc, rated })
        if (id) return on ? onGame(id) : undefined
        if (on) setNote('')
      } catch (e) { if (on) setNote(message(e)) }
      if (on) timer = window.setTimeout(poll, 2500)
    }
    void poll()
    return () => { on = false; clearTimeout(timer); void ask('unseek').catch(() => {}) }
  }, [seeking]) // eslint-disable-line
  if (seeking) return (
    <section className="seeking">
      <p className="pace"><b>{cadence(base, inc)}</b> {speed(base, inc)}, {rated ? 'compétitive' : 'non compétitive'}</p>
      <p role="status">Recherche d’un adversaire de ton niveau…</p>
      {note ? <p role="alert">{note}</p> : <p className="soft">Il faut qu’un autre joueur cherche la même cadence en même temps. Sinon, invite un ami.</p>}
      <button onClick={() => setSeeking(false)}>Annuler</button>
    </section>
  )
  return (
    <section>
      <p className="who"><Avatar src={me.avatar} name={me.pseudo} /><Flag c={me.country} /><strong>{me.pseudo}</strong><span className="soft">{me.elo} Elo{me.games < 10 && ', provisoire'}</span></p>
      <div className="grid" role="group" aria-label="Cadence : minutes par joueur, puis secondes ajoutées à chaque coup">
        {GRID.map(([b, i]) => <button key={b + '+' + i} aria-pressed={!own && b === base && i === inc} onClick={() => { setOwn(false); pick({ base: b, inc: i }) }}><b>{cadence(b, i)}</b>{speed(b, i)}</button>)}
        <button className="own" aria-pressed={own} onClick={() => setOwn(true)}>{own ? <><b>{cadence(base, inc)}</b>{speed(base, inc)} sur mesure</> : 'Choisir ma propre cadence'}</button>
      </div>
      {own && (
        <div className="custom">
          <label>Minutes par joueur <b>{String(base / 60).replace('.', ',')}</b><input type="range" min={0} max={MINUTES.length - 1} value={Math.max(0, MINUTES.indexOf(base / 60))} onChange={(e) => pick({ base: MINUTES[+e.target.value] * 60 })} /></label>
          <label>Secondes ajoutées à chaque coup <b>{inc}</b><input type="range" min={0} max={60} value={inc} onChange={(e) => pick({ inc: +e.target.value })} /></label>
        </div>
      )}
      <div className="row three">
        <button aria-pressed={rated} onClick={() => pick({ rated: true })}>Compétitive</button>
        <button aria-pressed={!rated} onClick={() => pick({ rated: false })}>Non compétitive</button>
      </div>
      <p className="soft">{rated ? 'Ton Elo change après la partie. Les autres joueurs peuvent la regarder.' : 'Ton Elo ne bouge pas.'}</p>
      {note && <p role="alert">{note}</p>}
      {social ? <>
        <fieldset><legend>Ta couleur</legend><div className="row three">{([['w', 'Blancs'], ['?', 'Hasard'], ['b', 'Noirs']] as const).map(([v, n]) => <button key={v} aria-pressed={color === v} onClick={() => pick({ color: v })}>{n}</button>)}</div></fieldset>
        <Friends pace={c} onGame={onGame} />
        <h2>Pas encore sur le site ?</h2>
        <button onClick={() => ask('invite', c).then((r) => onGame(r.id!), (e) => setNote(message(e)))}>Créer un lien d’invitation</button>
      </> : <button className="main big" onClick={() => setSeeking(true)}>Trouver un adversaire</button>}
      {!social && <a className="button" href="#tournois">Voir les tournois</a>}
      {!social && <Photo me={me} onDone={refresh} />}
      {!social && (
        <div className="row quietly">
          {me.admin && <a href="#photos">Photos à vérifier</a>}
          <button className="link" onClick={() => void db.auth.signOut()}>Se déconnecter</button>
          <button className="link" onBlur={() => setSure(false)} onClick={() => {
            if (!sure) return setSure(true)
            ask('delete').then(() => { localStorage.removeItem('compte'); localStorage.removeItem('pseudo'); location.reload() }, (e) => setNote(message(e)))
          }}>{sure ? 'Effacer définitivement mon compte ?' : 'Supprimer mon compte'}</button>
        </div>
      )}
    </section>
  )
}

function Match({ id, me, s, onNew }: { id: string; me: Profile; s: Settings; onNew: (id?: string) => void }) {
  const [g, setG] = useState<OnlineGame>()
  const [people, setPeople] = useState<Record<string, Profile>>({})
  const [sent, setSent] = useState<{ n: number; san: string }>()
  const [note, setNote] = useState('')
  const [offline, setOffline] = useState(false)
  const [ply, setPly] = useState<number>()
  const [flip, setFlip] = useState(false)
  const [, tick] = useState(0)
  const version = useRef(-1)

  const take = useCallback((x: OnlineGame) => {
    if (x.version < version.current) return
    version.current = x.version
    setG(x)
    lock(x)
  }, [])
  const fetchGame = useCallback(async () => {
    const { data, error } = await db.from('games').select().eq('id', id).maybeSingle()
    setOffline(!!error)
    if (data) take(data)
  }, [id, take])
  // Quitter la page d'un défi en attente le retire : l'ami ne se retrouve pas seul devant l'échiquier.
  const waiting = g?.status === 'waiting' && !!g.invited
  useEffect(() => (waiting ? () => { void ask('cancel', { id }).catch(() => {}) } : undefined), [waiting, id])
  // Temps réel, avec une vérification régulière qui rattrape aussi les coupures.
  useEffect(() => {
    void ask('clock', { id }).catch(() => {}).then(fetchGame)
    const ch = db.channel('partie-' + id).on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'games', filter: `id=eq.${id}` }, (p) => take(p.new as OnlineGame)).subscribe()
    const poll = setInterval(fetchGame, 4000), wake = () => { if (!document.hidden) void fetchGame() }
    const cut = () => setOffline(true)
    addEventListener('offline', cut); addEventListener('online', wake); document.addEventListener('visibilitychange', wake)
    return () => { void db.removeChannel(ch); clearInterval(poll); removeEventListener('offline', cut); removeEventListener('online', wake); document.removeEventListener('visibilitychange', wake) }
  }, [id, fetchGame, take])
  const pair = [g?.white, g?.black, g?.invited].filter(Boolean).join()
  useEffect(() => {
    if (pair) void db.from('profiles').select().in('id', pair.split(',')).then(({ data }) => data && setPeople(Object.fromEntries(data.map((p) => [p.id, p]))))
  }, [pair, g?.status])
  useEffect(() => { if (g?.rematch_id && g.rematch_id !== id) onNew(g.rematch_id) }, [g?.rematch_id]) // eslint-disable-line

  // Le coup joué s'affiche tout de suite, puis le serveur confirme.
  const sans = useMemo(() => (g && sent && sent.n === g.moves.length && g.status === 'active' ? [...g.moves, sent.san] : g?.moves ?? []), [g, sent])
  const chess = useMemo(() => replay(sans), [sans])
  const moves = useMemo(() => chess.history({ verbose: true }) as Move[], [chess])
  const heard = useRef<number>(undefined)
  useEffect(() => {
    if (!g) return
    const m = moves.at(-1)
    if (heard.current !== undefined && moves.length > heard.current && m && s.sound) play(/#/.test(m.san) ? 'end' : /\+/.test(m.san) ? 'check' : m.captured ? 'capture' : 'move')
    heard.current = moves.length
  }, [moves, !g]) // eslint-disable-line

  // Le menu de fin : l'analyse ne démarre qu'une fois la partie terminée.
  const [closed, setClosed] = useState(false), ended = g?.status === 'over' && g.reason !== 'cancelled' && g.reason !== 'declined'
  const judged = useJudged(sans, !!ended && !closed && sans.length > 1)
  useEffect(() => { if (ended) playedToday() }, [ended])
  const active = g?.status === 'active', mine: 'w' | 'b' = g?.black === me.id ? 'b' : 'w'
  const turn: 'w' | 'b' = sans.length % 2 ? 'b' : 'w'
  const left = (c: 'w' | 'b') => {
    const ms = c === 'w' ? g!.white_ms : g!.black_ms
    return active && c === (g!.moves.length % 2 ? 'b' : 'w') && g!.moves.length >= 2 && !(sent && sent.n === g!.moves.length) ? Math.max(0, ms - (serverNow() - Date.parse(g!.last_at))) : ms
  }
  const opening = active && g!.moves.length < 2 ? Math.max(0, 30_000 - (serverNow() - Date.parse(g!.last_at))) : undefined
  const flagged = useRef(0)
  useEffect(() => {
    if (!active) return
    const t = setInterval(() => {
      tick((n) => n + 1)
      const out = opening !== undefined ? serverNow() - Date.parse(g!.last_at) > 30_300 : left(g!.moves.length % 2 ? 'b' : 'w') === 0
      if (out && Date.now() - flagged.current > 2000) { flagged.current = Date.now(); void ask('clock', { id }).catch(() => {}).then(fetchGame) }
    }, 200)
    return () => clearInterval(t)
  }) // recréé à chaque rendu pour lire les valeurs à jour

  const act = (action: string, body = {}) => { setNote(''); return ask(action, { id, ...body }).then(fetchGame).catch((e) => { setNote(message(e)); setSent(undefined); return fetchGame() }) }
  const [copied, setCopied] = useState(false)
  useArrows(ply ?? sans.length, sans.length, (n) => setPly(n === sans.length ? undefined : n))
  if (!g) return <main className="page"><p className="soft">{offline ? 'Connexion perdue. Nouvel essai…' : 'Chargement de la partie…'}</p></main>

  const friend = g.invited ? people[g.invited]?.pseudo ?? 'Ton ami' : ''
  if (g.reason === 'declined') return <main className="page"><h1>Pas cette fois</h1><p>{friend} a refusé le défi.</p><button className="main" onClick={() => onNew()}>Retour</button></main>
  if (g.status === 'waiting' && g.invited) {
    const late = serverNow() - Date.parse(g.created_at) > CHALLENGE_MS
    const leave = () => void ask('cancel', { id }).catch(() => {}).then(() => onNew())
    return (
      <main className="page">
        <h1>{late ? 'Pas de réponse' : 'Défi envoyé'}</h1>
        <p role="status">{late ? `${friend} n’a pas répondu à temps.` : `${friend} voit ton défi (${cadence(g.base, g.inc)}). La partie commence dès qu’il est accepté. Garde cette page ouverte.`}</p>
        <button className={late ? 'main' : ''} onClick={leave}>{late ? 'Retour' : 'Annuler le défi'}</button>
      </main>
    )
  }
  if (g.status === 'waiting') {
    const link = `${location.origin}/#invitation=${id}`
    return (
      <main className="page">
        <h1>Invite un ami</h1>
        <p>Envoie-lui ce lien. La partie ({cadence(g.base, g.inc)}) commence dès qu’il l’ouvre. Garde cette page ouverte.</p>
        <input className="share" readOnly value={link} aria-label="Lien d’invitation" onFocus={(e) => e.target.select()} />
        <div className="row">
          <button className="main" onClick={() => navigator.clipboard.writeText(link).then(() => setCopied(true), () => setNote('Copie impossible : sélectionne le lien à la main.'))}>{copied ? 'Lien copié' : 'Copier le lien'}</button>
          <button onClick={() => void ask('cancel', { id }).catch(() => {}).then(() => onNew())}>Annuler</button>
        </div>
        {note && <p role="alert">{note}</p>}
      </main>
    )
  }

  const at = ply ?? sans.length, live = at === sans.length, last = moves[at - 1], foe = mine === 'w' ? 'b' : 'w'
  const flipped = (mine === 'b') !== flip
  const player = (c: 'w' | 'b') => {
    const uid = c === 'w' ? g.white : g.black, p = uid ? people[uid] : undefined
    const elo = c === 'w' ? g.white_elo : g.black_elo, delta = c === 'w' ? g.white_delta : g.black_delta, ms = left(c)
    const taken = moves.slice(0, at).filter((m) => m.color === c && m.captured).map((m) => m.captured!).sort((a, b) => VALUE[b] - VALUE[a])
    return (
      <div className="player">
        <Avatar src={p?.avatar} name={p?.pseudo ?? '?'} />{p && <Flag key={String(offline)} c={p.country} />}<strong>{uid ? p?.pseudo : 'Compte supprimé'}</strong><span className="soft">{elo}{delta != null && ` ${delta < 0 ? '−' : '+'}${Math.abs(delta)}`}</span>
        <span className="taken" aria-label={taken.length ? `${taken.length} pièces prises` : undefined}>{taken.map((t, i) => <img key={i} src={`/pieces/${s.pieces}/${c === 'w' ? 'b' : 'w'}${t.toUpperCase()}.svg`} alt="" />)}</span>
        <time className={(active && turn === c ? 'on' : '') + (ms < 20_000 && active ? ' low' : '')}>{Math.floor(ms / 60000)}:{ms < 20_000 ? (Math.floor(ms / 100) % 600 / 10).toFixed(1).padStart(4, '0').replace('.', ',') : String(Math.floor(ms / 1000) % 60).padStart(2, '0')}</time>
      </div>
    )
  }
  return (
    <main className="play nobar online game seats">
      <Bar title={g.cup ? 'Tournoi' : 'En ligne'} />
      <div className="table">
        {player(flipped ? 'w' : 'b')}
        <Board fen={last?.after ?? new Chess().fen()} last={last} flipped={flipped} s={s}
          peek={active && live ? mine : undefined} own={active && live ? mine : undefined}
          onMove={active && live && turn === mine ? (m) => {
            const done = new Chess(chess.fen()).move(m), n = sans.length
            setSent({ n, san: done.san })
            void act('move', { move: done.lan, n })
          } : undefined} />
        {player(flipped ? 'b' : 'w')}
      </div>
      <aside>
        <p className="status" role="status">
          {!active ? outcome(g, mine) : !live ? `Coup ${at} sur ${sans.length}` : turn === mine ? `À toi de jouer${chess.isCheck() ? ' : échec au roi' : ''}` : 'À ton adversaire'}
        </p>
        <p className="soft">{speed(g.base, g.inc)} {cadence(g.base, g.inc)}, {g.cup ? `tournoi, tour ${g.round}` : g.rated === false ? 'non compétitive' : 'compétitive'}</p>
        {opening !== undefined && <p className="soft">{Math.ceil(opening / 1000)} s pour jouer le premier coup.</p>}
        {offline && <p role="alert">Connexion perdue. La partie reprendra dès ton retour, mais ta pendule tourne.</p>}
        {note && <p role="alert">{note}</p>}
        {active && g.draw_by === foe && (
          <div className="coach"><p>Ton adversaire propose la nulle.</p><div className="row"><button className="main" onClick={() => act('draw')}>Accepter</button><button onClick={() => act('refuse')}>Refuser</button></div></div>
        )}
        {sans.length > 0 && (
          <ol className="moves">{sans.map((m, i) => <li key={i}>{i % 2 === 0 && <span>{i / 2 + 1}.</span>}<button aria-current={i === at - 1 || undefined} onClick={() => setPly(i + 1 === sans.length ? undefined : i + 1)}>{french(m)}</button></li>)}</ol>
        )}
        {active && <Tools key={sans.length < 2 ? 0 : 1} start={g.moves.length < 2 && !g.cup} onQuit={() => void act('resign')} onDraw={sans.length >= 2 && !g.draw_by ? () => void act('draw') : undefined} />}
        {active && g.draw_by === mine && <p className="soft">Nulle proposée. Ton adversaire peut l’accepter.</p>}
        <div className="tools">
          {!live && <button onClick={() => setPly(undefined)}><Icon name="skip" />Revenir</button>}
          <button onClick={() => setFlip(!flip)}><Icon name="flip" />Tourner</button>
        </div>
        {!active && (
          <div className="row">
            {sans.length > 1 && <a className="button main" href={`#analyse=${id}`}>Analyser</a>}
            {g.cup ? <a className="button" href={`#tournois=${g.cup}`} onClick={() => onNew()}>Retour au tournoi</a> : g.rematch_by === mine ? <span className="soft">Revanche proposée…</span> : <button onClick={() => act('rematch')}>{g.rematch_by === foe ? 'Accepter la revanche' : 'Revanche'}</button>}
            {!g.cup && <button onClick={() => onNew()}>Nouvelle partie</button>}
          </div>
        )}
      </aside>
      {ended && !closed && (
        <End title={!g.winner ? 'Partie nulle' : g.winner === mine ? 'Tu as gagné !' : `${people[(mine === 'w' ? g.black : g.white) ?? '']?.pseudo ?? 'Ton adversaire'} a gagné`} why={outcome(g, mine)} won={g.winner ? g.winner === mine : undefined}
          elo={g.rated === false ? undefined : ((mine === 'w' ? g.white_elo : g.black_elo) ?? 0) + ((mine === 'w' ? g.white_delta : g.black_delta) ?? 0)} delta={(mine === 'w' ? g.white_delta : g.black_delta) ?? undefined}
          all={judged} total={sans.length > 1 ? sans.length : 0} me={mine} s={s} flipped={flipped} onClose={() => setClosed(true)} onReview={sans.length > 1 ? () => { location.hash = `analyse=${id}` } : undefined}>
          {g.cup ? <button className="main" onClick={() => { location.hash = `tournois=${g.cup}`; onNew() }}>Retour au tournoi</button> : <>
            <button disabled={g.rematch_by === mine} onClick={() => act('rematch')}>{g.rematch_by === mine ? 'Proposée…' : g.rematch_by === foe ? 'Accepter la revanche' : 'Revanche'}</button>
            <button onClick={() => onNew()}>Nouvelle partie</button></>}
        </End>
      )}
    </main>
  )
}
