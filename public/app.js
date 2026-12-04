const app = document.getElementById('app');
const esc = (s = '') => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtDate = (iso) => new Date(iso + 'T00:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

let data = { site: {}, albums: [] };

/* ---------- floating hearts ---------- */
(function hearts() {
  const box = document.querySelector('.hearts');
  for (let i = 0; i < 14; i++) {
    const h = document.createElement('span');
    h.textContent = '♥';
    h.style.left = Math.random() * 100 + 'vw';
    h.style.fontSize = 10 + Math.random() * 18 + 'px';
    h.style.animationDuration = 14 + Math.random() * 16 + 's';
    h.style.animationDelay = -Math.random() * 30 + 's';
    box.appendChild(h);
  }
})();

/* ---------- time together ---------- */
function together(startIso) {
  const start = new Date(startIso + 'T00:00:00');
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const totalDays = Math.round((today - start) / 86400000);
  let y = today.getFullYear() - start.getFullYear();
  let m = today.getMonth() - start.getMonth();
  let d = today.getDate() - start.getDate();
  if (d < 0) { m--; d += new Date(today.getFullYear(), today.getMonth(), 0).getDate(); }
  if (m < 0) { y--; m += 12; }
  return { y, m, d, totalDays };
}

/* ---------- views ---------- */
function home() {
  const { site, albums } = data;
  const t = site.together ? together(site.together) : null;
  const unit = (n, one) => `<div><b>${n}</b><small>${one}${n === 1 ? '' : 's'}</small></div>`;

  app.innerHTML = `
    <header class="hero fade-in">
      ${site.together ? `<p class="eyebrow">since ${fmtDate(site.together)}</p>` : ''}
      <h1>${esc(site.headline || 'Us')}</h1>
      ${site.subtitle ? `<p class="sub">${esc(site.subtitle)}</p>` : ''}
      ${t ? `
        <div class="counter">${t.y ? unit(t.y, 'year') : ''}${unit(t.m, 'month')}${unit(t.d, 'day')}</div>
        <p class="counter-total">${t.totalDays.toLocaleString('en-GB')} days of us, and counting</p>` : ''}
    </header>

    ${site.loveNote ? `<section class="note fade-in"><p>${esc(site.loveNote)}</p></section>` : ''}

    <section class="albums" id="albums">
      <h2 class="section-title">Our moments</h2>
      ${albums.length ? `<div class="grid">${albums.map(card).join('')}</div>`
        : `<p class="empty">Our photos are on their way… ♡</p>`}
    </section>
    ${footer()}`;
}

function card(a) {
  return `
    <a class="album-card fade-in" href="#/${encodeURIComponent(a.slug)}">
      <div class="cover">${a.cover ? `<img src="${a.cover}" alt="" loading="lazy" decoding="async">` : '<span class="placeholder">♡</span>'}</div>
      <div class="meta">
        <h3>${esc(a.title)}</h3>
        ${a.date ? `<div class="date">${fmtDate(a.date)}</div>` : ''}
        <span class="count">${a.count} ${a.count === 1 ? 'memory' : 'memories'}</span>
      </div>
    </a>`;
}

function album(a) {
  app.innerHTML = `
    <header class="album-head fade-in">
      <a class="back" href="#/">← all our moments</a>
      <h1>${esc(a.title)}</h1>
      ${a.date ? `<p class="date">${fmtDate(a.date)}</p>` : ''}
      ${a.note ? `<p class="album-note">${esc(a.note)}</p>` : ''}
    </header>
    <section class="masonry">
      ${a.items.map((it, i) => `
        <button data-i="${i}" aria-label="Open ${it.type} ${i + 1}">
          ${it.type === 'video'
            ? `<video src="${it.src}#t=0.1" preload="metadata" muted playsinline></video><span class="play">▶</span>`
            : `<img src="${it.thumb}" alt="" loading="lazy" decoding="async" ${it.w ? `width="${it.w}" height="${it.h}"` : ''} onload="this.classList.add('loaded')">`}
        </button>`).join('')}
      ${a.items.length ? '' : '<p class="empty">No photos here yet ♡</p>'}
    </section>
    ${footer()}`;
  app.querySelectorAll('.masonry button').forEach((b) => b.addEventListener('click', () => lightbox.open(a.items, +b.dataset.i)));
  app.querySelectorAll('.masonry img').forEach((img) => img.complete && img.classList.add('loaded'));
}

const footer = () => `<footer><span class="heart">♥</span> ${esc(data.site.footer || '')} <span class="heart">♥</span><br><a href="/__logout">log out</a></footer>`;

/* ---------- lightbox ---------- */
const lightbox = (() => {
  const el = document.getElementById('lightbox');
  const stage = el.querySelector('.lb-stage');
  const count = el.querySelector('.lb-count');
  let items = [], i = 0, lastFocus = null;

  function show() {
    const it = items[i];
    stage.innerHTML = it.type === 'video'
      ? `<video src="${it.src}" controls autoplay playsinline></video>`
      : `<img src="${it.src}" alt="">`;
    count.textContent = `${i + 1} / ${items.length}`;
    [items[i + 1], items[i - 1]].forEach((n) => { if (n && n.type === 'image') new Image().src = n.src; });
  }
  const go = (d) => { if (items.length) { i = (i + d + items.length) % items.length; show(); } };
  function open(list, idx) {
    items = list; i = idx; lastFocus = document.activeElement;
    el.hidden = false; document.body.style.overflow = 'hidden'; show();
    el.querySelector('.lb-close').focus();
  }
  function close() {
    el.hidden = true; stage.innerHTML = ''; document.body.style.overflow = '';
    lastFocus && lastFocus.focus();
  }

  el.querySelector('.lb-prev').onclick = () => go(-1);
  el.querySelector('.lb-next').onclick = () => go(1);
  el.querySelector('.lb-close').onclick = close;
  el.addEventListener('click', (e) => { if (e.target === el || e.target === stage) close(); });
  document.addEventListener('keydown', (e) => {
    if (el.hidden) return;
    if (e.key === 'Escape') close();
    if (e.key === 'ArrowLeft') go(-1);
    if (e.key === 'ArrowRight') go(1);
  });
  let x0 = null;
  el.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; }, { passive: true });
  el.addEventListener('touchend', (e) => {
    if (x0 === null) return;
    const dx = e.changedTouches[0].clientX - x0; x0 = null;
    if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1);
  });
  return { open, close, get isOpen() { return !el.hidden; } };
})();

/* ---------- router ---------- */
let homeScroll = 0;
function route() {
  if (lightbox.isOpen) lightbox.close();
  const slug = decodeURIComponent(location.hash.replace(/^#\/?/, ''));
  const a = slug && data.albums.find((x) => x.slug === slug);
  if (a) {
    homeScroll = window.scrollY > 0 && !document.querySelector('.album-head') ? window.scrollY : homeScroll;
    album(a);
    window.scrollTo(0, 0);
    document.title = `${a.title} · ${data.site.pageTitle || ''}`;
  } else {
    home();
    window.scrollTo(0, homeScroll);
    document.title = data.site.pageTitle || 'Us';
  }
}

fetch('/data.json', { cache: 'no-cache' })
  .then((r) => r.json())
  .then((d) => { data = d; route(); window.addEventListener('hashchange', route); })
  .catch(() => { app.innerHTML = '<p class="empty" style="padding-top:30vh">Something went wrong loading our photos. Try refreshing ♡</p>'; });
