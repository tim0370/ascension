// Strava : la course enregistrée par Strava (GPS en arrière-plan, écran éteint, musique devant) arrive toute seule dans Drengr.
// La liaison passe par le programme Cloudflare (ascension-push), qui garde le code secret de Strava et les clés d'accès.
// Dans le téléphone : seulement settings.strava = { id, on, name, last, at } (id tiré au hasard, jamais de mot de passe).
import { apresIntro } from './soleil.js';
import { state, save, fr, dur, clock, dedupRuns } from './store.js';
import { demande, $, esc, ACTIONS, ICON, sheet, toast, burst, recordFx } from './ui.js';

const API = 'https://ascension-push.tim0370.workers.dev';
const WAIT = 10 * 60e3; // une vérification toutes les 10 minutes au plus
const S = () => state.settings.strava || null;
export const stravaOn = () => !!(S() && S().on);
const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(20)), (b) => (b % 36).toString(36)).join('');

// text/plain : pas de requête préalable (même raison que les notifications, voir notif.js).
async function call(path, body) {
  const r = await fetch(API + '/strava/' + path, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify(body) });
  return r.json().catch(() => ({ err: 'json' }));
}

// Tracé Strava (format « polyline » de Google) → [[lat, lon]…], 600 points au plus, comme la course GPS de Drengr.
export function decodePoly(str) {
  const out = [];
  let i = 0, lat = 0, lon = 0;
  while (i < (str || '').length) {
    for (let k = 0; k < 2; k++) {
      let b, sh = 0, res = 0;
      do { b = str.charCodeAt(i++) - 63; res |= (b & 31) << sh; sh += 5; } while (b >= 32 && i < str.length);
      const d = res & 1 ? ~(res >> 1) : res >> 1;
      if (k === 0) lat += d; else lon += d;
    }
    out.push([lat / 1e5, lon / 1e5]);
  }
  const k = Math.ceil(out.length / 600) || 1;
  return out.filter((_, j) => j % k === 0 || j === out.length - 1);
}

const isRunW = (w) => w.exercises.length && w.exercises.every((e) => e.name === 'Running');
// Ajoute (ou complète) une course Strava. Renvoie 'new', 'upd' ou ''.
export function addRun(r) {
  if (!r || !r.sid || !(r.d > 0) || !r.start) return '';
  const d = Math.round(r.d / 10) / 100, t = Math.round(r.moving || r.elapsed || 0);
  const splits = (r.splits || []).map((x) => Math.round(x)).filter((x) => x > 0);
  const path = r.poly ? decodePoly(r.poly) : [];
  const id = 's' + r.sid;
  let w = state.workouts.find((x) => x.id === id || x.sid === String(r.sid));
  if (w) { // déjà là : on complète seulement ce qui manquait (temps par km, tracé complet)
    let ch = false;
    if (splits.length && !(w.splits && w.splits.length)) { w.splits = splits; ch = true; }
    if (path.length > (w.path || []).length) { w.path = path; w.gps = true; ch = true; }
    if (r.elev != null && w.elev == null) { w.elev = r.elev; ch = true; }
    return ch ? 'upd' : '';
  }
  // La même sortie déjà notée dans Drengr (course GPS coupée, ou notée à la main) : Strava la remplace, sans doublon.
  w = state.workouts.find((x) => isRunW(x) && x.src !== 'strava' && Math.abs(x.start - r.start) < 90 * 60e3);
  const fresh = !w;
  if (!w) { w = { id, title: 'Course', start: r.start }; state.workouts.push(w); }
  Object.assign(w, { src: 'strava', sid: String(r.sid), sname: String(r.name || '').slice(0, 80), end: w.start + Math.round((r.elapsed || t) * 1000), exercises: [{ name: 'Running', sets: [{ d, t, done: true }] }] });
  if (splits.length) w.splits = splits; else delete w.splits;
  if (path.length >= 2) { w.path = path; w.gps = true; }
  if (r.elev != null) w.elev = r.elev;
  return fresh ? 'new' : 'upd';
}

// v94 : la course qui vient d'arriver bat-elle ton 5 km ou ton 10 km ? (temps ramené à la distance exacte)
export function runRecord(id) {
  const all = state.workouts.flatMap((w) => w.exercises.filter((e) => e.name === 'Running').flatMap((e) => e.sets.map((x) => ({ id: w.id, d: x.d || 0, t: x.t || 0 })))).filter((x) => x.d > 0 && x.t > 0);
  for (const D of [10, 5]) {
    const at = (l) => Math.min(...l.filter((x) => x.d >= D).map((x) => Math.round((x.t / x.d) * D)));
    const mine = at(all.filter((x) => x.id === id)), old = at(all.filter((x) => x.id !== id));
    if (isFinite(mine) && isFinite(old) && mine < old) return { name: D + ' km', now: clock(mine), old: clock(old), gain: (old - mine) + ' s de moins' };
  }
  return null;
}

