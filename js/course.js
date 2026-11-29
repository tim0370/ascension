// Course en direct avec le GPS : chrono, distance, allure, un lièvre à battre et une voix qui annonce chaque kilomètre.
// Sur iPhone, le GPS d'une web app ne marche que si l'app est ouverte à l'écran : on garde l'écran allumé (wake lock).
import { state, save, runs, fr, dur, pace, isStored } from './store.js';
import { $, esc, ui, ACTIONS, ICON, sheet, closeSheet, toast, burst } from './ui.js';
import { render } from './app.js';
import { stravaOn } from './strava.js';

let live = null; // la course en cours
let lock = null;

// ---------- Course gardée dans le téléphone (v79) ----------
// Toutes les 5 secondes, à chaque kilomètre et quand l'app passe en arrière-plan, la course est copiée à part
// (clé ascension.run, hors des données). Si l'iPhone ferme l'app ou si elle se recharge, on la retrouve au retour.
const RUN_KEY = 'ascension.run';
const RESUME_MAX = 30 * 60e3; // au-delà de 30 minutes sans nouvelle, on ne propose plus de reprendre
let lastKeep = 0;
function keep() {
  if (!live || live.done) return;
  try {
    const o = Object.assign({}, live, { saved: Date.now() });
    delete o.watch; delete o.timer;
    localStorage.setItem(RUN_KEY, JSON.stringify(o));
    lastKeep = Date.now();
  } catch (e) { /* stockage plein : la course continue quand même en mémoire */ }
}
function forget() { try { localStorage.removeItem(RUN_KEY); } catch (e) { /* rien */ } }
export function savedRun() {
  try { const o = JSON.parse(localStorage.getItem(RUN_KEY) || 'null'); return o && o.started && typeof o.d === 'number' ? o : null; } catch (e) { return null; }
}
export const runLive = () => !!(live && !live.done) || !!savedRun();

// ---------- Outils ----------
function haversine(a, b) {
  const R = 6371000, rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad, dLon = (b.lon - a.lon) * rad;
  const x = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
}
const mmss = (sec) => { sec = Math.max(0, Math.round(sec)); const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(s).padStart(2, '0'); };
const paceTxt = (secPerKm) => (secPerKm && isFinite(secPerKm) && secPerKm < 1800 ? mmss(secPerKm) : '–:––');
// Pour la voix : « 5 minutes 32 »
const spokenTime = (sec) => {
  sec = Math.max(0, Math.round(sec)); const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
  const p = [];
  if (h) p.push(h + ' heure' + (h > 1 ? 's' : ''));
  if (m) p.push(m + ' minute' + (m > 1 ? 's' : ''));
  if (s || !p.length) p.push(m || h ? String(s) : s + ' seconde' + (s > 1 ? 's' : ''));
  return p.join(' ');
};

function say(text) {
  if (!live || !live.voice) return;
  try {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'fr-FR'; u.rate = 1.05;
    window.speechSynthesis.speak(u);
  } catch (e) { /* pas de voix */ }
}
async function keepScreen() {
  try { if (navigator.wakeLock && !lock) { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); } } catch (e) { /* non disponible */ }
}

// Ton allure de référence : la meilleure sur 3 km ou plus, sinon 6:00 par km.
function bestPace() {
  const t = runs().filter((r) => r.d >= 3 && r.t > 0);
  return t.length ? Math.round(Math.min(...t.map((r) => r.t / r.d))) : 360;
}

