const app = document.getElementById('app');
const esc = (s = '') => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const MONTHS = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
const fmtDate = (iso) => { const [y, m, d] = iso.split('-').map(Number); return `${d} ${MONTHS[m - 1]} ${y}`; };
// Russian plural: plural(5, ['день', 'дня', 'дней'])
const plural = (n, [one, few, many]) => { const a = n % 10, b = n % 100; return a === 1 && b !== 11 ? one : a >= 2 && a <= 4 && (b < 12 || b > 14) ? few : many; };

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
  reelObserver?.disconnect();
  document.body.classList.remove('reel-open');
  const { site, albums } = data;
  const t = site.together ? together(site.together) : null;
  const unit = (n, forms) => `<div><b>${n}</b><small>${plural(n, forms)}</small></div>`;

  app.innerHTML = `
    <header class="hero fade-in">
      ${site.together ? `<p class="eyebrow">вместе с ${fmtDate(site.together)}</p>` : ''}
      <h1>${esc(site.headline || 'Мы')}</h1>
      ${site.subtitle ? `<p class="sub">${esc(site.subtitle)}</p>` : ''}
      ${t ? `
        <div class="counter">${t.y ? unit(t.y, ['год', 'года', 'лет']) : ''}${unit(t.m, ['месяц', 'месяца', 'месяцев'])}${unit(t.d, ['день', 'дня', 'дней'])}</div>
        <p class="counter-total">${t.totalDays.toLocaleString('ru-RU')} ${plural(t.totalDays, ['день', 'дня', 'дней'])} вместе, и это только начало</p>` : ''}
    </header>

    ${site.loveNote ? `<section class="note fade-in"><p>${esc(site.loveNote)}</p></section>` : ''}

    <section class="albums" id="albums">
      <h2 class="section-title">Наши моменты</h2>
      ${albums.length ? `<div class="grid">${albums.map(card).join('')}</div>`
        : `<p class="empty">Наши фотографии скоро появятся… ♡</p>`}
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
        <span class="count">${a.count} ${plural(a.count, ['воспоминание', 'воспоминания', 'воспоминаний'])}</span>
      </div>
    </a>`;
}

/* ---------- album: full-screen reel, one photo per swipe ---------- */
let reelObserver = null;
function album(a) {
  document.body.classList.add('reel-open');
  app.innerHTML = `
    <section class="reel" tabindex="-1" aria-label="${esc(a.title)}">
      <a class="reel-back" href="#/" aria-label="Все наши моменты">←</a>
      <div class="reel-count" aria-hidden="true"></div>
      <article class="slide slide-intro">
        <div class="intro-inner">
          <h1>${esc(a.title)}</h1>
          ${a.date ? `<p class="date">${fmtDate(a.date)}</p>` : ''}
          ${a.note ? `<p class="album-note">${esc(a.note)}</p>` : ''}
          ${a.items.length ? '<p class="hint">листай вниз<span>↓</span></p>' : '<p class="album-note">Здесь пока нет фотографий ♡</p>'}
        </div>
      </article>
      ${a.items.map((it, i) => `
        <article class="slide slide-media" data-i="${i}">
          ${it.type === 'video'
            ? `<video data-src="${it.src}" playsinline loop controls preload="none"></video>`
            : `<div class="bg" data-bg="${it.thumb}"></div><img data-src="${it.src}" alt="${esc(it.caption || '')}" decoding="async">`}
          ${it.caption ? `<p class="cap">${esc(it.caption)}</p>` : ''}
        </article>`).join('')}
      ${a.items.length ? `
      <article class="slide slide-outro">
        <div class="intro-inner">
          <p class="big-heart">♡</p>
          <p class="album-note">Конец альбома</p>
          <a class="back" href="#/">← все наши моменты</a>
        </div>
      </article>` : ''}
    </section>`;

  const reel = app.querySelector('.reel');
  const count = reel.querySelector('.reel-count');
  const slides = [...reel.querySelectorAll('.slide')];
  const media = slides.filter((s) => s.dataset.i !== undefined);

  const load = (s) => {
    if (!s || s.dataset.loaded) return;
    s.dataset.loaded = '1';
    const bg = s.querySelector('.bg');
    if (bg) bg.style.backgroundImage = `url("${bg.dataset.bg}")`;
    const m = s.querySelector('img, video');
    m.src = m.dataset.src;
    if (m.tagName === 'IMG' && !m.complete) {
      m.addEventListener('load', () => s.classList.add('ready'), { once: true });
      m.addEventListener('error', () => s.classList.add('ready'), { once: true });
    } else s.classList.add('ready');
  };

  reelObserver?.disconnect();
  reelObserver = new IntersectionObserver((entries) => {
    for (const e of entries) {
      const s = e.target;
      const v = s.querySelector('video');
      if (e.isIntersecting) {
        s.classList.add('active');
        if (s.dataset.i !== undefined) {
          const i = +s.dataset.i;
          load(s); load(media[i + 1]);
          count.textContent = `${i + 1} / ${media.length}`;
          if (v) v.play().catch(() => {});
        } else {
          count.textContent = '';
          if (s.classList.contains('slide-intro')) load(media[0]);
        }
      } else {
        s.classList.remove('active');
        if (v && !v.paused) v.pause();
      }
    }
  }, { root: reel, threshold: 0.6 });
  slides.forEach((s) => reelObserver.observe(s));

  reel.addEventListener('keydown', (e) => {
    const step = { ArrowDown: 1, ArrowRight: 1, PageDown: 1, ' ': 1, ArrowUp: -1, ArrowLeft: -1, PageUp: -1 }[e.key];
    if (step) { e.preventDefault(); reel.scrollBy({ top: step * reel.clientHeight, behavior: 'smooth' }); }
    if (e.key === 'Escape') location.hash = '#/';
  });
  reel.focus({ preventScroll: true });
}