// Va chercher les nouvelles courses. force = tout de suite (bouton), sinon au plus toutes les 10 minutes.
let busy = false;
export async function stravaSync(force) {
  const s = S();
  if (!s || !s.on || busy || (!force && Date.now() - (s.at || 0) < WAIT) || navigator.onLine === false) return 0;
  busy = true;
  let added = 0, upd = 0, lastNew = null;
  try {
    s.at = Date.now();
    // Première fois : tout l'historique Strava (sans le détail, pour ne pas dépasser la limite de Strava),
    // puis les 2 dernières semaines avec le détail (temps par km, tracé complet).
    // v81 : une fois, tout l'historique de nouveau pour récupérer le dénivelé des courses déjà importées.
    const passes = s.last ? (s.ev ? [] : [{ after: 0, detail: false }]).concat([{ after: Math.floor(s.last / 1000) - 6 * 3600, detail: true }]) : [{ after: 0, detail: false }, { after: Math.floor(Date.now() / 1000) - 14 * 86400, detail: true }];
    let okAll = true;
    for (const p of passes) {
      for (let page = 1; page <= 10; page++) {
        const res = await call('runs', { id: s.id, after: p.after, page, detail: p.detail });
        if (res.linked === false) { s.on = false; s.lost = true; break; }
        if (!res.runs) { okAll = false; break; } // Strava ne répond pas : on réessaiera plus tard
        for (const r of res.runs) {
          const k = addRun(r);
          if (k === 'new') { added++; if (!lastNew || r.start > lastNew.start) lastNew = r; }
          if (k === 'upd') upd++;
          s.last = Math.max(s.last || 0, r.start);
        }
        if (!res.more) break;
      }
      if (!s.on) break;
    }
    if (okAll && s.on) s.ev = 1;
    if (added) dedupRuns();
    if (added || upd || s.lost) state.workouts.sort((a, b) => a.start - b.start);
    save();
    const rec = added === 1 && !state.active ? runRecord('s' + lastNew.sid) : null;
    if (rec) recordFx(rec);
    else if (s.lost) toast('Strava n’est plus relié : relie-le de nouveau dans les Réglages');
    else if (added === 1 && lastNew) { toast('Course Strava ajoutée : ' + fr(Math.round(lastNew.d / 10) / 100) + ' km en ' + dur(Math.round(lastNew.moving || 0)), true); burst(); }
    else if (added > 1) toast(added + ' courses Strava ajoutées', true);
  } catch (e) { console.error('strava', e); } finally { busy = false; }
  return added + upd;
}