// Allure conseillée : moyenne des 3 dernières courses d'au moins 2 km, 5 s plus vite.
export function aimPace() {
  const t = runs().filter((r) => r.d >= 2 && r.t > 0).slice(0, 3);
  return t.length ? Math.round(t.reduce((n, r) => n + r.t / r.d, 0) / t.length) - 5 : 0;
}
// Records et prévisions (formule de Riegel : T2 = T1 × (D2 / D1)^1,06).
export function runRecords() {
  const R = runs().filter((r) => r.d > 0 && r.t > 0);
  const km1 = Math.min(Infinity, ...R.flatMap((r) => (r.splits && r.splits.length ? r.splits : r.d >= 1 && r.d < 1.3 ? [r.t / r.d] : [])));
  const at = (D) => { const L = R.filter((r) => r.d >= D); return L.length ? Math.min(...L.map((r) => r.t / r.d * D)) : null; };
  const base = R.filter((r) => r.d >= 3).sort((a, b) => a.t / a.d - b.t / b.d)[0];
  const pred = (D) => (base ? base.t * Math.pow(D / base.d, 1.06) : null);
  return { km1: isFinite(km1) ? km1 : null, km5: at(5), km10: at(10), p5: pred(5), p10: pred(10), p21: pred(21.1) };
}
export const fmtTime = (s) => (s ? mmss(s) : '–');
// Tous les tracés GPS superposés, chacun ramené à son point de départ.
export function routesAll() {
  const L = runs().filter((r) => r.path && r.path.length > 1).slice(0, 12);
  if (L.length < 2) return '';
  const lat0 = L[0].path[0][0] * Math.PI / 180, k = Math.cos(lat0);
  const P = L.map((r) => { const [a0, o0] = r.path[0]; return r.path.map(([la, lo]) => [(lo - o0) * k, -(la - a0)]); });
  const all = P.flat(), xs = all.map((p) => p[0]), ys = all.map((p) => p[1]);
  const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
  const W = 320, H = 220, pad = 14, sc = Math.min((W - 2 * pad) / Math.max(1e-9, maxX - minX), (H - 2 * pad) / Math.max(1e-9, maxY - minY));
  const ox = (W - (maxX - minX) * sc) / 2, oy = (H - (maxY - minY) * sc) / 2;
  return '<svg class="route" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Tous tes tracés">' + P.map((pts, i) => '<polyline points="' + pts.map(([x, y]) => (ox + (x - minX) * sc).toFixed(1) + ',' + (oy + (y - minY) * sc).toFixed(1)).join(' ') + '" fill="none" stroke="#8468E8" stroke-opacity="' + (i === 0 ? 1 : 0.35) + '" stroke-width="' + (i === 0 ? 3 : 2) + '" stroke-linecap="round" stroke-linejoin="round"/>').join('') + '</svg>';
}

