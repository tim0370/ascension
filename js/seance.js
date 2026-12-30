// Tout ce qui concerne une séance : routines, échauffement, vue d'ensemble, exercice en grand,
// repos, choix et fiche d'un exercice, modification d'une routine ou d'une séance passée, bilan de fin.
import { CALI, caliOn, caliPrep } from './cali.js';
import { EXOS, FICHES, WARMUP, GROUPES, AKA } from './data.js';
import { weekCard } from './semaine.js';
import { figure } from './anim.js';
import { progCard, progDone, progPlan, progOn, stepEntry, stepUp, nextStep, curStep, stepDesc, STEPS, modelMin } from './programme.js';
import { predictions, whenTxt, checkin, dayKey } from './forme.js';
import { p30Done } from './prog30.js';
import { monthAgo } from './coach.js';
import { camOk } from './camera.js';
import { TESTS, percentile } from './test.js';
import { dailyQuests, feats } from './quetes.js';
import { beep, wakeAudio } from './sound.js';
import { bodyLog } from './stats.js';
import { season, TIER_XP, TIERS } from './saison.js';
import { petit,
  state, save, exoName, lastSets, kindOf, sorted, xpOf, totalXp, levelInfo, countPrs, isRecord, bestBefore,
  fr, dur, clock, dateFr, setText, isBand, exoHistory, routines, measureOf, lestOf, restOf, setPref, prefOf,
} from './store.js';
import { hint, buzz, $, esc, norm, clean, plural, toNum, ui, ACTIONS, ICON, checkDark, toast, sheet, closeSheet, closeSheet2, closeBtn, burst, recordFx, setsSummary, chartSvg, xpFly, levelUp as levelUp_ } from './ui.js';
import { render, sheetDetail } from './app.js';

const curExo = () => state.active && state.active.exercises[state.active.idx];
const curSet = () => { const ex = curExo(); return ex && ex.sets[state.active.setIdx]; };
const exDone = (ex) => ex.sets.length > 0 && ex.sets.every((s) => s.done);
const firstTodo = (ex) => { const i = ex.sets.findIndex((s) => !s.done); return i < 0 ? Math.max(0, ex.sets.length - 1) : i; };
// Duel contre le fantôme : 1 = battu, 0 = égalité, -1 = il est devant. Le lest compte (environ 70 kg de poids du corps).
const ghostOf = (ex, i) => ex.ghost && ex.ghost.length ? ex.ghost[Math.min(i, ex.ghost.length - 1)] : null;
function duel(s, g) {
  const v = (x) => (x.r || x.t || 0) * (70 + (x.w || 0)) / 70;
  const a = v(s), b = v(g);
  return a > b + 0.01 ? 1 : a < b - 0.01 ? -1 : 0;
}
const chipLabel = (name, s) => (measureOf(name) === 'time' ? (s.t || 0) + ' s' : String(s.r || 0)) + (s.fail ? '<i class="failmark" aria-label="jusqu’à l’échec"></i>' : '') + (s.drop ? '<i class="dropmark" aria-label="dégressive"></i>' : '');
const top = () => window.scrollTo(0, 0);

// ---------- Routines ----------
// La routine à proposer : celle qui n'a pas été faite la dernière fois.
export function nextRoutine() {
  const all = routines();
  if (!all.length) return null;
  const last = sorted().find((w) => all.some((r) => norm(r.title) === norm(w.title)));
  if (!last) return all[0];
  const i = all.findIndex((r) => norm(r.title) === norm(last.title));
  return all[(i + 1) % all.length];
}

// Durée habituelle d'une routine, d'après la dernière fois.
export function usualTime(r) {
  const last = sorted().find((w) => norm(w.title) === norm(r.title) && w.end > w.start);
  return last && last.end - last.start >= 300000 ? 'environ ' + dur(Math.round((last.end - last.start) / 300000) * 300) : plural(r.exercises.reduce((n, e) => n + e.sets.length, 0), 'série', 'séries');
}

// Fenêtre « Mes routines » : tes anciennes routines, en secours, et la séance libre.
// Sans programme guidé : la grande carte de l'accueil et de l'onglet Séance montre tes routines.
export function routinesCard() {
  const list = routines();
  let h = '<section class="cta hud" style="display:flex;flex-direction:column;gap:12px"><div class="col" style="gap:4px"><span class="label violet">Tes séances</span><span class="h1">' + (list.length ? 'Choisis ta séance' : 'Crée ta première séance') + '</span>'
    + '<span class="small" style="color:var(--soft)">' + (list.length ? 'Touche une routine pour la voir, la modifier ou la commencer.' : 'Une routine = ta liste d’exercices. Tu la refais quand tu veux.') + '</span></div>';
  if (list.length) h += '<div class="list">' + list.map((r) => '<div class="item rtrow"><button type="button" class="col grow rtopen" data-act="routine" data-id="' + esc(r.id) + '" style="gap:2px"><span style="font-weight:600">' + esc(r.label) + '</span><span class="small mut">' + plural(r.exercises.length, 'exercice', 'exercices') + ' · ' + usualTime(r) + '</span></button><button type="button" class="pill sm gold-btn" data-act="start" data-id="' + esc(r.id) + '">Commencer</button></div>').join('') + '</div>';
  h += '<div class="row"><button type="button" class="pill glass grow" data-act="new-routine" style="white-space:nowrap;padding-inline:12px">' + ICON.plus + 'Nouvelle routine</button><button type="button" class="pill gold-btn grow" data-act="start" data-id="">Séance libre</button></div></section>';
  return h;
}

function sheetRoutines() {
  let h = '<div class="col"><span class="label">' + (progOn() ? 'En secours' : 'Tes séances') + '</span><h1 class="h1">Mes routines</h1><span class="small mut">' + (progOn() ? 'Le programme choisit ta séance. Tes routines restent ici si tu veux en faire une.' : 'Touche une routine pour la voir, la modifier ou la commencer.') + '</span></div><div class="list">';
  for (const r of routines()) {
    h += '<button type="button" class="item" data-act="routine" data-id="' + esc(r.id) + '"><div class="col grow" style="gap:2px"><span style="font-weight:600">' + esc(r.label) + '</span><span class="small mut">' + plural(r.exercises.length, 'exercice', 'exercices') + ' · ' + usualTime(r) + '</span></div>' + ICON.chev + '</button>';
  }
  h += '</div><div class="row"><button type="button" class="pill glass grow" data-act="new-routine">Nouvelle routine</button><button type="button" class="pill glass grow" data-act="start" data-id="">Séance libre</button></div>'
    + '<button type="button" class="pill sm glass wide" data-act="close" style="color:var(--mut)">Fermer</button>';
  sheet(h);
}

export function sheetRoutine(id) {
  const r = routines().find((x) => x.id === id);
  if (!r) return;
  const last = sorted().find((w) => norm(w.title) === norm(r.title));
  const count = state.workouts.filter((w) => norm(w.title) === norm(r.title)).length;
  const warm = !!state.settings.warm;
  let h = '<div class="col"><span class="label">' + plural(r.exercises.length, 'exercice', 'exercices') + ' · ' + usualTime(r) + '</span><h1 class="h1">' + esc(r.label) + '</h1>'
    + '<span class="small mut">' + (last ? 'Faite ' + count + ' fois · dernière fois ' + dateFr(last.start) : 'Jamais faite pour le moment') + '</span></div><div class="list">'
    + r.exercises.map((e, i) => '<button type="button" class="item" data-act="exo" data-name="' + esc(e.name) + '"><span class="num dim" style="width:20px">' + (i + 1) + '</span><div class="col grow" style="gap:2px"><span style="font-weight:600">' + esc(exoName(e.name)) + '</span><span class="small mut">' + esc(setsSummary(e.sets)) + '</span></div>' + ICON.chev + '</button>').join('')
    + '</div>' + (r.exercises.length ? '' : '<span class="mut">Cette routine est vide, ajoute des exercices.</span>');
  if (!state.active && r.exercises.length) {
    h += '<button type="button" class="pill sm glass wide' + (warm ? ' on' : '') + '" data-act="toggle-warm" data-id="' + esc(r.id) + '">' + (warm ? 'Échauffement guidé : oui' : 'Échauffement guidé : non') + '</button>'
      + '<div class="row"><button type="button" class="pill glass grow" data-act="start" data-id="' + esc(r.id) + '" data-express="1">Express</button>'
      + '<button type="button" class="pill gold-btn grow" data-act="start" data-id="' + esc(r.id) + '">Commencer</button></div>'
      + '<span class="small mut" style="text-align:center">Express : la même séance en version courte, quand tu n’as pas le temps.</span>';
  }
  h += '<div class="row"><button type="button" class="pill sm glass grow" data-act="edit-routine" data-id="' + esc(r.id) + '">Modifier les exercices</button><button type="button" class="pill sm glass grow" data-act="close" style="color:var(--mut)">Fermer</button></div>';
  sheet(h);
}

// ---------- Démarrer ----------
// Prépare un exercice pour la séance : valeurs de la dernière fois, et un objectif un cran au-dessus.
function buildExo(name, sets, title, ref) {
  if (title === 'Full Body') title = ''; // v89 : séance qui change chaque semaine, on compare à la dernière fois de l'exercice
  const last = title && sorted().find((w) => norm(w.title) === norm(title) && w.exercises.some((e) => e.name === name));
  const prev = ref || (last ? last.exercises.find((e) => e.name === name).sets : lastSets(name));
  const time = measureOf(name) === 'time';
  const lastEx = last ? last.exercises.find((e) => e.name === name) : (sorted().find((w) => w.exercises.some((e) => e.name === name)) || { exercises: [] }).exercises.find((e) => e.name === name);
  const feel = lastEx && lastEx.feel; // 'f' facile, 'b' bien, 'd' très dur
  const plus = feel === 'f' ? 2 : feel === 'd' ? 0 : 1;
  const topR = prev ? Math.max(0, ...prev.map((x) => x.r || 0)) : 0;
  let coach = '';
  if (feel === 'f') coach = 'C’était facile la dernière fois : vise ' + (time ? '10 s' : '2 répétitions') + ' de plus.';
  else if (feel === 'd') coach = 'Tu avais trouvé ça très dur : refais pareil, mais plus propre.';
  if (!time && lestOf(name) && topR >= 12 && feel !== 'd') coach = 'Tu passes 12 répétitions : ajoute 2,5 kg de lest et repars autour de 8.';
  return {
    name, coach, lastFeel: feel || '',
    sets: sets.map((s, i) => { const p = (prev && (prev[i] || prev[prev.length - 1])) || s; return { r: time ? 0 : (p.r || s.r || 0), w: p.w || s.w || 0, t: time ? (p.t || s.t || 0) : 0, done: false }; }),
    goals: sets.map((s, i) => { const p = prev && (prev[i] || prev[prev.length - 1]); if (!p) return null; if (time) return p.t ? { t: p.t + 5 * plus } : null; return p.r ? { r: p.r + plus } : null; }),
    prev: prev ? prev.map((s) => setText(s, name)).join(', ') : '',
    // Le fantôme : ce que tu as fait la dernière fois, série par série.
    ghost: prev ? prev.map((x) => ({ r: x.r || 0, w: x.w || 0, t: x.t || 0 })) : null,
    // La note laissée la dernière fois sur cet exercice revient toute seule.
    note: (() => { const w = sorted().find((x) => x.exercises.some((e) => e.name === name && e.note)); return w ? w.exercises.find((e) => e.name === name && e.note).note : ''; })(),
  };
}

// opts.express : version courte (2 séries sur les 4 premiers exercices, 1 sur les autres).
export function startWorkout(id, opts) {
  const o = opts || {};
  const routine = routines().find((r) => r.id === id);
  const a = { title: routine ? routine.title : 'Séance libre', label: routine ? routine.label : 'Séance libre', routineId: routine ? routine.id : null, start: Date.now(), view: 'list', idx: 0, setIdx: 0, exercises: [], rest: null };
  if (routine) {
    a.exercises = routine.exercises.map((e, i) => buildExo(e.name, o.express ? e.sets.slice(0, i < 4 ? 2 : 1) : e.sets, routine.title, lestRef(e)));
    // v98 : consignes, repos et objectifs écrits dans la routine (calisthénie).
    routine.exercises.forEach((e, i) => {
      const x = a.exercises[i];
      if (routine.fixed) { caliPrep(x, Object.assign({}, e, { sets: e.sets.slice(0, x.sets.length) })); return; }
      if (e.how) x.how = e.how;
      if (e.rest) x.rest = e.rest;
    });
    if (o.express) { a.express = true; a.label += ' · express'; }
    if (state.settings.warm) a.warm = { i: 0, end: Date.now() + WARMUP[0].secs * 1000 };
  }
  state.active = a;
  save();
  closeSheet();
  ui.tab = 'workout';
  ui.enter = true;
  keepAwake();
  render();
  top();
}

// Exercice à étapes (programme A/B) : la charge et la fourchette de l'étape, l'objectif plafonné au haut de la fourchette.
// Nouvelle étape (ou lest plus lourd que la dernière fois) : on repart au bas de la fourchette.
function stepify(ex, pe) {
  const time = measureOf(ex.name) === 'time', f = time ? 't' : 'r', W = (pe.sets[0] && pe.sets[0].w) || 0;
  Object.assign(ex, { step: pe.step, lo: pe.lo, hi: pe.hi, max: !!pe.max, how: pe.how || '', ready: !!pe.ready, stall: !!pe.stall });
  if (pe.rest && !prefOf(ex.name).rest) ex.rest = pe.rest;
  const g = ex.ghost, prevW = g ? Math.max(0, ...g.map((x) => x.w || 0)) : 0;
  const at = (state.settings.stepAt || {})[pe.step] || 0;
  const lastW = sorted().find((w) => w.exercises.some((e) => e.name === ex.name));
  const stepNew = !!(at && lastW && lastW.start < at), heavier = !!g && prevW < W - 0.01;
  const fresh = !g || heavier || stepNew;
  if (fresh) { ex.ghost = null; ex.sets.forEach((x) => { x[f] = pe.lo; x.w = W; }); }
  else ex.sets.forEach((x) => { x.w = Math.max(x.w || 0, W); });
  // Objectif : la dernière fois + 1, plafonné au haut de la fourchette (si tu es déjà au-dessus, garde ton chiffre).
  if (!pe.max) ex.goals = ex.sets.map((x, i) => { const gg = !fresh && ex.goals[i], base = gg && gg[f] ? gg[f] : pe.lo; return { [f]: x[f] >= pe.hi ? x[f] : Math.max(pe.lo, Math.min(pe.hi, base)) }; });
  if (pe.max) ex.coach = '';
  else if (stepNew) ex.coach = 'Nouvelle étape : repars à ' + pe.lo + (time ? ' s' : '') + ', puis monte d’une répétition à chaque séance.';
  else if (heavier) ex.coach = 'Avec ' + String(W).replace('.', ',') + ' kg, plus lourd que la dernière fois (' + (prevW ? String(prevW).replace('.', ',') + ' kg' : 'sans lest') + ') : vise ' + pe.lo + ' à ' + pe.hi + '.';
  else if (pe.ready) ex.coach = 'Haut de la fourchette atteint la dernière fois : tu peux passer à l’étape suivante.';
  else if (pe.stall) ex.coach = 'Bloqué depuis 3 séances : fais la descente en 3 secondes, ou ajoute une série (4 au maximum).';
  else if (/^Tu passes 12/.test(ex.coach || '')) ex.coach = '';
}