const footer = () => `<footer><span class="heart">♥</span> ${esc(data.site.footer || '')} <span class="heart">♥</span><br><a href="/__logout">выйти</a></footer>`;

/* ---------- lightbox ---------- */
const lightbox = (() => {
  const el = document.getElementById('lightbox');
  const stage = el.querySelector('.lb-stage');
  const count = el.querySelector('.lb-count');
  const caption = el.querySelector('.lb-caption');
  let items = [], i = 0, lastFocus = null;

  function show() {
    const it = items[i];
    stage.innerHTML = it.type === 'video'
      ? `<video src="${it.src}" controls autoplay playsinline></video>`
      : `<img src="${it.src}" alt="${esc(it.caption || '')}">`;
    caption.textContent = it.caption || '';
    el.classList.toggle('has-caption', !!it.caption);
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

/* ---------- music player ---------- */
function initPlayer(tracks = []) {
  if (!tracks.length) return;
  const el = document.getElementById('player');
  const toggle = el.querySelector('.pl-toggle');
  const icon = el.querySelector('.pl-icon');
  const next = el.querySelector('.pl-next');
  const title = el.querySelector('.pl-title');
  const audio = new Audio();
  audio.preload = 'none';
  let i = 0, userPaused = false, pausedForVideo = false;

  const load = (k) => { i = (k + tracks.length) % tracks.length; audio.src = tracks[i].src; title.textContent = tracks[i].title; };
  const play = () => audio.play().catch(() => {});
  const sync = () => {
    el.classList.toggle('playing', !audio.paused);
    icon.textContent = audio.paused ? '▶\uFE0E' : '❚❚';
    toggle.setAttribute('aria-label', audio.paused ? 'Включить музыку' : 'Пауза');
  };

  load(0);
  el.hidden = false;
  next.hidden = tracks.length < 2;
  audio.addEventListener('play', sync);
  audio.addEventListener('pause', sync);
  audio.addEventListener('ended', () => { load(i + 1); play(); });
  toggle.addEventListener('click', () => { if (audio.paused) { userPaused = false; play(); } else { userPaused = true; audio.pause(); } });
  next.addEventListener('click', () => { userPaused = false; load(i + 1); play(); });

  // Browsers block sound until the visitor interacts: start on the first tap/click/key anywhere.
  const kick = (e) => {
    if (el.contains(e.target)) return;
    ['pointerdown', 'keydown'].forEach((t) => document.removeEventListener(t, kick, true));
    if (audio.paused && !userPaused) play();
  };
  ['pointerdown', 'keydown'].forEach((t) => document.addEventListener(t, kick, true));
  play(); // works right away if the browser allows it

  // Pause the music while one of our videos plays, then carry on.
  document.addEventListener('play', (e) => {
    if (e.target.tagName === 'VIDEO' && !audio.paused) { pausedForVideo = true; audio.pause(); }
  }, true);
  const resume = (e) => { if (e.target.tagName === 'VIDEO' && pausedForVideo) { pausedForVideo = false; play(); } };
  document.addEventListener('pause', resume, true);
  document.addEventListener('ended', resume, true);
  document.addEventListener('emptied', resume, true);
}

/* ---------- router ---------- */
let homeScroll = 0;
function route() {
  if (lightbox.isOpen) lightbox.close();
  const slug = decodeURIComponent(location.hash.replace(/^#\/?/, ''));
  const a = slug && data.albums.find((x) => x.slug === slug);
  if (a) {
    homeScroll = window.scrollY > 0 && !document.querySelector('.reel') ? window.scrollY : homeScroll;
    album(a);
    window.scrollTo(0, 0);
    document.title = `${a.title} · ${data.site.pageTitle || ''}`;
  } else {
    home();
    window.scrollTo(0, homeScroll);
    document.title = data.site.pageTitle || 'Мы';
  }
}

fetch('/data.json', { cache: 'no-cache' })
  .then((r) => r.json())
  .then((d) => { data = d; route(); window.addEventListener('hashchange', route); initPlayer(d.music); })
  .catch(() => { app.innerHTML = '<p class="empty" style="padding-top:30vh">Не удалось загрузить фотографии. Попробуй обновить страницу ♡</p>'; });