// ---------- Réglages avant de partir ----------
export function sheetGps() {
  if (live && live.started) { drawLive(); return; }
  const bp = bestPace();
  const s = state.settings;
  const hare = ui.hare || s.harePace || bp - 5;
  ui.hare = hare;
  const goal = ui.runGoal !== undefined ? ui.runGoal : (s.runGoal || 5);
  ui.runGoal = goal;
  const voice = s.runVoice !== false;
  let h = '<div class="col"><span class="label violet">Course en direct</span><h1 class="h1">Prêt à courir</h1><span class="small mut">Le GPS mesure ta course. Garde l’app ouverte, l’écran reste allumé.</span></div>';
  // v80 : avec Strava, la course se mesure même écran éteint ou musique devant, et arrive ici toute seule.
  h += stravaOn() ? '<button type="button" class="glass card row tap" data-act="strava-open" style="gap:12px;text-align:left"><span class="ico" style="color:#FC5200">' + ICON.run + '</span><span class="col grow" style="gap:2px"><span style="font-weight:700">Tu cours avec Strava ?</span><span class="small mut">Lance-la dans Strava : elle arrivera ici toute seule, même si l’écran s’éteint.</span></span></button>'
    : '<button type="button" class="glass card row tap" data-act="strava-open" style="gap:12px;text-align:left"><span class="ico" style="color:#FC5200">' + ICON.run + '</span><span class="col grow" style="gap:2px"><span style="font-weight:700">Écoute de la musique en courant ?</span><span class="small mut">Ici, le GPS s’arrête si l’app n’est plus à l’écran. Relie Strava : il mesure tout, et la course arrive ici toute seule.</span></span>' + ICON.chev + '</button>';
  h += '<section class="glass card col" style="gap:12px"><div class="row between"><span class="h2">Le lièvre</span><span class="tag gold">' + paceTxt(hare) + ' /km</span></div>'
    + '<span class="small mut">Il court à allure constante. Reste devant lui.' + (runs().length ? ' Ta meilleure allure : ' + paceTxt(bp) + ' /km.' : '') + (aimPace() ? ' Allure conseillée aujourd’hui : ' + paceTxt(aimPace()) + ' /km (tes 3 dernières courses, 5 s plus vite).' : '') + '</span>'
    + '<div class="row" style="gap:10px"><button type="button" class="stepbtn sm" data-act="hare" data-d="5" aria-label="Plus lent">' + ICON.minus + '</button>'
    + '<div class="col grow center"><span class="num" style="font-size:34px">' + paceTxt(hare) + '</span><span class="small mut">par kilomètre</span></div>'
    + '<button type="button" class="stepbtn sm" data-act="hare" data-d="-5" aria-label="Plus rapide">' + ICON.plus + '</button></div>'
    + '<div class="row" style="gap:8px;flex-wrap:wrap">' + [[bp + 45, 'Tranquille'], [aimPace() || bp, 'Conseillée'], [bp - 5, 'Record']].map(([v, l]) => '<button type="button" class="pill sm ' + (v === hare ? 'gold-btn' : 'glass') + ' grow" data-act="hare-set" data-v="' + v + '">' + l + '</button>').join('') + '</div></section>';
  h += '<section class="glass card col" style="gap:10px"><span class="h2">Distance visée</span><div class="row" style="gap:8px">'
    + [[0, 'Libre'], [3, '3 km'], [5, '5 km'], [10, '10 km']].map(([v, l]) => '<button type="button" class="pill sm ' + (v === goal ? 'gold-btn' : 'glass') + ' grow" data-act="run-goal" data-v="' + v + '">' + l + '</button>').join('') + '</div>'
    + (goal ? '<span class="small mut">Temps visé avec le lièvre : ' + mmss(goal * hare) + '</span>' : '') + '</section>';
  const iv = ui.runIv !== undefined ? ui.runIv : (s.runIv || 0);
  ui.runIv = iv;
  h += '<section class="glass card col" style="gap:10px"><span class="h2">Fractionné</span><div class="row" style="gap:8px">'
    + [[0, 'Non'], [30, '30/30 s'], [60, '1/1 min'], [120, '2/2 min']].map(([v, l]) => '<button type="button" class="pill sm ' + (v === iv ? 'gold-btn' : 'glass') + ' grow" style="white-space:nowrap;padding-inline:8px" data-act="run-iv" data-v="' + v + '">' + l + '</button>').join('') + '</div>'
    + (iv ? '<span class="small mut">Après 5 minutes d’échauffement, la voix alterne « Vite » et « Récupère » toutes les ' + (iv < 60 ? iv + ' secondes' : iv / 60 + ' minute' + (iv > 60 ? 's' : '')) + '. C’est ce qui fait gagner le plus de vitesse.</span>' : '') + '</section>';
  h += '<button type="button" class="pill glass wide' + (voice ? ' on' : '') + '" data-act="run-voice">' + (voice ? 'Voix : oui, à chaque kilomètre' : 'Voix : non') + '</button>';
  h += '<button type="button" class="pill gold-btn wide big" data-act="run-start">Partir</button>'
    + '<span class="small mut" style="text-align:center">Le GPS met parfois quelques secondes à trouver ta position. Écran verrouillé ou app fermée : l’iPhone arrête le GPS.</span>';
  sheet(h, 1, 'full');
}