// v90 : il fait parfois une séance sans lest (2 grosses séries). Elle ne doit pas servir de repère à la séance lestée suivante :
// on reprend la dernière séance faite au lest prévu (60 jours au plus).
function setsWith(name, ok, days) {
  for (const w of sorted()) {
    if (days && Date.now() - w.start > days * 864e5) return null;
    if (w.quick) continue;
    const e = w.exercises.find((x) => x.name === name), S = e ? e.sets.filter((x) => x.done !== false && !x.drop && (x.r || x.t)) : [];
    if (S.length && S.every(ok)) return S;
  }
  return null;
}
const lestRef = (pe) => {
  const W = pe.sets[0] && pe.sets[0].w;
  if (!W) return null;
  if (pe.step) return setsWith(pe.name, (x) => (x.w || 0) >= W - 0.01, 60);
  const l = lastSets(pe.name); // routine : seulement si la dernière fois était sans lest
  return l && l.every((x) => !x.w) ? setsWith(pe.name, (x) => x.w > 0, 60) : null;
};

// Sans lest aujourd'hui : 2 grosses séries, d'après la dernière fois sans lest (sinon une estimation d'après le lest).
function noLest(ex) {
  const left = ex.sets.filter((x) => !x.done), done = ex.sets.filter((x) => x.done);
  if (!left.length) return;
  ex.avec = { sets: left.map((x) => Object.assign({}, x)), goals: (ex.goals || []).slice(), ghost: ex.ghost, prev: ex.prev, coach: ex.coach, lo: ex.lo, hi: ex.hi, ready: ex.ready, n: done.length };
  const ref = setsWith(ex.name, (x) => !x.w && x.r, 0), g = ex.ghost && ex.ghost[0];
  const w = Math.max(...left.map((x) => x.w || 0)), r0 = (g && g.w >= w ? g.r : left[0].r) || 8;
  const est = Math.max(r0, Math.round(30 * ((1 + r0 / 30) * (70 + w) / 70 - 1)));
  const n = Math.max(done.length ? 1 : 2, Math.min(left.length, 2 - done.length)), old = (k) => (ref[k] || ref[ref.length - 1]).r, at = (k) => (ref ? Math.max(old(k), est) : est); // une vieille séance sans lest peut être dépassée
  const big = Array.from({ length: n }, (_, k) => ({ r: at(k), w: 0, t: 0, done: false }));
  ex.sets = done.concat(big);
  ex.goals = done.map((x, i) => ex.avec.goals[i] || null).concat(big.map((x, k) => ({ r: x.r + (ref && x.r === old(k) ? 1 : 0) })));
  ex.ghost = ref ? done.map((x) => ({ r: x.r || 0, w: x.w || 0, t: 0 })).concat(big.map((x, k) => ({ r: old(k), w: 0, t: 0 }))) : null;
  ex.prev = ref ? ref.map((x) => setText(x, ex.name)).join(', ') + ' sans lest' : '';
  ex.coach = ''; ex.lo = 0; ex.hi = 0; ex.ready = false;
}
function reLest(ex) {
  const o = ex.avec; if (!o) return;
  const done = ex.sets.filter((x) => x.done);
  ex.sets = done.concat(o.sets.slice(Math.max(0, done.length - o.n)));
  for (const k of ['goals', 'ghost', 'prev', 'coach', 'lo', 'hi', 'ready']) ex[k] = o[k];
  delete ex.avec;
}

// Démarre une séance préparée par le programme guidé (programme.js).
// Les exercices tels qu'ils seront dans la séance (charges et objectifs) : sert aussi à l'accueil (v95).
export function preview(p) {
  const L = p.exercises.map((e) => Object.assign(buildExo(e.name, e.sets, p.title, lestRef(e)), e.bloc ? { bloc: e.bloc } : {}, e.alt ? { alt: e.alt } : {}, e.ss ? { ss: true } : {}));
  if (!p.test) p.exercises.forEach((pe, i) => { if (pe.cali) caliPrep(L[i], pe); else if (pe.step) stepify(L[i], pe); });
  else for (const e of L) { for (const x of e.sets) { x.w = 0; x.r = 0; x.t = 0; } e.goals = []; }
  return L;
}
export function startPlan(p) {
  const a = { title: p.title, label: p.label, routineId: null, start: Date.now(), view: 'list', idx: 0, setIdx: 0, rest: null, prog: p.prog,
    exercises: p.exercises.map((e) => Object.assign(buildExo(e.name, e.sets, p.title, lestRef(e)), e.bloc ? { bloc: e.bloc } : {}, e.alt ? { alt: e.alt } : {}, e.ss ? { ss: true } : {})) };
  if (!p.test) p.exercises.forEach((pe, i) => { if (pe.cali) caliPrep(a.exercises[i], pe); else if (pe.step) stepify(a.exercises[i], pe); });
  // Re-test : au poids du corps, et sans objectif affiché (c'est ton max du jour).
  if (p.test) { a.test = true; for (const e of a.exercises) { for (const x of e.sets) x.w = 0; e.goals = e.goals.map(() => null); } }
  if (p.express) a.express = true;
  // Programme de 30 jours : les séries prescrites, pas celles de la dernière fois.
  if (p.p30) { a.p30 = p.p30; if (p.fixed) a.exercises.forEach((e, i) => { const S = p.exercises[i].sets; e.sets = S.map((s) => ({ r: s.r || 0, w: 0, t: s.t || 0, done: false })); e.goals = S.map((s) => (s.t ? { t: s.t } : { r: s.r })); }); if (p.rest) a.exercises.forEach((e) => { e.rest = p.rest; }); a.tip = p.test ? 'Une seule série, au maximum. Ce chiffre sert à calculer tes séries des prochains jours.' : 'Séries prescrites par ton programme de 30 jours : ne va pas jusqu’à l’échec.'; }
  if (p.prog && p.prog.week === 3 && !p.test) a.tip = 'Semaine 3 : dernière série des exercices principaux au maximum.';
  if (p.test && !p.p30) a.tip = 'Re-test : une seule série par exercice, au maximum. 3 minutes de repos entre chaque.';
  if (state.settings.warm) a.warm = { i: 0, end: Date.now() + WARMUP[0].secs * 1000 };
  state.active = a;
  save();
  closeSheet();
  ui.tab = 'workout';
  ui.enter = true;
  keepAwake();
  render();
  top();
}

// ---------- Écrans de séance ----------
export function viewWorkout() {
  const a = state.active;
  if (!a) {
    let h = '<div class="col" style="gap:2px"><span class="small mut">' + (progOn() ? 'Ton programme guidé' : 'Tes routines') + '</span><h1 class="h1">Séance</h1></div>';
    // Séance déjà faite aujourd'hui : la carte montre la suivante, sans pousser à la faire tout de suite.
    const t0 = new Date().setHours(0, 0, 0, 0);
    const doneToday = state.workouts.some((w) => w.start >= t0 && !w.boss && !w.quick && w.exercises.some((e) => e.name !== 'Running'));
    h += progOn() ? progCard(true, doneToday, petit()) + (petit() ? weekCard() : '') : routinesCard();
    // Le reste (routines, séance libre, course) est rangé derrière deux tuiles, pour laisser la place au programme.
    const T = (act, t, label, fig, title, sub) => '<section class="glass tile tap tint figtile ' + t + '" role="button" tabindex="0" data-act="' + act + '"><span class="label violet">' + label + '</span><div class="tilefig">' + figure(fig) + '</div>' + (title ? '<span class="h2">' + title + '</span>' : '') + '<span class="small mut">' + sub + '</span></section>';
    h += '<div class="tiles">' + T('routines', 't-violet', 'Mes routines', 'Triceps Dip', plural(routines().length, 'routine', 'routines'), caliOn() ? 'Calisthénie, séance libre' : 'Full Body, séance libre')
      + (petit() ? '' : T('run', 't-cyan', 'Course', 'Running', 'Mes courses', 'Strava, records, parcours'))
      + (petit() ? '' : T('chrono2', 't-red', 'Chrono', 'Burpee', '4 modes', 'Tabata, EMOM, AMRAP'))
      + T('quick', 't-orange', 'Pompes du jour', 'Push Up', 'Hors séance', 'Une série vite notée') + '</div>'
      + '<section class="glass card row tap tint t-teal" role="button" tabindex="0" data-act="cooldown" style="gap:12px;padding:10px 16px 10px 10px"><div class="tilefig" style="width:96px;flex:none">' + figure('stretch-dog') + '</div><div class="col grow" style="gap:2px"><span style="font-weight:700">Retour au calme</span><span class="small mut">3 minutes d’étirements guidés</span></div>' + ICON.chev + '</section>';
    return h;
  }
  if (a.warm) return viewWarmup(a);
  a.idx = Math.max(0, Math.min(a.idx || 0, a.exercises.length - 1));
  return a.view === 'focus' && a.exercises.length ? viewFocus(a) : viewList(a);
}

function viewWarmup(a) {
  const m = WARMUP[a.warm.i];
  return '<div class="row between"><div class="col" style="gap:2px"><span class="small mut">' + esc(a.label) + '</span><h1 class="h1">Échauffement</h1></div><button type="button" class="pill sm glass" data-act="warm-skip">Passer</button></div>'
    + '<div class="seg">' + WARMUP.map((x, i) => '<i class="' + (i <= a.warm.i ? 'on' : '') + '"></i>').join('') + '</div>'
    + '<section class="glass card hud col center" style="border-radius:32px;padding:34px 20px;gap:12px"><span class="label violet">Mouvement ' + (a.warm.i + 1) + ' sur ' + WARMUP.length + '</span>'
    + (m.fig ? '<div class="cdfig" style="width:100%">' + figure(m.fig) + '</div>' : '')
    + '<span class="h1" style="font-size:30px">' + esc(m.name) + '</span><span class="num" id="warm-time" style="font-size:80px;line-height:1.05;letter-spacing:-2px">' + Math.max(0, Math.ceil((a.warm.end - Date.now()) / 1000)) + '</span>'
    + '<span class="mut">' + esc(m.tip) + '</span></section>'
    + '<button type="button" class="pill gold-btn wide big" data-act="warm-next">' + (a.warm.i < WARMUP.length - 1 ? 'Mouvement suivant' : 'Commencer la séance') + '</button>';
}

// Vue d'ensemble : toute la séance, on touche un exercice pour l'ouvrir en grand.
// Après la dernière série d'un exercice : « c'était comment ? » (adapte l'objectif de la prochaine fois).
function feelCard(a) {
  const i = a.feelAsk;
  if (i === undefined || i === null || !a.exercises[i]) return '';
  return '<section class="feelask"><div class="row between"><span class="small" style="font-weight:600">' + esc(exoName(a.exercises[i].name)) + ' : c’était comment ?</span><button type="button" class="feelx" data-act="feel-skip" aria-label="Passer">' + ICON.x + '</button></div>'
    + '<div class="row" style="gap:8px">' + [['f', 'Facile'], ['b', 'Bien'], ['d', 'Très dur']].map(([k, l]) => '<button type="button" class="pill sm glass grow" data-act="feel-ex" data-v="' + k + '">' + l + '</button>').join('') + '</div></section>';
}

function viewList(a) {
  const total = a.exercises.reduce((n, e) => n + e.sets.length, 0);
  const done = a.exercises.reduce((n, e) => n + e.sets.filter((s) => s.done).length, 0);
  const cur = a.exercises.findIndex((e) => !exDone(e));
  let h = '<div class="row between"><div class="col" style="gap:2px"><span class="small mut">Séance en cours</span><h1 class="h1">' + esc(a.label) + '</h1></div>'
    + '<span class="num" id="elapsed" style="font-size:22px;color:var(--soft)">' + clock((Date.now() - a.start) / 1000) + '</span></div>';
  h += feelCard(a);
  h += hint('seance', 'Touche un exercice pour l’ouvrir en grand. Appuie longtemps dessus puis glisse pour changer sa place. Le bouton ⋯ à droite d’un exercice permet de le retirer, le remplacer ou changer son repos. Le + entre deux exercices en ajoute un.');
  h += '<section class="glass card hud col" style="gap:10px"><div class="row between"><span class="h2">' + done + ' sur ' + plural(total, 'série', 'séries') + '</span><span class="gold-text num xptag" style="font-size:17px">+' + (done * 10) + ' XP</span></div>'
    + '<div class="bar gold"><div style="width:' + (total ? Math.round((done / total) * 100) : 0) + '%"></div></div>'
    + (a.tip ? '<span class="small" style="color:var(--violet-soft)">' + esc(a.tip) + '</span>' : '') + '</section>';
  a.exercises.forEach((e, i) => {
    const d = exDone(e);
    const w = Math.max(0, ...e.sets.map((s) => s.w || 0));
    const todo = e.sets.findIndex((s) => !s.done);
    h += '<button type="button" class="ins" data-act="picker" data-at="' + i + '" aria-label="Ajouter un exercice ici">' + ICON.plus + '</button>';
    h += '<section class="glass card col tap excard' + (i === cur ? ' cur' : '') + (d ? ' done' : '') + '" role="button" tabindex="0" data-act="goto" data-i="' + i + '" style="gap:12px">'
      + '<div class="row"><span class="badge' + (d ? ' done' : '') + '">' + (d ? checkDark : (i + 1)) + '</span>'
      + '<div class="col grow" style="gap:2px"><span style="font-weight:600;font-size:16px">' + esc(exoName(e.name)) + '</span><span class="small mut">' + plural(e.sets.length, 'série', 'séries') + (w ? ' · ' + fr(w, 1) + ' kg' : '') + (e.ss ? ' · <span class="violet">supersérie avec le suivant</span>' : '') + '</span></div>'
      + '<button type="button" class="iconbtn" data-act="ex-menu" data-i="' + i + '" aria-label="Options de l’exercice">' + ICON.more + '</button></div>'
      + '<div class="chips">' + e.sets.map((s, k) => '<span class="chip' + (s.done ? ' done' : (k === todo && i === cur ? ' sel' : '')) + (s.pr ? ' pr' : '') + '">' + chipLabel(e.name, s) + '</span>').join('') + '</div></section>';
  });
  h += '<button type="button" class="pill glass wide" data-act="picker" data-at="' + a.exercises.length + '" style="margin-top:4px">Ajouter un exercice</button>'
    + '<div class="row" style="margin-top:8px"><button type="button" class="pill glass grow" data-act="cancel" style="color:var(--mut)">Abandonner</button>'
    + '<button type="button" class="pill gold-btn grow holdbtn" data-hold="finish" aria-label="Terminer la séance (garde le doigt appuyé)"><span class="holdtxt">Terminer</span></button></div>'
    + '<div style="height:90px"></div>'; // place pour le bandeau de repos
  return h;
}

