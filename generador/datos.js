// Pizarra: capa de datos compartida por el servidor (server.js) y el generador de la versión publicada (publicar.js).
// Fuente por defecto: datos públicos de ESPN (gratis, sin clave).
// Opcional: con API_FOOTBALL_KEY en .env usa API-Football; con DEMO=1 usa datos inventados.
const fs = require('fs'), path = require('path');
const ROOT = __dirname;

try {
  for (const l of fs.readFileSync(path.join(ROOT, '.env'), 'utf8').split(/\r?\n/)) {
    const m = l.match(/^\s*([A-Z_]+)\s*=\s*(.*?)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
} catch {}

const KEY = process.env.API_FOOTBALL_KEY || '';
const PROVIDER = KEY ? 'api-football' : process.env.DEMO === '1' ? 'demo' : 'espn';
const LIVE = Math.max(30, +process.env.LIVE_REFRESH_SECONDS || (PROVIDER === 'api-football' ? 300 : 120));
const TZ = process.env.TIMEZONE || Intl.DateTimeFormat().resolvedOptions().timeZone;
const FIN = ['FT', 'AET', 'PEN'], LIVEST = ['1H', 'HT', '2H', 'ET', 'BT', 'P', 'SUSP', 'INT', 'LIVE'];

const CDIR = path.join(ROOT, 'cache');
fs.mkdirSync(CDIR, { recursive: true });
const mem = new Map();
let quota = { remaining: null, limit: null };
const fname = k => path.join(CDIR, k.replace(/^https?:\/\//, '').replace(/[^a-z0-9]+/gi, '_').slice(0, 180) + '.json');

// Caché en memoria y en disco: si la fuente falla, se usa la última copia buena.
async function cached(k, ttl, fetcher) {
  const now = Date.now();
  let c = mem.get(k);
  if (!c) { try { c = JSON.parse(fs.readFileSync(fname(k), 'utf8')); mem.set(k, c); } catch {} }
  const low = quota.remaining != null && quota.remaining < 15;
  if (c && now - c.t < ttl * 1000 * (low ? 6 : 1)) return c.d;
  try {
    const d = await fetcher();
    c = { t: now, d }; mem.set(k, c);
    fs.writeFile(fname(k), JSON.stringify(c), () => {});
    return d;
  } catch (err) { if (c) return c.d; throw err; }
}

// ESPN con cuidado: una petición cada vez, con pausa entre ellas, y si limita el acceso se espera 10 minutos sin insistir.
const sleep = ms => new Promise(r => setTimeout(r, ms));
let espnChain = Promise.resolve(), espnPausedUntil = 0, espnCount = 0;
const pauseMsg = () => `ESPN ha limitado las peticiones; se volverá a intentar a las ${new Date(espnPausedUntil).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}. Mientras, se muestran los datos guardados.`;
const espnFetch = url => {
  const run = espnChain.then(async () => {
    if (Date.now() < espnPausedUntil) throw new Error(pauseMsg());
    try {
      espnCount++;
      const r = await fetch(url, { headers: { Accept: 'application/json' } });
      if (r.status === 403 || r.status === 429) { espnPausedUntil = Date.now() + 10 * 60e3; console.log('ESPN ha limitado las peticiones: pausa de 10 minutos'); throw new Error(pauseMsg()); }
      if (!r.ok) throw new Error(`ESPN respondió ${r.status}`);
      return await r.json();
    } finally { await sleep(700); }
  });
  espnChain = run.catch(() => {});
  return run;
};
const espnGet = (url, ttl) => cached(url, ttl, () => espnFetch(url));
const afGet = (p, ttl) => cached('af' + p, ttl, async () => {
  const r = await fetch('https://v3.football.api-sports.io' + p, { headers: { 'x-apisports-key': KEY } });
  const rem = r.headers.get('x-ratelimit-requests-remaining'), lim = r.headers.get('x-ratelimit-requests-limit');
  if (rem != null) quota = { remaining: +rem, limit: +lim };
  const d = await r.json();
  const e = d.errors && (Array.isArray(d.errors) ? d.errors : Object.values(d.errors));
  if (e && e.length) throw new Error(e.join(' '));
  return d;
});
const mock = PROVIDER === 'demo' ? require('./mock.js') : null;
const api = PROVIDER === 'demo' ? async p => mock(p) : afGet;
const espn = require('./espn.js')(espnGet, LIVE);

const todayIn = tz => new Date().toLocaleDateString('en-CA', { timeZone: tz });
const isLive = f => LIVEST.includes(f?.fixture?.status?.short);
const isFin = f => FIN.includes(f?.fixture?.status?.short);
const dayTtl = (date, tz) => { const t = todayIn(tz); return date < t ? 6 * 3600 : date > t ? 4 * 3600 : 600; };

async function day(date, tz) {
  if (PROVIDER === 'espn') return espn.day(date, tz, dayTtl(date, tz));
  const p = `/fixtures?date=${date}&timezone=${encodeURIComponent(tz)}`;
  let d = await api(p, dayTtl(date, tz));
  if (date === todayIn(tz) && (d.response || []).some(isLive)) d = await api(p, LIVE);
  return d.response || [];
}

async function match(id, tz, lg) {
  if (PROVIDER === 'espn') return espn.match(id, lg);
  const p = `/fixtures?id=${id}&timezone=${encodeURIComponent(tz)}`;
  let d = await api(p, 30 * 86400), fx = d.response?.[0];
  if (fx && !isFin(fx)) { d = await api(p, isLive(fx) ? LIVE : 1800); fx = d.response?.[0]; }
  if (!fx) throw new Error('Partido no encontrado');
  const done = isFin(fx), safe = q => q.catch(() => null), z = encodeURIComponent(tz);
  const [pr, inj, lh, la] = await Promise.all([
    safe(api(`/predictions?fixture=${id}`, done ? 30 * 86400 : 21600)),
    safe(api(`/injuries?fixture=${id}`, done ? 30 * 86400 : 21600)),
    safe(api(`/fixtures?team=${fx.teams.home.id}&last=10&timezone=${z}`, 43200)),
    safe(api(`/fixtures?team=${fx.teams.away.id}&last=10&timezone=${z}`, 43200)),
  ]);
  const pick = r => (r?.response || []).filter(f => isFin(f) && f.fixture.id != id);
  const ids = [...new Set([...pick(lh), ...pick(la)].map(f => f.fixture.id))].sort((a, b) => b - a).slice(0, 20).sort((a, b) => a - b);
  const full = ids.length ? (await safe(api(`/fixtures?ids=${ids.join('-')}&timezone=${z}`, 30 * 86400)))?.response || [] : [];
  const byId = new Map(full.map(f => [f.fixture.id, f]));
  const lastOf = r => pick(r).map(f => byId.get(f.fixture.id) || f).sort((a, b) => b.fixture.timestamp - a.fixture.timestamp);
  return { fx, pr: pr?.response?.[0] || null, inj: inj?.response || [], last: { home: lastOf(lh), away: lastOf(la) } };
}

async function standings(league, season) {
  if (PROVIDER === 'espn') return espn.standings(league);
  const d = await api(`/standings?league=${league}&season=${season}`, 10800);
  return d.response?.[0]?.league || null;
}

const status = () => ({ provider: PROVIDER, demo: PROVIDER === 'demo', quota, live: LIVE, paused: Date.now() < espnPausedUntil ? pauseMsg() : null, requests: espnCount });
const pausedUntil = () => espnPausedUntil;
module.exports = { PROVIDER, LIVE, TZ, todayIn, day, match, standings, status, pausedUntil, leagues: espn.leagues };