// ---------- Pendant la course ----------
function start() {
  if (!navigator.geolocation) { toast('Ce téléphone ne donne pas le GPS à l’app'); return; }
  if (live && !live.done) { drawLive(); return; } // déjà partie (double toucher)
  live = { id: 'r' + Date.now(), started: Date.now(), paused: 0, pauseAt: 0, d: 0, last: null, win: [], splits: [], path: [], hare: ui.hare, goal: ui.runGoal || 0, iv: ui.runIv || 0, ivPh: -1, voice: state.settings.runVoice !== false, acc: null, ahead: null, aheadAt: 0, done: false };
  state.settings.harePace = ui.hare; state.settings.runGoal = ui.runGoal; state.settings.runIv = ui.runIv || 0; save();
  // La voix doit être lancée pendant le toucher pour être autorisée sur iPhone.
  say('C’est parti. Le lièvre court à ' + spokenTime(live.hare) + ' au kilomètre.');
  run();
}
// Lance (ou relance après une reprise) le GPS, le chrono et l'écran allumé.
function run() {
  keepScreen();
  try { live.watch = navigator.geolocation.watchPosition(onPos, onErr, { enableHighAccuracy: true, maximumAge: 0, timeout: 15000 }); } catch (e) { onErr(e); }
  live.timer = setInterval(() => { try { tickLive(); } catch (e) { console.error(e); } }, 1000);
  keep();
  drawLive();
}

function onErr(e) {
  if (!live) return;
  live.err = e && e.code === 1 ? 'GPS refusé : autorise la position pour Ascension dans les réglages de l’iPhone.' : 'Recherche du GPS…';
  const el = $('gps-st'); if (el) el.textContent = live.err;
}

export function onPos(p) {
  if (!live || live.done || !p || !p.coords) return;
  const c = p.coords, pt = { lat: c.latitude, lon: c.longitude, ts: p.timestamp || Date.now() };
  live.acc = Math.round(c.accuracy || 99);
  live.err = '';
  if (live.pauseAt) { live.last = pt; return; }
  if (!isFinite(pt.lat) || !isFinite(pt.lon) || c.accuracy > 35) return; // point faux ou trop imprécis
  if (live.last) {
    const dist = haversine(live.last, pt), dt = Math.max(0.5, (pt.ts - live.last.ts) / 1000);
    if (dist / dt > 9) return; // saut impossible en courant : on ignore
    if (dist < 3) return; // on attend d'avoir vraiment bougé
    const before = live.d;
    live.d += dist;
    // Un kilomètre de plus : temps intermédiaire et annonce.
    const km = Math.floor(live.d / 1000);
    if (km > Math.floor(before / 1000)) { kmDone(km); keep(); }
  }
  live.last = pt;
  // Le tracé : un point tous les 15 m environ (gardé seulement dans ton téléphone).
  const lp = live.path[live.path.length - 1];
  if (!lp || haversine({ lat: lp[0], lon: lp[1] }, pt) >= 15) live.path.push([Math.round(pt.lat * 1e5) / 1e5, Math.round(pt.lon * 1e5) / 1e5]);
  const t = elapsed();
  live.win.push([t, live.d]);
  while (live.win.length > 2 && t - live.win[0][0] > 30) live.win.shift();
}

const elapsed = () => (live ? ((live.pauseAt || Date.now()) - live.started - live.paused) / 1000 : 0);

function kmDone(km) {
  const t = elapsed();
  const prev = live.splits.reduce((a, b) => a + b, 0);
  live.splits.push(t - prev);
  const gap = live.d / 1000 * live.hare - t; // > 0 : en avance
  let msg = km + ' kilomètre' + (km > 1 ? 's' : '') + '. Temps ' + spokenTime(t) + '. Ce kilomètre en ' + spokenTime(t - prev) + '. ';
  msg += Math.abs(gap) < 3 ? 'Tu es au niveau du lièvre.' : gap > 0 ? 'Tu as ' + spokenTime(gap) + ' d’avance sur le lièvre.' : 'Le lièvre a ' + spokenTime(-gap) + ' d’avance. Accélère.';
  if (live.goal && km === live.goal) { msg = 'Objectif atteint : ' + km + ' kilomètres en ' + spokenTime(t) + '. Bravo.'; burst(); }
  else if (live.goal && km < live.goal) msg += ' Plus que ' + (live.goal - km) + ' kilomètre' + (live.goal - km > 1 ? 's.' : '.');
  say(msg);
}

