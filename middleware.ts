// Site privé : sans le code d'accès, rien n'est servi. Seule l'empreinte du code est ici, elle ne permet pas de le retrouver.
// Pour rouvrir le site à tous, supprimer ce fichier.
const EMPREINTE = '4e60898ec167fbe48fe479abba36c1b913bce33bd91a5973f59816096735ff0f'

const page = `<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Accès privé</title>
<style>:root{color-scheme:light dark}body{margin:0;min-height:100dvh;display:grid;place-items:center;font:18px system-ui;background:light-dark(#f7f8f9,#121619);color:light-dark(#12252a,#e9edef)}form{display:grid;gap:14px;width:min(320px,86vw)}h1{margin:0;font-size:28px}input,button{font:inherit;padding:14px;border-radius:6px;border:1px solid #6f9a9c;min-width:0}button{border:0;background:light-dark(#0b5f63,#22c1b7);color:light-dark(#fff,#06201f);font-weight:700}p{margin:0}</style>
<form><h1>Site privé</h1><label for="c">Code d’accès</label><input id="c" type="password" autocomplete="current-password" autocapitalize="none" required autofocus><button>Entrer</button><p role="alert"></p></form>
<script>const f=document.forms[0],m=document.querySelector('p');if(document.cookie.includes('acces='))m.textContent='Ce code n’est pas le bon.';f.onsubmit=e=>{e.preventDefault();document.cookie='acces='+encodeURIComponent(f.c.value.trim().toLowerCase())+';path=/;max-age=31536000;secure;samesite=lax';location.reload()}</script></html>`

export default async function middleware(request: Request) {
  // Le contrôle anti-triche est appelé par la base, qui a son propre mot de passe.
  if (new URL(request.url).pathname === '/api/arbitre') return new Response(null, { headers: { 'x-middleware-next': '1' } })
  const code = /(?:^|; )acces=([^;]*)/.exec(request.headers.get('cookie') ?? '')?.[1] ?? ''
  const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(code)))].map((x) => x.toString(16).padStart(2, '0')).join('')
  if (hash === EMPREINTE) return new Response(null, { headers: { 'x-middleware-next': '1' } })
  return new Response(page, { status: 401, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex' } })
}
