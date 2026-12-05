// Builds the site into dist/: copies public/, turns every folder in photos/
// into an album (resized, EXIF/GPS stripped, thumbnails), writes dist/data.json.
//
// Album folder naming:  "2025-08-24 Our First Date"  -> dated album (timeline order)
//                       "Random Cute Ones"           -> undated, listed after dated ones
// Optional in each folder: note.txt (shown under the title), cover.jpg (album cover),
// captions.txt — one line per photo:  IMG_1234.jpg: caption text
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.join(ROOT, 'photos');
const PUB = path.join(ROOT, 'public');
const OUT = path.join(ROOT, 'dist');

const IMG = /\.(jpe?g|png|webp|avif|tiff?)$/i;
const GIF = /\.gif$/i;
const VID = /\.(mp4|webm|mov|m4v)$/i;
const AUDIO = /\.(mp3|m4a|aac|ogg|opus|wav)$/i;
const HEIC = /\.(heic|heif)$/i;
const MAX_FILE = 25 * 1024 * 1024; // Cloudflare Pages per-file limit

const natural = (a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
// Russian -> Latin so URLs stay plain ASCII ("Наше свидание" -> "nashe-svidanie").
const RU = { а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'e', ж: 'zh', з: 'z', и: 'i', й: 'y', к: 'k', л: 'l', м: 'm',
  н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'kh', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'shch', ъ: '',
  ы: 'y', ь: '', э: 'e', ю: 'yu', я: 'ya' };
const slugify = (s) =>
  [...s.toLowerCase().normalize('NFC')].map((c) => RU[c] ?? c).join('')
    .normalize('NFKD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

async function pool(items, n, fn) {
  const out = new Array(items.length);
  let i = 0;
  await Promise.all(Array.from({ length: n }, async () => {
    while (i < items.length) { const k = i++; out[k] = await fn(items[k], k); }
  }));
  return out;
}

await fs.rm(OUT, { recursive: true, force: true });
await fs.cp(PUB, OUT, { recursive: true });
const site = JSON.parse(await fs.readFile(path.join(ROOT, 'site.config.json'), 'utf8'));

let dirs = [];
try {
  dirs = (await fs.readdir(SRC, { withFileTypes: true }))
    .filter((d) => d.isDirectory() && !d.name.startsWith('.')).map((d) => d.name).sort(natural);
} catch { /* no photos yet */ }

const used = new Map();
const albums = [];
const warnings = [];

for (const dir of dirs) {
  const m = dir.match(/^(\d{4}-\d{2}-\d{2})[\s_-]*(.*)$/);
  const date = m ? m[1] : null;
  const title = ((m ? m[2] : dir).trim() || dir).normalize('NFC'); // macOS stores names decomposed
  let slug = slugify(title) || 'album';
  const n = (used.get(slug) || 0) + 1; used.set(slug, n);
  if (n > 1) slug += `-${n}`;

  const srcDir = path.join(SRC, dir);
  const outDir = path.join(OUT, 'photos', slug);
  await fs.mkdir(outDir, { recursive: true });

  const files = (await fs.readdir(srcDir)).filter((f) => !f.startsWith('.')).sort(natural);
  let note = '';
  try { note = (await fs.readFile(path.join(srcDir, 'note.txt'), 'utf8')).trim(); } catch {}

  // captions.txt: "filename: caption" per line; the extension may be left out, case is ignored.
  const captions = new Map();
  try {
    for (const line of (await fs.readFile(path.join(srcDir, 'captions.txt'), 'utf8')).split(/\r?\n/)) {
      const k = line.indexOf(':');
      if (k > 0 && line.slice(k + 1).trim()) captions.set(line.slice(0, k).trim().normalize('NFC').toLowerCase(), line.slice(k + 1).trim());
    }
  } catch {}
  const matched = new Set();
  const captionFor = (f) => {
    const n = f.normalize('NFC').toLowerCase();
    const key = captions.has(n) ? n : n.replace(/\.[^.]+$/, '');
    if (!captions.has(key)) return undefined;
    matched.add(key);
    return captions.get(key);
  };

  const cover = files.find((f) => /^cover\./i.test(f) && IMG.test(f));
  const media = files.filter((f) => {
    if (HEIC.test(f)) { warnings.push(`${dir}/${f}: HEIC is not supported by browsers, export it as JPG`); return false; }
    return IMG.test(f) || GIF.test(f) || VID.test(f);
  });
  if (cover) media.splice(media.indexOf(cover), 1), media.unshift(cover);

  const items = (await pool(media, 4, async (f, i) => {
    const caption = captionFor(f);
    const src = path.join(srcDir, f);
    const id = String(i + 1).padStart(3, '0');
    const url = `/photos/${slug}/`;
    try {
      if (IMG.test(f)) {
        const img = sharp(src, { failOn: 'none' }).rotate(); // auto-orient, metadata stripped
        const full = await img.clone().resize({ width: 2400, height: 2400, fit: 'inside', withoutEnlargement: true })
          .webp({ quality: 84 }).toFile(path.join(outDir, `${id}.webp`));
        await img.clone().resize({ width: 720, withoutEnlargement: true })
          .webp({ quality: 76 }).toFile(path.join(outDir, `${id}-t.webp`));
        return { type: 'image', src: `${url}${id}.webp`, thumb: `${url}${id}-t.webp`, w: full.width, h: full.height, caption };
      }
      const { size } = await fs.stat(src);
      if (size > MAX_FILE) { warnings.push(`${dir}/${f}: ${(size / 1048576).toFixed(1)} MB is over the 25 MB limit, skipped`); return null; }
      const ext = path.extname(f).toLowerCase();
      await fs.copyFile(src, path.join(outDir, id + ext));
      if (GIF.test(f)) return { type: 'image', src: `${url}${id}${ext}`, thumb: `${url}${id}${ext}`, caption };
      return { type: 'video', src: `${url}${id}${ext}`, caption };
    } catch (e) {
      warnings.push(`${dir}/${f}: could not be processed (${e.message})`);
      return null;
    }
  })).filter(Boolean);

  for (const k of captions.keys()) if (!matched.has(k)) warnings.push(`${dir}/captions.txt: no photo named "${k}"`);

  if (!items.length) { warnings.push(`${dir}: no photos, album hidden`); continue; }

  const coverItem = items.find((it) => it.type === 'image');
  albums.push({ slug, title, date, note, count: items.length, cover: coverItem ? coverItem.thumb : null, items });
  console.log(`✓ ${title} — ${items.length} item(s)`);
}

albums.sort((a, b) => (a.date && b.date ? a.date.localeCompare(b.date) : a.date ? -1 : b.date ? 1 : natural(a.title, b.title)));

// Music: every audio file in music/, played in filename order. "01 - Song.mp3" shows as "Song".
const music = [];
let tracks = [];
try { tracks = (await fs.readdir(path.join(ROOT, 'music'))).filter((f) => AUDIO.test(f) && !f.startsWith('.')).sort(natural); } catch {}
if (tracks.length) await fs.mkdir(path.join(OUT, 'music'), { recursive: true });
for (const [i, f] of tracks.entries()) {
  const src = path.join(ROOT, 'music', f);
  const { size } = await fs.stat(src);
  if (size > MAX_FILE) { warnings.push(`music/${f}: ${(size / 1048576).toFixed(1)} MB is over the 25 MB limit, skipped`); continue; }
  const out = `/music/${String(i + 1).padStart(2, '0')}${path.extname(f).toLowerCase()}`;
  await fs.copyFile(src, path.join(OUT, out));
  music.push({ src: out, title: path.parse(f).name.normalize('NFC').replace(/^\d+[\s._-]*/, '') || path.parse(f).name });
  console.log(`♪ ${music.at(-1).title}`);
}

await fs.writeFile(path.join(OUT, 'data.json'), JSON.stringify({ site, albums, music }));
const index = path.join(OUT, 'index.html');
await fs.writeFile(index, (await fs.readFile(index, 'utf8')).replace('{{TITLE}}', site.pageTitle || 'Us'));

for (const w of warnings) console.warn('⚠ ' + w);
console.log(`Built ${albums.length} album(s) into dist/`);