function tickLive() {
  if (!live) return;
  if (Date.now() - lastKeep > 5000) keep();
  runBar();
  const t = elapsed();
  const gap = live.d / 1000 * live.hare - t;
  // Le lièvre te double ou tu le doubles : une annonce, pas plus d'une fois par minute.
  const ahead = gap >= 0;
  if (live.d > 150 && live.ahead !== null && ahead !== live.ahead && Date.now() - live.aheadAt > 60000) {
    say(ahead ? 'Tu repasses devant le lièvre.' : 'Le lièvre vient de te doubler.');
    live.aheadAt = Date.now();
  }
  if (live.d > 150) live.ahead = ahead;
  // Fractionné : 5 minutes d'échauffement, puis vite / récupère.
  if (live.iv && !live.pauseAt) {
    const WU = 300;
    if (t >= WU) {
      const ph = Math.floor((t - WU) / live.iv);
      if (ph !== live.ivPh) { live.ivPh = ph; say(ph % 2 === 0 ? 'Vite ! ' + (live.iv < 60 ? live.iv + ' secondes.' : (live.iv / 60) + ' minute' + (live.iv > 60 ? 's.' : '.')) : 'Récupère. Trottine.'); }
    } else if (live.ivPh === -1 && t >= WU - 10) { live.ivPh = -2; say('Fin de l’échauffement dans 10 secondes.'); }
  }
  updateLive();
}

function curPace() {
  const w = live.win;
  if (w.length < 2) return null;
  const dt = w[w.length - 1][0] - w[0][0], dd = w[w.length - 1][1] - w[0][1];
  return dd > 10 ? dt / (dd / 1000) : null;
}

function drawLive() {
  let h = '<div class="col" style="gap:2px"><span class="label violet">Course en direct</span><span class="small" id="gps-st" style="color:var(--mut)">Recherche du GPS…</span></div>'
    + '<div class="col center" style="gap:2px;margin-top:6px"><span class="num" id="lv-time" style="font-size:72px;line-height:1">0:00</span><span class="small mut">temps</span></div>'
    + '<div class="stats3 glass card" style="padding:16px 6px"><div><span class="num" id="lv-d" style="font-size:30px">0,00</span><span class="small mut">km</span></div>'
    + '<div><span class="num" id="lv-avg" style="font-size:24px">–:––</span><span class="small mut">allure moy.</span></div>'
    + '<div><span class="num" id="lv-cur" style="font-size:24px">–:––</span><span class="small mut">allure actuelle</span></div></div>'
    + '<section class="glass card col" style="gap:12px"><div class="row between"><span class="h2">Le lièvre</span><span class="small mut">' + paceTxt(live.hare) + ' /km</span></div>'
    + '<div class="hare"><i class="hare-line"></i><b id="lv-hare" class="hare-dot"></b><b id="lv-me" class="me-dot"></b></div><div class="row between small mut" style="margin-top:-6px"><span>Derrière</span><span><b style="color:var(--violet)">Toi</b> · <b style="color:var(--gold)">Lièvre</b></span><span>Devant</span></div>'
    + '<span class="h2" id="lv-gap" style="text-align:center">Au départ</span></section>'
    + (live.goal ? '<div class="col" style="gap:6px"><div class="row between"><span class="small mut">Objectif ' + live.goal + ' km</span><span class="small mut" id="lv-left"></span></div><div class="bar"><div id="lv-goal" style="width:0%"></div></div></div>' : '')
    + '<div class="col" id="lv-splits" style="gap:4px"></div>'
    + '<div class="row"><button type="button" class="pill glass grow big" data-act="run-pause" id="lv-pause">' + (live.pauseAt ? 'Reprendre' : 'Pause') + '</button>'
    + '<button type="button" class="pill gold-btn grow big" data-act="run-stop">Terminer</button></div>';
  sheet(h, 1, 'full');
  updateLive();
  runBar();
}

