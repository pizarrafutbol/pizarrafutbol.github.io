// Genera la versión publicada de Pizarra: dist/index.html + dist/datos.json con los próximos partidos ya analizados.
// Uso: node publicar.js   (opcional: DIAS=4 MINUTOS=45)
// Pide los datos con el mismo cuidado que el servidor: de uno en uno, con pausas y reutilizando la caché.
const fs = require('fs'), path = require('path');
const D = require('./datos.js');
// SALIDA: carpeta donde se escribe la web (por defecto dist). PAGINA: página a copiar (por defecto public/index.html).
const OUT = process.env.SALIDA ? path.resolve(process.env.SALIDA) : path.join(__dirname, 'dist');
const PAGE = process.env.PAGINA ? path.resolve(process.env.PAGINA) : path.join(__dirname, 'public', 'index.html');
const DIAS = Math.min(7, Math.max(1, +process.env.DIAS || 4));
const LIMITE = Date.now() + (+process.env.MINUTOS || 45) * 60e3;
const TOP = new Set(D.leagues.filter(l => l.daily).map(l => l.id));
const KEEP = new Set(['Total Shots', 'Shots on Goal', 'Corner Kicks', 'Fouls', 'Offsides', 'Goalkeeper Saves', 'Ball Possession', 'Total passes', 'Yellow Cards', 'Red Cards', 'expected_goals']);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const dayPlus = k => { const d = new Date(); d.setDate(d.getDate() + k); return d.toLocaleDateString('en-CA', { timeZone: D.TZ }); };
const log = (...a) => console.log(new Date().toLocaleTimeString('es-ES'), ...a);

// Si ESPN pone una pausa, se espera a que termine (como mucho dos veces) en lugar de insistir.
let waits = 0;
async function careful(fn) {
  for (;;) {
    try { return await fn(); } catch (e) {
      const until = D.pausedUntil();
      if (until > Date.now() && waits < 2 && until + 5e3 < LIMITE) { waits++; log(`ESPN pide calma: espero hasta las ${new Date(until).toLocaleTimeString('es-ES')}`); await sleep(until - Date.now() + 5e3); continue; }
      throw e;
    }
  }
}
const slim = f => ({
  fixture: { id: f.fixture.id, date: f.fixture.date, timestamp: f.fixture.timestamp, status: f.fixture.status },
  league: { id: f.league.id, name: f.league.name },
  teams: { home: { id: f.teams.home.id, name: f.teams.home.name, logo: f.teams.home.logo || null }, away: { id: f.teams.away.id, name: f.teams.away.name, logo: f.teams.away.logo || null } },
  goals: f.goals, score: { halftime: f.score?.halftime || null },
  statistics: (f.statistics || []).map(s => ({ team: { id: s.team.id }, statistics: s.statistics.filter(x => KEEP.has(x.type)) })),
});
const noLogo = o => o; // en GitHub Pages los escudos sí se pueden mostrar

(async () => {
  const out = { generated: new Date().toISOString(), tz: D.TZ, source: D.PROVIDER, days: {}, matches: {}, games: {}, standings: {} };
  for (let k = 0; k < DIAS; k++) {
    const d = dayPlus(k);
    try { out.days[d] = noLogo(await careful(() => D.day(d, D.TZ))); log(`${d}: ${out.days[d].length} partidos`); }
    catch (e) { log(`${d}: no se pudo cargar (${e.message})`); }
  }
  const todo = Object.values(out.days).flat().filter(f => TOP.has(f.league.id) && f.fixture.status.short === 'NS').sort((a, b) => a.fixture.timestamp - b.fixture.timestamp);
  log(`Analizando ${todo.length} próximos partidos de las ligas principales…`);
  let n = 0;
  for (const f of todo) {
    if (Date.now() > LIMITE) { log('Se acabó el tiempo previsto; se publica lo que hay.'); break; }
    try {
      const m = await careful(() => D.match(f.fixture.id, D.TZ, f.league.id));
      const ids = side => m.last[side].map(g => { out.games[g.fixture.id] = out.games[g.fixture.id] || slim(g); return g.fixture.id; });
      out.matches[f.fixture.id] = noLogo({ fx: m.fx, pr: m.pr, inj: m.inj, last: { home: ids('home'), away: ids('away') } });
      n++; if (n % 10 === 0) log(`${n}/${todo.length} partidos analizados`);
    } catch (e) { log(`Sin análisis para ${f.teams.home.name} - ${f.teams.away.name}: ${e.message}`); if (D.pausedUntil() > Date.now()) break; }
  }
  for (const id of new Set(todo.map(f => f.league.id))) {
    try { const st = await careful(() => D.standings(id)); if (st) out.standings[id] = noLogo(st); } catch {}
  }
  fs.mkdirSync(OUT, { recursive: true });
  if (PAGE !== path.join(OUT, 'index.html')) fs.copyFileSync(PAGE, path.join(OUT, 'index.html'));
  const json = JSON.stringify(out);
  fs.writeFileSync(path.join(OUT, 'datos.json'), json);
  log(`Listo: ${n} partidos con análisis, ${Object.keys(out.games).length} partidos de referencia, ${(json.length / 1024).toFixed(0)} KB. Peticiones a ESPN: ${D.status().requests}.`);
  // Si dist es un repositorio de git (GitHub Pages), sube la nueva versión.
  if (fs.existsSync(path.join(OUT, '.git')) && process.env.SUBIR !== '0') {
    const { execFileSync } = require('child_process'), git = (...a) => execFileSync('git', a, { cwd: OUT, stdio: 'pipe' }).toString();
    try {
      git('add', '-A');
      if (git('status', '--porcelain').trim()) { git('commit', '-m', `Actualización ${new Date().toLocaleDateString('es-ES')}`); git('push', 'origin', 'main'); log('Subido a GitHub Pages.'); }
      else log('Sin cambios que subir.');
    } catch (e) { log('No se pudo subir a GitHub:', String(e.stderr || e.message).trim()); process.exit(2); }
  }
  process.exit(0);
})().catch(e => { console.error('Error:', e); process.exit(1); });
