// Site privé : sans le code d'accès, rien n'est servi. Seule l'empreinte du code est ici, elle ne permet pas de le retrouver.
// Pour rouvrir le site à tous, supprimer ce fichier.
const EMPREINTE = '951920a799f89a228ad6e59a15d9cddb3ab99b2d308ab28e365a5663c1d8ef44'

const page = `<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Accès privé</title>
<style>:root{color-scheme:light dark}body{margin:0;min-height:100dvh;display:grid;place-items:center;font:18px system-ui;background:light-dark(#f3f8f8,#071f22);color:light-dark(#08292c,#e4f1f1)}form{display:grid;gap:14px;width:min(320px,86vw)}h1{margin:0;font-size:28px}input,button{font:inherit;padding:14px;border-radius:6px;border:1px solid #6f9a9c;min-width:0}button{border:0;background:light-dark(#0b5f63,#22c1b7);color:light-dark(#fff,#06201f);font-weight:700}p{margin:0}</style>
<form><h1>Site privé</h1><label for="c">Code d’accès</label><input id="c" type="password" autocomplete="current-password" autocapitalize="none" required autofocus><button>Entrer</button><p role="alert"></p></form>
<script>const f=document.forms[0],m=document.querySelector('p');if(document.cookie.includes('acces='))m.textContent='Ce code n’est pas le bon.';f.onsubmit=e=>{e.preventDefault();document.cookie='acces='+encodeURIComponent(f.c.value.trim().toLowerCase())+';path=/;max-age=31536000;secure;samesite=lax';location.reload()}</script></html>`

export default async function middleware(request: Request) {
  const code = /(?:^|; )acces=([^;]*)/.exec(request.headers.get('cookie') ?? '')?.[1] ?? ''
  const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(code)))].map((x) => x.toString(16).padStart(2, '0')).join('')
  if (hash === EMPREINTE) return new Response(null, { headers: { 'x-middleware-next': '1' } })
  return new Response(page, { status: 401, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex' } })
}