// ---------- La fenêtre Strava (Réglages, et depuis l'onglet Course) ----------
let layer = 0, poll = null;
function html() {
  const s = S();
  let h = '<div class="col" style="gap:6px" id="stravasheet"><span class="label violet">Course</span><h1 class="h1">Strava</h1>';
  if (s && s.on) {
    const n = state.workouts.filter((w) => w.src === 'strava').length;
    h += '<span class="small" style="color:var(--soft)">Relié' + (s.name ? ' au compte de ' + esc(s.name) : '') + '. Enregistre tes courses avec Strava comme d’habitude : elles arrivent ici toutes seules quand tu ouvres Drengr.</span></div>'
      + '<section class="glass card col" style="gap:6px"><span class="h2">' + n + ' course' + (n > 1 ? 's' : '') + ' venue' + (n > 1 ? 's' : '') + ' de Strava</span><span class="small mut">' + (s.at ? 'Dernière vérification : ' + new Date(s.at).toLocaleString('fr-FR', { weekday: 'long', hour: '2-digit', minute: '2-digit' }) : 'Pas encore vérifié') + '</span></section>'
      + '<span class="small mut">Elles comptent dans ta semaine, ta flamme, ton XP, tes records et tes objectifs, et le coach les lit avec tes séances. Une course notée à la main pour la même sortie est remplacée par celle de Strava.</span>'
      + '<button type="button" class="pill gold-btn wide" data-act="strava-sync">Vérifier maintenant</button>'
      + '<button type="button" class="pill sm glass wide" data-act="strava-unlink" style="color:var(--mut)">Délier Strava</button>';
  } else {
    h += '<span class="small" style="color:var(--soft)">' + (s && s.lost ? 'La liaison a été coupée (depuis Strava, ou elle a expiré). Relie-le de nouveau : tes courses déjà importées restent là.' : 'Strava garde le GPS même quand l’écran est éteint ou que ta musique est devant. Tu cours avec Strava, et la course arrive toute seule dans Drengr : ta semaine, ta flamme, ton XP, tes records et le coach la comptent.') + '</span></div>'
      + '<section class="glass card col" style="gap:8px"><span class="label">Comment ça marche</span>'
      + '<span class="small" style="color:var(--soft)">1. Touche le bouton : la page de Strava s’ouvre.</span>'
      + '<span class="small" style="color:var(--soft)">2. Accepte, en laissant cochée la case des activités.</span>'
      + '<span class="small" style="color:var(--soft)">3. Reviens dans Drengr : c’est relié, tes courses Strava arrivent (même les anciennes).</span></section>'
      + '<button type="button" class="pill gold-btn wide" data-act="strava-link">' + (poll ? 'J’attends Strava…' : 'Relier mon compte Strava') + '</button>'
      + '<span class="small mut" style="text-align:center">Drengr ne voit que tes activités, jamais ton mot de passe.</span>';
  }
  return h;
}
function redraw() { const b = $('stravasheet'); if (b) sheetStrava(layer === 2); }
export function sheetStrava(l2) {
  layer = l2 ? 2 : 0;
  sheet(html() + (l2 ? '<button type="button" class="pill sm glass wide" data-act="close2">Retour</button>' : '<button type="button" class="pill sm glass wide" data-act="close">Fermer</button>'), l2 ? 2 : undefined);
}

// Après « Relier » : on demande au serveur, toutes les 3 secondes pendant 3 minutes, si Strava a répondu.
async function check() {
  const s = S();
  if (!s || s.on || !s.id) return false;
  try {
    const r = await call('state', { id: s.id });
    if (r.linked) {
      Object.assign(s, { on: true, name: r.name || '', lost: false });
      delete s.last; // tout l'historique la première fois
      save(); stopPoll();
      toast('Strava est relié', true);
      redraw();
      stravaSync(true).then((n) => { redraw(); if (n) import('./app.js').then((a) => a.render()); });
      return true;
    }
  } catch (e) { /* pas de réseau */ }
  return false;
}
function stopPoll() { if (poll) { clearInterval(poll); poll = null; } }
function startPoll() {
  stopPoll();
  const t0 = Date.now();
  poll = setInterval(() => { if (Date.now() - t0 > 180e3) { stopPoll(); redraw(); return; } check(); }, 3000);
}

Object.assign(ACTIONS, {
  'strava-open': (el) => sheetStrava(el && el.dataset && el.dataset.l2),
  'strava-link': () => {
    if (!state.settings.strava || !state.settings.strava.id || state.settings.strava.on) state.settings.strava = { id: newId(), on: false };
    save();
    // Nouvel onglet : l'app reste ouverte derrière et voit la liaison arriver.
    const url = API + '/strava/start?id=' + state.settings.strava.id;
    const w = window.open(url, '_blank');
    if (!w) location.href = url;
    startPoll(); redraw();
  },
  'strava-sync': async (el) => { if (el) el.textContent = 'Vérification…'; const n = await stravaSync(true); redraw(); if (n) import('./app.js').then((a) => a.render()); else if (stravaOn()) toast('Aucune nouvelle course sur Strava'); },
  'strava-unlink': async () => {
    if (!(await demande('Délier Strava ?', { texte: 'Les courses déjà importées restent dans ton historique.', oui: 'Délier', danger: true }))) return;
    const s = S();
    try { if (s) await call('unlink', { id: s.id }); } catch (e) { /* on délie quand même ici */ }
    state.settings.strava = null; save(); redraw(); toast('Strava délié');
  },
});

// Retour dans l'app (après la page Strava, ou après une course) : on vérifie.
document.addEventListener('visibilitychange', () => {
  if (document.hidden) return;
  const s = S();
  if (s && !s.on && s.id && !s.lost) check();
  else if (stravaOn()) stravaSync().then((n) => { if (n) import('./app.js').then((a) => a.render()); });
});
// À l'ouverture de l'app.
apresIntro(() => setTimeout(() => { if (stravaOn()) stravaSync().then((n) => { if (n) import('./app.js').then((a) => a.render()); }); }, 600));