// Un exercice en grand : gros chiffres, plus et moins, un seul bouton pour valider.
// Bandeau des exercices de la séance : une vignette par exercice, toucher = y aller.
function exStrip(a) {
  if (a.exercises.length < 2) return '';
  const h = a.exercises.map((x, k) => {
    const n = x.sets.length, d = x.sets.filter((z) => z.done).length;
    return '<button type="button" class="exthumb' + (k === a.idx ? ' cur' : '') + (n && d === n ? ' done' : '') + '" data-act="goto" data-i="' + k + '" aria-label="' + esc(exoName(x.name)) + ', ' + d + ' séries sur ' + n + (k === a.idx ? ', en cours' : '') + '">'
      + figure(x.name, 'still') + (n && d === n ? '<span class="exck">' + ICON.check + '</span>' : '') + '<i style="--p:' + (n ? Math.round((d / n) * 100) : 0) + '%"></i></button>';
  }).join('');
  setTimeout(() => { const st = document.querySelector('.exstrip'), c = st && st.querySelector('.cur'); if (c) st.scrollLeft = c.offsetLeft - st.clientWidth / 2 + c.clientWidth / 2; }, 0);
  return '<div class="exstrip" role="navigation" aria-label="Exercices de la séance">' + h + '</div>';
}
// v90 : les nombres proches, à toucher directement. La rangée ne bouge pas quand on choisit (repère gardé par série).
function quickNums(a, ex, s, f, time) {
  const key = a.start + '|' + a.idx + '|' + a.setIdx + '|' + ex.name + '|' + (ex.avec ? 1 : 0), g = ex.goals && ex.goals[a.setIdx];
  if (!ui.qn || ui.qn.key !== key) ui.qn = { key, c: (g && g[f]) || s[f] || (time ? 30 : 10) };
  const st = time ? 5 : 1, from = Math.max(st, (time ? Math.round(ui.qn.c / 5) * 5 : ui.qn.c) - 3 * st);
  return '<div class="qnums" role="group" aria-label="' + (time ? 'Secondes' : 'Répétitions') + '">' + [0, 1, 2, 3, 4, 5].map((k) => { const v = from + k * st; return '<button type="button" class="qnum' + (v === s[f] ? ' on' : '') + '" data-act="qnum" data-f="' + f + '" data-v="' + v + '" aria-pressed="' + (v === s[f]) + '">' + v + '</button>'; }).join('') + '</div>';
}
// Changer le lest d'une série le change aussi sur les suivantes qui avaient le même.
function setW(ex, i, v) { const old = ex.sets[i].w || 0; ex.sets.forEach((x, k) => { if (k === i || (k > i && !x.done && !x.drop && (x.w || 0) === old)) x.w = v; }); }
function viewFocus(a) {
  const ex = a.exercises[a.idx];
  const n = a.exercises.length;
  const time = measureOf(ex.name) === 'time';
  const lest = lestOf(ex.name) || ex.sets.some((s) => s.w > 0);
  a.setIdx = Math.max(0, Math.min(a.setIdx || 0, ex.sets.length - 1));
  const s = ex.sets[a.setIdx];
  const goal = ex.goals && ex.goals[a.setIdx];
  let h = '<div class="row between"><button type="button" class="pill sm glass" data-act="list">' + ICON.back + 'Séance</button>'
    + '<span class="num" id="elapsed" style="font-size:20px;color:var(--soft)">' + clock((Date.now() - a.start) / 1000) + '</span>'
    + '<button type="button" class="iconbtn" data-act="ex-menu" data-i="' + a.idx + '" aria-label="Options de l’exercice">' + ICON.more + '</button></div>';
  h += exStrip(a);
  h += feelCard(a);
  h += '<div class="row" style="align-items:flex-start;gap:12px"><div class="col grow" style="gap:4px"><span class="label violet">Exercice ' + (a.idx + 1) + ' sur ' + n + '</span><h1 class="h1" style="font-size:30px">' + esc(exoName(ex.name)) + '</h1>'
    + '<span class="small mut">' + (ex.prev ? 'Dernière fois : ' + esc(ex.prev) : 'Première fois sur cet exercice') + (ex.step && !ex.max && ex.hi ? '<span style="color:var(--soft)"> · vise ' + ex.lo + ' à ' + ex.hi + (time ? ' s' : '') + '</span>' : '') + '</span>'
    + (ex.how && !ex.avec ? '<span class="small" style="color:var(--violet-soft)">' + esc(ex.how) + '</span>' : '')
    + (ex.coach && !(ex.ready && !ex.sets.some((x) => x.done)) ? '<span class="coach">' + ICON.bolt + esc(ex.coach) + '</span>' : '')
    + (ex.ready && !ex.sets.some((x) => x.done) && STEPS[ex.step] ? '<button type="button" class="tool" data-act="ex-stepup" data-i="' + a.idx + '" style="align-self:flex-start;margin-top:4px;color:var(--violet-soft);border-color:var(--violet)">Passer à l’étape suivante</button>' : '')
    + (ex.note ? '<span class="small" style="color:var(--gold)">Note : ' + esc(ex.note) + '</span>' : '')
    + '</div>'
    + '<button type="button" class="figbtn" data-act="exo" data-name="' + esc(ex.name) + '" aria-label="Voir comment faire">' + figure(ex.name) + '</button></div>';
  // v90 : « Sans lest aujourd'hui », à côté des séries (dans la carte, il était caché sous « Valider »).
  let lestBtn = '';
  if (!time && s && !s.done && !isBand(ex.name) && /(Dip|Push ?Up|Squat|Pull ?Up|Chin ?Up)/i.test(ex.name) && !/(Dumbbell|Barbell|Machine|Cable|Goblet)/.test(ex.name)) {
    if (ex.avec) lestBtn = '<button type="button" class="tool lesttog" data-act="relest">Remettre le lest</button>';
    else if (ex.sets.some((x) => !x.done && x.w > 0)) lestBtn = '<button type="button" class="tool lesttog" data-act="nolest" aria-label="Sans lest aujourd’hui">Sans lest</button>';
  }
  h += '<div class="chips">' + ex.sets.map((x, k) => '<button type="button" class="chip' + (x.done ? ' done' : '') + (k === a.setIdx ? ' sel' : '') + (x.pr ? ' pr' : '') + '" data-act="sel-set" data-i="' + k + '" aria-label="Série ' + (k + 1) + '">' + chipLabel(ex.name, x) + '</button>').join('') + lestBtn + '</div>';
  if (s) {
    const f = time ? 't' : 'r';
    const step = time ? 5 : 1;
    const goalText = goal ? 'Objectif : ' + (time ? goal.t + ' s' : goal.r) : '';
    const g = a.prog && !a.test ? ghostOf(ex, a.setIdx) : null;
    const ghostLine = g ? '<div class="ghost' + (s.done && s.gh !== undefined ? (s.gh > 0 ? ' win' : s.gh < 0 ? ' lose' : '') : '') + '"><span class="ghost-ico" aria-hidden="true"></span><span>Fantôme : <b>' + (time ? g.t + ' s' : g.r + ' rép.') + (g.w ? ' à ' + fr(g.w, 1) + ' kg' : '') + '</b></span>'
      + (s.done && s.gh !== undefined ? '<span class="ghost-res">' + (s.gh > 0 ? 'battu' : s.gh < 0 ? 'devant toi' : 'égalité') + '</span>' : '') + '</div>' : '';
    h += '<section class="glass card hud col" style="border-radius:32px;padding:18px;gap:13px;align-items:stretch">'
      + '<div class="row between" style="padding:0 6px"><span class="label">Série ' + (a.setIdx + 1) + ' sur ' + ex.sets.length + '</span>' + (goalText ? '<span class="gold-text small" style="font-weight:600">' + goalText + '</span>' : '') + '</div>' + ghostLine
      + '<div class="row" style="gap:10px"><button type="button" class="stepbtn" data-act="step" data-f="' + f + '" data-d="-' + step + '" aria-label="Moins">' + ICON.minus + '</button>'
      + '<div class="col grow" style="align-items:center;gap:0"><input class="bignum" inputmode="numeric" data-f="' + f + '" data-i="' + a.setIdx + '" value="' + (s[f] || 0) + '" aria-label="' + (time ? 'Secondes' : 'Répétitions') + '"><span class="small mut">' + (time ? 'secondes' : 'répétitions') + '</span></div>'
      + '<button type="button" class="stepbtn" data-act="step" data-f="' + f + '" data-d="' + step + '" aria-label="Plus">' + ICON.plus + '</button></div>' + (s.done ? '' : quickNums(a, ex, s, f, time));
    if (lest) {
      h += '<div class="hair"></div><div class="row" style="gap:10px"><button type="button" class="stepbtn sm" data-act="step" data-f="w" data-d="-1" aria-label="Moins de lest">' + ICON.minus + '</button>'
        + '<div class="col grow" style="align-items:center;gap:0"><input class="midnum" inputmode="decimal" data-f="w" data-i="' + a.setIdx + '" value="' + (s.w ? fr(s.w, 1) : 0) + '" aria-label="Lest en kilos"><span class="small mut">kg de lest</span></div>'
        + '<button type="button" class="stepbtn sm" data-act="step" data-f="w" data-d="1" aria-label="Plus de lest">' + ICON.plus + '</button></div>';
    }
    else h += '<button type="button" class="pill sm glass" data-act="lest-on" data-i="' + a.idx + '" style="align-self:center;color:var(--soft)">' + ICON.plus + 'Ajouter du lest (gilet, haltère)</button>';
    // Les outils (tempo, échec, dégressive, caméra) : une rangée de petits boutons, pour que Valider reste à l'écran.
    const tools = [];
    if (time && !s.done) tools.push('<button type="button" class="tool' + (a.chrono ? ' on' : '') + '" data-act="chrono">' + (a.chrono ? 'Arrêter le chrono' : 'Chrono') + '</button>');
    if (!time && !s.done) tools.push('<button type="button" class="tool' + (a.tempo ? ' on' : '') + '" data-act="tempo">' + (a.tempo ? 'Arrêter le tempo (' + (s.r || 0) + ')' : 'Tempo 3-1-1') + '</button>');
    if (!s.done) tools.push('<button type="button" class="tool' + (s.fail ? ' on' : '') + '" data-act="fail">' + (s.fail ? 'Échec · annuler' : 'Jusqu’à l’échec') + '</button>');
    if (!s.done && (s.w || 0) > 0 && !time) tools.push('<button type="button" class="tool" data-act="drop">Valider + dégressive</button>');
    if (!time && !s.done && camOk(ex.name)) tools.push('<button type="button" class="tool" data-act="cam">' + ICON.camera + 'Caméra</button>');
    if (tools.length) h += '<div class="tools">' + tools.join('') + '</div>';
    h += '</section>';
    h += '<div class="validbar">' + (s.done
      ? '<button type="button" class="pill glass wide big" data-act="unvalidate" style="color:var(--gold)">Série validée · annuler</button>'
      : '<button type="button" class="pill gold-btn wide big" data-act="validate">Valider la série</button>') + '</div>';
  }
  h += '<div class="row"><button type="button" class="pill sm glass grow" data-act="add-set">Ajouter une série</button>'
    + (ex.sets.length > 1 ? '<button type="button" class="pill sm glass grow" data-act="del-set">Retirer cette série</button>' : '') + '</div>';
  h += '<div class="row">'
    + (a.idx > 0 ? '<button type="button" class="pill glass grow" data-act="goto" data-i="' + (a.idx - 1) + '">Précédent</button>' : '')
    + (a.idx < n - 1 ? '<button type="button" class="pill glass grow" data-act="goto" data-i="' + (a.idx + 1) + '">Suivant</button>' : '<button type="button" class="pill glass grow" data-act="list">Voir toute la séance</button>')
    + '</div>';
  if (a.idx < n - 1) h += '<span class="small mut" style="text-align:center">Ensuite : ' + esc(exoName(a.exercises[a.idx + 1].name)) + '</span>';
  return h + '<div style="height:90px"></div>';
}