// Petite barre en haut quand la fenêtre de la course est fermée : la course continue, un toucher pour y revenir.
function runBar() {
  let b = $('runbar');
  const show = live && !live.done && !$('lv-time');
  if (!show) { if (b) b.remove(); return; }
  if (!b) { b = document.createElement('button'); b.type = 'button'; b.id = 'runbar'; b.className = 'runbar'; b.dataset.act = 'gps'; document.body.appendChild(b); }
  b.innerHTML = '<i></i><span class="grow">Course en cours</span><span class="num">' + (Math.floor(live.d / 10) / 100).toFixed(2).replace('.', ',') + ' km · ' + mmss(elapsed()) + '</span>';
}

function updateLive() {
  if (!live || !$('lv-time')) return;
  const t = elapsed(), km = live.d / 1000;
  $('lv-time').textContent = mmss(t);
  $('lv-d').textContent = (Math.floor(km * 100) / 100).toFixed(2).replace('.', ',');
  $('lv-avg').textContent = km > 0.05 ? paceTxt(t / km) : '–:––';
  $('lv-cur').textContent = paceTxt(curPace());
  const st = $('gps-st');
  if (st) { st.textContent = live.pauseAt ? 'En pause' : live.err ? live.err : live.acc ? 'GPS ± ' + live.acc + ' m' : 'Recherche du GPS…'; st.style.color = live.acc && live.acc <= 20 ? 'var(--vert)' : 'var(--mut)'; }
  // Piste : 400 m autour de toi, le lièvre devant ou derrière.
  const hareD = t / live.hare * 1000;
  const gapM = live.d - hareD, gapS = km * live.hare - t;
  const pos = (m) => Math.max(4, Math.min(96, 50 + m / 4));
  $('lv-me').style.left = '50%';
  $('lv-hare').style.left = pos(hareD - live.d) + '%';
  const g = $('lv-gap');
  if (t < 5) g.textContent = 'Au départ';
  else if (Math.abs(gapS) < 2) { g.textContent = 'Au niveau du lièvre'; g.style.color = 'var(--txt)'; }
  else if (gapS > 0) { g.textContent = mmss(gapS) + ' d’avance · ' + Math.round(gapM) + ' m'; g.style.color = 'var(--vert)'; }
  else { g.textContent = mmss(-gapS) + ' de retard · ' + Math.round(-gapM) + ' m'; g.style.color = 'var(--rouge)'; }
  if (live.goal && $('lv-goal')) { $('lv-goal').style.width = Math.min(100, km / live.goal * 100) + '%'; $('lv-left').textContent = km >= live.goal ? 'Atteint' : 'Encore ' + fr(live.goal - km, 2) + ' km'; }
  const sp = $('lv-splits');
  if (sp && sp.childElementCount !== live.splits.length) sp.innerHTML = live.splits.map((x, i) => '<div class="row between small"><span class="mut">Km ' + (i + 1) + '</span><span class="num">' + mmss(x) + '</span></div>').join('');
}

