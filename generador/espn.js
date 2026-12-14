// Conector gratuito con los datos públicos de ESPN (no necesita clave).
// Convierte sus respuestas al mismo formato que usa la web, para que todo lo demás funcione igual.
const SITE = 'https://site.api.espn.com/apis/site/v2/sports/soccer';
const V2 = 'https://site.api.espn.com/apis/v2/sports/soccer';
const LEAGUES = [
  ['uefa.champions', 2, 'Champions League', 'Europe'], ['esp.1', 140, 'LaLiga', 'Spain'], ['eng.1', 39, 'Premier League', 'England'],
  ['ita.1', 135, 'Serie A', 'Italy'], ['ger.1', 78, 'Bundesliga', 'Germany'], ['fra.1', 61, 'Ligue 1', 'France'],
  ['uefa.europa', 3, 'Europa League', 'Europe'], ['uefa.europa.conf', 848, 'Conference League', 'Europe'],
  ['por.1', 94, 'Primeira Liga', 'Portugal'], ['ned.1', 88, 'Eredivisie', 'Netherlands'], ['esp.2', 141, 'LaLiga Hypermotion', 'Spain'],
  ['esp.copa_del_rey', 143, 'Copa del Rey', 'Spain'], ['eng.2', 40, 'Championship', 'England'], ['eng.fa', 45, 'FA Cup', 'England'],
  ['eng.league_cup', 48, 'Carabao Cup', 'England'], ['ita.coppa_italia', 137, 'Coppa Italia', 'Italy'], ['ger.dfb_pokal', 81, 'DFB Pokal', 'Germany'],
  ['fra.coupe_de_france', 66, 'Coupe de France', 'France'], ['bel.1', 144, 'Pro League', 'Belgium'], ['tur.1', 203, 'Süper Lig', 'Turkey'],
  ['sco.1', 179, 'Premiership', 'Scotland'], ['ksa.1', 307, 'Saudi Pro League', 'Saudi-Arabia'], ['usa.1', 253, 'MLS', 'USA'],
  ['mex.1', 262, 'Liga MX', 'Mexico'], ['arg.1', 128, 'Liga Profesional', 'Argentina'], ['bra.1', 71, 'Brasileirão', 'Brazil'],
  ['conmebol.libertadores', 13, 'Copa Libertadores', 'World'], ['uefa.nations', 5, 'Nations League', 'Europe'],
  ['fifa.worldq.uefa', 32, 'Clasificación Mundial (UEFA)', 'World'], ['fifa.friendly', 10, 'Amistosos', 'World'],
].map(([slug, id, name, country], i) => ({ slug, id, name, country, daily: i < 12 }));
const BY_ID = new Map(LEAGUES.map(l => [l.id, l]));