// « Pourquoi cet exercice ? » : son rôle dans la séance, les muscles, et où tu en es dessus.
const BLOC_WHY = {
  'Habileté': 'C’est la figure de la séance : on la place en premier, quand tu es frais, parce que l’équilibre et la technique se travaillent mal fatigué.',
  Force: 'C’est un exercice de force : peu de répétitions, bien contrôlées. C’est lui qui fait monter ta note de force et ton rang.',
  'Explosivité': 'C’est un exercice d’explosivité : chaque répétition le plus vite possible. On le fait tôt, avant que les muscles fatiguent.',
  Muscle: 'C’est un exercice pour le muscle : des séries plus longues, près de l’échec, pour faire grossir les muscles visés.',
  Gainage: 'C’est le gainage de fin de séance : il protège le dos et tient le corps droit dans tous les autres exercices.',
  Endurance: 'C’est la partie endurance : tenir longtemps, souffle compris. Elle fait monter ta note d’endurance.',
  Objectif: 'Il est là pour ton grand objectif de 12 semaines : une petite dose à chaque séance, c’est ce qui fait avancer le plus vite.',
};
function sheetWhy(i) {
  const a = state.active, ex = a && a.exercises[i];
  if (!ex) return;
  const bloc = ex.bloc || '';
  const f = FICHES[ex.name], t = [];
  t.push(BLOC_WHY[bloc] || (a.prog ? 'Il complète la séance pour que tout le corps travaille de façon équilibrée.' : 'Tu l’as mis dans cette séance : il compte pour tes records, ton rang et l’équilibre de ton corps.'));
  if (f && f.muscles) t.push('Muscles travaillés : ' + f.muscles.toLowerCase() + '.');
  if (ex.alt) t.push('Il remplace « ' + exoName(ex.alt) + ' » pour aujourd’hui.');
  const H = sorted().filter((w) => w.exercises.some((e) => e.name === ex.name));
  t.push(H.length ? 'Tu l’as fait ' + plural(H.length, 'fois', 'fois') + ', la dernière le ' + new Date(H[0].start).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' }) + '.' : 'C’est la première fois que tu le fais : vise propre plutôt que beaucoup.');
  if (f && f.facile) t.push('Trop dur aujourd’hui ? Passe à « ' + exoName(f.facile) + ' » avec le bouton « Plus facile ».');
  sheet('<div class="col"><span class="label">' + (bloc ? esc(bloc) : 'Exercice') + '</span><h1 class="h1">Pourquoi ' + esc(exoName(ex.name)) + ' ?</h1></div><div class="glass card col" style="gap:10px">' + t.map((x) => '<p class="small" style="margin:0;line-height:1.5">' + esc(x) + '</p>').join('') + '</div><button type="button" class="pill gold-btn wide" data-act="close2">Compris</button>', 2);
}

// Options d'un exercice pendant la séance : fiche, déplacer, remplacer, type, lest, repos, retirer.
function sheetExMenu(i) {
  const a = state.active;
  const ex = a && a.exercises[i];
  if (!ex) return;
  const time = measureOf(ex.name) === 'time', lest = lestOf(ex.name), rest = ex.rest || restOf(ex.name), n = a.exercises.length;
  const item = (act, label, extra) => '<button type="button" class="item" data-act="' + act + '" data-i="' + i + '"' + (extra || '') + '><span class="grow" style="font-weight:500">' + label + '</span>' + ICON.chev + '</button>';
  const F = FICHES[ex.name] || {}, todo = ex.sets.some((x) => !x.done);
  const vary = [['facile', 'Plus facile'], ['dur', 'Plus dur']].filter(([k]) => F[k] && EXOS[F[k]] && F[k] !== ex.name && todo).map(([k, l]) => item('ex-swapi', l + ' : ' + esc(exoName(F[k])), ' data-name="' + esc(F[k]) + '"')).join('');
  const S = ex.step && STEPS[ex.step], nx = S && nextStep(ex.step);
  sheet('<div class="col"><span class="label">Exercice ' + (i + 1) + ' sur ' + n + '</span><h1 class="h1">' + esc(exoName(ex.name)) + '</h1></div><div class="list">'
    + '<button type="button" class="item" data-act="exo" data-name="' + esc(ex.name) + '"><span class="grow" style="font-weight:500">' + (FICHES[ex.name] ? 'Comment le faire, mon historique et mon record' : 'Mon historique et mon record') + '</span>' + ICON.chev + '</button>'
    + item('ex-why', 'Pourquoi cet exercice ?')
    + (S && todo && !ex.max && nx ? item('ex-stepup', 'Passer à l’étape suivante : ' + esc(exoName(nx.n) + (nx.w ? ' avec ' + nx.w + ' kg' : ''))) : '')
    + vary
    + (ex.ghost && todo ? item('ex-reset', 'Remettre comme la dernière fois') : '')
    + (i < n - 1 && todo ? item('ex-later', 'Faire plus tard (à la fin de la séance)') : '')
    + (i > 0 ? item('ex-up', 'Monter dans la séance') : '') + (i < n - 1 ? item('ex-down', 'Descendre dans la séance') : '')
    + (i < n - 1 ? item('ex-ss', ex.ss ? 'Ne plus enchaîner avec le suivant' : 'Supersérie : enchaîner avec « ' + esc(exoName(a.exercises[i + 1].name)) + ' » sans repos') : '')
    + item('ex-replace', 'Remplacer par un autre exercice')
    + item('ex-measure', time ? 'Compter en répétitions' : 'Compter en secondes')
    + item('ex-lest', lest ? 'Enlever le lest' : 'Ajouter un lest')
    + item('del-exo', 'Retirer de la séance')
    + (ex.step && STEPS[ex.step] ? item('ex-off', 'Ne plus le mettre dans mes séances') : '') + '</div>'
    + '<label class="col" style="gap:8px"><span class="label">Note pour cet exercice</span><input class="textin" id="ex-note" data-i="' + i + '" placeholder="Par exemple : prise large, banc au cran 3" value="' + esc(ex.note || '') + '"></label>'
    + '<div class="col" style="gap:8px"><span class="label">Repos après chaque série</span><div class="row" style="flex-wrap:wrap;gap:8px">'
    + [45, 60, 90, 120, 150, 180, 240].map((s) => '<button type="button" class="pill sm ' + (s === rest ? 'gold-btn' : 'glass') + '" data-act="ex-rest" data-i="' + i + '" data-s="' + s + '">' + clock(s) + '</button>').join('') + '</div></div>' + closeBtn);
}

// Déplacer un exercice d'une place à n'importe quelle autre (glisser dans la liste).
function moveTo(i, j) {
  const a = state.active;
  if (!a || i === j || j < 0 || j >= a.exercises.length) return;
  const cur = a.exercises[a.idx];
  const [ex] = a.exercises.splice(i, 1);
  a.exercises.splice(j, 0, ex);
  a.idx = Math.max(0, a.exercises.indexOf(cur));
  save(); render();
}
// Appui long sur un exercice de la liste, puis glisser : comme sur Hevy.
// L'appui doit durer 0,35 s sans bouger, sinon c'est un défilement normal de la page.
(() => {
  let press = null, drag = null, block = false;
  const cards = () => [...document.querySelectorAll('.excard')];
  const end = (ok) => {
    clearTimeout(press && press.timer); press = null;
    if (!drag) return;
    const { el, from, to } = drag;
    cards().forEach((c) => { c.style.transform = ''; c.classList.remove('drag', 'shift'); });
    document.body.classList.remove('dragging');
    drag = null;
    block = true; setTimeout(() => { block = false; }, 350);
    if (ok && to !== from) { moveTo(from, to); buzz && buzz(15); } else if (el) el.style.transform = '';
  };
  document.addEventListener('pointerdown', (ev) => {
    const el = ev.target.closest && ev.target.closest('.excard');
    if (!el || ev.target.closest('[data-act="ex-menu"]') || !state.active) return;
    const L = cards(), from = L.indexOf(el);
    press = { x: ev.clientX, y: ev.clientY, timer: setTimeout(() => {
      const rects = L.map((c) => c.getBoundingClientRect());
      drag = { el, from, to: from, y0: press.y, rects };
      el.classList.add('drag'); document.body.classList.add('dragging');
      buzz && buzz(20);
    }, 350) };
  });
  document.addEventListener('pointermove', (ev) => {
    if (press && !drag && Math.hypot(ev.clientX - press.x, ev.clientY - press.y) > 8) { clearTimeout(press.timer); press = null; return; }
    if (!drag) return;
    const dy = ev.clientY - drag.y0, R = drag.rects, f = drag.from;
    drag.el.style.transform = 'translateY(' + dy + 'px) scale(1.02)';
    // Nouvelle place : la carte dont le milieu est dépassé.
    const mid = R[f].top + R[f].height / 2 + dy;
    let to = f;
    for (let k = 0; k < R.length; k++) { const m = R[k].top + R[k].height / 2; if (k > f && mid > m) to = k; if (k < f && mid < m && to === f) to = k; }
    drag.to = to;
    const step = R[f].height + (R.length > 1 ? R[1].top - R[0].bottom : 12);
    cards().forEach((c, k) => { if (k === f) return; const sh = (k > f && k <= to) ? -step : (k < f && k >= to) ? step : 0; c.style.transform = sh ? 'translateY(' + sh + 'px)' : ''; c.classList.toggle('shift', !!sh); });
  });
  document.addEventListener('pointerup', () => end(true));
  document.addEventListener('pointercancel', () => end(!!drag));
  // Pendant le glisser, la page ne défile pas (iPhone : il faut bloquer le geste du doigt).
  document.addEventListener('touchmove', (ev) => { if (drag) ev.preventDefault(); }, { passive: false });
  // Le toucher qui termine un glisser n'ouvre pas l'exercice.
  window.addEventListener('click', (ev) => { if (block) { ev.stopPropagation(); ev.preventDefault(); block = false; } }, true);
  document.addEventListener('contextmenu', (ev) => { if (ev.target.closest && ev.target.closest('.excard')) ev.preventDefault(); });
})();

function moveExo(i, d) {
  const a = state.active, j = i + d;
  if (j < 0 || j >= a.exercises.length) return;
  [a.exercises[i], a.exercises[j]] = [a.exercises[j], a.exercises[i]];
  if (a.idx === i) a.idx = j; else if (a.idx === j) a.idx = i;
  save(); render(); sheetExMenu(j);
}

// ---------- Fiche d'un exercice : comment faire, courbe, meilleures séries, historique ----------
export function sheetExo(name) {
  const { list, most, heavy } = exoHistory(name);
  const time = measureOf(name) === 'time';
  const f = FICHES[name];
  const g = EXOS[name] && GROUPES[EXOS[name].g];
  let h = '<div class="col"><span class="label">' + (g ? esc(g) + ' · ' : '') + (list.length ? plural(list.length, 'séance', 'séances') : 'jamais fait') + '</span><h1 class="h1">' + esc(exoName(name)) + '</h1></div>';
  h += figure(name, 'big');
  // Déjà fait : tes chiffres d'abord (records, courbes), la technique ensuite. Jamais fait : la technique d'abord.
  let tech = '', aka = '', stats = '';
  if (f) {
    tech += '<div class="exo"><span class="label">Muscles</span><span style="color:var(--soft)">' + esc(f.muscles) + '</span></div>';
    if (AKA[name] && AKA[name].length) aka = '<div class="exo"><span class="label">Aussi appelé</span><span class="small mut">' + esc(AKA[name].slice(0, 6).join(', ')) + '</span></div>';
    tech += '<div class="exo"><span class="label violet">Comment faire</span>'
      + f.steps.map((x, i) => '<div class="row" style="align-items:flex-start"><span class="num gold-text" style="width:18px;font-size:16px">' + (i + 1) + '</span><span class="grow" style="color:var(--soft)">' + esc(x) + '</span></div>').join('') + '</div>';
    tech += '<div class="exo"><span class="label">Erreurs fréquentes</span>'
      + f.erreurs.map((x) => '<div class="row" style="align-items:flex-start;gap:10px"><span class="errdot"></span><span class="grow small" style="color:var(--soft)">' + esc(x) + '</span></div>').join('') + '</div>';
    // Version plus facile et plus dure : touchables pour voir leur fiche.
    const step = (k, label) => {
      if (!k) return '';
      if (k === name) return '<div class="exo grow" style="gap:4px"><span class="label">' + label + '</span><span class="small" style="color:var(--soft)">' + (label === 'Plus dur' ? 'Ajoute du lest : gilet ou haltère' : 'Moins de répétitions, plus lentement') + '</span></div>';
      return '<button type="button" class="exo grow vary" data-act="exo" data-name="' + esc(k) + '">' + figure(k) + '<span class="label">' + label + '</span><span class="small" style="font-weight:600">' + esc(exoName(k)) + '</span></button>';
    };
    if (f.facile || f.dur) tech += '<div class="row" style="align-items:stretch">' + step(f.facile, 'Plus facile') + step(f.dur, 'Plus dur') + '</div>';
  }
  if (list.length >= 2) {
    const values = list.slice(0, 24).reverse().map((x) => Math.max(...x.sets.map((s) => s.r || s.t || 0)));
    stats += '<div class="exo"><span class="label">Meilleure série de chaque séance</span>' + chartSvg(values, time ? ' s' : ' rép.') + '</div>';
  }
  // Force estimée sur une répétition (formule d'Epley, poids du corps compris) : seulement si du lest a été utilisé.
  if (!time && list.length >= 2 && list.some((x) => x.sets.some((q) => q.w > 0))) {
    const bwk = (bodyLog()[0] || {}).kg || 65;
    const e1 = list.slice(0, 24).reverse().map((x) => Math.round(Math.max(...x.sets.map((q) => (bwk + (q.w || 0)) * (1 + (q.r || 0) / 30))) - bwk));
    stats += '<div class="exo"><span class="label">Force estimée sur 1 répétition</span>' + chartSvg(e1, ' kg') + '<span class="small mut">Le lest que tu pourrais porter pour une seule répétition, calculé d’après tes séries (lest et répétitions). Ça monte = tu deviens plus fort, même si tu changes de nombre de répétitions.</span></div>';
  }
  // Comparé aux garçons de 16 à 19 ans (pompes et dips d'affilée, sans lest).
  const TT = TESTS.find((x) => x.exo === name && !x.timer);
  if (TT && most) { const bestR = Math.max(0, ...list.flatMap((x) => x.sets.filter((q) => !q.w).map((q) => q.r || 0))); if (bestR) stats += '<div class="exo"><span class="label violet">Par rapport aux garçons de ton âge</span><span style="font-weight:600">Ton record sans lest (' + bestR + ') : mieux que ' + percentile(TT, bestR) + ' % des garçons de 16 à 19 ans</span><span class="small mut">' + (TT.approx ? 'Repère approximatif : il n’existe pas de norme officielle pour cet exercice.' : 'D’après les normes de condition physique pour les 15-19 ans.') + '</span></div>'; }
  if (most) {
    stats = '<div class="row" style="align-items:stretch"><div class="exo grow"><span class="label">' + (time ? 'Le plus long' : 'Le plus de répétitions') + '</span><span class="num gold-text" style="font-size:22px">' + esc(setText(most.set, name)) + '</span><span class="small mut">' + dateFr(most.date, true) + '</span></div>'
      + (heavy && !isBand(name) && setText(heavy.set, name) !== setText(most.set, name) ? '<div class="exo grow"><span class="label">Le plus lourd</span><span class="num gold-text" style="font-size:22px">' + esc(setText(heavy.set)) + '</span><span class="small mut">' + dateFr(heavy.date, true) + '</span></div>' : '') + '</div>' + stats;
  }
  if (list.length && !time && name !== 'Running') stats += potential(name, list);
  h += list.length ? stats + tech + aka : tech + aka;
  if (list.length) {
    h += '<span class="label">' + plural(list.length, 'séance', 'séances') + ' · les dernières</span><div class="list">' + list.slice(0, 12).map((x) => '<button type="button" class="item" data-act="detail" data-id="' + esc(x.id) + '"><div class="col grow" style="gap:2px"><span style="font-weight:600">' + dateFr(x.date, true) + '</span><span class="small mut">' + esc(x.sets.map((s) => setText(s, name)).join(', ')) + '</span></div>' + ICON.chev + '</button>').join('') + '</div>';
  } else {
    h += '<span class="mut">Tu n’as encore jamais fait cet exercice.</span>';
  }
  sheet(h + closeBtn);
}

// ---------- Choisir un exercice ----------
// ui.pick dit à quoi sert le choix : { mode: 'insert', at } | { mode: 'replace', i } | { mode: 'edit' }
function sheetPicker() {
  const mine = new Set();
  for (const r of routines()) for (const e of r.exercises) mine.add(e.name);
  mine.delete('Running');
  // Exercices de l'historique absents du catalogue (anciens ou créés par toi) : proposés à la fin.
  const others = new Set();
  for (const w of state.workouts) for (const e of w.exercises) if (!EXOS[e.name] || EXOS[e.name].old) others.add(e.name);
  for (const n of mine) if (!EXOS[n]) others.add(n);
  others.delete('Running');
  const q = norm(ui.pickerQuery);
  const fam = ui.pickerFam || '';
  const match = (n) => (!q || norm(exoName(n)).includes(q) || norm(n).includes(q) || (AKA[n] || []).some((a) => norm(a).includes(q))) && (!fam || (EXOS[n] && EXOS[n].g === fam));
  const card = (n) => '<button type="button" class="pcard" data-act="add-exo" data-name="' + esc(n) + '">' + figure(n) + '<span class="pname">' + esc(exoName(n)) + '</span>'
    + '<span class="small mut">' + esc((EXOS[n] && GROUPES[EXOS[n].g]) || 'Perso') + (measureOf(n) === 'time' ? ' · durée' : '') + '</span></button>';
  const row = (n) => '<button type="button" class="item" data-act="add-exo" data-name="' + esc(n) + '"><span class="grow" style="font-weight:500">' + esc(exoName(n)) + '</span><span class="small mut">' + (measureOf(n) === 'time' ? 'durée' : 'répétitions') + '</span></button>';
  const cat = Object.keys(EXOS).filter((n) => !EXOS[n].old && n !== 'Running');
  const a1 = [...mine].filter((n) => EXOS[n] && match(n));
  let items = '';
  if (a1.length && !fam) items += '<span class="label" style="padding:10px 0 2px">Tes exercices actuels</span><div class="pgrid">' + a1.map(card).join('') + '</div>';
  for (const g of Object.keys(GROUPES)) {
    if (fam && g !== fam) continue;
    const list = cat.filter((n) => EXOS[n].g === g && match(n) && (fam || !mine.has(n)));
    if (list.length) items += '<span class="label" style="padding:14px 0 2px">' + GROUPES[g] + '</span><div class="pgrid">' + list.map(card).join('') + '</div>';
  }
  const a3 = [...others].filter((n) => !fam && match(n)).sort((x, y) => exoName(x).localeCompare(exoName(y), 'fr'));
  if (a3.length) items += '<span class="label" style="padding:14px 0 2px">Anciens et perso</span><div class="list">' + a3.map(row).join('') + '</div>';
  const all = cat.concat([...others]);
  const exact = all.some((n) => norm(exoName(n)) === q || norm(n) === q || (AKA[n] || []).some((a) => norm(a) === q));
  // Créer son propre exercice : proposé en dernier, pour ne pas le toucher par erreur.
  if (q && !exact) {
    const typed = clean(ui.pickerQuery);
    const made = typed.charAt(0).toUpperCase() + typed.slice(1);
    items += '<span class="label" style="padding:14px 0 4px">Pas dans la liste ?</span><button type="button" class="item" data-act="add-exo" data-name="' + esc(made) + '"><span class="grow gold-text" style="font-weight:600">Créer « ' + esc(made) + ' »</span></button>';
  }
  if (!items) items = '<span class="mut" style="padding:20px 0">Aucun exercice ne correspond.</span>';
  const chips = '<div class="fams" id="picker-fams">' + [['', 'Tout']].concat(Object.entries(GROUPES)).map(([k, v]) => '<button type="button" class="pill sm ' + (fam === k ? 'gold-btn' : 'glass') + '" data-act="pick-fam" data-k="' + k + '">' + v + '</button>').join('') + '</div>';
  const old = $('picker-list');
  if (old) { old.innerHTML = items; $('picker-fams').outerHTML = chips; return; }
  const title = ui.pick && ui.pick.mode === 'replace' ? 'Remplacer par' : 'Ajouter un exercice';
  sheet('<h1 class="h1">' + title + '</h1>'
    + '<input class="textin" id="picker-q" placeholder="Chercher ou créer un exercice" aria-label="Chercher ou créer un exercice" value="' + esc(ui.pickerQuery) + '">'
    + chips + '<div class="col" id="picker-list" style="gap:6px">' + items + '</div>', 2, 'full');
}

// Séries par défaut d'un exercice qu'on ajoute : celles de la dernière fois, sinon 3 séries simples.
function defaultSets(name) {
  const prev = lastSets(name);
  const time = kindOf(name) === 'time';
  return prev ? prev.map((s) => ({ r: s.r || 0, w: s.w || 0, t: s.t || 0 })) : [1, 2, 3].map(() => ({ r: time ? 0 : 8, w: 0, t: time ? 30 : 0 }));
}

// ---------- Modifier une routine ou une séance passée ----------
function openEditor(type, id) {
  let draft;
  if (type === 'routine') {
    const r = id ? routines().find((x) => x.id === id) : { label: '', exercises: [] };
    if (!r) return;
    draft = { label: r.label, exercises: JSON.parse(JSON.stringify(r.exercises)) };
  } else {
    const w = state.workouts.find((x) => x.id === id);
    if (!w) return;
    const local = new Date(w.start - new Date(w.start).getTimezoneOffset() * 60000).toISOString().slice(0, 16);
    draft = { label: clean(w.title), exercises: JSON.parse(JSON.stringify(w.exercises)), when: local };
  }
  ui.edit = { type, id, draft };
  sheetEditor();
}

function sheetEditor() {
  const { type, id, draft } = ui.edit;
  const box = document.querySelector('#sheet .sheet > div');
  const scroll = box ? box.scrollTop : 0;
  const n = draft.exercises.length;
  let h = '<div class="col"><span class="label">' + (type === 'routine' ? (id ? 'Modifier la routine' : 'Nouvelle routine') : 'Modifier la séance') + '</span>'
    + '<input class="textin" id="edit-label" placeholder="Nom" aria-label="Nom" value="' + esc(draft.label) + '" style="margin-top:6px">'
    + (type === 'workout' ? '<label class="col" style="gap:6px;margin-top:8px"><span class="label">Date et heure</span><input class="textin" type="datetime-local" id="edit-date" value="' + esc(draft.when) + '"></label>' : '') + '</div>';
  h += hint('editeur', 'Flèches = changer l’ordre. « Retirer » enlève l’exercice. La croix au bout d’une ligne enlève la série. « Ajouter un exercice » est tout en bas. N’oublie pas « Enregistrer ».');
  draft.exercises.forEach((e, ei) => {
    const kind = e.name === 'Running' ? 'run' : kindOf(e.name);
    const two = kind !== 'time'; // le lest se note aussi sur les exercices au poids du corps
    h += '<div class="exo"><div class="row"><span class="grow" style="font-weight:600">' + esc(exoName(e.name)) + '</span>'
      + '<button type="button" class="iconbtn" data-act="ed-up" data-e="' + ei + '" aria-label="Monter"' + (ei === 0 ? ' disabled' : '') + '>' + ICON.up + '</button>'
      + '<button type="button" class="iconbtn" data-act="ed-down" data-e="' + ei + '" aria-label="Descendre"' + (ei === n - 1 ? ' disabled' : '') + '>' + ICON.down + '</button>'
      + '<button type="button" class="pill sm glass" data-act="ed-del-exo" data-e="' + ei + '" style="color:var(--rouge)">Retirer</button></div>';
    e.sets.forEach((s, i) => {
      const at = ' data-e="' + ei + '" data-i="' + i + '"';
      let fields;
      if (kind === 'run') fields = '<label class="field"><input inputmode="decimal" data-ef="d"' + at + ' value="' + (s.d ? fr(s.d) : '') + '" aria-label="Distance"><span class="unit">km</span></label><label class="field"><input inputmode="text" data-ef="clock"' + at + ' value="' + (s.t ? clock(s.t) : '') + '" placeholder="min:s" aria-label="Durée"></label>';
      else if (kind === 'time') fields = '<label class="field"><input inputmode="numeric" data-ef="t"' + at + ' value="' + (s.t || '') + '" aria-label="Durée"><span class="unit">s</span></label>';
      else fields = '<label class="field"><input inputmode="numeric" data-ef="r"' + at + ' value="' + (s.r || '') + '" aria-label="Répétitions"><span class="unit">rép.</span></label>'
        + (two ? '<label class="field"><input inputmode="decimal" data-ef="w"' + at + ' value="' + (s.w ? fr(s.w, 1) : '') + '"' + (kind === 'weight' ? '' : ' placeholder="lest"') + ' aria-label="Charge ou lest"><span class="unit">kg</span></label>' : '');
      h += '<div class="sets ' + (two ? '' : 'one') + '"><span class="idx">' + (i + 1) + '</span>' + fields
        + '<button type="button" class="iconbtn" data-act="ed-del-set"' + at + ' aria-label="Retirer la série ' + (i + 1) + '">' + ICON.x + '</button></div>';
    });
    if (kind !== 'run') h += '<button type="button" class="pill sm glass wide" data-act="ed-add-set" data-e="' + ei + '">Ajouter une série</button>';
    h += '</div>';
  });
  h += '<button type="button" class="pill glass wide" data-act="ed-add-exo">Ajouter un exercice</button>'
    + '<div class="row"><button type="button" class="pill glass grow" data-act="close" style="color:var(--mut)">Annuler</button><button type="button" class="pill gold-btn grow" data-act="ed-save">Enregistrer</button></div>';
  if (type === 'routine' && id) h += '<div class="row"><button type="button" class="pill sm glass grow" data-act="ed-dup">Dupliquer</button><button type="button" class="pill sm glass grow" data-act="ed-del-routine" style="color:var(--mut)">Supprimer</button></div>';
  sheet(h);
  document.querySelector('#sheet .sheet > div').scrollTop = scroll;
}

function saveEditor() {
  const { type, id, draft } = ui.edit;
  const label = clean(draft.label);
  if (!label) { toast('Donne un nom'); return; }
  if (type === 'routine') {
    const exercises = draft.exercises.map((e) => ({ name: e.name, sets: e.sets.map((s) => ({ r: s.r || 0, w: s.w || 0, t: s.t || 0 })) }));
    const list = routines();
    const r = id && list.find((x) => x.id === id);
    if (r) { r.label = label; r.exercises = exercises; } else list.push({ id: 'rt' + Date.now(), title: label, label, exercises });
    save(); closeSheet(); render(); toast('Routine enregistrée');
    return;
  }
  const w = state.workouts.find((x) => x.id === id);
  const exercises = draft.exercises
    .map((e) => { const x = { name: e.name, sets: e.sets.filter((s) => s.r || s.t || s.d || s.w).map((s) => { const o = { done: true }; for (const k of ['r', 'w', 't', 'd']) if (s[k]) o[k] = s[k]; return o; }) }; if (e.note) x.note = e.note; return x; })
    .filter((e) => e.sets.length);
  if (!exercises.length) { toast('Il faut au moins une série'); return; }
  // Nouvelle date : on déplace la séance en gardant sa durée.
  const when = Date.parse(draft.when);
  if (!isNaN(when) && when !== w.start && when <= Date.now()) { const len = Math.max(0, w.end - w.start); w.start = when; w.end = when + len; }
  w.title = label;
  w.exercises = exercises;
  w.prs = countPrs(w);
  save(); closeSheet(); render(); sheetDetail(w.id); toast('Séance modifiée');
}

// ---------- Terminer : enregistrement et bilan ----------
// Note de la séance, comme dans un jeu : séries faites, objectifs atteints, records, duel contre le fantôme.
export const GRADES = ['S', 'A', 'B', 'C', 'D', 'E'];
function gradeOf(a, w) {
  if (a.test) return null; // le re-test se juge sur les maximums, pas sur une note
  let planned = 0, done = 0, goals = 0, hit = 0;
  for (const e of a.exercises) e.sets.forEach((st, i) => {
    planned += 1;
    if (!st.done || !(st.r || st.t)) return;
    done += 1;
    const g = e.goals && e.goals[i];
    if (g) { goals += 1; if ((g.r && (st.r || 0) >= g.r) || (g.t && (st.t || 0) >= g.t)) hit += 1; }
  });
  if (!planned) return null;
  w.plan = { planned, done, goals, hit };
  let score = 40 * (done / planned) + (goals ? 35 * (hit / goals) : 20) + Math.min(15, (w.prs || 0) * 8);
  if (w.ghost) score += w.ghost.won > w.ghost.lost ? 10 : w.ghost.won === w.ghost.lost ? 5 : 0;
  else score += 5;
  w.score = Math.round(score);
  return score >= 90 ? 'S' : score >= 75 ? 'A' : score >= 60 ? 'B' : score >= 45 ? 'C' : score >= 30 ? 'D' : 'E';
}
// Ce qui fait la note, en chiffres (pour qu'elle ne contredise jamais le reste du bilan).
function gradeWhy(w) {
  const p = w.plan;
  if (!p) return '';
  return [p.done + ' séries sur ' + p.planned, p.goals ? p.hit + ' objectifs atteints sur ' + p.goals : '', w.prs ? plural(w.prs, 'record', 'records') : '', w.ghost ? (w.ghost.won > w.ghost.lost ? 'duel gagné' : w.ghost.won === w.ghost.lost ? 'duel à égalité' : 'duel perdu') : ''].filter(Boolean).join(' · ');
}
const GRADE_TXT = { S: 'Excellente séance.', A: 'Très belle séance.', B: 'Bonne séance.', C: 'Séance correcte.', D: 'Séance en dessous de d’habitude.', E: 'Séance très courte.' };

function finishWorkout() {
  const a = state.active;
  const exercises = a.exercises
    .map((e) => { const o = { name: e.name, sets: e.sets.filter((s) => s.done && (s.r || s.t)).map((s) => { const x = { done: true }; if (s.r) x.r = s.r; if (s.w) x.w = s.w; if (s.t) x.t = s.t; return x; }) }; if (e.note && clean(e.note)) o.note = clean(e.note); if (e.feel) o.feel = e.feel; return o; })
    .filter((e) => e.sets.length);
  if (!exercises.length) { toast('Valide au moins une série avant de terminer'); return; }
  const left = a.exercises.reduce((n, e) => n + e.sets.filter((s) => !s.done).length, 0);
  if (left && !confirm('Il reste ' + plural(left, 'série non validée', 'séries non validées') + '. Terminer quand même ?')) return;
  delete a.chrono;
  const xpBefore = totalXp();
  const qBefore = new Set(dailyQuests().filter((q) => q.done).map((q) => q.id));
  const w = { id: 'a' + a.start, title: a.title, start: a.start, end: Date.now(), exercises };
  if (a.prog) w.prog = a.prog;
  // Durée calculée pour les séries vraiment faites : comparée à la vraie durée, elle donne son rythme (pace).
  if (a.prog && /^fb/.test(a.prog.type)) w.mod = Math.round(modelMin(a.exercises.map((e) => ({ name: e.name, rest: e.rest, ss: e.ss, sets: e.sets.filter((s) => s.done) })).filter((e) => e.sets.length), a.title === CALI.title ? 2 : 5));
  if (a.p30) { w.p30 = a.p30; w.quick = true; }
  if (a.prog && !a.test) {
    const duels = a.exercises.flatMap((e) => e.sets.filter((x) => x.done && x.gh !== undefined));
    if (duels.length) w.ghost = { won: duels.filter((x) => x.gh > 0).length, lost: duels.filter((x) => x.gh < 0).length, total: duels.length };
  }
  state.workouts.push(w);
  w.prs = countPrs(w);
  w.grade = gradeOf(a, w);
  const progMsg = progDone(w);
  p30Done(w);
  // Si tu as ajouté ou retiré des exercices ou des séries, on propose de garder ce changement (pas en express).
  const routine = !a.express && a.routineId && routines().find((r) => r.id === a.routineId);
  if (routine) {
    const shape = (list) => list.map((e) => e.name + ':' + e.sets.length).join('|');
    if (shape(a.exercises) !== shape(routine.exercises) && confirm('Tu as changé les exercices ou le nombre de séries. Mettre la routine « ' + routine.label + ' » à jour pour la prochaine fois ?')) {
      routine.exercises = a.exercises.map((e) => ({ name: e.name, sets: e.sets.map((s) => ({ r: s.r || 0, w: s.w || 0, t: s.t || 0 })) }));
    }
  }
  state.active = null;
  save();
  const qNew = dailyQuests().filter((q) => q.done && !qBefore.has(q.id)); // quêtes remplies par cette séance
  const fNew = feats().fresh; // hauts faits réussis par cette séance
  ui.tab = 'home';
  ui.enter = true;
  render();
  top();
  sheetSummary(w, a.label, xpBefore, qNew, fNew);
  if (progMsg) toast(progMsg);
}

// Ton potentiel sur un exercice : total à vie, et ce que tu ferais avec plus de lest (formule d'Epley).
const BODY_SHARE = { dips: 0.95, pompes: 0.65, pecs: 0.65, jambes: 0.9, dos: 0.6 };
function potential(name, list) {
  let reps = 0, kg = 0;
  for (const x of list) for (const s of x.sets) { reps += s.r || 0; kg += (s.w || 0) * (s.r || 0); }
  let h = '<div class="row" style="align-items:stretch"><div class="exo grow"><span class="label">À vie</span><span class="num" style="font-size:22px">' + reps.toLocaleString('fr-FR') + '</span><span class="small mut">répétitions' + (kg ? ' · ' + Math.round(kg).toLocaleString('fr-FR') + ' kg de lest soulevés' : '') + '</span></div>';
  const share = /Pistol/.test(name) ? 0 : BODY_SHARE[(EXOS[name] || {}).g];
  const recent = list.filter((x) => Date.now() - x.date < 42 * 864e5).flatMap((x) => x.sets).filter((s) => s.r >= 3 && s.r <= 20);
  if (share && recent.length) {
    const bw = (state.body && state.body.length) ? state.body.slice().sort((a, b) => b.d - a.d)[0].kg : 70;
    const base = (s) => bw * share + (s.w || 0);
    const best = recent.reduce((m, s) => (base(s) * (1 + s.r / 30) > base(m) * (1 + m.r / 30) ? s : m), recent[0]);
    const L = base(best) * (1 + best.r / 30);
    const w2 = (best.w || 0) + 5;
    const r2 = Math.max(0, Math.floor(30 * (L / (bw * share + w2) - 1)));
    const max1 = Math.max(0, Math.round((L - bw * share) * 2) / 2);
    h += '<div class="exo grow"><span class="label">Ton potentiel</span><span class="num violet-text" style="font-size:22px">' + (r2 >= 1 ? r2 + ' rép.' : String(max1).replace('.', ',') + ' kg') + '</span><span class="small mut">' + (r2 >= 1 ? 'estimé avec ' + String(w2).replace('.', ',') + ' kg de lest' : 'de lest pour une seule répétition') + '</span></div>';
  }
  h += '</div>';
  const pr = predictions(name)[0];
  if (pr) h += '<div class="exo"><span class="label" style="color:var(--gold)">Prochain record prévu</span><span class="num gold-text" style="font-size:20px">' + esc(pr.text) + '</span><span class="small mut">' + esc(whenTxt(pr)) + ', d’après la courbe de tes ' + pr.n + ' dernières séances.</span></div>';
  return h;
}

// Voix du coach (réglage « Voix du coach ») : annonce la série suivante à la fin du repos.
export function speak(t) {
  if (!state.settings.voiceCoach) return;
  try { const u = new SpeechSynthesisUtterance(t); u.lang = 'fr-FR'; u.rate = 1.05; window.speechSynthesis.cancel(); window.speechSynthesis.speak(u); } catch (e) { /* pas de voix */ }
}
function announceNext() {
  const a = state.active, ex = curExo(), s = curSet();
  if (!a || !ex || !s || s.done) return;
  const time = measureOf(ex.name) === 'time';
  const g = ex.goals && ex.goals[a.setIdx];
  const n = ex.sets.length;
  speak(exoName(ex.name) + ', série ' + (a.setIdx + 1) + ' sur ' + n + '. ' + (g ? 'Objectif : ' + (time ? g.t + ' secondes' : g.r + ' répétitions') + '.' : 'Vas-y.'));
}

// Ressenti de la séance : trois boutons, celui choisi passe en or.
const FEEL_CODE = { Facile: 'f', Bien: 'b', Dur: 'd' };
// Un exercice précis différent du reste de la séance (ex. pistols très durs, le reste facile).
function feelExRows(w) {
  return w.exercises.map((e, i) => '<div class="col" style="gap:6px"><span class="small" style="font-weight:600">' + esc(exoName(e.name)) + '</span><div class="row" style="gap:6px">'
    + [['f', 'Facile'], ['b', 'Bien'], ['d', 'Dur']].map(([k, l]) => '<button type="button" class="pill sm grow ' + (e.feelOwn && e.feel === k ? 'gold-btn' : 'glass') + '" data-act="feel-x" data-id="' + esc(w.id) + '" data-i="' + i + '" data-v="' + k + '">' + l + '</button>').join('') + '</div></div>').join('');
}
export function feelPills(w) {
  return ['Facile', 'Bien', 'Dur'].map((f) => '<button type="button" class="pill sm grow ' + (w.feel === f ? 'gold-btn' : 'glass') + '" data-act="feel" data-id="' + esc(w.id) + '" data-v="' + f + '">' + f + '</button>').join('');
}

// Image de la séance à partager (dessinée dans le téléphone, rien n'est envoyé ailleurs).
async function shareImage(w) {
  const W = 1080, H = 1350;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  g.fillStyle = '#08070C'; g.fillRect(0, 0, W, H);
  const glow = g.createRadialGradient(820, 180, 0, 820, 180, 700);
  glow.addColorStop(0, 'rgba(124,92,224,0.55)'); glow.addColorStop(1, 'rgba(124,92,224,0)');
  g.fillStyle = glow; g.fillRect(0, 0, W, H);
  const gold = g.createLinearGradient(0, 0, 0, H);
  gold.addColorStop(0, '#F4E6BC'); gold.addColorStop(0.5, '#CDAA62'); gold.addColorStop(1, '#A07C3C');
  const text = (t, x, y, font, color, align) => { g.font = font; g.fillStyle = color; g.textAlign = align || 'left'; g.fillText(t, x, y); };
  let sets = 0, reps = 0;
  for (const e of w.exercises) for (const s of e.sets) { sets += 1; reps += s.r || 0; }
  const r = routines().find((x) => norm(x.title) === norm(w.title));
  text('DRENGR', 80, 130, '600 34px "Bricolage Grotesque", sans-serif', '#FFD271');
  text(dateFr(w.start, true), W - 80, 130, '500 34px "Bricolage Grotesque", sans-serif', '#A29DB0', 'right');
  text(r ? r.label : clean(w.title), 80, 260, '700 84px "Bricolage Grotesque", sans-serif', '#F4F2F8');
  text('+' + xpOf(w) + ' XP', 80, 400, '700 120px "Bricolage Grotesque", sans-serif', gold);
  const stats = [[(w.end - w.start) >= 60e3 ? Math.round((w.end - w.start) / 60e3) + ' min' : dur((w.end - w.start) / 1000), 'durée'], [String(sets), 'séries'], [String(reps), 'répétitions']];
  if (w.prs) stats.push([String(w.prs), w.prs > 1 ? 'records' : 'record']);
  stats.forEach((st, i) => { const x = 80 + i * ((W - 160) / stats.length); text(st[0], x, 520, '700 56px "Bricolage Grotesque", sans-serif', '#F4F2F8'); text(st[1], x, 566, '500 30px "Bricolage Grotesque", sans-serif', '#A29DB0'); });
  g.fillStyle = 'rgba(255,255,255,0.10)'; g.fillRect(80, 620, W - 160, 2);
  let y = 700;
  for (const e of w.exercises.slice(0, 9)) {
    text(exoName(e.name), 80, y, '600 38px "Bricolage Grotesque", sans-serif', '#F4F2F8');
    let line = e.sets.map((s) => setText(s, e.name)).join(', ');
    g.font = '500 32px "Bricolage Grotesque", sans-serif';
    while (g.measureText(line).width > 520 && line.length > 4) line = line.slice(0, -2);
    text(line, W - 80, y, '500 32px "Bricolage Grotesque", sans-serif', e.sets.some((s) => s.pr) ? '#D8BD82' : '#A29DB0', 'right');
    y += 68;
  }
  if (w.exercises.length > 9) text('et ' + (w.exercises.length - 9) + ' de plus', 80, y, '500 30px "Bricolage Grotesque", sans-serif', '#8D889C');
  const blob = await new Promise((res) => c.toBlob(res, 'image/png'));
  const file = new File([blob], 'ascension-seance-' + new Date(w.start).toISOString().slice(0, 10) + '.png', { type: 'image/png' });
  try {
    if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file] }); return; }
  } catch (e) { if (e && e.name === 'AbortError') return; }
  const link = document.createElement('a');
  link.href = URL.createObjectURL(file);
  link.download = file.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 5000);
  toast('Image enregistrée');
}