// La course enregistrée comme une séance. Elle a son identifiant dès le départ : impossible de l'enregistrer deux fois.
function runWorkout(L, end) {
  const t = Math.round(((L.pauseAt || end) - L.started - (L.paused || 0)) / 1000), d = Math.round(L.d / 10) / 100;
  const w = { id: L.id || 'r' + L.started, title: 'Course', start: L.started, end, gps: true, exercises: [{ name: 'Running', sets: [{ d, t, done: true }] }] };
  if (L.splits && L.splits.length) w.splits = L.splits.map((x) => Math.round(x));
  if (L.path && L.path.length >= 2) { const P = L.path, k = Math.ceil(P.length / 600); w.path = P.filter((_, i) => i % k === 0 || i === P.length - 1); }
  return w;
}
// Enregistre pour de bon, et vérifie que c'est bien écrit dans le téléphone avant d'effacer la copie de secours.
function commit(w) {
  if (!state.workouts.some((x) => x.id === w.id)) state.workouts.push(w);
  save();
  const ok = isStored(w.id);
  if (ok) forget();
  return ok;
}
function done(w) {
  const ok = commit(w);
  const { d, t } = w.exercises[0].sets[0];
  closeSheet(); runBar(); render();
  if (!ok) { toast('Course gardée à part : le téléphone manque de place. Libère de l’espace, elle sera enregistrée à la prochaine ouverture.'); return; }
  toast(fr(d) + ' km en ' + dur(t) + ' · +' + (Math.round(d * 20) + 50) + ' XP', true);
  burst();
}

function stop(saveIt) {
  if (!live) return;
  clearInterval(live.timer);
  try { navigator.geolocation.clearWatch(live.watch); } catch (e) { /* rien */ }
  try { if (lock) lock.release(); } catch (e) { /* rien */ }
  const L = live;
  if (saveIt && L.d >= 50) {
    keep(); // une dernière copie, au cas où l'enregistrement plante
    L.done = true;
    const w = runWorkout(L, Date.now());
    say('Course terminée. ' + fr(w.exercises[0].sets[0].d) + ' kilomètres en ' + spokenTime(w.exercises[0].sets[0].t) + '.');
    live = null;
    done(w);
    return;
  }
  L.done = true;
  live = null;
  forget();
  closeSheet(); runBar();
  if (saveIt) toast('Course trop courte : rien n’est enregistré');
}

// ---------- Retrouver une course interrompue ----------
function sheetRecover(R) {
  const gone = Date.now() - (R.saved || R.started);
  const can = gone < RESUME_MAX && !!navigator.geolocation;
  const t = Math.round(((R.pauseAt || R.saved || R.started) - R.started - (R.paused || 0)) / 1000);
  const hh = new Date(R.started).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }).replace(':', ' h ');
  let h = '<div class="col" style="gap:6px"><span class="label violet">Course en direct</span><h1 class="h1">Ta course n’est pas terminée</h1>'
    + '<span class="small" style="color:var(--soft)">Commencée à ' + hh + ' : l’app a été fermée pendant que tu courais. Rien n’est perdu jusqu’ici.</span></div>'
    + '<div class="stats3 glass card"><div><span class="num" style="font-size:24px">' + fr(Math.round(R.d / 10) / 100) + '</span><span class="small mut">km</span></div><div><span class="num" style="font-size:24px">' + mmss(t) + '</span><span class="small mut">temps</span></div><div><span class="num" style="font-size:24px">' + (R.splits || []).length + '</span><span class="small mut">km entiers</span></div></div>';
  if (can) h += '<button type="button" class="pill gold-btn wide big" data-act="run-resume">Reprendre la course</button><span class="small mut" style="text-align:center">Le chrono continue depuis ton départ ; la distance courue pendant la coupure est ajoutée en ligne droite.</span>';
  h += '<button type="button" class="pill ' + (can ? 'glass' : 'gold-btn') + ' wide" data-act="run-keep">Enregistrer telle quelle</button>'
    + '<button type="button" class="pill sm glass wide" data-act="run-drop" style="color:var(--mut)">Supprimer cette course</button>';
  sheet(h, 1, 'full');
}
function recoverLater() {
  const R = savedRun();
  if (!R || live) return;
  if (state.workouts.some((w) => w.id === (R.id || 'r' + R.started))) { forget(); return; } // déjà enregistrée
  setTimeout(() => { if (!live && savedRun() && !$('sheet').firstElementChild) sheetRecover(R); }, 1200);
}
recoverLater();