const num = v => { const n = parseFloat(v?.displayValue ?? v?.value ?? v); return isNaN(n) ? null : n; };
const logo = t => t?.logo || t?.logos?.[0]?.href || null;
const team = t => ({ id: +t?.id, name: t?.displayName || t?.name || '?', logo: logo(t) });
const SMAP = { STATUS_SCHEDULED: 'NS', STATUS_FIRST_HALF: '1H', STATUS_HALFTIME: 'HT', STATUS_SECOND_HALF: '2H', STATUS_END_OF_REGULATION: 'BT', STATUS_END_OF_EXTRATIME: 'BT', STATUS_OVERTIME: 'ET', STATUS_EXTRA_TIME: 'ET', STATUS_FIRST_HALF_EXTRA_TIME: 'ET', STATUS_SECOND_HALF_EXTRA_TIME: 'ET', STATUS_HALFTIME_ET: 'BT', STATUS_SHOOTOUT: 'P', STATUS_FULL_TIME: 'FT', STATUS_FINAL: 'FT', STATUS_FINAL_AET: 'AET', STATUS_FINAL_PEN: 'PEN', STATUS_FULL_PEN: 'PEN', STATUS_POSTPONED: 'PST', STATUS_CANCELED: 'CANC', STATUS_ABANDONED: 'ABD', STATUS_SUSPENDED: 'SUSP', STATUS_DELAYED: 'NS', STATUS_IN_PROGRESS: 'LIVE' };
function status(st) {
  const t = st?.type || {}, short = SMAP[t.name] || (t.state === 'in' ? 'LIVE' : t.state === 'post' ? 'FT' : 'NS');
  const m = String(st?.displayClock || '').match(/(\d+)'(?:\+(\d+))?/);
  return { long: t.description || '', short, elapsed: t.state === 'in' && m ? +m[1] : null, extra: t.state === 'in' && m?.[2] ? +m[2] : null };
}
function fx(ev, L, comp = ev.competitions?.[0] || {}) {
  const cs = comp.competitors || [], h = cs.find(c => c.homeAway === 'home') || cs[0] || {}, a = cs.find(c => c.homeAway === 'away') || cs[1] || {};
  const st = comp.status || ev.status, started = (st?.type?.state || 'pre') !== 'pre', date = comp.date || ev.date;
  return {
    fixture: { id: +ev.id, date, timestamp: Math.floor(Date.parse(date) / 1000), referee: null, venue: { name: comp.venue?.fullName || null, city: comp.venue?.address?.city || null }, status: status(st) },
    league: { id: L.id, slug: L.slug, name: L.name, country: L.country, logo: null, season: ev.season?.year ?? null, round: '' },
    teams: { home: { ...team(h.team), winner: h.winner ?? null }, away: { ...team(a.team), winner: a.winner ?? null } },
    goals: { home: started ? num(h.score) : null, away: started ? num(a.score) : null },
    score: { halftime: { home: null, away: null } },
  };
}
function statsOf(arr) {
  const g = {}; for (const x of arr || []) g[x.name] = num(x.displayValue);
  const off = g.totalShots != null ? Math.max(0, g.totalShots - (g.shotsOnTarget || 0) - (g.blockedShots || 0)) : null;
  const pp = g.totalPasses ? Math.round((g.accuratePasses || 0) / g.totalPasses * 100) + '%' : null;
  return [['Shots on Goal', g.shotsOnTarget], ['Shots off Goal', off], ['Total Shots', g.totalShots], ['Blocked Shots', g.blockedShots], ['Fouls', g.foulsCommitted], ['Corner Kicks', g.wonCorners], ['Offsides', g.offsides], ['Ball Possession', g.possessionPct != null ? Math.round(g.possessionPct) + '%' : null], ['Yellow Cards', g.yellowCards], ['Red Cards', g.redCards], ['Goalkeeper Saves', g.saves], ['Total passes', g.totalPasses], ['Passes accurate', g.accuratePasses], ['Passes %', pp], ['Crosses', g.totalCrosses], ['Tackles', g.totalTackles], ['Interceptions', g.interceptions], ['Clearances', g.totalClearance]]
    .filter(([, v]) => v != null).map(([type, value]) => ({ type, value }));
}
function evOf(e) {
  if (e.shootout) return null;
  const t = e.type?.type || '', m = String(e.clock?.displayValue || '').match(/(\d+)'(?:\+(\d+))?/); if (!m) return null;
  const P = (e.participants || []).map(p => p.athlete?.displayName), base = { time: { elapsed: +m[1], extra: m[2] ? +m[2] : null }, team: { id: +e.team?.id }, player: { name: P[0] || null }, assist: { name: P[1] || null } };
  if (e.scoringPlay || /^goal/.test(t) || t === 'own-goal' || t === 'penalty---scored') return { ...base, type: 'Goal', detail: /own/.test(t) ? 'Own Goal' : /penalty/.test(t) ? 'Penalty' : 'Normal Goal' };
  if (/red-card/.test(t)) return { ...base, type: 'Card', detail: 'Red Card' };
  if (t === 'yellow-card') return { ...base, type: 'Card', detail: 'Yellow Card' };
  if (t === 'substitution') return { ...base, type: 'subst', detail: 'Substitution' };
  return null;
}
const depth = ab => { ab = String(ab || '').toUpperCase(); if (ab === 'G' || ab === 'GK') return 0; if (/^(CD|CB|LB|RB|D|SW|LWB|RWB|WB)/.test(ab)) return 1; if (/^DM/.test(ab)) return 2; if (/^AM/.test(ab)) return 4; if (/^(F|CF|ST|S|LW|RW|W)/.test(ab)) return 5; return 3; };
const sideOf = ab => /-L$|^L/.test(ab) ? 0 : /-R$|^R/.test(ab) ? 2 : 1;
function lineup(r) {
  const starters = r.roster.filter(p => p.starter), subs = r.roster.filter(p => !p.starter);
  const gk = starters.find(p => depth(p.position?.abbreviation) === 0) || starters[0];
  const out = starters.filter(p => p !== gk).map(p => ({ p, d: depth(p.position?.abbreviation), s: sideOf(String(p.position?.abbreviation || '').toUpperCase()) })).sort((x, y) => x.d - y.d);
  let rows = String(r.formation || '').split('-').map(Number).filter(n => n > 0);
  if (rows.reduce((s, n) => s + n, 0) !== out.length) { rows = []; let last = null; for (const x of out) { if (x.d !== last) { rows.push(0); last = x.d; } rows[rows.length - 1]++; } }
  const grid = new Map([[gk, '1:1']]); let i = 0;
  rows.forEach((n, ri) => { out.slice(i, i + n).sort((x, y) => x.s - y.s).forEach((x, ci) => grid.set(x.p, `${ri + 2}:${ci + 1}`)); i += n; });
  const pl = p => ({ player: { id: +p.athlete?.id, name: p.athlete?.displayName, number: p.jersey, pos: p.position?.abbreviation || '', grid: grid.get(p) || null } });
  return { team: team(r.team), formation: r.formation || '', startXI: starters.map(pl), substitutes: subs.map(pl), coach: { name: null } };
}
const ml = v => { const n = num(v); return n == null ? null : n > 0 ? 100 / (n + 100) : -n / (-n + 100); };
function market(s) {
  const p = s.pickcenter?.[0]; if (!p) return null;
  let h = ml(p.homeTeamOdds?.moneyLine), a = ml(p.awayTeamOdds?.moneyLine), d = ml(p.drawOdds?.moneyLine);
  if (h == null || a == null) return null; const t = h + a + (d || 0); h /= t; a /= t; if (d != null) d /= t;
  let o = ml(p.overOdds), u = ml(p.underOdds); if (o != null && u != null) { const z = o + u; o /= z; u /= z; }
  return { provider: p.provider?.name || '', home: h, draw: d, away: a, line: num(p.overUnder), over: o, under: u };
}
function fromSummary(s, L, id) {
  const comp = s.header?.competitions?.[0] || {}, ev = { id, date: comp.date, season: s.header?.season, competitions: [{ ...comp, venue: s.gameInfo?.venue || comp.venue }] }, f = fx(ev, L);
  const hc = (comp.competitors || []).find(c => c.homeAway === 'home'), ac = (comp.competitors || []).find(c => c.homeAway === 'away');
  if (hc?.linescores?.[0] && ac?.linescores?.[0]) f.score.halftime = { home: num(hc.linescores[0]), away: num(ac.linescores[0]) };
  f.fixture.referee = (s.gameInfo?.officials || []).find(o => /referee/i.test(o.position?.displayName || o.position?.name || ''))?.displayName || null;
  const hid = f.teams.home.id, first = (x, y) => (+x.team?.id === hid ? -1 : 0) - (+y.team?.id === hid ? -1 : 0);
  f.statistics = f.goals.home == null ? [] : (s.boxscore?.teams || []).filter(t => t.statistics?.length).sort(first).map(t => ({ team: team(t.team), statistics: statsOf(t.statistics) }));
  f.events = (s.keyEvents || []).map(evOf).filter(Boolean);
  f.lineups = (s.rosters || []).filter(r => r.roster?.some(p => p.starter)).sort(first).map(lineup);
  f.market = market(s);
  return f;
}
const KEYS = ['0-15', '16-30', '31-45', '46-60', '61-75', '76-90'];
const bucketOf = m => KEYS[Math.min(5, Math.max(0, Math.ceil(Math.min(m, 90) / 15) - 1))];
const buckets = mins => { const c = Object.fromEntries(KEYS.map(k => [k, 0])); mins.forEach(m => c[bucketOf(m)]++); const n = mins.length; return Object.fromEntries(KEYS.map(k => [k, { total: c[k] || null, percentage: c[k] ? (c[k] / n * 100).toFixed(1) + '%' : null }])); };
function summary(t, season, last) {
  let gfH = 0, gaH = 0, nH = 0, gfA = 0, gaA = 0, nA = 0, w = 0, d = 0, l = 0, cs = 0, fts = 0, run = 0, best = 0; const form = [], big = { home: null, away: null }, bd = { home: -1, away: -1 };
  for (const g of season.slice().reverse()) {
    const home = g.teams.home.id === t.id, gf = home ? g.goals.home : g.goals.away, gc = home ? g.goals.away : g.goals.home; if (gf == null || gc == null) continue;
    if (home) { gfH += gf; gaH += gc; nH++; } else { gfA += gf; gaA += gc; nA++; }
    if (gf > gc) { w++; run++; best = Math.max(best, run); form.push('W'); const k = home ? 'home' : 'away'; if (gf - gc > bd[k]) { bd[k] = gf - gc; big[k] = home ? `${gf}-${gc}` : `${gc}-${gf}`; } } else { run = 0; form.push(gf === gc ? 'D' : 'L'); gf === gc ? d++ : l++; }
    if (!gc) cs++; if (!gf) fts++;
  }
  const av = (x, n) => n ? (x / n).toFixed(2) : null, P = nH + nA, f5 = form.slice(-5);
  const gMin = { for: [], against: [] }, yMin = [], rMin = [], forms = {};
  for (const g of last) { for (const e of g.events || []) { const mine = e.team?.id === t.id; if (e.type === 'Goal') (mine !== (e.detail === 'Own Goal') ? gMin.for : gMin.against).push(e.time.elapsed); else if (e.type === 'Card' && mine) (e.detail === 'Red Card' ? rMin : yMin).push(e.time.elapsed); } const lu = (g.lineups || []).find(x => x.team.id === t.id); if (lu?.formation) forms[lu.formation] = (forms[lu.formation] || 0) + 1; }
  const last5 = season.slice(0, 5); let f5g = 0, f5c = 0; for (const g of last5) { const home = g.teams.home.id === t.id; f5g += (home ? g.goals.home : g.goals.away) || 0; f5c += (home ? g.goals.away : g.goals.home) || 0; }
  return { id: t.id, name: t.name, logo: t.logo, last_5: { form: f5.join(''), goals: { for: { total: f5g, average: av(f5g, last5.length) }, against: { total: f5c, average: av(f5c, last5.length) } } },
    league: { form: form.join(''), fixtures: { played: { home: nH, away: nA, total: P }, wins: { total: w }, draws: { total: d }, loses: { total: l } },
      goals: { for: { total: { home: gfH, away: gfA, total: gfH + gfA }, average: { home: av(gfH, nH), away: av(gfA, nA), total: av(gfH + gfA, P) }, minute: buckets(gMin.for) }, against: { total: { home: gaH, away: gaA, total: gaH + gaA }, average: { home: av(gaH, nH), away: av(gaA, nA), total: av(gaH + gaA, P) }, minute: buckets(gMin.against) } },
      biggest: { streak: { wins: best }, wins: big }, clean_sheet: { total: cs }, failed_to_score: { total: fts },
      lineups: Object.entries(forms).sort((x, y) => y[1] - x[1]).map(([formation, played]) => ({ formation, played })), cards: { yellow: buckets(yMin), red: buckets(rMin) } } };
}
const pct = (x, y) => { const s = x + y; return s > 0 ? { home: Math.round(x / s * 100) + '%', away: Math.round(y / s * 100) + '%' } : { home: '50%', away: '50%' }; };
function buildPr(f, s, L, seasonH, seasonA, last) {
  const H = summary(f.teams.home, seasonH, last.home), A = summary(f.teams.away, seasonA, last.away);
  const pts = x => [...(x.last_5.form || '')].reduce((t, c) => t + (c === 'W' ? 3 : c === 'D' ? 1 : 0), 0);
  const ga = x => +(x.league.goals.for.average.total || 0), gc = x => +(x.league.goals.against.average.total || 0);
  const h2h = (s.seasonseries?.[0]?.events || []).filter(e => e.statusType?.completed !== false).map(e => { const ch = e.competitors?.find(c => c.homeAway === 'home'), ca = e.competitors?.find(c => c.homeAway === 'away'); return { fixture: { id: +e.id, date: e.date, timestamp: Math.floor(Date.parse(e.date) / 1000), status: { short: 'FT' } }, league: { name: L.name }, teams: { home: team(ch?.team), away: team(ca?.team) }, goals: { home: num(ch?.score), away: num(ca?.score) } }; }).filter(g => g.goals.home != null);
  const hw = h2h.filter(g => (g.teams.home.id === H.id ? g.goals.home - g.goals.away : g.goals.away - g.goals.home) > 0).length, aw = h2h.filter(g => (g.teams.home.id === A.id ? g.goals.home - g.goals.away : g.goals.away - g.goals.home) > 0).length;
  const c = { form: pct(pts(H), pts(A)), att: pct(ga(H), ga(A)), def: pct(1 / (gc(H) + .3), 1 / (gc(A) + .3)), h2h: pct(hw + .5, aw + .5) };
  c.total = pct(...['form', 'att', 'def', 'h2h'].reduce((t, k) => [t[0] + parseFloat(c[k].home), t[1] + parseFloat(c[k].away)], [0, 0]));
  return { predictions: null, market: f.market, teams: { home: H, away: A }, comparison: c, h2h };
}
async function pool(items, n, fn) { const q = items.slice(); await Promise.all([...Array(Math.min(n, q.length))].map(async () => { while (q.length) await fn(q.shift()); })); }

module.exports = (get, LIVE) => ({
  leagues: LEAGUES,
  async day(date, tz, ttl) {
    const url = L => `${SITE}/${L.slug}/scoreboard?dates=${date.replace(/-/g, '')}`, LS = LEAGUES.filter(l => l.daily); let fails = 0, firstErr = null;
    const load = (L, t) => get(url(L), t).then(j => (j.events || []).map(e => fx(e, L))).catch(e => { fails++; firstErr = firstErr || e; return []; });
    const lists = await Promise.all(LS.map(L => load(L, ttl)));
    if (fails === LS.length) throw firstErr;
    const soon = f => ['1H', 'HT', '2H', 'ET', 'BT', 'P', 'LIVE'].includes(f.fixture.status.short) || (f.fixture.status.short === 'NS' && Math.abs(f.fixture.timestamp * 1000 - Date.now()) < 15 * 6e4);
    await Promise.all(LS.map(async (L, i) => { if (lists[i].some(soon)) { const n = await load(L, LIVE); if (n.length) lists[i] = n; } }));
    return lists.flat().filter(f => new Date(f.fixture.date).toLocaleDateString('en-CA', { timeZone: tz }) === date);
  },
  async match(id, leagueId) {
    const L = BY_ID.get(+leagueId); if (!L) throw new Error('Competición desconocida');
    const u = `${SITE}/${L.slug}/summary?event=${id}`;
    let s = await get(u, 30 * 86400); const st = s.header?.competitions?.[0]?.status?.type;
    if (!st?.completed) s = await get(u, st?.state === 'in' ? LIVE : 1800);
    const f = fromSummary(s, L, +id);
    const [sh, sa] = await Promise.all([f.teams.home.id, f.teams.away.id].map(t => get(`${SITE}/${L.slug}/teams/${t}/schedule`, 21600).catch(() => null)));
    const past = sc => (sc?.events || []).filter(e => e.competitions?.[0]?.status?.type?.completed && +e.id !== +id).sort((x, y) => Date.parse(y.date) - Date.parse(x.date));
    const ph = past(sh), pa = past(sa), sums = new Map();
    await pool([...new Set([...ph.slice(0, 6), ...pa.slice(0, 6)].map(e => e.id))], 5, async eid => { try { sums.set(eid, await get(`${SITE}/${L.slug}/summary?event=${eid}`, 30 * 86400)); } catch {} });
    const full = e => sums.has(e.id) ? fromSummary(sums.get(e.id), L, +e.id) : fx(e, L);
    const last = { home: ph.slice(0, 6).map(full), away: pa.slice(0, 6).map(full) };
    return { fx: f, pr: buildPr(f, s, L, ph.map(e => fx(e, L)), pa.map(e => fx(e, L)), last), inj: [], last };
  },
  async standings(leagueId) {
    const L = BY_ID.get(+leagueId); if (!L) return null;
    const j = await get(`${V2}/${L.slug}/standings`, 10800);
    const groups = (j.children?.length ? j.children : [j]).map(g => (g.standings?.entries || []).map(e => { const S = {}; for (const x of e.stats || []) S[x.name] = x.value; return { rank: S.rank, team: team(e.team), points: S.points, goalsDiff: S.pointDifferential, form: '', description: e.note?.description || null, all: { played: S.gamesPlayed, win: S.wins, draw: S.ties, lose: S.losses, goals: { for: S.pointsFor, against: S.pointsAgainst } } }; }).sort((x, y) => x.rank - y.rank)).filter(g => g.length);
    return groups.length ? { id: L.id, name: L.name, country: L.country, season: j.season?.year, standings: groups } : null;
  },
});