function sheetSummary(w, label, xpBefore, qNew, fNew) {
  const xpAfter = totalXp();
  const gained = xpAfter - xpBefore;
  // v87 : plus de niveau. L'XP de la séance remplit la saison du mois (paliers de 200 XP).
  const se = season(), xpB = Math.max(0, se.xp - gained);
  const tierB = Math.min(TIERS, Math.floor(xpB / TIER_XP));
  const before = { into: tierB >= TIERS ? TIER_XP : xpB - tierB * TIER_XP, need: TIER_XP }, after = { into: se.into, need: TIER_XP, tier: se.tier };
  const levelUp = se.tier > tierB;
  let sets = 0, reps = 0, kg = 0;
  for (const e of w.exercises) for (const s of e.sets) { sets += 1; reps += s.r || 0; if (!isBand(e.name)) kg += (s.w || 0) * (s.r || 0); }
  const prev = sorted().find((o) => o.id !== w.id && o.start < w.start && norm(o.title) === norm(w.title));
  const total = (e) => e.sets.reduce((n, s) => n + (s.r || s.t || 0), 0);
  const maxW = (e) => (isBand(e.name) ? 0 : Math.max(0, ...e.sets.map((s) => s.w || 0)));
  const lines = w.exercises.map((e) => {
    const pe = prev && prev.exercises.find((x) => x.name === e.name);
    const unit = e.sets[0] && !e.sets[0].r ? ' s' : ' rép.';
    let delta = '';
    if (prev && !pe) delta = 'Nouveau';
    else if (pe) {
      // Lest plus lourd que la dernière fois : c'est ça le progrès, même avec moins de répétitions.
      const d = total(e) - total(pe), dw = maxW(e) - maxW(pe), kgs = (x) => String(Math.abs(x)).replace('.', ',') + ' kg';
      delta = dw > 0 ? '+' + kgs(dw) : d > 0 ? '+' + d + unit : dw < 0 ? '-' + kgs(dw) : d < 0 ? d + unit : 'Pareil';
    }
    return { name: e.name, text: e.sets.map((s) => setText(s, e.name)).join(', '), delta, up: delta.charAt(0) === '+', rec: e.sets.some((s) => s.pr) };
  });
  const recs = lines.filter((l) => l.rec);
  const stat = (k, v) => '<div><span class="num" style="font-size:20px">' + v + '</span><span class="small mut">' + k + '</span></div>';

  // v61 : ce que tu as fait d'abord (records, comparaison), l'XP en petit ; une seule question « comment c'était ».
  const pl = w.plan || null, short = pl && pl.planned && pl.done / pl.planned < 0.75;
  const comp = lines.filter((l) => l.delta && l.delta !== 'Nouveau');
  const ups = comp.filter((l) => l.up).length, downs = comp.filter((l) => l.delta.charAt(0) === '-').length;
  let h = '<div class="col sumhead"><span class="label violet">Séance terminée</span><h1 class="h1" style="font-size:32px">' + esc(label) + '</h1>'
    + '<span class="sumline">' + [(w.end - w.start) >= 60e3 ? Math.round((w.end - w.start) / 60e3) + ' min' : dur((w.end - w.start) / 1000), plural(sets, 'série', 'séries'), reps ? reps + ' rép.' : '', kg ? Math.round(kg).toLocaleString('fr-FR') + ' kg' : ''].filter(Boolean).join(' · ') + '</span>'
    + '<span class="xptag sumxp">+<span id="xp-count">0</span> XP</span></div>';
  if (recs.length) {
    h += '<section class="glass card col sumrec" style="gap:8px"><span class="gold-text h2">' + plural(recs.length, 'record battu', 'records battus') + '</span>'
      + recs.map((l) => '<div class="row between" style="gap:10px"><span style="font-weight:600">' + esc(exoName(l.name)) + '</span><span class="small mut" style="text-align:right">' + esc(l.text) + '</span></div>').join('') + '</section>';
  }
  h += '<span class="label">' + (prev ? 'Par rapport à la dernière fois' : 'Ta séance') + (prev && comp.length ? ' · ' + (ups ? ups + ' en hausse' : 'aucune hausse') + (downs ? ', ' + downs + ' en baisse' : '') : '') + '</span><div class="list">'
    + lines.map((l) => '<button type="button" class="item" data-act="exo" data-name="' + esc(l.name) + '"><div class="col grow" style="gap:2px;min-width:0"><span style="font-weight:600">' + esc(exoName(l.name)) + '</span><span class="small mut">' + esc(l.text) + '</span></div>'
      + (l.delta ? '<span class="small ' + (l.up ? 'gold-text' : 'mut') + '" style="font-weight:600;white-space:nowrap">' + l.delta + '</span>' : '') + '</button>').join('') + '</div>';
  // Comment c'était : une seule question pour toute la séance (elle règle les objectifs de la prochaine fois).
  h += '<section class="glass card col" style="gap:10px"><span class="h2">Comment c’était ?</span><span class="small mut">Ta réponse règle les objectifs de la prochaine séance.</span><div class="row" id="feel-row" style="gap:8px">' + feelPills(w) + '</div>'
    + '<details class="feelmore"><summary class="small">Un exercice différent des autres ?</summary><div class="col" id="feel-ex" style="gap:10px;margin-top:10px">' + feelExRows(w) + '</div></details></section>';
  // Le mot du coach, qui dit la même chose que les chiffres au-dessus.
  try {
    const ci = checkin(w.start);
    const t = [];
    if (short) t.push('Séance raccourcie : ' + pl.done + ' séries sur ' + pl.planned + '. Ce qui est fait compte, la prochaine reprendra là où tu en es.');
    else if (recs.length) t.push(plural(recs.length, 'record', 'records') + ' aujourd’hui.' + (ci && ci.f >= 75 ? ' Ton score du matin (' + ci.f + ') l’annonçait.' : ''));
    else if (prev && ups && ups >= downs) t.push('Mieux que la dernière fois sur ' + ups + ' exercice' + (ups > 1 ? 's' : '') + ' sur ' + comp.length + ' : la progression continue.');
    else if (prev && downs > ups) t.push('Un peu en dessous de la dernière fois sur ' + downs + ' exercice' + (downs > 1 ? 's' : '') + (ci && ci.h && ci.h < 7 ? ' : tes ' + String(ci.h).replace('.', ',') + ' h de sommeil y sont sûrement pour quelque chose.' : '. Une séance moyenne ne change rien à la tendance.'));
    else if (!prev) t.push('Première séance de ce type : ces chiffres sont ton point de départ, la prochaine fois tu verras ce que tu as gagné.');
    else t.push('Même niveau que la dernière fois : c’est en tenant ce niveau que le prochain record arrive.');
    if (!w.quick && !w.boss) { const m = monthAgo(w); if (m) t.push(m); }
    t.push('Maintenant : un vrai repas avec des protéines dans les 2 heures, puis une bonne nuit.');
    h += '<section class="glass card row" style="gap:12px;align-items:flex-start"><span class="coachav">' + ICON.bolt + '</span><div class="col grow" style="gap:4px"><span class="label violet">' + (petit() ? 'À retenir' : 'Le mot du coach') + '</span><span class="small" style="color:var(--soft)">' + esc(t.join(' ')) + '</span></div></section>';
  } catch (e) { console.error(e); }
  if (w.grade) h += '<section class="glass card gradecard g' + w.grade + '"><span class="grade">' + w.grade + '</span><div class="col grow" style="gap:3px"><span class="label">Note de la séance</span><span style="font-weight:600">' + esc(short ? 'Séance raccourcie.' : GRADE_TXT[w.grade]) + '</span><span class="small mut">' + esc(gradeWhy(w)) + '</span></div></section>';
  if (w.ghost) {
    const g = w.ghost, win = g.won > g.lost;
    h += '<section class="glass card col duel' + (win ? ' win' : '') + '" style="gap:8px"><span class="h2">' + (win ? 'Duel gagné contre ton fantôme' : g.won === g.lost ? 'Égalité avec ton fantôme' : 'Ton fantôme gagne cette fois') + '</span>'
      + '<div class="duelbar"><i style="width:' + Math.round((g.won / g.total) * 100) + '%"></i><b style="width:' + Math.round((g.lost / g.total) * 100) + '%"></b></div>'
      + '<span class="small mut">Contre toi la dernière fois : ' + plural(g.won, 'série gagnée', 'séries gagnées') + ', ' + plural(g.lost, 'perdue', 'perdues') + (g.total - g.won - g.lost ? ', ' + (g.total - g.won - g.lost) + ' à égalité' : '') + '.</span></section>';
  }
  if (!petit() && fNew && fNew.length) {
    h += '<section class="glass card col feat-new" style="gap:8px"><span class="label">' + plural(fNew.length, 'haut fait réussi', 'hauts faits réussis') + '</span>'
      + fNew.map((f) => '<div class="row between"><div class="col" style="gap:2px"><span class="h2">' + esc(f.label) + '</span><span class="small mut">Haut fait réussi · +100 XP' + (f.reward.skin ? ' et une couleur d’emblème' : '') + '</span></div></div>').join('') + '</section>';
  }
  if (!petit() && qNew.length) {
    h += '<section class="glass card col" style="gap:8px"><span class="h2">' + plural(qNew.length, 'quête réussie', 'quêtes réussies') + '</span>'
      + qNew.map((q) => '<div class="row between" style="gap:10px"><span>' + esc(q.label) + '</span><span class="gold-text" style="font-weight:600;white-space:nowrap">+' + q.xp + ' XP</span></div>').join('') + '</section>';
  }
  h += '<section class="glass card col tap" role="button" tabindex="0" data-act="season" style="gap:10px"><div class="row between"><span class="h2">Saison · palier ' + after.tier + ' / ' + TIERS + '</span>'
    + (levelUp ? '<span class="tag gold">Palier passé</span>' : '<span class="small mut">' + (after.tier >= TIERS ? 'Saison finie' : 'Encore ' + (after.need - after.into) + ' XP') + '</span>') + '</div>'
    + '<div class="bar"><div id="xp-bar" style="transition:width 1.2s cubic-bezier(0.2,0.8,0.2,1);width:' + (levelUp ? 0 : Math.round((before.into / before.need) * 100)) + '%"></div></div></section>';
  h += '<button type="button" class="pill glass wide" data-act="cooldown" style="color:var(--violet-soft)">Retour au calme · 3 min d’étirements</button>';
  h += '<div class="row"><button type="button" class="pill glass grow" data-act="share" data-id="' + esc(w.id) + '">' + ICON.share + 'Partager</button>'
    + '<button type="button" class="pill glass grow" data-act="copy" data-id="' + esc(w.id) + '" style="color:var(--gold)">' + ICON.copy + 'Pour Claude</button></div>' + closeBtn;
  sheet(h, 1, 'full');

  // Le compteur d'XP grimpe et la barre de niveau se remplit.
  const el = $('xp-count');
  const t0 = performance.now();
  const tick = (t) => {
    const k = Math.min(1, (t - t0) / 900);
    el.textContent = Math.round(gained * (1 - Math.pow(1 - k, 3)));
    if (k < 1 && el.isConnected) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  setTimeout(() => { if (el.isConnected) el.textContent = gained; const b = $('xp-bar'); if (b) b.style.width = Math.round((after.into / after.need) * 100) + '%'; }, 1000);
  if (recs.length) burst();
  if (levelUp && !petit()) setTimeout(() => levelUp_(after.tier, 'Ta saison du mois avance : ' + (TIERS - after.tier) + ' paliers avant la fin', 'Palier de saison'), 700);
}

// ---------- Repos, son, écran allumé ----------
// Le son (bip) est dans sound.js.
function startRest() {
  wakeAudio();
  const ex = curExo();
  let total = state.active.test ? 180 : (ex ? ex.rest || restOf(ex.name) : (state.settings.rest || 90));
  // Repos ajusté : +30 s si l'exercice était très dur, -15 s s'il était facile (sauf repos imposé).
  const fl = ex && (ex.feel || ex.lastFeel);
  if (ex && !ex.rest && !state.active.test) total = Math.max(30, total + (fl === 'd' ? 30 : fl === 'f' ? -15 : 0));
  state.active.rest = { end: Date.now() + total * 1000, total, rang: false };
}

// Appelé deux fois par seconde : chrono de séance, repos, échauffement.
export function tick() {
  const a = state.active;
  const e = $('elapsed');
  if (e && a) e.textContent = clock((Date.now() - a.start) / 1000);
  if (a && a.warm) {
    const left = Math.ceil((a.warm.end - Date.now()) / 1000);
    const el = $('warm-time');
    if (left <= 0) { if (left > -3) beep(); warmNext(); } else if (el) el.textContent = left;
  }
  // Chrono d'un exercice en secondes : la durée monte toute seule, avec un bip à l'objectif.
  if (a && a.chrono) {
    const s = curSet();
    if (!s || s.done) { delete a.chrono; }
    else {
      s.t = Math.floor((Date.now() - a.chrono.t0) / 1000);
      const big = document.querySelector('.bignum');
      if (big && document.activeElement !== big) big.value = s.t;
      const goal = curExo().goals && curExo().goals[a.setIdx];
      if (goal && goal.t && s.t >= goal.t && !a.chrono.rang) { a.chrono.rang = true; if (s.t - goal.t < 3) beep(); toast('Objectif atteint, tiens encore si tu peux'); }
    }
  }
  // Tempo guidé : un petit bip chaque seconde, une répétition toutes les 5 secondes.
  if (a && a.tempo) {
    const s = curSet();
    if (!s || s.done) delete a.tempo;
    else {
      const el = Math.floor((Date.now() - a.tempo.t0) / 1000);
      if (el !== a.tempo.last) { a.tempo.last = el; tickSound(el % 5 === 0 ? 880 : el % 5 === 3 ? 660 : 440); }
      const r = Math.floor(el / 5);
      if (r !== s.r) { s.r = r; const big = document.querySelector('.bignum'); if (big && document.activeElement !== big) big.value = r; }
    }
  }
  renderRest();
}

let tctx = null;
function tickSound(f) {
  if (state.settings.sound === false) return;
  try { tctx = tctx || new (window.AudioContext || window.webkitAudioContext)(); const o = tctx.createOscillator(), g = tctx.createGain(); o.frequency.value = f; g.gain.value = 0.15; o.connect(g); g.connect(tctx.destination); const t = tctx.currentTime; g.gain.exponentialRampToValueAtTime(0.001, t + 0.08); o.start(t); o.stop(t + 0.09); } catch (e) { /* pas de son */ }
}

function warmNext() {
  const a = state.active;
  if (!a || !a.warm) return;
  wakeAudio();
  if (a.warm.i >= WARMUP.length - 1) { delete a.warm; a.start = Date.now(); ui.enter = true; }
  else { a.warm.i += 1; a.warm.end = Date.now() + WARMUP[a.warm.i].secs * 1000; }
  save(); render(); top();
}

export function renderRest() {
  const a = state.active;
  if (!a || !a.rest) { if ($('rest').innerHTML) $('rest').innerHTML = ''; return; }
  const left = (a.rest.end - Date.now()) / 1000;
  // Pas de bip en retard : si l'app était fermée à la fin du repos, on ne sonne pas au retour.
  if (left <= 0 && !a.rest.rang) { a.rest.rang = true; if (left > -3) { beep(); setTimeout(announceNext, 700); } save(); }
  if (left < -30) { a.rest = null; save(); $('rest').innerHTML = ''; return; }
  const ratio = Math.max(0, Math.min(1, left / a.rest.total));
  const over = left <= 0;
  const offset = (169.6 * (1 - ratio)).toFixed(1);
  // Si le bandeau est déjà affiché dans le bon état, on ne met à jour que le chrono (sinon les boutons rateraient des appuis).
  const box = $('rest').firstElementChild;
  const nx = curExo(), nextTxt = nx ? exoName(nx.name) + ' · série ' + ((a.setIdx || 0) + 1) + ' sur ' + nx.sets.length : '';
  if (box && box.dataset.over === String(over) && box.dataset.big === String(!!ui.restBig)) {
    if (!over) { $('rest-time').textContent = clock(left); $('rest-ring').setAttribute('stroke-dashoffset', offset); box.classList.toggle('soon', left <= 5); }
    return;
  }
  if (ui.restBig) {
    $('rest').innerHTML = '<div class="restbig' + (over ? ' end' : '') + '" data-over="' + over + '" data-big="true"><span class="label violet">' + (over ? 'Repos terminé' : 'Repos') + '</span>'
      + '<svg style="display:none"><circle id="rest-ring"/></svg><span class="num" id="rest-time">' + (over ? 'C’est reparti' : clock(left)) + '</span>'
      + (nextTxt ? '<span class="rb-next">Ensuite : ' + esc(nextTxt) + '</span>' : '')
      + '<div class="row" style="gap:10px">' + (over ? '' : '<button type="button" class="pill glass" data-act="rest-less">− 15 s</button><button type="button" class="pill glass" data-act="rest-more">+ 15 s</button>') + '<button type="button" class="pill glass" data-act="rest-skip">' + (over ? 'OK' : 'Passer') + '</button><button type="button" class="pill glass" data-act="rest-big">Réduire</button></div></div>';
    return;
  }
  $('rest').innerHTML = '<div class="rest glass row' + (over ? ' end' : '') + '" data-over="' + over + '" data-big="false" style="gap:14px">'
    + '<svg role="img" aria-label="Repos" width="52" height="52" viewBox="0 0 64 64"><circle cx="32" cy="32" r="27" fill="none" stroke="rgba(255,255,255,0.10)" stroke-width="4"/>'
    + '<circle id="rest-ring" cx="32" cy="32" r="27" fill="none" stroke="' + (over ? '#D8BD82' : '#FFB638') + '" stroke-width="4" stroke-linecap="round" stroke-dasharray="169.6" stroke-dashoffset="' + offset + '" transform="rotate(-90 32 32)"/></svg>'
    + '<div class="col grow tap" data-act="rest-big" role="button" aria-label="Afficher le repos en grand" style="gap:0;min-width:0"><span class="label violet">' + (over ? 'Repos terminé' : 'Repos') + '</span><span class="num" id="rest-time" style="font-size:28px;line-height:1.1">' + (over ? 'C’est reparti' : clock(left)) + '</span>' + (nextTxt && !over ? '<span class="small mut" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">Ensuite : ' + esc(nextTxt) + '</span>' : '') + '</div>'
    + (over ? '' : '<button type="button" class="pill sm glass rx" data-act="rest-less" aria-label="Moins 15 secondes">−15</button><button type="button" class="pill sm glass rx" data-act="rest-more" aria-label="Plus 15 secondes">+15</button>')
    + '<button type="button" class="pill sm glass" data-act="rest-skip">' + (over ? 'OK' : 'Passer') + '</button></div>';
}

let lock = null;
export async function keepAwake() {
  try { if (state.active && navigator.wakeLock && !lock) { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); } } catch (e) { /* non disponible */ }
}