// Retour dans l'app : l'écran allumé se perd en arrière-plan, on le redemande. Départ en arrière-plan : une copie.
document.addEventListener('visibilitychange', () => {
  if (!live || live.done) return;
  if (document.hidden) keep(); else { keepScreen(); updateLive(); runBar(); }
});
window.addEventListener('pagehide', () => keep());

Object.assign(ACTIONS, {
  gps: () => sheetGps(),
  hare: (el) => { ui.hare = Math.max(150, Math.min(900, (ui.hare || bestPace()) + Number(el.dataset.d))); sheetGps(); },
  'hare-set': (el) => { ui.hare = Number(el.dataset.v); sheetGps(); },
  'run-goal': (el) => { ui.runGoal = Number(el.dataset.v); sheetGps(); },
  'run-iv': (el) => { ui.runIv = Number(el.dataset.v); sheetGps(); },
  'run-voice': () => { state.settings.runVoice = state.settings.runVoice === false; save(); sheetGps(); },
  'run-start': () => start(),
  'run-resume': () => {
    const R = savedRun();
    if (!R) { closeSheet(); return; }
    live = Object.assign(R, { done: false, win: [], ahead: null, err: '' });
    delete live.saved;
    if (!live.id) live.id = 'r' + live.started;
    say('On reprend.');
    run();
  },
  'run-keep': () => {
    const R = savedRun();
    if (!R) { closeSheet(); return; }
    if (R.d < 50) { forget(); closeSheet(); toast('Course trop courte : rien n’est enregistré'); return; }
    done(runWorkout(R, R.saved || Date.now()));
  },
  'run-drop': () => { if (!confirm('Supprimer cette course ? Elle ne sera pas enregistrée.')) return; forget(); closeSheet(); },
  'run-pause': () => {
    if (!live) return;
    if (live.pauseAt) { live.paused += Date.now() - live.pauseAt; live.pauseAt = 0; live.win = []; say('Reprise.'); }
    else { live.pauseAt = Date.now(); say('Pause.'); }
    keep();
    const b = $('lv-pause'); if (b) b.textContent = live.pauseAt ? 'Reprendre' : 'Pause';
    updateLive();
  },
  'run-stop': () => {
    if (!live) return;
    if (live.d < 50) { if (confirm('Moins de 50 mètres : arrêter sans enregistrer ?')) stop(false); return; }
    if (confirm('Terminer et enregistrer la course ?')) stop(true);
  },
});

// Dessin du tracé d'une course (sans carte : juste ta ligne, départ en vert, arrivée en or).
export function routeSvg(path) {
  if (!path || path.length < 2) return '';
  const lat0 = path[0][0] * Math.PI / 180, k = Math.cos(lat0);
  const pts = path.map(([la, lo]) => [lo * k, -la]);
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
  const W = 320, H = 220, pad = 16;
  const sc = Math.min((W - 2 * pad) / Math.max(1e-9, maxX - minX), (H - 2 * pad) / Math.max(1e-9, maxY - minY));
  const ox = (W - (maxX - minX) * sc) / 2, oy = (H - (maxY - minY) * sc) / 2;
  const P = pts.map(([x, y]) => [(ox + (x - minX) * sc).toFixed(1), (oy + (y - minY) * sc).toFixed(1)]);
  const line = P.map((p) => p.join(',')).join(' ');
  const a = P[0], b = P[P.length - 1];
  return '<svg class="route" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Tracé de la course"><defs><filter id="rglow" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="3"/></filter></defs>'
    + '<polyline points="' + line + '" fill="none" stroke="#8468E8" stroke-opacity="0.55" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" filter="url(#rglow)"/>'
    + '<polyline points="' + line + '" fill="none" stroke="#C9BBFF" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" pathLength="100" class="rline"/>'
    + '<circle cx="' + a[0] + '" cy="' + a[1] + '" r="6" fill="#4CC59A" stroke="#0D0A18" stroke-width="2"/><circle cx="' + b[0] + '" cy="' + b[1] + '" r="6" fill="#D8BD82" stroke="#0D0A18" stroke-width="2"/></svg>';
}
