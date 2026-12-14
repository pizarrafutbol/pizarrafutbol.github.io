// Datos de demostración con la misma forma que las respuestas de API-Football.
// Solo se usan cuando no hay clave en .env. Todo es inventado.
const hash = s => { let h = 1779033703; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 3432918353), h = h << 13 | h >>> 19; return h >>> 0; };
const rng = seed => { let a = hash(seed); return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
const pois = (l, r) => { const L = Math.exp(-l); let k = 0, p = 1; do { k++; p *= r(); } while (p > L); return k - 1; };
const LG = [
  { id: 140, name: 'La Liga', country: 'Spain', t: 'Real Madrid,Barcelona,Atlético de Madrid,Villarreal,Athletic Club,Real Betis,Real Sociedad,Girona,Sevilla,Celta,Valencia,Osasuna,Rayo Vallecano,Mallorca,Espanyol,Getafe,Alavés,Levante,Elche,Real Oviedo' },
  { id: 39, name: 'Premier League', country: 'England', t: 'Arsenal,Liverpool,Manchester City,Chelsea,Newcastle,Aston Villa,Tottenham,Manchester United,Brighton,Nottingham Forest,Brentford,Crystal Palace,Bournemouth,Fulham,Everton,West Ham,Wolves,Leeds,Sunderland,Burnley' },
  { id: 135, name: 'Serie A', country: 'Italy', t: 'Inter,Napoli,Juventus,Milan,Atalanta,Roma,Como,Lazio,Bologna,Fiorentina,Torino,Udinese,Genoa,Sassuolo,Cagliari,Parma,Lecce,Cremonese,Verona,Pisa' },
  { id: 78, name: 'Bundesliga', country: 'Germany', t: 'Bayern München,Bayer Leverkusen,Borussia Dortmund,RB Leipzig,Eintracht Frankfurt,Stuttgart,Freiburg,Hoffenheim,Wolfsburg,Mönchengladbach,Mainz,Werder Bremen,Union Berlin,Augsburg,Hamburger SV,Köln,Heidenheim,St. Pauli' },
];
for (const l of LG) { const n = l.t.split(','); l.T = n.map((name, i) => ({ id: l.id * 100 + i, name, logo: null, str: 1 - i / (n.length - 1) })); }
const SUR = 'García,López,Silva,Müller,Rossi,Smith,Martín,Costa,Novak,Dubois,Jensen,Kane,Pereira,Ruiz,Moreno,Fernández,Bianchi,Wagner,Petit,Vidal,Navarro,Ortega,Romero,Suárez,Torres,Gómez,Díaz,Weber,Conti,Walker'.split(',');
const D0 = Date.UTC(2020, 0, 1);
const dIdx = d => Math.round((Date.parse(d + 'T00:00:00Z') - D0) / 864e5);
const todayIdx = () => { const n = new Date(); return Math.round((Date.UTC(n.getFullYear(), n.getMonth(), n.getDate()) - D0) / 864e5); };
const pairs = (di, li) => { const r = rng('p' + di + '-' + li), a = LG[li].T.map((_, i) => i).sort(() => r() - .5), o = []; for (let i = 0; i < a.length; i += 2) o.push([a[i], a[i + 1]]); return o; };
const TIMES = ['13:00', '15:15', '16:30', '18:00', '18:45', '20:00', '21:00'];
const lam = (h, a) => [1.45 * (.6 + h.str * .9) * (1.3 - a.str * .6), 1.15 * (.6 + a.str * .9) * (1.3 - h.str * .6)];
const players = (t, form) => { const r = rng('pl' + t.id), rows = form.split('-').map(Number), xi = [{ r: 1, c: 1, pos: 'G' }]; rows.forEach((n, ri) => { for (let c = 1; c <= n; c++) xi.push({ r: ri + 2, c, pos: ri == 0 ? 'D' : ri == rows.length - 1 ? 'F' : 'M' }); });
  const nm = () => SUR[Math.floor(r() * SUR.length)]; const used = new Set(); const num = () => { let n; do n = 1 + Math.floor(r() * 30); while (used.has(n)); used.add(n); return n; };
  return { startXI: xi.map((p, i) => ({ player: { id: t.id * 100 + i, name: nm(), number: num(), pos: p.pos, grid: p.r + ':' + p.c } })), substitutes: [...Array(7)].map((_, i) => ({ player: { id: t.id * 100 + 20 + i, name: nm(), number: num(), pos: 'DMFGMDF'[i], grid: null } })), coach: { id: t.id, name: 'Míster ' + nm() } }; };

function fixture(id) {
  const di = Math.floor(id / 10000), li = Math.floor(id / 100) % 100, mi = id % 100, L = LG[li]; if (!L) return null;
  const pr = pairs(di, li)[mi]; if (!pr) return null;
  const h = L.T[pr[0]], a = L.T[pr[1]], r = rng('f' + id), date = new Date(D0 + di * 864e5), [hh, mm] = TIMES[hash(id) % TIMES.length].split(':');
  const ko = new Date(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), +hh, +mm);
  const el = (Date.now() - ko) / 6e4; let short = 'NS', elapsed = null;
  if (el >= 112) short = 'FT', elapsed = 90; else if (el >= 60) short = '2H', elapsed = Math.min(90, Math.floor(el) - 14); else if (el >= 45) short = 'HT', elapsed = 45; else if (el >= 0) short = '1H', elapsed = Math.floor(el) + 1;
  const [lh, la] = lam(h, a), gh = pois(lh, r), ga = pois(la, r), cut = elapsed ?? 0;
  const goals = [...Array(gh).fill(h), ...Array(ga).fill(a)].map(t => ({ t, min: 1 + Math.floor(r() * 90) })).sort((x, y) => x.min - y.min).filter(g => g.min <= cut);
  const ch = pois(lh * 3.6, r), ca = pois(la * 3.6, r), kh = pois(2.1, r), ka = pois(2.3, r), frac = short === 'NS' ? 0 : cut / 90;
  const fh = ['4-3-3', '4-2-3-1', '3-5-2', '4-4-2'][hash('fo' + h.id) % 4], fa = ['4-3-3', '4-2-3-1', '3-5-2', '4-4-2'][hash('fo' + a.id) % 4];
  const LU = { home: players(h, fh), away: players(a, fa) };
  const ev = goals.map(g => { const side = g.t === h ? 'home' : 'away', xi = LU[side].startXI; return { time: { elapsed: g.min, extra: null }, team: { id: g.t.id, name: g.t.name, logo: null }, player: { name: xi[6 + Math.floor(r() * 5)].player.name }, assist: { name: xi[3 + Math.floor(r() * 5)].player.name }, type: 'Goal', detail: 'Normal Goal' }; });
  for (const [t, n, side] of [[h, kh, 'home'], [a, ka, 'away']]) for (let i = 0; i < n; i++) { const m = 10 + Math.floor(r() * 80); if (m <= cut) ev.push({ time: { elapsed: m, extra: null }, team: { id: t.id, name: t.name, logo: null }, player: { name: LU[side].startXI[1 + Math.floor(r() * 10)].player.name }, assist: { name: null }, type: 'Card', detail: 'Yellow Card' }); }
  if (cut > 60) for (const [t, side] of [[h, 'home'], [a, 'away']]) ev.push({ time: { elapsed: 61 + Math.floor(r() * 20), extra: null }, team: { id: t.id, name: t.name, logo: null }, player: { name: LU[side].substitutes[0].player.name }, assist: { name: LU[side].startXI[9].player.name }, type: 'subst', detail: 'Substitution 1' });
  ev.sort((x, y) => x.time.elapsed - y.time.elapsed);
  const sh = Math.round(lh * 9 * frac + r() * 3 * frac), sa = Math.round(la * 9 * frac + r() * 3 * frac), poss = Math.round(50 + (h.str - a.str) * 18 + (r() - .5) * 8);
  const st = (t, s, sot, c, k, p, xg) => ({ team: { id: t.id, name: t.name, logo: null }, statistics: [['Shots on Goal', sot], ['Shots off Goal', Math.max(0, s - sot - 2)], ['Total Shots', s], ['Blocked Shots', Math.min(2, s - sot)], ['Fouls', Math.round((9 + r() * 6) * frac)], ['Corner Kicks', Math.round(c * frac)], ['Offsides', Math.round(r() * 3 * frac)], ['Ball Possession', p + '%'], ['Yellow Cards', Math.round(k * frac) || null], ['Red Cards', null], ['Goalkeeper Saves', Math.round((sot * .6) * frac)], ['Total passes', Math.round((300 + p * 6) * frac)], ['Passes %', (72 + Math.round(p / 6)) + '%'], ['expected_goals', (xg * frac).toFixed(2)]].map(([type, value]) => ({ type, value })) });
  const started = short !== 'NS';
  return {
    fixture: { id, referee: 'Árbitro de demostración', timezone: 'UTC', date: ko.toISOString(), timestamp: Math.floor(ko / 1000), venue: { name: 'Estadio de ' + h.name, city: '' }, status: { long: short, short, elapsed, extra: null } },
    league: { id: L.id, name: L.name, country: L.country, logo: null, flag: null, season: date.getUTCMonth() >= 6 ? date.getUTCFullYear() : date.getUTCFullYear() - 1, round: 'Regular Season - ' + (1 + di % 38) },
    teams: { home: { id: h.id, name: h.name, logo: null, winner: short === 'FT' ? gh > ga ? true : gh < ga ? false : null : null }, away: { id: a.id, name: a.name, logo: null, winner: short === 'FT' ? ga > gh ? true : ga < gh ? false : null : null } },
    goals: { home: started ? goals.filter(g => g.t === h).length : null, away: started ? goals.filter(g => g.t === a).length : null },
    score: { halftime: { home: started ? goals.filter(g => g.t === h && g.min <= 45).length : null, away: started ? goals.filter(g => g.t === a && g.min <= 45).length : null } },
    events: ev, lineups: el > -60 ? [{ team: { id: h.id, name: h.name, logo: null }, formation: fh, ...LU.home }, { team: { id: a.id, name: a.name, logo: null }, formation: fa, ...LU.away }] : [],
    statistics: started ? [st(h, sh, Math.round(sh * .38), ch, kh, poss, lh), st(a, sa, Math.round(sa * .36), ca, ka, 100 - poss, la)] : [],
  };
}
const dayList = d => { const di = dIdx(d), o = []; LG.forEach((L, li) => pairs(di, li).forEach((_, mi) => o.push(fixture(di * 10000 + li * 100 + mi)))); return o; };
const teamLast = (tid, n) => { const li = LG.findIndex(l => l.T.some(t => t.id == tid)), o = []; if (li < 0) return o; for (let k = 1; o.length < n && k < 60; k++) { const di = todayIdx() - k, mi = pairs(di, li).findIndex(p => LG[li].T[p[0]].id == tid || LG[li].T[p[1]].id == tid); if (mi >= 0) o.push(fixture(di * 10000 + li * 100 + mi)); } return o; };
const bucket = (n, r) => { const k = ['0-15', '16-30', '31-45', '46-60', '61-75', '76-90', '91-105', '106-120'], c = k.map(() => 0); for (let i = 0; i < n; i++) c[Math.min(5, Math.floor(r() * 6.3))]++; return Object.fromEntries(k.map((x, i) => [x, { total: c[i] || null, percentage: c[i] ? (c[i] / n * 100).toFixed(2) + '%' : null }])); };
function teamSum(t, r) {
  const last = teamLast(t.id, 10); let gfH = 0, gaH = 0, nH = 0, gfA = 0, gaA = 0, nA = 0, w = 0, d = 0, l = 0, cs = 0, fts = 0, y = 0; const form = [];
  for (const f of last) { const home = f.teams.home.id == t.id, gf = home ? f.goals.home : f.goals.away, gc = home ? f.goals.away : f.goals.home; if (home) { gfH += gf; gaH += gc; nH++; } else { gfA += gf; gaA += gc; nA++; } if (gf > gc) w++, form.push('W'); else if (gf == gc) d++, form.push('D'); else l++, form.push('L'); if (!gc) cs++; if (!gf) fts++; y += 2; }
  const av = (x, n) => (n ? x / n : 0).toFixed(1), P = nH + nA;
  return { id: t.id, name: t.name, logo: null, last_5: { form: Math.round((w * 3 + d) / Math.max(1, P * 3) * 100) + '%', att: '', def: '', goals: { for: { total: gfH + gfA, average: av(gfH + gfA, P) }, against: { total: gaH + gaA, average: av(gaH + gaA, P) } } },
    league: { form: form.reverse().join(''), fixtures: { played: { home: nH, away: nA, total: P }, wins: { total: w }, draws: { total: d }, loses: { total: l } },
      goals: { for: { total: { home: gfH, away: gfA, total: gfH + gfA }, average: { home: av(gfH, nH), away: av(gfA, nA), total: av(gfH + gfA, P) }, minute: bucket(gfH + gfA, r) }, against: { total: { home: gaH, away: gaA, total: gaH + gaA }, average: { home: av(gaH, nH), away: av(gaA, nA), total: av(gaH + gaA, P) }, minute: bucket(gaH + gaA, r) } },
      biggest: { streak: { wins: Math.min(w, 3), draws: Math.min(d, 2), loses: Math.min(l, 2) }, wins: { home: '3-0', away: '1-3' }, loses: { home: '0-2', away: '3-1' } },
      clean_sheet: { total: cs }, failed_to_score: { total: fts }, lineups: [{ formation: '4-3-3', played: 6 }, { formation: '4-2-3-1', played: 4 }], cards: { yellow: bucket(y, r), red: bucket(Math.round(r() * 2), r) } } };
}
function prediction(id) {
  const f = fixture(id); if (!f) return []; const L = LG.find(l => l.id == f.league.id), h = L.T.find(t => t.id == f.teams.home.id), a = L.T.find(t => t.id == f.teams.away.id), r = rng('pr' + id);
  const pct = x => Math.round(x) + '%', ph = 30 + (h.str - a.str) * 35 + 8, pa = 30 - (h.str - a.str) * 35 - 4, pd = 100 - ph - pa;
  const cmp = k => { const v = Math.max(5, Math.min(95, 50 + (h.str - a.str) * 40 + (r() - .5) * 20)); return { home: pct(v), away: pct(100 - v) }; };
  const h2h = [...Array(6)].map((_, i) => { const sw = i % 2, H = sw ? a : h, A = sw ? h : a, [x, y] = lam(H, A), d = new Date(Date.now() - (i + 1) * 200 * 864e5); return { fixture: { id: 1e9 + i, date: d.toISOString(), timestamp: Math.floor(d / 1000), status: { short: 'FT' } }, league: { name: L.name }, teams: { home: { id: H.id, name: H.name, logo: null }, away: { id: A.id, name: A.name, logo: null } }, goals: { home: pois(x, r), away: pois(y, r) } }; });
  return [{ predictions: { winner: { id: ph > pa ? h.id : a.id, name: ph > pa ? h.name : a.name, comment: 'Win or draw' }, win_or_draw: true, under_over: '-2.5', goals: { home: '-2.5', away: '-1.5' }, advice: 'Double chance : ' + (ph > pa ? h.name : a.name) + ' or draw', percent: { home: pct(ph), draw: pct(pd), away: pct(pa) } },
    league: f.league, teams: { home: teamSum(h, r), away: teamSum(a, r) }, comparison: { form: cmp(), att: cmp(), def: cmp(), poisson_distribution: cmp(), h2h: cmp(), goals: cmp(), total: cmp() }, h2h }];
}
function standings(league, season) {
  const L = LG.find(l => l.id == league); if (!L) return []; const r = rng('st' + league + season);
  const rows = L.T.map(t => { const pj = 15, w = Math.round(pj * (.15 + t.str * .55 + (r() - .5) * .15)), d = Math.round((pj - w) * (.3 + r() * .2)), l = pj - w - d, gf = Math.round(w * 2.1 + d * 1 + l * .6), ga = Math.round(l * 2 + d * 1 + w * .5); return { team: { id: t.id, name: t.name, logo: null }, points: w * 3 + d, goalsDiff: gf - ga, form: [...Array(5)].map(() => 'WDL'[Math.floor(r() * 3)]).join(''), description: null, all: { played: pj, win: w, draw: d, lose: l, goals: { for: gf, against: ga } }, home: { played: 8, goals: { for: Math.round(gf * .58), against: Math.round(ga * .42) } }, away: { played: 7, goals: { for: gf - Math.round(gf * .58), against: ga - Math.round(ga * .42) } } }; })
    .sort((x, y) => y.points - x.points || y.goalsDiff - x.goalsDiff).map((x, i, A) => ({ rank: i + 1, ...x, description: i < 4 ? 'Promotion - Champions League (League phase)' : i < 6 ? 'Promotion - Europa League (League phase)' : i >= A.length - 3 ? 'Relegation' : null }));
  return [{ league: { id: L.id, name: L.name, country: L.country, logo: null, flag: null, season: +season, standings: [rows] } }];
}
module.exports = p => {
  const u = new URL(p, 'http://x'), q = k => u.searchParams.get(k);
  let response = [];
  if (u.pathname === '/fixtures') {
    if (q('date')) response = dayList(q('date'));
    else if (q('id')) response = [fixture(+q('id'))].filter(Boolean);
    else if (q('ids')) response = q('ids').split('-').map(Number).map(fixture).filter(Boolean);
    else if (q('team')) response = teamLast(+q('team'), +q('last') || 10);
  } else if (u.pathname === '/predictions') response = prediction(+q('fixture'));
  else if (u.pathname === '/injuries') { const f = fixture(+q('fixture')), r = rng('in' + q('fixture')); if (f) for (const t of [f.teams.home, f.teams.away]) for (let i = 0; i < Math.floor(r() * 3); i++) response.push({ player: { id: t.id * 100 + 50 + i, name: SUR[Math.floor(r() * SUR.length)], type: r() < .7 ? 'Missing Fixture' : 'Questionable', reason: ['Muscle Injury', 'Knee Injury', 'Suspended', 'Illness'][Math.floor(r() * 4)] }, team: t }); }
  else if (u.pathname === '/standings') response = standings(q('league'), q('season'));
  return { errors: [], results: response.length, response };
};