// ---------- Saisie dans les cases (appelé par app.js) ----------
export function onInput(t) {
  if (t.id === 'picker-q') { ui.pickerQuery = t.value; sheetPicker(); return true; }
  if (t.id === 'edit-label' && ui.edit) { ui.edit.draft.label = t.value; return true; }
  if (t.id === 'edit-date' && ui.edit) { ui.edit.draft.when = t.value; return true; }
  if (t.id === 'ex-note' && state.active) { state.active.exercises[+t.dataset.i].note = t.value; save(); return true; }
  if (t.dataset.ef && ui.edit) {
    const s = ui.edit.draft.exercises[+t.dataset.e].sets[+t.dataset.i];
    if (t.dataset.ef === 'clock') {
      // "31:40" = 31 min 40 s ; "1:02:30" = 1 h 02 min 30 s ; un nombre seul = des minutes.
      const p = String(t.value).split(':').map(toNum);
      s.t = Math.round(p.length === 3 ? p[0] * 3600 + p[1] * 60 + p[2] : p.length === 2 ? p[0] * 60 + p[1] : p[0] * 60);
    } else s[t.dataset.ef] = toNum(t.value);
    return true;
  }
  if (t.dataset.f && state.active && curExo()) { const ex = curExo(), i = +t.dataset.i, v = toNum(t.value); if (t.dataset.f === 'w') setW(ex, i, v); else ex.sets[i][t.dataset.f] = v; save(); return true; }
  return false;
}

