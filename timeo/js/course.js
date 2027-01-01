// Onglet Course (v81) : tes courses (surtout venues de Strava), ton mois, tes records et les parcours que tu refais.
// La course en direct avec le GPS (et son lièvre) a été retirée : le GPS d'une web app s'arrête dès qu'Ascension
// n'est plus à l'écran. Strava mesure, Ascension range et compare.
import { state, save, runs, fr, clock, dateFr, isStored } from './store.js';
import { demande, $, esc, ui, ACTIONS, ICON, sheet, closeSheet, toast, burst } from './ui.js';
import { render } from './app.js';
import { stravaOn } from './strava.js';

const DAY = 864e5;
const km2 = (d) => (Math.round(d * 100) / 100).toFixed(2).replace('.', ',');
export const pTxt = (sec) => { sec = Math.round(sec); return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0'); };
export const fmtTime = (s) => (s ? clock(s) : '–');
const hm = (sec) => { const m = Math.round(sec / 60); return m >= 60 ? Math.floor(m / 60) + ' h ' + String(m % 60).padStart(2, '0') : m + ' min'; };
const isRunOnly = (w) => w.exercises.length === 1 && w.exercises[0].name === 'Running';

// ---------- Une course en direct commencée avant la v81 : enregistrée telle quelle ----------
const RUN_KEY = 'ascension.run';
try {
  const R = JSON.parse(localStorage.getItem(RUN_KEY) || 'null');
  if (R && R.started) {
    const id = R.id || 'r' + R.started;
    if (R.d >= 50 && !state.workouts.some((w) => w.id === id)) {
      const end = R.saved || R.started, t = Math.round(((R.pauseAt || end) - R.started - (R.paused || 0)) / 1000);
      const w = { id, title: 'Course', start: R.started, end, gps: true, exercises: [{ name: 'Running', sets: [{ d: Math.round(R.d / 10) / 100, t, done: true }] }] };
      if (R.splits && R.splits.length) w.splits = R.splits.map((x) => Math.round(x));
      if (R.path && R.path.length >= 2) { const k = Math.ceil(R.path.length / 600); w.path = R.path.filter((_, i) => i % k === 0 || i === R.path.length - 1); }
      state.workouts.push(w); save();
    }
    if (R.d < 50 || isStored(id)) localStorage.removeItem(RUN_KEY);
  }
} catch (e) { /* rien */ }

// ---------- Records et prévisions ----------
// Formule de Riegel pour les prévisions : T2 = T1 × (D2 / D1)^1,06.
export function runRecords() {
  const R = runs().filter((r) => r.d > 0 && r.t > 0);
  let km1 = null;
  for (const r of R) {
    const L = r.splits && r.splits.length ? r.splits : r.d >= 1 && r.d < 1.3 ? [r.t / r.d] : [];
    for (const x of L) if (x > 0 && (!km1 || x < km1.v)) km1 = { v: x, id: r.id };
  }
  const at = (D) => { let b = null; for (const r of R) if (r.d >= D) { const v = (r.t / r.d) * D; if (!b || v < b.v) b = { v, id: r.id }; } return b; };
  const k5 = at(5), k10 = at(10);
  const base = R.filter((r) => r.d >= 3).sort((a, b) => a.t / a.d - b.t / b.d)[0];
  const pred = (D) => (base ? base.t * Math.pow(D / base.d, 1.06) : null);
  return { km1: km1 && km1.v, km5: k5 && k5.v, km10: k10 && k10.v, ids: { km1: km1 && km1.id, km5: k5 && k5.id, km10: k10 && k10.id }, p5: pred(5), p10: pred(10), p21: pred(21.1) };
}
// Allure conseillée : moyenne des 3 dernières courses d'au moins 2 km, 5 s plus vite.
export function aimPace() {
  const t = runs().filter((r) => r.d >= 2 && r.t > 0).slice(0, 3);
  return t.length ? Math.round(t.reduce((n, r) => n + r.t / r.d, 0) / t.length) - 5 : 0;
}

// ---------- Dessin des tracés (sans carte : la ligne seule, hors ligne) ----------
function project(path, W, H, pad) {
  const lat0 = (path[0][0] * Math.PI) / 180, k = Math.cos(lat0);
  const pts = path.map(([la, lo]) => [lo * k, -la]);
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
  const sc = Math.min((W - 2 * pad) / Math.max(1e-9, maxX - minX), (H - 2 * pad) / Math.max(1e-9, maxY - minY));
  const ox = (W - (maxX - minX) * sc) / 2, oy = (H - (maxY - minY) * sc) / 2;
  return pts.map(([x, y]) => [+(ox + (x - minX) * sc).toFixed(1), +(oy + (y - minY) * sc).toFixed(1)]);
}
export function routeSvg(path) {
  if (!path || path.length < 2) return '';
  const P = project(path, 320, 220, 18);
  const line = P.map((p) => p.join(',')).join(' ');
  const a = P[0], b = P[P.length - 1];
  return '<svg class="route" viewBox="0 0 320 220" role="img" aria-label="Tracé de la course"><defs><filter id="rglow" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="3"/></filter></defs>'
    + '<polyline points="' + line + '" fill="none" stroke="var(--violet)" stroke-opacity="0.55" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" filter="url(#rglow)"/>'
    + '<polyline points="' + line + '" fill="none" stroke="#D9CFFF" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" pathLength="100" class="rline"/>'
    + '<circle cx="' + a[0] + '" cy="' + a[1] + '" r="6" fill="#3FD69B" stroke="#0D0520" stroke-width="2"/><circle cx="' + b[0] + '" cy="' + b[1] + '" r="6" fill="#E3C47F" stroke="#0D0520" stroke-width="2"/></svg>';
}
// Petite vignette carrée d'un tracé (listes).
function thumb(path) {
  if (!path || path.length < 2) return '<span class="rthumb none">' + ICON.run + '</span>';
  const P = project(path, 100, 100, 14), a = P[0];
  return '<span class="rthumb"><svg viewBox="0 0 100 100" aria-hidden="true"><polyline points="' + P.map((p) => p.join(',')).join(' ') + '" fill="none" stroke="var(--violet-soft)" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><circle cx="' + a[0] + '" cy="' + a[1] + '" r="5" fill="#3FD69B"/></svg></span>';
}
// Tous les tracés superposés, chacun ramené à son point de départ.
export function routesAll() {
  const L = runs().filter((r) => r.path && r.path.length > 1).slice(0, 12);
  if (L.length < 2) return '';
  const lat0 = (L[0].path[0][0] * Math.PI) / 180, k = Math.cos(lat0);
  const P = L.map((r) => { const [a0, o0] = r.path[0]; return r.path.map(([la, lo]) => [(lo - o0) * k, -(la - a0)]); });
  const all = P.flat(), xs = all.map((p) => p[0]), ys = all.map((p) => p[1]);
  const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
  const W = 320, H = 220, pad = 14, sc = Math.min((W - 2 * pad) / Math.max(1e-9, maxX - minX), (H - 2 * pad) / Math.max(1e-9, maxY - minY));
  const ox = (W - (maxX - minX) * sc) / 2, oy = (H - (maxY - minY) * sc) / 2;
  return '<svg class="route" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Tous tes tracés">' + P.map((pts, i) => '<polyline points="' + pts.map(([x, y]) => (ox + (x - minX) * sc).toFixed(1) + ',' + (oy + (y - minY) * sc).toFixed(1)).join(' ') + '" fill="none" stroke="var(--violet)" stroke-opacity="' + (i === 0 ? 1 : 0.35) + '" stroke-width="' + (i === 0 ? 3 : 2) + '" stroke-linecap="round" stroke-linejoin="round"/>').join('') + '</svg>';
}

// ---------- Parcours refaits ----------
// Deux sorties sont « le même parcours » si leurs tracés, ramenés à 24 points, restent en moyenne à moins de 150 m
// l'un de l'autre (dans un sens ou dans l'autre) et si leurs distances diffèrent de moins de 15 %.
const M_LAT = 110540, M_LON = 111320;
function shape(path) {
  const k = Math.cos((path[0][0] * Math.PI) / 180);
  const p = path.map(([la, lo]) => [lo * M_LON * k, la * M_LAT]);
  const cum = [0];
  for (let i = 1; i < p.length; i++) cum.push(cum[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
  const tot = cum[cum.length - 1] || 1, out = [];
  for (let s = 0, j = 0; s < 24; s++) {
    const at = (tot * s) / 23;
    while (j < cum.length - 2 && cum[j + 1] < at) j++;
    const f = cum[j + 1] > cum[j] ? (at - cum[j]) / (cum[j + 1] - cum[j]) : 0;
    const a = p[j], b = p[Math.min(j + 1, p.length - 1)];
    out.push([a[0] + (b[0] - a[0]) * Math.min(1, Math.max(0, f)), a[1] + (b[1] - a[1]) * Math.min(1, Math.max(0, f))]);
  }
  return out;
}
const gap = (A, B) => A.reduce((n, a, i) => n + Math.hypot(a[0] - B[i][0], a[1] - B[i][1]), 0) / A.length;
function sameRoute(a, b) {
  if (Math.abs(a.d - b.d) / Math.max(a.d, b.d) > 0.15) return false;
  return gap(a.s, b.s) < 150 || gap(a.s, b.s.slice().reverse()) < 150;
}
let memo = { sig: '', groups: [] };
export function routeGroups() {
  const R = runs().filter((r) => r.path && r.path.length >= 5 && r.d > 0);
  const sig = R.length + ':' + (R[0] ? R[0].id + R[0].path.length : '') + ':' + JSON.stringify(state.settings.routeNames || {});
  if (memo.sig === sig) return memo.groups;
  const groups = [];
  for (const r of R.slice().reverse()) { // de la plus ancienne à la plus récente : le parcours garde l'identifiant de sa première sortie
    const it = { r, d: r.d, s: shape(r.path) };
    const g = groups.find((x) => sameRoute(x.rep, it));
    if (g) g.runs.push(r); else groups.push({ key: r.id, rep: it, runs: [r] });
  }
  const names = state.settings.routeNames || {}, seen = {};
  for (const g of groups) {
    g.runs.reverse(); // la plus récente en premier
    const ds = g.runs.map((r) => r.d).sort((a, b) => a - b), med = ds[Math.floor(ds.length / 2)];
    const first = g.rep.s[0], last = g.rep.s[23], loop = Math.hypot(first[0] - last[0], first[1] - last[1]) < 300;
    g.loop = loop;
    g.auto = (loop ? 'Boucle de ' : 'Parcours de ') + fr(Math.round(med * 2) / 2, 1) + ' km';
    const timed = g.runs.filter((r) => r.t > 0);
    g.best = timed.length ? timed.reduce((a, b) => (b.t < a.t ? b : a)) : null;
    g.last = g.runs[0];
  }
  for (const g of groups) { // deux boucles de 5 km différentes : « Boucle de 5 km », « Boucle de 5 km (2) »
    seen[g.auto] = (seen[g.auto] || 0) + 1;
    g.name = names[g.key] || (seen[g.auto] > 1 ? g.auto + ' (' + seen[g.auto] + ')' : g.auto);
  }
  groups.sort((a, b) => b.runs.length - a.runs.length || b.last.date - a.last.date);
  memo = { sig, groups };
  return groups;
}
const groupOf = (id) => routeGroups().find((g) => g.runs.some((r) => r.id === id)) || null;

// ---------- L'onglet ----------
function mondayOf(t) { const d = new Date(t); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d; }

function monthCard(R) {
  const now = new Date();
  const m0 = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
  const p0 = new Date(now.getFullYear(), now.getMonth() - 1, 1).getTime();
  const pEnd = Math.min(m0, new Date(now.getFullYear(), now.getMonth() - 1, now.getDate() + 1).getTime()); // même date le mois dernier
  const cur = R.filter((r) => r.date >= m0), prev = R.filter((r) => r.date >= p0 && r.date < pEnd);
  const km = cur.reduce((n, r) => n + r.d, 0), t = cur.reduce((n, r) => n + r.t, 0), kmT = cur.filter((r) => r.t > 0).reduce((n, r) => n + r.d, 0);
  const pk = prev.reduce((n, r) => n + r.d, 0);
  const pct = pk > 0 ? Math.round(((km - pk) / pk) * 100) : null;
  const mName = now.toLocaleDateString('fr-FR', { month: 'long' });
  let h = '<section class="glass card col cmonth" style="gap:14px"><div class="row between"><span class="label">Ce mois-ci</span><span class="small mut">' + esc(mName) + '</span></div>'
    + '<div class="row between" style="align-items:flex-end;gap:10px"><span class="cbig num">' + fr(km, 1) + '<small>km</small></span>'
    + (pct !== null && cur.length ? '<span class="cup' + (pct >= 0 ? ' up' : '') + '" title="Comparé à la même période du mois dernier">' + (pct >= 0 ? '+' : '−') + Math.abs(pct) + ' %</span>' : '') + '</div>';
  if (cur.length) h += '<div class="stats3 cstats"><div><span class="num">' + hm(t) + '</span><span class="small mut">temps</span></div><div><span class="num">' + (kmT ? pTxt(t / kmT) : '–') + '</span><span class="small mut">allure /km</span></div><div><span class="num">' + cur.length + '</span><span class="small mut">course' + (cur.length > 1 ? 's' : '') + '</span></div></div>'
    + (pct !== null ? '<span class="small mut">Même période en ' + new Date(p0).toLocaleDateString('fr-FR', { month: 'long' }) + ' : ' + fr(pk, 1) + ' km.</span>' : '');
  else h += '<span class="small mut">Pas encore de course ce mois-ci.</span>';
  // 12 dernières semaines, une barre par semaine (tu cours une fois par semaine : des barres par jour seraient presque vides).
  const mon = mondayOf(Date.now()), W = [];
  for (let i = 11; i >= 0; i--) {
    const a = new Date(mon); a.setDate(a.getDate() - 7 * i);
    const b = new Date(a); b.setDate(b.getDate() + 7);
    W.push({ start: a.getTime(), km: R.filter((r) => r.date >= a.getTime() && r.date < b.getTime()).reduce((n, r) => n + r.d, 0), now: i === 0 });
  }
  const max = Math.max(1, ...W.map((w) => w.km)), avg = W.reduce((n, w) => n + w.km, 0) / 12;
  h += '<div class="col" style="gap:8px"><div class="row between"><span class="small" style="font-weight:600;white-space:nowrap">12 dernières semaines</span><span class="small mut" style="white-space:nowrap">moyenne ' + fr(avg, 1) + ' km</span></div><div class="wbars">'
    + W.map((w) => '<button type="button" class="wbar' + (w.now ? ' now' : '') + (w.km ? '' : ' zero') + '" data-act="week" data-m="' + w.start + '" aria-label="Semaine du ' + new Date(w.start).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' }) + ' : ' + fr(w.km, 1) + ' km"><span class="wv">' + (w.km ? (w.km >= 10 ? Math.round(w.km) : fr(w.km, 1)) : '') + '</span><i style="height:' + (w.km ? Math.max(6, Math.round((w.km / max) * 100)) : 4) + '%"></i><span class="wd">' + new Date(w.start).getDate() + '</span></button>').join('')
    + '</div></div></section>';
  return h;
}

function lastCard(r) {
  const g = groupOf(r.id);
  return '<button type="button" class="glass card row tap lastrun" data-act="detail" data-id="' + esc(r.id) + '">' + thumb(r.path)
    + '<span class="col grow" style="gap:3px;min-width:0"><span class="label">Dernière course · ' + esc(dateFr(r.date)) + '</span><span class="h2 ell">' + esc(r.name || (g && g.runs.length > 1 ? g.name : 'Course')) + '</span>'
    + '<span class="small mut">' + km2(r.d) + ' km' + (r.t ? ' · ' + clock(r.t) + ' · ' + pTxt(r.t / r.d) + ' /km' : '') + '</span></span>' + ICON.chev + '</button>';
}

function runItem(r) {
  return '<button type="button" class="item" data-act="detail" data-id="' + esc(r.id) + '">' + thumb(r.path) + '<div class="col grow" style="gap:2px;min-width:0"><span style="font-weight:600">' + km2(r.d) + ' km</span><span class="small mut">' + (r.t ? clock(r.t) + ' · ' + pTxt(r.t / r.d) + ' /km' : 'sans temps') + '</span></div><span class="small mut" style="white-space:nowrap">' + esc(dateFr(r.date)) + '</span></button>';
}

const sec = (t) => '<div class="sechead"><span class="h2 row" style="gap:10px"><i class="secdot t-violet"></i>' + t + '</span></div>';

export function viewCourse() {
  const R = runs();
  const S = state.settings.strava;
  const line = stravaOn() ? 'Relié à Strava' : S && S.lost ? 'Strava à relier' : 'Strava non relié';
  let h = '<div class="row between" style="align-items:flex-end;gap:10px"><div class="col" style="gap:2px;min-width:0"><button type="button" class="slink small" style="min-height:44px" data-act="strava-open"><i class="sdot' + (stravaOn() ? ' on' : '') + '"></i>' + line + '</button><h1 class="h1">Course</h1></div>'
    + '<button type="button" class="rbtn" data-act="run-add" aria-label="Noter une course à la main">' + ICON.plus + '</button></div>';
  if (!R.length) {
    return h + '<section class="glass card col" style="gap:12px;align-items:flex-start"><span class="h2">Pas encore de course</span><span class="small mut">Cours avec Strava : tes courses arrivent ici toutes seules, avec ton tracé et ton temps à chaque kilomètre. Ou note une course à la main.</span>'
      + (stravaOn() ? '' : '<button type="button" class="pill gold-btn wide" data-act="strava-open">Relier Strava</button>') + '<button type="button" class="pill glass wide" data-act="run-add">Noter une course</button></section>';
  }
  if (!stravaOn()) h += '<button type="button" class="glass card row tap" data-act="strava-open" style="gap:12px;text-align:left"><span class="ico" style="color:#FC5200">' + ICON.run + '</span><span class="col grow" style="gap:2px"><span style="font-weight:700">Relie Strava</span><span class="small mut">Strava mesure ta course même écran éteint, et elle arrive ici toute seule.</span></span>' + ICON.chev + '</button>';
  h += monthCard(R);
  h += lastCard(R[0]);
  const RR = runRecords();
  const rec = (v, k, id) => '<button type="button" class="crec"' + (id ? ' data-act="detail" data-id="' + esc(id) + '"' : ' disabled') + '><span class="num ' + (v ? 'gold-text' : 'dim') + '">' + (v ? clock(v) : '–') + '</span><span class="small mut">' + k + '</span></button>';
  h += sec('Tes records') + '<section class="glass card col" style="gap:10px"><div class="stats3 crecs">' + rec(RR.km1, '1 km', RR.ids.km1) + rec(RR.km5, '5 km', RR.ids.km5) + rec(RR.km10, '10 km', RR.ids.km10) + '</div>'
    + (RR.p10 ? '<span class="small mut">D’après ta meilleure course, tu peux viser 5 km en ' + clock(RR.p5) + ', 10 km en ' + clock(RR.p10) + ' et le semi-marathon en ' + clock(RR.p21) + '.</span>' : '') + '</section>';
  const lim = ui.runLimit || 10;
  h += sec('Toutes tes courses') + '<section class="glass card list runlist" style="padding:4px 16px">' + R.slice(0, lim).map(runItem).join('') + '</section>'
    + (R.length > lim ? '<button type="button" class="pill glass wide" data-act="run-more">Voir plus (' + (R.length - lim) + ')</button>' : '');
  // Deuxième partie : les parcours.
  const G = routeGroups();
  h += sec('Tes parcours');
  if (!G.length) h += '<section class="glass card"><span class="small mut">Tes parcours apparaissent ici dès que tes courses ont un tracé (celles de Strava en ont un).</span></section>';
  else {
    const multi = G.filter((g) => g.runs.length > 1), once = G.filter((g) => g.runs.length === 1);
    h += '<span class="small mut">Les sorties qui suivent le même trajet sont rangées ensemble : tu vois si tu vas plus vite sur le même chemin.</span>';
    h += multi.map((g) => {
      const d = g.best && g.last.t ? g.last.t - g.best.t : 0;
      return '<button type="button" class="glass card row tap rcard" data-act="route" data-k="' + esc(g.key) + '">' + thumb(g.last.path)
        + '<span class="col grow" style="gap:3px;min-width:0"><span class="h2 ell">' + esc(g.name) + '</span><span class="small mut">' + g.runs.length + ' fois · la dernière le ' + esc(dateFr(g.last.date)) + '</span>'
        + (g.best ? '<span class="small"><span class="gold-text" style="font-weight:700">Record ' + clock(g.best.t) + '</span>' + (g.best.id === g.last.id ? ' <span style="color:var(--vert)">· nouveau</span>' : d > 0 ? ' <span class="mut">· dernière à +' + pTxt(d) + '</span>' : '') + '</span>' : '') + '</span>' + ICON.chev + '</button>';
    }).join('');
    if (once.length) h += '<details class="glass card onceroutes"><summary class="row between"><span style="font-weight:600">Faits une seule fois (' + once.length + ')</span>' + ICON.chev + '</summary><div class="list">' + once.map((g) => runItem(g.last)).join('') + '</div></details>';
    const ra = routesAll();
    if (ra) h += '<section class="glass card col" style="gap:8px"><span class="label">Tous tes tracés, ramenés au même départ</span>' + ra + '</section>';
  }
  return h;
}

// ---------- Un parcours ----------
function sheetRoute(key) {
  const g = routeGroups().find((x) => x.key === key);
  if (!g) return;
  const timed = g.runs.filter((r) => r.t > 0), first = timed[timed.length - 1];
  const avgP = timed.length ? timed.reduce((n, r) => n + r.t / r.d, 0) / timed.length : 0;
  let h = '<div class="col" style="gap:4px"><span class="label violet">Parcours</span><h1 class="h1">' + esc(g.name) + '</h1><button type="button" class="slink small" data-act="route-name" data-k="' + esc(key) + '" style="color:var(--violet-soft)">Renommer ce parcours</button></div>'
    + '<div class="rpanel">' + routeSvg(g.last.path) + '<span class="rnorth" aria-hidden="true">N</span></div>'
    + '<div class="rgrid"><div><span class="small mut">Fait</span><span class="num">' + g.runs.length + ' fois</span></div><div><span class="small mut">Record</span><span class="num gold-text">' + (g.best ? clock(g.best.t) : '–') + '</span></div>'
    + '<div><span class="small mut">Allure moyenne</span><span class="num">' + (avgP ? pTxt(avgP) + ' /km' : '–') + '</span></div><div><span class="small mut">Distance</span><span class="num">' + fr(g.last.d, 1) + ' km</span></div></div>';
  if (first && g.best && first.id !== g.best.id) h += '<span class="small" style="color:var(--soft)">La première fois : ' + clock(first.t) + ' (' + esc(dateFr(first.date, true)) + '). Ton record : ' + clock(g.best.t) + ', soit <b style="color:var(--vert)">' + pTxt(first.t - g.best.t) + ' de mieux</b>.</span>';
  h += '<span class="label">Toutes tes sorties sur ce parcours</span><div class="list">' + g.runs.map((r) => runItem(r).replace('<span style="font-weight:600">', '<span style="font-weight:600' + (g.best && r.id === g.best.id ? ';color:var(--gold)' : '') + '">')).join('') + '</div>';
  sheet(h + '<button type="button" class="pill sm glass wide" data-act="close">Fermer</button>');
}

// ---------- Le résumé d'une course (fenêtre du détail, app.js) ----------
export function runDetailHtml(w) {
  const s = w.exercises[0].sets[0] || {}, d = s.d || 0, t = s.t || 0;
  const strava = w.src === 'strava';
  const g = groupOf(w.id);
  const time = new Date(w.start).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  let h = '<div class="col" style="gap:6px"><div class="row" style="gap:8px;flex-wrap:wrap;padding-right:44px"><span class="label">' + esc(dateFr(w.start, true)) + ' · ' + time + '</span><span class="tag' + (strava ? ' strava' : '') + '">' + (strava ? 'Strava' : w.gps ? 'GPS' : 'Notée à la main') + '</span></div><h1 class="h1">' + esc(w.sname || (g && g.runs.length > 1 ? g.name : 'Course')) + '</h1>'
    + (g && g.runs.length > 1 ? '<button type="button" class="slink small" data-act="route" data-k="' + esc(g.key) + '">' + esc(g.name) + ' · ' + (g.runs.length - g.runs.findIndex((r) => r.id === w.id)) + 'e fois sur ce parcours</button>' : '') + '</div>';
  if (w.path && w.path.length > 1) h += '<div class="rpanel">' + routeSvg(w.path) + '<span class="rnorth" aria-hidden="true">N</span></div>';
  const tot = Math.round((w.end - w.start) / 1000);
  h += '<div class="rgrid"><div><span class="small mut">Distance</span><span class="num">' + km2(d) + ' km</span></div><div><span class="small mut">' + (strava ? 'Temps en mouvement' : 'Temps') + '</span><span class="num">' + (t ? clock(t) : '–') + '</span></div>'
    + '<div><span class="small mut">Allure moyenne</span><span class="num">' + (t && d ? pTxt(t / d) + ' /km' : '–') + '</span></div>'
    + (w.elev != null ? '<div><span class="small mut">Dénivelé</span><span class="num">' + w.elev + ' m</span></div>' : tot > t + 60 ? '<div><span class="small mut">Durée totale</span><span class="num">' + clock(tot) + '</span></div>' : '<div><span class="small mut">Vitesse</span><span class="num">' + (t ? fr(d / (t / 3600), 1) + ' km/h' : '–') + '</span></div>') + '</div>';
  // Temps de chaque kilomètre : la barre la plus longue = le kilomètre le plus rapide.
  const sp = w.splits || [];
  if (sp.length) {
    const lo = Math.min(...sp), hi = Math.max(...sp);
    h += '<section class="glass card col" style="gap:8px"><div class="row between"><span class="label violet">Temps par kilomètre</span>' + (sp.length > 1 ? '<span class="small mut">écart ' + pTxt(hi - lo) + '</span>' : '') + '</div>'
      + sp.map((x, i) => '<div class="ksplit' + (x === lo && sp.length > 1 ? ' best' : '') + '"><span class="small mut">' + (i + 1) + '</span><span class="kbar"><i style="width:' + Math.round(40 + (60 * (hi - x)) / Math.max(1, hi - lo)) + '%"></i></span><span class="num">' + pTxt(x) + '</span></div>').join('')
      + (sp.length > 1 ? '<span class="small mut">' + (sp[sp.length - 1] <= sp[0] ? 'Tu as fini plus vite que tu n’as commencé : bien géré.' : 'Ton dernier kilomètre est le plus lent de ' + pTxt(sp[sp.length - 1] - sp[0]) + ' par rapport au premier : pars un peu moins vite la prochaine fois.') + '</span>' : '') + '</section>';
  }
  // Comparaison : la sortie d'avant sur le même parcours, sinon la course d'avant de distance proche.
  if (t && d) {
    let txt = '';
    if (g && g.runs.length > 1) {
      const i = g.runs.findIndex((r) => r.id === w.id), prev = g.runs.slice(i + 1).find((r) => r.t > 0);
      const rank = g.runs.filter((r) => r.t > 0).sort((a, b) => a.t - b.t).findIndex((r) => r.id === w.id) + 1;
      if (prev) { const df = t - prev.t; txt = (rank === 1 ? 'Ton record sur ce parcours. ' : rank + 'e meilleur temps sur ' + g.runs.filter((r) => r.t > 0).length + '. ') + (Math.abs(df) < 3 ? 'Le même temps que la fois d’avant.' : pTxt(Math.abs(df)) + (df < 0 ? ' plus vite' : ' plus lent') + ' que la fois d’avant (' + esc(dateFr(prev.date)) + ').'); }
    }
    if (!txt) {
      const prev = runs().find((r) => r.date < w.start && r.t > 0 && Math.abs(r.d - d) / d < 0.15);
      if (prev) { const df = Math.round(t / d - prev.t / prev.d); txt = Math.abs(df) < 2 ? 'Même allure que ta course précédente de distance proche (' + esc(dateFr(prev.date)) + ').' : Math.abs(df) + ' s par km ' + (df < 0 ? 'plus vite' : 'plus lent') + ' que ta course précédente de distance proche (' + esc(dateFr(prev.date)) + ').'; }
    }
    if (txt) h += '<section class="glass card col" style="gap:4px"><span class="label">Comparaison</span><span class="small" style="color:var(--soft)">' + txt + '</span></section>';
  }
  return h;
}

// ---------- Noter une course à la main (tapis, oubli de Strava) ----------
function sheetAddRun() {
  const todayIso = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  sheet('<div class="col" style="gap:4px"><span class="label violet">Course</span><h1 class="h1">Noter une course</h1><span class="small mut">Sur tapis, ou une sortie que Strava n’a pas enregistrée.</span></div>'
    + '<div class="row"><label class="field grow" style="height:52px"><input id="run-d" inputmode="decimal" placeholder="0" aria-label="Distance en kilomètres"><span class="unit">km</span></label>'
    + '<label class="field grow" style="height:52px"><input id="run-m" inputmode="numeric" placeholder="0" aria-label="Minutes"><span class="unit">min</span></label>'
    + '<label class="field grow" style="height:52px"><input id="run-s" inputmode="numeric" placeholder="0" aria-label="Secondes"><span class="unit">s</span></label></div>'
    + '<label class="row" style="gap:10px"><span class="small mut">Jour</span><input class="textin grow" type="date" id="run-date" value="' + todayIso + '" max="' + todayIso + '" style="height:46px"></label>'
    + '<button type="button" class="pill gold-btn wide" data-act="add-run">Enregistrer cette course</button><button type="button" class="pill sm glass wide" data-act="close">Annuler</button>');
}
const num = (v) => { const n = parseFloat(String(v || '').replace(',', '.')); return isFinite(n) && n > 0 ? n : 0; };

function goCourse() { ui.tab = 'course'; ui.enter = true; closeSheet(); render(); window.scrollTo(0, 0); }

Object.assign(ACTIONS, {
  run: goCourse,
  gps: goCourse, // anciens boutons « Course GPS » (coach, semaine) : ils mènent à l'onglet
  'run-add': () => sheetAddRun(),
  'add-run': () => {
    const d = num($('run-d').value), t = Math.round(num($('run-m').value) * 60 + num($('run-s').value));
    if (d <= 0 || t <= 0) { toast('Indique la distance et la durée'); return; }
    const now = Date.now();
    // Aujourd'hui : la course vient de finir. Un autre jour : on la place à midi ce jour-là.
    const day = Date.parse($('run-date').value + 'T12:00:00');
    const today = new Date(now - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
    const end = !isNaN(day) && $('run-date').value !== today && day < now ? day + t * 1000 : now;
    state.workouts.push({ id: 'r' + now, title: 'Course', start: end - t * 1000, end, exercises: [{ name: 'Running', sets: [{ d, t, done: true }] }] });
    save(); closeSheet(); render(); toast('Course enregistrée, +' + (Math.round(d * 20) + 50) + ' XP', true); burst();
  },
  'run-more': () => { ui.runLimit = (ui.runLimit || 10) + 20; render(); },
  route: (el) => sheetRoute(el.dataset.k),
  'route-name': async (el) => {
    const k = el.dataset.k, g = routeGroups().find((x) => x.key === k);
    if (!g) return;
    const v = await demande('Nom de ce parcours', { champ: g.name, oui: 'Enregistrer' });
    if (v === null) return;
    const names = state.settings.routeNames || (state.settings.routeNames = {});
    if (v.trim() && v.trim() !== g.auto) names[k] = v.trim().slice(0, 40); else delete names[k];
    save(); sheetRoute(k); render();
  },
});
