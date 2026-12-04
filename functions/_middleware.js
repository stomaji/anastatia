// Password gate for the whole site (pages, data and photos).
// Set SITE_PASSWORD in Cloudflare Pages > Settings > Environment variables.
// Changing the password logs everyone out.

const COOKIE = 'us_auth';

async function tokenFor(password) {
  const data = new TextEncoder().encode('us-site|' + password);
  const hash = await crypto.subtle.digest('SHA-256', data);
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function loginPage(error) {
  const html = `<!doctype html><html lang="ru"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow">
<title>Только для нас</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,600;1,400&family=Great+Vibes&display=swap" rel="stylesheet">
<style>
*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;font-family:'Cormorant Garamond',Georgia,serif;color:#5b3a40;
background:radial-gradient(circle at 20% 20%,#fde8ea 0,transparent 50%),radial-gradient(circle at 80% 80%,#f9dfe3 0,transparent 50%),#fdf6f3}
.card{background:rgba(255,255,255,.75);backdrop-filter:blur(8px);padding:3rem 2.5rem;border-radius:28px;box-shadow:0 20px 60px rgba(201,123,132,.18);text-align:center;width:min(92vw,380px)}
.heart{font-size:2.4rem;animation:beat 1.6s ease-in-out infinite}@keyframes beat{0%,100%{transform:scale(1)}15%{transform:scale(1.18)}30%{transform:scale(1)}45%{transform:scale(1.12)}}
h1{font-family:'Great Vibes',cursive;font-weight:400;font-size:3rem;margin:.3rem 0 .2rem;color:#a85563}
p{margin:0 0 1.6rem;font-style:italic;font-size:1.15rem}
input{width:100%;padding:.9rem 1.1rem;border:1px solid #efc9cf;border-radius:999px;font:inherit;font-size:1.1rem;text-align:center;background:#fff;color:inherit;outline:none}
input:focus{border-color:#c97b84;box-shadow:0 0 0 4px rgba(201,123,132,.15)}
button{margin-top:1rem;width:100%;padding:.85rem;border:0;border-radius:999px;background:linear-gradient(135deg,#d98c97,#b9636f);color:#fff;font:inherit;font-size:1.15rem;font-weight:600;cursor:pointer}
.err{color:#b9636f;margin:1rem 0 0;font-size:1rem}
</style></head><body><form class="card" method="POST" action="/__login">
<div class="heart">💗</div><h1>Только для нас</h1><p>Прошепчи секретное слово…</p>
<input type="password" name="password" autocomplete="current-password" autofocus required aria-label="Пароль">
<button type="submit">Открыть</button>${error ? '<p class="err">Не совсем, попробуй ещё раз ♡</p>' : ''}
</form></body></html>`;
  return new Response(html, {
    status: 401,
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' },
  });
}

export async function onRequest({ request, env, next }) {
  const password = env.SITE_PASSWORD;
  if (!password) return new Response('SITE_PASSWORD не задан.', { status: 500 });

  const url = new URL(request.url);
  const token = await tokenFor(password);

  if (url.pathname === '/__logout') {
    return new Response(null, { status: 302, headers: { Location: '/', 'Set-Cookie': `${COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax` } });
  }

  if (url.pathname === '/__login' && request.method === 'POST') {
    const form = await request.formData();
    if (form.get('password') === password) {
      return new Response(null, {
        status: 302,
        headers: { Location: '/', 'Set-Cookie': `${COOKIE}=${token}; Path=/; Max-Age=31536000; HttpOnly; Secure; SameSite=Lax` },
      });
    }
    await new Promise((r) => setTimeout(r, 800)); // slow down guessing
    return loginPage(true);
  }

  const cookies = (request.headers.get('Cookie') || '').split(/;\s*/);
  if (cookies.includes(`${COOKIE}=${token}`)) {
    const res = await next();
    const out = new Response(res.body, res);
    out.headers.set('X-Robots-Tag', 'noindex, nofollow');
    return out;
  }
  return loginPage(false);
}