// ---------- Actions ----------
// L'exercice i s'en va : celui d'avant ne doit plus s'enchaîner avec le suivant.
const unlink = (a, i) => { const p = a.exercises[i - 1]; if (p && p.ss) p.ss = false; };
const edExo = (el) => ui.edit.draft.exercises[+el.dataset.e];
Object.assign(ACTIONS, {
  'prog-start': (el) => {
    if (state.active) { toast('Une séance est déjà en cours'); return; }
    startPlan(progPlan(el.dataset.type, el.dataset.mode || ''));
    ui.progMode = null;
  },
  routine: (el) => sheetRoutine(el.dataset.id),
  routines: () => sheetRoutines(),
  exo: (el) => sheetExo(el.dataset.name),
  start: (el) => startWorkout(el.dataset.id, { express: !!el.dataset.express }),
  'toggle-warm': (el) => { state.settings.warm = !state.settings.warm; save(); sheetRoutine(el.dataset.id); },
  'warm-next': () => warmNext(),
  'warm-skip': () => { const a = state.active; delete a.warm; a.start = Date.now(); save(); ui.enter = true; render(); },
  goto: (el) => { const a = state.active; a.idx = +el.dataset.i; a.view = 'focus'; a.setIdx = firstTodo(a.exercises[a.idx]); save(); closeSheet(); ui.enter = true; render(); top(); },
  list: () => { state.active.view = 'list'; save(); ui.enter = true; render(); top(); },
  'sel-set': (el) => { state.active.setIdx = +el.dataset.i; save(); render(); },
  step: (el) => { const s = curSet(), f = el.dataset.f, v = Math.max(0, Math.round(((s[f] || 0) + (+el.dataset.d)) * 10) / 10); if (f === 'w') setW(curExo(), state.active.setIdx, v); else s[f] = v; save(); render(); },
  qnum: (el) => { const s = curSet(); if (!s || s.done) return; s[el.dataset.f] = +el.dataset.v; buzz(8); save(); render(); },
  nolest: () => { const ex = curExo(); noLest(ex); state.active.setIdx = firstTodo(ex); save(); render(); toast('Sans lest : 2 grosses séries'); },
  relest: () => { const ex = curExo(); reLest(ex); state.active.setIdx = firstTodo(ex); save(); render(); toast('Lest remis'); },
  'feel-ex': (el) => {
    const a = state.active; if (!a || a.feelAsk == null) return;
    const ex = a.exercises[a.feelAsk]; if (ex) ex.feel = el.dataset.v;
    delete a.feelAsk; save(); render();
    toast(el.dataset.v === 'f' ? 'Noté : la prochaine fois, objectif plus haut' : el.dataset.v === 'd' ? 'Noté : la prochaine fois, même objectif' : 'Noté');
  },
  'feel-skip': () => { const a = state.active; if (a) { delete a.feelAsk; save(); render(); } },
  validate: () => {
    // Deux appuis trop rapprochés ne valident pas deux séries d'un coup.
    if (Date.now() - (ui.lastValidate || 0) < 600) return;
    ui.lastValidate = Date.now();
    const a = state.active, ex = curExo(), s = curSet();
    const time = measureOf(ex.name) === 'time';
    delete a.chrono; delete a.tempo;
    if (!(time ? s.t : s.r)) { toast(time ? 'Indique la durée' : 'Indique les répétitions'); return; }
    s.done = true;
    const amt = (x) => x.r || x.t || 0;
    const record = isRecord(ex.name, s) && !ex.sets.some((x) => x !== s && x.done && (x.w || 0) >= (s.w || 0) && amt(x) >= amt(s));
    const old = record && bestBefore(ex.name, s, ex.sets.filter((x) => x !== s && x.done && amt(x)));
    if (record) s.pr = true;
    const gh = a.prog && !a.test ? ghostOf(ex, a.setIdx) : null;
    if (gh) s.gh = duel(s, gh); else delete s.gh;
    const goal = ex.goals && ex.goals[a.setIdx];
    const beat = goal && (time ? s.t >= goal.t : s.r >= goal.r);
    startRest();
    const next = ex.sets.findIndex((x) => !x.done);
    const ssN = a.exercises[a.idx + 1], ssP = a.exercises[a.idx - 1];
    if (ex.ss && ssN && !exDone(ssN)) { a.rest = null; a.idx += 1; a.setIdx = firstTodo(ssN); ui.enter = true; toast('Supersérie : enchaîne sans repos'); top(); }
    else if (ssP && ssP.ss && !exDone(ssP)) { a.idx -= 1; a.setIdx = firstTodo(ssP); ui.enter = true; toast('Repos, puis on recommence la supersérie'); top(); }
    else if (next >= 0) {
      a.setIdx = next;
      if (beat) toast('Objectif atteint');
    } else {
      let ni = a.exercises.findIndex((e, i) => i > a.idx && !exDone(e));
      if (ni < 0) ni = a.exercises.findIndex((e) => !exDone(e));
      if (ni >= 0) { a.idx = ni; a.setIdx = firstTodo(a.exercises[ni]); ui.enter = true; toast(beat ? 'Objectif atteint, exercice suivant' : 'Exercice terminé'); top(); }
      else { a.view = 'list'; ui.enter = true; toast('Toutes les séries sont faites'); top(); }
    }
    if (record) {
      const kg = old ? Math.round(((s.w || 0) - (old.w || 0)) * 10) / 10 : 0, more = old ? amt(s) - amt(old) : 0;
      recordFx({ name: exoName(ex.name), now: setText(s, ex.name), old: old && setText(old, ex.name), gain: more > 0 && kg <= 0 ? '+' + more + (time ? ' s' : more > 1 ? ' répétitions' : ' répétition') : kg > 0 ? '+' + String(kg).replace('.', ',') + ' kg' : '' });
      speak('Record battu. Bravo.');
    }
    else if (beat) speak('Objectif atteint.');
    else if (gh && s.gh > 0) toast('Fantôme battu');
    const doneIdx = ex.sets.indexOf(s), exIdx = a.exercises.indexOf(ex);
    save(); render(); renderRest();
    // Récompense visible : la puce de la série rebondit et « +10 XP » s'envole.
    buzz(18);
    const chip = a.view === 'focus' && a.idx === exIdx ? document.querySelectorAll('.chips .chip')[doneIdx] : document.querySelector('[data-act="goto"][data-i="' + exIdx + '"] .chip.done:last-of-type');
    const at = chip || document.querySelector('.chips') || document.getElementById('app');
    if (chip) chip.classList.add('pop');
    if (!petit()) xpFly(at, record ? '+35 XP' : '+10 XP');
    // La barre du repos ne doit pas cacher le bouton « Valider » de la série suivante.
    setTimeout(() => {
      const v = document.querySelector('[data-act="validate"]'), rb = document.querySelector('.rest');
      if (!v || !rb) return;
      const over = v.getBoundingClientRect().bottom + 12 - rb.getBoundingClientRect().top;
      if (over > 0) window.scrollBy({ top: over, behavior: 'smooth' });
    }, 80);
  },
  unvalidate: () => { const s = curSet(); s.done = false; delete s.pr; delete s.gh; state.active.rest = null; save(); render(); renderRest(); },
  'add-set': () => { const ex = curExo(); const last = ex.sets[ex.sets.length - 1] || {}; ex.sets.push({ r: last.r || 0, w: last.w || 0, t: last.t || 0, done: false }); if (ex.goals) ex.goals.push(null); state.active.setIdx = ex.sets.length - 1; save(); render(); },
  'del-set': () => { const a = state.active, ex = curExo(); ex.sets.splice(a.setIdx, 1); if (ex.goals) ex.goals.splice(a.setIdx, 1); a.setIdx = Math.max(0, Math.min(a.setIdx, ex.sets.length - 1)); save(); render(); },
  'ex-menu': (el) => sheetExMenu(+el.dataset.i),
  'ex-ss': (el) => { const ex = state.active.exercises[+el.dataset.i]; ex.ss = !ex.ss; save(); render(); closeSheet(); toast(ex.ss ? 'Supersérie : les deux exercices s’enchaînent, repos après le second' : 'Supersérie retirée'); },
  'ex-swap': (el) => { const a = state.active, ex = curExo(); a.exercises[a.idx] = buildExo(el.dataset.name, ex.sets.map((x) => ({ r: x.r, w: x.w, t: x.t })), a.title); a.setIdx = 0; save(); render(); toast('Remplacé par ' + exoName(el.dataset.name)); },
  tempo: () => { const a = state.active; wakeAudio(); if (a.tempo) delete a.tempo; else { curSet().r = 0; a.tempo = { t0: Date.now() }; a.rest = null; } save(); render(); renderRest(); },
  fail: () => { const s = curSet(); s.fail = !s.fail; save(); render(); },
  drop: () => { const a = state.active, i = a.idx, k = a.setIdx, ex = curExo(); ui.lastValidate = 0; ACTIONS.validate(); if (!ex.sets[k].done) return; ex.sets.splice(k + 1, 0, { r: 0, w: 0, t: 0, done: false, drop: true }); if (ex.goals) ex.goals.splice(k + 1, 0, null); a.idx = i; a.setIdx = k + 1; a.view = 'focus'; a.rest = null; delete a.feelAsk; save(); render(); renderRest(); toast('Sans lest, enchaîne tout de suite'); },
  'rest-big': () => { ui.restBig = !ui.restBig; renderRest(); },
  'ex-why': (el) => sheetWhy(+el.dataset.i),
  'ex-up': (el) => moveExo(+el.dataset.i, -1),
  'ex-down': (el) => moveExo(+el.dataset.i, 1),
  'ex-replace': (el) => { ui.pick = { mode: 'replace', i: +el.dataset.i }; ui.pickerQuery = ''; ui.pickerFam = ''; sheetPicker(); },
  'ex-measure': (el) => {
    const i = +el.dataset.i, ex = state.active.exercises[i];
    const to = measureOf(ex.name) === 'time' ? 'reps' : 'time';
    setPref(ex.name, { measure: to });
    for (const s of ex.sets) if (!s.done) { if (to === 'time') { s.t = s.t || 30; s.r = 0; } else { s.r = s.r || 8; s.t = 0; } }
    ex.goals = ex.sets.map(() => null);
    save(); render(); sheetExMenu(i);
  },
  'lest-on': (el) => { const ex = state.active.exercises[+el.dataset.i]; setPref(ex.name, { lest: true }); save(); render(); toast('Lest activé pour cet exercice : indique les kilos'); },
  'ex-lest': (el) => {
    const i = +el.dataset.i, ex = state.active.exercises[i];
    const on = !lestOf(ex.name);
    setPref(ex.name, { lest: on });
    if (!on) for (const s of ex.sets) if (!s.done) s.w = 0;
    save(); render(); sheetExMenu(i);
  },
  'ex-rest': (el) => { const i = +el.dataset.i, ex = state.active.exercises[i]; setPref(ex.name, { rest: +el.dataset.s }); if (ex.rest) ex.rest = +el.dataset.s; save(); sheetExMenu(i); },
  'ex-swapi': (el) => { const a = state.active; a.idx = +el.dataset.i; closeSheet(); ACTIONS['ex-swap'](el); },
  'ex-later': (el) => { const a = state.active, i = +el.dataset.i; unlink(a, i); const [ex] = a.exercises.splice(i, 1); a.exercises.push(ex); if (a.idx === i) { a.idx = Math.max(0, a.exercises.findIndex((e) => !exDone(e))); a.setIdx = firstTodo(a.exercises[a.idx]); } else if (a.idx > i) a.idx -= 1; save(); closeSheet(); render(); toast(exoName(ex.name) + ' : à la fin de la séance'); },
  'ex-reset': (el) => { const ex = state.active.exercises[+el.dataset.i]; const g = ex.ghost || []; ex.sets.forEach((x, k) => { const p = g[k] || g[g.length - 1]; if (!x.done && p) { x.r = p.r; x.t = p.t; x.w = p.w; } }); save(); closeSheet(); render(); toast('Remis comme la dernière fois'); },
  'ex-stepup': (el) => {
    const a = state.active, i = +el.dataset.i, ex = a.exercises[i];
    if (!ex || !ex.step || !stepUp(ex.step)) return;
    const pe = stepEntry(ex.step, ex.sets.length), done = ex.sets.filter((x) => x.done);
    const nw = buildExo(pe.name, pe.sets, a.title, lestRef(pe));
    Object.assign(nw, ex.bloc ? { bloc: ex.bloc } : {}, ex.ss ? { ss: true } : {});
    stepify(nw, Object.assign({}, pe, { ready: false, stall: false }));
    if (ex.rest) nw.rest = ex.rest;
    nw.coach = 'Nouvelle étape : repars à ' + pe.lo + ', puis monte d’une répétition à chaque séance.'; nw.ghost = null;
    if (done.length && pe.name === ex.name) { nw.sets.splice(0, done.length, ...done); }
    a.exercises[i] = nw; a.setIdx = firstTodo(nw);
    save(); closeSheet(); render();
    toast(STEPS[ex.step].label + ' : ' + stepDesc(ex.step, curStep(ex.step)));
  },
  'ex-off': (el) => {
    const a = state.active, i = +el.dataset.i, ex = a.exercises[i];
    if (!ex || !ex.step || !confirm('Ne plus mettre « ' + exoName(ex.name) + ' » dans tes séances ? Tu pourras le remettre dans la fenêtre du programme.')) return;
    state.settings.offSteps = Object.assign({}, state.settings.offSteps, { [ex.step]: true });
    if (!ex.sets.some((x) => x.done)) { unlink(a, i); a.exercises.splice(i, 1); if (a.idx > i) a.idx -= 1; a.idx = Math.max(0, Math.min(a.idx, a.exercises.length - 1)); if (!a.exercises.length) a.view = 'list'; else a.setIdx = firstTodo(a.exercises[a.idx]); }
    save(); closeSheet(); render(); toast('Retiré du programme. « Remettre » dans la fenêtre du programme.');
  },
  'del-exo': (el) => {
    const a = state.active, i = +el.dataset.i;
    if (!confirm('Retirer cet exercice de la séance ?')) return;
    unlink(a, i);
    a.exercises.splice(i, 1);
    if (a.idx > i) a.idx -= 1;
    a.idx = Math.max(0, Math.min(a.idx, a.exercises.length - 1));
    if (!a.exercises.length) a.view = 'list'; else a.setIdx = firstTodo(a.exercises[a.idx]);
    save(); closeSheet(); render();
  },
  picker: (el) => { const n = state.active.exercises.length; ui.pick = { mode: 'insert', at: el.dataset.at === undefined ? n : +el.dataset.at }; ui.pickerQuery = ''; ui.pickerFam = ''; sheetPicker(); },
  'pick-fam': (el) => { ui.pickerFam = el.dataset.k; sheetPicker(); const b = document.querySelector('#sheet2 .sheet > div'); if (b) b.scrollTop = 0; },
  'add-exo': (el) => {
    const name = el.dataset.name, p = ui.pick || {};
    closeSheet2();
    if (p.mode === 'edit' && ui.edit) { ui.edit.draft.exercises.push({ name, sets: defaultSets(name) }); sheetEditor(); const box = document.querySelector('#sheet .sheet > div'); box.scrollTop = box.scrollHeight; return; }
    const a = state.active;
    const ex = buildExo(name, defaultSets(name), a.title);
    if (p.mode === 'replace') { a.exercises[p.i] = ex; if (a.idx === p.i) a.setIdx = 0; closeSheet(); toast('Exercice remplacé'); }
    else { a.exercises.splice(p.at, 0, ex); if (a.view === 'focus' && p.at <= a.idx) a.idx += 1; toast(exoName(name) + ' ajouté en position ' + (p.at + 1)); }
    save(); render();
  },
  cancel: () => { if (confirm('Abandonner la séance ? Rien ne sera enregistré.')) { state.active = null; save(); ui.tab = 'home'; ui.enter = true; render(); renderRest(); } },
  finish: () => { finishWorkout(); renderRest(); },
  'rest-more': () => { state.active.rest.end += 15000; state.active.rest.total += 15; save(); renderRest(); },
  'rest-less': () => { const r = state.active.rest; if (!r) return; r.end = Math.max(Date.now() + 5000, r.end - 15000); save(); renderRest(); },
  'rest-skip': () => { state.active.rest = null; save(); renderRest(); },
  chrono: () => {
    const a = state.active;
    wakeAudio();
    if (a.chrono) delete a.chrono; else { curSet().t = 0; a.chrono = { t0: Date.now() }; a.rest = null; }
    save(); render(); renderRest();
  },
  feel: (el) => {
    const w = state.workouts.find((x) => x.id === el.dataset.id);
    if (!w) return;
    w.feel = w.feel === el.dataset.v ? '' : el.dataset.v;
    // La réponse vaut pour tous les exercices, sauf ceux réglés à part.
    for (const e of w.exercises) if (!e.feelOwn) { if (w.feel) e.feel = FEEL_CODE[w.feel]; else delete e.feel; }
    save();
    const row = $('feel-row');
    if (row) row.innerHTML = feelPills(w);
    if (w.feel) toast(w.feel === 'Facile' ? 'Noté : objectifs plus hauts la prochaine fois' : w.feel === 'Dur' ? 'Noté : mêmes objectifs et un peu plus de repos' : 'Noté');
  },
  'feel-x': (el) => {
    const w = state.workouts.find((x) => x.id === el.dataset.id), e = w && w.exercises[+el.dataset.i];
    if (!e) return;
    if (e.feelOwn && e.feel === el.dataset.v) { delete e.feelOwn; if (w.feel) e.feel = FEEL_CODE[w.feel]; else delete e.feel; } else { e.feel = el.dataset.v; e.feelOwn = true; }
    save();
    const box = $('feel-ex'); if (box) box.innerHTML = feelExRows(w);
  },
  share: (el) => { const w = state.workouts.find((x) => x.id === el.dataset.id); if (w) shareImage(w); },
  'ed-dup': () => {
    const d = ui.edit.draft;
    routines().push({ id: 'rt' + Date.now(), title: clean(d.label) + ' (copie)', label: clean(d.label) + ' (copie)', exercises: d.exercises.map((e) => ({ name: e.name, sets: e.sets.map((s) => ({ r: s.r || 0, w: s.w || 0, t: s.t || 0 })) })) });
    save(); closeSheet(); render(); toast('Routine dupliquée');
  },
  'new-routine': () => openEditor('routine', null),
  'edit-routine': (el) => openEditor('routine', el.dataset.id),
  'edit-workout': (el) => openEditor('workout', el.dataset.id),
  'ed-add-set': (el) => { const sets = edExo(el).sets; const last = sets[sets.length - 1] || { r: 8 }; sets.push({ r: last.r || 0, w: last.w || 0, t: last.t || 0 }); sheetEditor(); },
  'ed-del-set': (el) => { edExo(el).sets.splice(+el.dataset.i, 1); sheetEditor(); },
  'ed-del-exo': (el) => { ui.edit.draft.exercises.splice(+el.dataset.e, 1); sheetEditor(); },
  'ed-up': (el) => { const l = ui.edit.draft.exercises, i = +el.dataset.e; if (i > 0) { [l[i - 1], l[i]] = [l[i], l[i - 1]]; sheetEditor(); } },
  'ed-down': (el) => { const l = ui.edit.draft.exercises, i = +el.dataset.e; if (i < l.length - 1) { [l[i + 1], l[i]] = [l[i], l[i + 1]]; sheetEditor(); } },
  'ed-add-exo': () => { ui.pick = { mode: 'edit' }; ui.pickerQuery = ''; ui.pickerFam = ''; sheetPicker(); },
  'ed-save': () => saveEditor(),
  'ed-del-routine': () => { if (confirm('Supprimer cette routine ? Tes séances passées restent dans l’historique.')) { state.routines = routines().filter((r) => r.id !== ui.edit.id); save(); closeSheet(); render(); } },
});
