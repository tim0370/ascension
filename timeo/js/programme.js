// Programme guidé : l'app choisit ta séance du jour.
// Depuis la v89, le programme complet = un seul Full Body composé chaque semaine (weekMenu), avec des étapes (STEPS).
// Avant (et encore pour les anciens types) : quatre séances tournent (pompes, jambes, dips, complet). Un cycle = 4 semaines :
// semaine 1 normale, semaine 2 une série de plus sur les exercices principaux,
// semaine 3 encore une série de plus et la dernière série au maximum, semaine 4 = re-test de tes qualités.
// Chaque exercice principal monte tout seul à sa version plus dure quand tu as atteint le cap (ex. 10 pistols assistés → pistol).
import { ALIAS, EXOS } from './data.js';
import { bodyStats, musclesOf, ZONES } from './corps.js';
import { figure } from './anim.js';
import { state, save, exoName, measureOf, prefOf, weekGoal } from './store.js';
import { scene, esc, plural, ui, ACTIONS, ICON, sheet, setsSummary, toast } from './ui.js';
import { rankInfo } from './stats.js';
import { forme, applyPains, lightWeek, monday0, predictions, whenTxt } from './forme.js';
import { caliOn, caliList, caliAt, caliK } from './cali.js';

const DAY = 86400000;
const ORDER_DEB = ['d-haut', 'd-bas', 'd-tout'];
// Niveau choisi dans les réglages (settings.level) : 'debutant' = programme facile, sinon le programme complet.
export const isBeginner = () => state.settings.level === 'debutant';
const order = () => (isBeginner() ? ORDER_DEB : weekMenu().map((x) => x.type));
// Sans programme (settings.noProg) : l'accueil montre les routines à la place.
export const progOn = () => !state.settings.noProg;

// Une ligne = un exercice. ladder = du plus facile au plus dur, up = le cap à atteindre pour passer au suivant.
// main = exercice principal (une série de plus en semaines 2 et 3).
const POMPES = { ladder: ['Push Up', 'Decline Push Up', 'Diamond Push Up', 'Archer Push Up', 'One Arm Push Up'], up: [25, 20, 15, 10] };
const PIKE = { ladder: ['Pike Pushup', 'Elevated Pike Push Up', 'Wall Handstand Push Up Negative', 'Wall Handstand Push Up'], up: [15, 12, 8] };
const PISTOL = { ladder: ['Assisted Pistol Squats', 'Pistol Squat'], up: [10] };
const EXPLO = { ladder: ['Explosive Push Up', 'Clap Push Up'], up: [12] };

// Pensé pour être fort partout (force, muscle, endurance, figures) chez toi, sans barre de traction.
// Chaque séance suit le même ordre : une figure quand tu es frais (habileté), la force, l'explosivité,
// le muscle, puis le gainage ou l'endurance. La course du dimanche travaille la vitesse et le souffle.
const HAND = { ladder: ['Handstand Hold'], sets: 3, t: 20, bloc: 'Habileté' };
const LSIT = { ladder: ['Tuck L-Sit', 'L-Sit Hold'], up: [20], sets: 3, t: 10, bloc: 'Habileté' };
const CROW = { ladder: ['Crow Pose', 'Planche Hold (Tuck)'], up: [30], sets: 3, t: 15, bloc: 'Habileté' };
// v107 : plus aucun saut ni mountain climber proposé (pas la place dans sa chambre). Ils restent dans la liste, à ajouter soi-même.
export const TYPES = {
  push: { label: 'Pompes et épaules', desc: 'Équilibre, pompes, épaules, explosivité', slots: [
    HAND,
    Object.assign({ main: true, sets: 4, r: 12, bloc: 'Force' }, POMPES),
    Object.assign({ main: true, sets: 4, r: 8, bloc: 'Force' }, PIKE),
    Object.assign({ sets: 3, r: 5, bloc: 'Explosivité' }, EXPLO),
    { ladder: ['Seated Overhead Press (Dumbbell)'], sets: 3, r: 10, w: 10, bloc: 'Muscle' },
    { ladder: ['Hollow Rock'], sets: 2, t: 30, bloc: 'Gainage' },
  ], bonus: [{ ladder: ['Lateral Raise (Dumbbell)'], sets: 2, r: 12, w: 10, bloc: 'Muscle' }, { ladder: ['Wide Push Up'], sets: 2, r: 15, bloc: 'Endurance' }] },
  legs: { label: 'Jambes et abdos', desc: 'Pistol, fentes, abdos', slots: [
    Object.assign({ main: true, sets: 4, r: 4, bloc: 'Force' }, PISTOL),
    { main: true, ladder: ['Reverse Lunge'], sets: 4, r: 12, w: 20, bloc: 'Force' },
    { ladder: ['Cossack Squat'], sets: 3, r: 10, bloc: 'Muscle' },
    { ladder: ['Standing Calf Raise (Dumbbell)'], sets: 3, r: 12, w: 10, bloc: 'Muscle' },
    { ladder: ['Hanging Leg Raise'], sets: 3, r: 8, bloc: 'Gainage' },
    { ladder: ['Russian Twist (Bodyweight)'], sets: 2, r: 40, w: 10, bloc: 'Gainage' },
  ], bonus: [{ ladder: ['Bulgarian Split Squat (Dumbbell)'], sets: 2, r: 10, w: 10, bloc: 'Muscle' }, { ladder: ['Wall Sit'], sets: 1, t: 60, bloc: 'Endurance' }] },
  dips: { label: 'Dips et dos', desc: 'L-sit, dips lestés, dos, bras', slots: [
    LSIT,
    { main: true, ladder: ['Triceps Dip'], sets: 4, r: 8, w: 15, bloc: 'Force' },
    { main: true, ladder: ['Bent Over Row (Dumbbell)'], sets: 4, r: 12, w: 20, bloc: 'Force' },
    { ladder: ['Explosive Dip'], sets: 2, r: 6, bloc: 'Explosivité' },
    { ladder: ['Decline Push Up'], sets: 3, r: 12, bloc: 'Muscle' },
    { ladder: ['Hammer Curl (Dumbbell)'], sets: 3, r: 10, w: 10, bloc: 'Muscle' },
  ], bonus: [{ ladder: ['Bent Over Row (Band)'], sets: 3, r: 12, w: 55, bloc: 'Muscle' }, { ladder: ['Bicep Curl (Band)'], sets: 2, r: 12, bloc: 'Muscle' }] },
  full: { label: 'Complet', desc: 'Corbeau, pompes, dips, jambes', slots: [
    CROW,
    Object.assign({ main: true, sets: 4, r: 15, bloc: 'Endurance' }, POMPES),
    { main: true, ladder: ['Triceps Dip'], sets: 4, r: 10, w: 15, bloc: 'Force' },
    Object.assign({ sets: 3, r: 4, bloc: 'Force' }, PISTOL),
    { ladder: ['Bent Over Row (Dumbbell)'], sets: 3, r: 12, w: 20, bloc: 'Muscle' },
    { ladder: ['Wall Sit'], sets: 2, t: 60, bloc: 'Endurance' },
  ], bonus: [{ ladder: ['Hollow Rock'], sets: 2, t: 30, bloc: 'Gainage' }, Object.assign({ sets: 2, r: 8, bloc: 'Force' }, PIKE)] },
};

// Séance « point faible » : une fois par semaine, elle cible ta qualité la plus basse (hors vitesse, qui se travaille en courant).
const WEAK = {
  force: { name: 'Force', slots: [
    { main: true, ladder: ['Triceps Dip'], sets: 5, r: 5, w: 20, bloc: 'Force' },
    Object.assign({ main: true, sets: 4, r: 6, w: 10, bloc: 'Force' }, POMPES),
    Object.assign({ sets: 4, r: 3, bloc: 'Force' }, PISTOL),
    { ladder: ['Bulgarian Split Squat (Dumbbell)'], sets: 3, r: 8, w: 10, bloc: 'Force' },
    { ladder: ['Bent Over Row (Dumbbell)'], sets: 3, r: 8, w: 20, bloc: 'Force' },
  ] },
  explo: { name: 'Explosivité', slots: [
    Object.assign({ main: true, sets: 5, r: 5, bloc: 'Explosivité' }, EXPLO),
    { main: true, ladder: ['Explosive Dip'], sets: 4, r: 5, bloc: 'Explosivité' },
    Object.assign({ sets: 3, r: 4, bloc: 'Force' }, PISTOL),
    { ladder: ['Hollow Rock'], sets: 3, t: 30, bloc: 'Gainage' },
  ] },
  endu: { name: 'Endurance', slots: [
    { main: true, ladder: ['Push Up'], sets: 3, r: 25, bloc: 'Endurance' },
    { main: true, ladder: ['Triceps Dip'], sets: 3, r: 15, bloc: 'Endurance' },
    { ladder: ['Wall Sit'], sets: 2, t: 60, bloc: 'Endurance' },
    { ladder: ['Plank'], sets: 2, t: 60, bloc: 'Gainage' },
    { ladder: ['Russian Twist (Bodyweight)'], sets: 2, r: 40, bloc: 'Endurance' },
  ] },
  maitrise: { name: 'Maîtrise du corps', slots: [
    Object.assign({}, HAND, { main: true, sets: 4 }),
    CROW,
    LSIT,
    Object.assign({ sets: 3, r: 4, bloc: 'Force' }, PISTOL),
    { ladder: ['Hollow Rock'], sets: 3, t: 30, bloc: 'Gainage' },
    { ladder: ['Dragon Flag'], sets: 3, r: 3, bloc: 'Gainage' },
  ] },
};
// La qualité visée : la plus basse de tes 5 (la vitesse passe par la course du dimanche).
export function weakQuality() {
  const q = rankInfo().q.filter((x) => WEAK[x.id]).sort((a, b) => a.score - b.score)[0];
  return q || { id: 'force', name: 'Force', letter: 'E' };
}
Object.defineProperty(TYPES, 'faible', { enumerable: false, get() { const q = weakQuality(); return { label: 'Point faible · ' + WEAK[q.id].name, desc: 'Ta qualité la plus basse (' + q.letter + ')', slots: WEAK[q.id].slots, bonus: [] }; } });

// Programme débutant : 3 séances courtes au poids du corps, qui tournent. Les exercices montent tout seuls
// (pompes sur les genoux, puis inclinées, puis normales…) quand le cap est atteint.
const POMPES_DEB = { ladder: ['Knee Push Up', 'Incline Push Up', 'Push Up', 'Decline Push Up'], up: [15, 15, 15] };
const SQUAT_DEB = { ladder: ['Squat (Bodyweight)', 'Cossack Squat'], up: [20] };
const PONT_DEB = { ladder: ['Glute Bridge', 'Single Leg Glute Bridge'], up: [20] };
Object.assign(TYPES, {
  'd-haut': { label: 'Haut du corps', desc: 'Pompes, dos, épaules, gainage', slots: [
    Object.assign({ main: true, sets: 3, r: 8 }, POMPES_DEB),
    { main: true, ladder: ['Bench Dip'], sets: 3, r: 8 },
    { ladder: ['Superman'], sets: 3, r: 10 },
    { ladder: ['Shoulder Taps'], sets: 2, r: 16 },
    { ladder: ['Plank'], sets: 2, t: 20 },
  ], bonus: [{ ladder: ['Wide Push Up'], sets: 2, r: 8 }, { ladder: ['Dead Bug'], sets: 2, r: 10 }] },
  'd-bas': { label: 'Bas du corps', desc: 'Squats, fessiers, fentes, abdos', slots: [
    Object.assign({ main: true, sets: 3, r: 12 }, SQUAT_DEB),
    Object.assign({ main: true, sets: 3, r: 12 }, PONT_DEB),
    { ladder: ['Reverse Lunge'], sets: 2, r: 8 },
    { ladder: ['Wall Sit'], sets: 2, t: 20 },
    { ladder: ['Crunch'], sets: 2, r: 12 },
  ], bonus: [{ ladder: ['Single Leg Standing Calf Raise'], sets: 2, r: 12 }, { ladder: ['Side Plank'], sets: 2, t: 15 }] },
  'd-tout': { label: 'Tout le corps', desc: 'Un peu de tout', slots: [
    Object.assign({ main: true, sets: 3, r: 8 }, POMPES_DEB),
    Object.assign({ main: true, sets: 3, r: 12 }, SQUAT_DEB),
    { ladder: ['Shoulder Taps'], sets: 2, r: 16 },
    { ladder: ['Superman'], sets: 2, r: 10 },
    Object.assign({ sets: 2, r: 12 }, PONT_DEB),
    { ladder: ['Plank'], sets: 2, t: 20 },
  ], bonus: [{ ladder: ['Side Plank'], sets: 2, t: 15 }, { ladder: ['Dead Bug'], sets: 2, r: 10 }] },
});
// ---------- Full Body, avec des étapes ----------
// Chaque exercice a une fourchette (lo à hi). Tu montes d'une répétition à la fois ; quand toutes tes séries
// atteignent le haut de la fourchette, l'app te propose l'étape suivante (lest, variante, consigne plus dure).
// Tu valides ou pas : rien ne change sans ton accord. 3 séries en général, 4 au maximum.
// n = exercice, w = lest en kg, lo/hi = fourchette (secondes si l'exercice se compte en secondes), how = consigne.
export const STEPS = {
  dips: { label: 'Dips lestés', rest: 120, bloc: 'Force', steps: [{ n: 'Triceps Dip', w: 15, lo: 8, hi: 12 }, { n: 'Triceps Dip', w: 20, lo: 6, hi: 10 }, { n: 'Triceps Dip', w: 25, lo: 6, hi: 10 }, { n: 'Triceps Dip', w: 30, lo: 5, hi: 10 }] },
  pike: { label: 'Pompes piquées', rest: 90, bloc: 'Épaules', steps: [{ n: 'Pike Pushup', lo: 8, hi: 12 }, { n: 'Elevated Pike Push Up', lo: 6, hi: 10, how: 'Pieds sur un support bas (une marche, des livres). Plus le support est bas, plus c’est facile.' }, { n: 'Elevated Pike Push Up', w: 10, lo: 6, hi: 10, how: 'Pieds surélevés, avec le gilet.' }] },
  dbrow: { label: 'Rowing haltère', rest: 90, bloc: 'Dos', steps: [{ n: 'Bent Over Row (Dumbbell)', w: 20, lo: 10, hi: 12 }, { n: 'Bent Over Row (Dumbbell)', w: 20, lo: 10, hi: 12, how: 'Haltères + l’élastique en plus (pieds dessus).' }, { n: 'Bent Over Row (Dumbbell)', w: 20, lo: 8, hi: 12, how: 'Haltères + élastique, descente en 3 secondes et 1 seconde serrée en haut.' }] },
  bandrow: { label: 'Rowing élastique', rest: 90, bloc: 'Dos', steps: [{ n: 'Bent Over Row (Band)', w: 55, lo: 12, hi: 15 }, { n: 'Bent Over Row (Band)', w: 55, lo: 10, hi: 15, how: 'Descente en 3 secondes, 1 seconde omoplates serrées en haut.' }] },
  pistol: { label: 'Pistol squat', rest: 120, bloc: 'Jambes', steps: [{ n: 'Assisted Pistol Squats', lo: 4, hi: 10 }, { n: 'Pistol Squat', lo: 3, hi: 8, how: 'Crampes : talon sur un livre fin, chevilles bien échauffées, bois assez.' }, { n: 'Pistol Squat', w: 10, lo: 3, hi: 6, how: 'Avec le gilet.' }] },
  decline: { label: 'Pompes déclinées', rest: 90, bloc: 'Pectoraux', steps: [{ n: 'Decline Push Up', lo: 10, hi: 12 }, { n: 'Decline Push Up', w: 10, lo: 8, hi: 12, how: 'Avec le gilet de 10 kg.' }, { n: 'Decline Push Up', w: 20, lo: 6, hi: 10, how: 'Gilet + un haltère dans un sac à dos.' }] },
  lunge: { label: 'Fentes', rest: 90, bloc: 'Jambes', steps: [{ n: 'Reverse Lunge', w: 20, lo: 12, hi: 16 }, { n: 'Bulgarian Split Squat (Dumbbell)', w: 20, lo: 8, hi: 12, how: 'Pied arrière sur le banc, un haltère dans chaque main.' }, { n: 'Bulgarian Split Squat (Dumbbell)', w: 30, lo: 8, hi: 12, how: 'Haltères + gilet.' }] },
  calf: { label: 'Mollets', rest: 60, bloc: 'Jambes', steps: [{ n: 'Single Leg Standing Calf Raise', w: 10, lo: 12, hi: 15, how: 'Sur une marche, talon dans le vide, une jambe à la fois.' }, { n: 'Single Leg Standing Calf Raise', w: 20, lo: 10, hi: 15, how: 'Haltère + gilet, sur une marche.' }] },
  legraise: { label: 'Relevés de jambes', rest: 90, bloc: 'Abdos', steps: [{ n: 'Hanging Leg Raise', lo: 8, hi: 12 }, { n: 'Hanging Leg Raise', lo: 8, hi: 12, how: 'Jambes tendues, descente en 3 secondes.' }] },
  curl: { label: 'Curl marteau', rest: 60, bloc: 'Bras', steps: [{ n: 'Hammer Curl (Dumbbell)', w: 10, lo: 10, hi: 15 }, { n: 'Hammer Curl (Dumbbell)', w: 10, lo: 8, hi: 12, how: 'Descente en 3 secondes.' }, { n: 'Hammer Curl (Dumbbell)', w: 10, lo: 6, hi: 10, how: '« 1,5 répétition » : une demi-montée, redescends, puis une montée complète.' }] },
  hollow: { label: 'Hollow', rest: 60, bloc: 'Abdos', steps: [{ n: 'Hollow Rock', lo: 30, hi: 45 }] },
  twist: { label: 'Russian twist', rest: 60, bloc: 'Abdos', steps: [{ n: 'Russian Twist (Bodyweight)', w: 10, lo: 45, hi: 45 }] },
};
// Là où il en est le 25/11/2026 : déjà au pistol complet et prêt pour les déclinées avec 10 kg (son choix).
const STEP0 = { pistol: 1, decline: 1 };
// v89 : un seul Full Body, composé par l'app pour que la SEMAINE soit complète (pas chaque séance).
// La base (dips, rowing haltère, pistol, pompes piquées) revient chaque semaine : c'est là qu'il progresse.
// Le reste change selon ce qui n'a pas été fait depuis longtemps. 45 minutes au plus, à son vrai rythme.
// Le défi de 30 jours et les pompes du jour (séances « quick ») sont du bonus : ils ne comptent pas ici.
const BASE_Q = { dips: 6, dbrow: 6, pistol: 5, pike: 6 }; // séries visées par semaine
const ACC = { calf: 1, curl: 0.9, legraise: 0.6, hollow: 0.3, twist: 0 }; // priorité à égalité d'ancienneté
const ABS = ['legraise', 'hollow', 'twist'];
const BUDGET = { '': 47, leger: 47, mini: 47, court: 30, gros: 72 };
const FB_MAX = 7;
const isFB = (t) => /^fb\d$/.test(t || '');
for (let i = 1; i <= FB_MAX; i++) TYPES['fb' + i] = { get label() { const c = caliOn() && caliAt(fbAt('fb' + i)); return c ? c.label : 'Full Body'; }, get desc() { const L = fbPlan('fb' + i, ''); return L.slice(0, 4).map((e) => (e.step ? STEPS[e.step].label : exoName(e.name))).join(', ').toLowerCase(); } };
// Anciennes séances : gardées pour les noms dans l'historique.
Object.assign(TYPES, { A: { label: 'Full Body A', slots: [] }, B: { label: 'Full Body B', slots: [] } });
const isAB = () => !isBeginner();

const keyOf = (name) => Object.keys(STEPS).find((k) => STEPS[k].steps.some((s) => same(s.n, name))) || null;
const isLift = (w) => !w.quick && !w.boss && w.exercises.some((e) => e.name !== 'Running');
const nOk = (e) => e.sets.filter((s) => s.done !== false && !s.drop).length;
const liftGoal = () => { const g = weekGoal(); return Math.max(1, Math.min(FB_MAX - 1, g >= 2 ? g - 1 : 1)); }; // l'objectif compte la course
// Le dimanche porte aussi une séance ? (même règle que sunBoth dans semaine.js)
const sunLift = () => { const s = state.settings; return s.sunBoth === undefined ? !!(s.days || []).length : !!s.sunBoth; };
// Jours de cette semaine où une séance peut encore tomber (aujourd'hui compris s'il n'y en a pas eu).
function daysLeft(liftToday) {
  const D = state.settings.days || [], ti = (new Date().getDay() + 6) % 7;
  let n = 0;
  for (let i = ti + (liftToday ? 1 : 0); i < 7; i++) {
    const d = new Date(); d.setDate(d.getDate() + i - ti);
    const k = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    if ((state.noDays || {})[k]) continue;
    if (i === 6 ? sunLift() && (!D.length || D.includes(6)) : !D.length || D.includes(i)) n++;
  }
  return n;
}
// Où en est la semaine : séances faites, séries par exercice, combien il en reste vraiment.
function weekState() {
  const mon = monday0(Date.now()), n = liftGoal();
  const ws = state.workouts.filter((w) => w.start >= mon && isLift(w)).sort((a, b) => a.start - b.start);
  const dl = daysLeft(ws.some((w) => w.start >= day0(Date.now())));
  if (ws.length >= n || !dl) return { n, k: 1, left: n, done: {}, prev: [], next: true, ws: [], mon: mon + 7 * DAY };
  const done = {};
  for (const w of ws) for (const e of w.exercises) { const k = keyOf(e.name); if (k) done[k] = (done[k] || 0) + nOk(e); }
  const lw = ws[ws.length - 1];
  return { n, k: ws.length + 1, left: Math.min(n - ws.length, dl), done, prev: lw ? lw.exercises.map((e) => keyOf(e.name)).filter(Boolean) : [], next: false, ws, mon };
}
// Depuis combien de semaines un exercice n'a pas été fait (5 = jamais ou très longtemps), semaine en cours exclue.
function lag(k, mon) {
  const w = [...state.workouts].sort((a, b) => b.start - a.start).find((x) => x.start < mon && !x.quick && x.exercises.some((e) => keyOf(e.name) === k));
  return w ? Math.min(5, Math.floor((mon - w.start) / (7 * DAY)) + 1) : 5;
}

// ---------- Durée à son vrai rythme ----------
// Minutes d'une liste : installation, effort (45 s par série), repos, changements de matériel ; deux exercices enchaînés partagent leur repos.
const restS = (e) => prefOf(e.name).rest || e.rest || 90;
// v110 : les efforts très courts (une pompe en équilibre, trois secondes de planche) et ce qui se fait au même endroit que l'exercice d'avant.
const EFFORT = { 'Wall Handstand Push Up': 0.2, 'Wall Handstand Push Up Negative': 0.4, 'Planche Hold (Tuck)': 0.25, 'Handstand Hold': 0.5, 'Handstand One Foot': 0.4, 'Freestanding Handstand Hold': 0.4 }, SUITE = { 'Wall Handstand Push Up Negative': 1 };
export function modelMin(list, start) {
  let t = start === undefined ? 5 : start;
  for (let i = 0; i < list.length; i++) {
    const e = list[i], p = e.ss ? list[i + 1] : null;
    if (p) { t += 3 + Math.max(e.sets.length, p.sets.length) * (2 + restS(p) / 60); i++; } else t += (SUITE[e.name] && i ? 0 : 2) + e.sets.length * ((EFFORT[e.name] || 0.75) + restS(e) / 60);
  }
  return t;
}
// Son rythme par rapport au calcul (médiane de ses 5 dernières séances) : 1,1 = 10 % plus lent.
export function pace() {
  const L = [...state.workouts].filter((w) => w.mod >= 15 && w.end > w.start).sort((a, b) => b.start - a.start).slice(0, 5).map((w) => (w.end - w.start) / 60000 / w.mod).filter((x) => x > 0.5 && x < 2).sort((a, b) => a - b);
  if (L.length < 2) return 1;
  return Math.max(0.8, Math.min(1.3, (L[Math.floor((L.length - 1) / 2)] + L[Math.ceil((L.length - 1) / 2)]) / 2));
}

// Une séance = liste de [exercice, séries], les deux premiers enchaînés.
function compose(c, mode, sp) {
  const on = (k) => STEPS[k] && !offStep(k);
  const after = c.left - c.j - 1; // séances qui restent après celle-ci
  const need = (k) => (BASE_Q[k] || 0) - (c.done[k] || 0);
  // Un exercice de base revient s'il manque des séries, sauf s'il vient d'être fait et qu'il peut attendre la suivante.
  const due = (k) => on(k) && need(k) > 0 && (!c.prev.includes(k) || after < Math.ceil(need(k) / 3));
  const pick2 = (k, alt) => (!on(k) ? (on(alt) ? alt : null) : !on(alt) || due(k) || (need(k) <= 0 && c.prev.includes(alt)) ? k : alt);
  const few = mode === 'court' || mode === 'dix' ? 2 : 3;
  // Le dimanche (c.run), les pompes piquées passent en premier, épaules fraîches : les dips viennent après.
  const press = pick2('dips', 'decline'), pikeOn = due('pike'), pike1 = !!c.run && pikeOn;
  const pair = [pike1 ? 'pike' : press, pick2('dbrow', 'bandrow')].filter(Boolean).map((k) => [k, mode === 'gros' ? 4 : few]);
  if (mode === 'dix') return { items: pair, pair: pair.length === 2 };
  const leg = pick2('pistol', 'lunge'), main = [];
  if (pike1 && press) main.push([press, few]);
  if (leg) main.push([leg, c.run ? 2 : few]);
  if (pikeOn && !pike1) main.push(['pike', few]);
  const items = pair.concat(main), dbl = pair.length === 2, max = BUDGET[mode] || 47;
  const est = (L) => sp * modelMin(L.map(([k, n], i) => ({ name: curStep(k).n, rest: STEPS[k].rest, ss: dbl && i === 0, sets: Array(n) })).map((e, i, A) => (dbl && i === 1 ? Object.assign(e, { rest: Math.max(e.rest, A[0].rest) }) : e)));
  // Trop long à son rythme : une série de moins en partant de la fin, puis un exercice de moins.
  for (let i = items.length - 1; i >= 2 && est(items) > max; i--) if (items[i][1] > 2) items[i][1] -= 1;
  while (items.length > 3 && est(items) > max) items.pop();
  // Compléments : ce qui attend depuis le plus longtemps, tant que ça tient dans le temps.
  const has = (k) => items.some((x) => x[0] === k);
  const score = (k) => lag(k, c.mon) + ACC[k] - (c.done[k] ? 6 : 0) - (ABS.includes(k) && ABS.some((a) => c.done[a]) ? 1.5 : 0);
  let pool = Object.keys(ACC).filter((k) => on(k) && !(k === 'calf' && c.run)).sort((a, b) => score(b) - score(a));
  if (mode === 'gros') pool = [c.run ? null : leg === 'pistol' ? 'lunge' : 'pistol', 'pike', press === 'dips' ? 'decline' : null].filter((k) => k && on(k)).concat(pool);
  for (const k of pool) {
    if (has(k) || (ABS.includes(k) && ABS.some(has))) continue;
    const n = k === 'calf' || BASE_Q[k] || k === 'lunge' || k === 'decline' ? few : 2;
    if (est(items.concat([[k, n]])) <= max) items.push([k, n]);
  }
  return { items, pair: dbl };
}
// Les séances qui restent cette semaine (ou toute la suivante si celle-ci est finie), l'une après l'autre.
export function weekMenu(mode, at) {
  const W = weekState(), sp = pace(), out = [];
  const c = { left: W.left, done: Object.assign({}, W.done), prev: W.prev, mon: W.mon };
  const D = state.settings.days || [], sunOk = sunLift() && (!D.length || D.includes(6)) && !(state.workouts.some((w) => w.start >= W.mon && w.exercises.some((e) => e.name === 'Running')));
  for (let j = 0; j < W.left; j++) {
    // Séance suivie de la course du dimanche : jambes légères.
    c.run = sunOk && ((j === 0 && !W.next && new Date().getDay() === 0) || j === W.left - 1);
    c.j = j;
    const s = compose(c, j === at ? mode || '' : '', sp);
    out.push({ type: 'fb' + (W.k + j), k: W.k + j, n: W.n, next: W.next, run: c.run, items: s.items, pair: s.pair });
    for (const [k, n] of s.items) c.done[k] = (c.done[k] || 0) + n;
    c.prev = s.items.map((x) => x[0]);
  }
  return out;
}
const fbAt = (type) => Math.max(0, Math.min(weekState().left - 1, (+String(type || '').slice(2) || 1) - weekState().k));
function fbPlan(type, mode) {
  if (caliOn()) return caliPlan(mode, isFB(type) ? fbAt(type) : 0);
  const at = isFB(type) ? fbAt(type) : 0, S = weekMenu(mode, at)[at];
  let list = S.items.map(([k, n], i) => {
    const e = stepEntry(k, mode === 'leger' ? Math.max(1, n - 1) : n);
    if (S.pair && i < 2) e.pair = true;
    if (mode === 'dix') e.rest = 60;
    return e;
  });
  if (S.pair) list[1].rest = Math.max(list[0].rest, list[1].rest);
  list = applyPains(list).map((e) => {
    // Remplacé à cause d'une douleur : ce n'est plus l'exercice à étapes.
    if (e.swap) e = Object.assign({}, e, { step: null, ready: false, stall: false, how: '' });
    if (mode !== 'mini') return e;
    if (!(e.name in MINI)) return Object.assign(e, { sets: e.sets.map((x) => Object.assign({}, x, { w: 0 })) });
    const to = MINI[e.name];
    if (!to || !EXOS[to]) return null;
    const time = measureOf(to) === 'time';
    return Object.assign({}, e, { name: to, step: null, ready: false, stall: false, alt: e.name, sets: e.sets.map(() => (time ? { t: 30 } : { r: 12, w: 0 })) });
  }).filter((e, i, L) => e && L.findIndex((x) => x && x.name === e.name) === i);
  if (list.length > 1 && list[0].pair && list[1].pair) list[0].ss = true;
  return list;
}

// v99 : la séance de calisthénie, avec les mêmes formats (courte, allégée, sans matériel) et les mêmes douleurs que le Full Body.
function caliPlan(mode, j) {
  return applyPains(caliList(mode, j)).map((e) => {
    if (e.swap) e = Object.assign({}, e, { cali: false, how: '', coach: '' });
    if (mode !== 'mini' || !(e.name in MINI)) return e;
    const to = MINI[e.name];
    if (!to || !EXOS[to]) return null;
    const time = measureOf(to) === 'time';
    return Object.assign({}, e, { name: to, cali: false, how: '', coach: '', alt: e.name, sets: e.sets.map(() => (time ? { t: 30 } : { r: 12, w: 0 })) });
  }).filter((e, i, L) => e && L.findIndex((x) => x && x.name === e.name) === i);
}

// Il a pris de lui-même le lest de l'étape suivante sur toutes ses séries : l'étape est notée.
export function syncSteps(w) {
  const up = [];
  if (w.quick || isBeginner()) return up;
  for (const e of w.exercises) {
    const k = keyOf(e.name), S = e.sets.filter((s) => s.done !== false && !s.drop);
    if (!k || S.length < 2 || !same(curStep(k).n, e.name)) continue;
    const m = Math.min(...S.map((s) => s.w || 0));
    for (let nx = nextStep(k); nx && same(nx.n, e.name) && (nx.w || 0) > (curStep(k).w || 0) && m >= nx.w - 0.01; nx = nextStep(k)) {
      const s = stepMap(); s.steps[k] = stepIdx(k) + 1; s.stepAt[k] = w.start - 1;
      if (!up.includes(k)) up.push(k);
    }
  }
  return up;
}

const stepMap = () => { const s = state.settings; s.steps = s.steps || {}; s.stepAt = s.stepAt || {}; return s; };
export function stepIdx(k) { const S = STEPS[k]; const v = (state.settings.steps || {})[k]; return Math.max(0, Math.min(S.steps.length - 1, v === undefined ? (STEP0[k] || 0) : v)); }
export const curStep = (k) => STEPS[k].steps[stepIdx(k)];
export const nextStep = (k) => STEPS[k].steps[stepIdx(k) + 1] || null;
// Les dernières séances où l'exercice de l'étape a été fait (au moins à son lest), depuis le dernier changement d'étape.
function stepHist(k) {
  const st = curStep(k), since = (state.settings.stepAt || {})[k] || 0, out = [];
  for (const w of [...state.workouts].sort((a, b) => b.start - a.start)) {
    if (Date.now() - w.start > 60 * DAY) break; // au-delà de 2 mois, ça ne dit plus où tu en es
    if (w.start < since || w.quick) continue;
    const e = w.exercises.find((x) => same(x.name, st.n));
    if (!e) continue;
    const S = e.sets.filter((s) => s.done !== false && (s.w || 0) >= (st.w || 0) - 0.01 && !s.drop);
    if (S.length) out.push(S.map((s) => s.r || s.t || 0));
    if (out.length >= 4) break;
  }
  return out;
}
// Prête : à la dernière séance, toutes les séries notées ont atteint le haut de la fourchette.
export function stepReady(k) {
  if (!nextStep(k) || STEPS[k].max) return false;
  const h = stepHist(k)[0], st = curStep(k);
  return !!h && h.length >= 1 && h.every((x) => x >= st.hi);
}
// Bloqué : 3 séances de suite sans dépasser la première des trois, sous le haut de la fourchette.
export function stepStall(k) {
  const h = stepHist(k), st = curStep(k);
  if (h.length < 3 || STEPS[k].max) return false;
  const top = (x) => Math.max(...x);
  return top(h[0]) <= top(h[2]) && top(h[0]) < st.hi;
}
export function stepUp(k) {
  const s = stepMap();
  if (!nextStep(k)) return null;
  s.steps[k] = stepIdx(k) + 1; s.stepAt[k] = Date.now(); save();
  return curStep(k);
}
export function stepDown(k) {
  const s = stepMap();
  if (stepIdx(k) <= 0) return null;
  s.steps[k] = stepIdx(k) - 1; s.stepAt[k] = Date.now(); save();
  return curStep(k);
}
export const stepText = (st, k) => exoName(st.n) + (st.w ? ' avec ' + st.w + ' kg' : '') + (st.how && k && STEPS[k].steps.some((x, i) => i !== STEPS[k].steps.indexOf(st) && x.n === st.n && (x.w || 0) === (st.w || 0)) ? ' · ' + st.how.replace(/\.$/, '').toLowerCase() : '');
// Ce qui change à cette étape, en une phrase courte (pour les messages).
export const stepDesc = (k, st) => { const prev = STEPS[k].steps[STEPS[k].steps.indexOf(st) - 1]; return (prev && prev.n === st.n && (prev.w || 0) === (st.w || 0) && st.how ? st.how.replace(/\.$/, '') : exoName(st.n) + (st.w ? ' avec ' + st.w + ' kg' : '')) + ', ' + rangeText(st); };
export const rangeText = (st) => (st.hi >= 99 ? 'au max' : st.lo === st.hi ? String(st.lo) : st.lo + ' à ' + st.hi) + (measureOf(st.n) === 'time' ? ' s' : '');

// Un exercice du programme à l'étape où tu en es, avec n séries.
export function stepEntry(k, n) {
  const S = STEPS[k], st = curStep(k);
  const time = measureOf(st.n) === 'time';
  const one = time ? { t: st.lo, w: st.w || 0 } : { r: st.lo, w: st.w || 0 };
  return { name: st.n, step: k, lo: st.lo, hi: st.hi, max: !!S.max, how: st.how || '', rest: S.rest || 0, bloc: S.bloc, ready: stepReady(k), stall: stepStall(k), next: null, cap: null, fresh: false, main: false, sets: Array.from({ length: n }, () => Object.assign({}, one)) };
}
// v87 : un exercice retiré « pour de bon » (menu ⋯ en séance) ne revient plus.
export function offStep(k) { return !!((state.settings.offSteps || {})[k]); }

const TEST_DEB = [
  Object.assign({ label: 'Max de pompes' }, POMPES_DEB, { r: 10 }),
  Object.assign({ label: 'Max de squats' }, SQUAT_DEB, { r: 20 }),
  { ladder: ['Plank'], label: 'Gainage le plus long', t: 30 },
];

// Re-test (semaine 4) : une seule série au maximum par exercice, avec un long repos.
const TEST = [
  { ladder: ['Push Up'], label: 'Max de pompes', r: 20 },
  { ladder: ['Triceps Dip'], label: 'Max de dips sans lest', r: 12 },
  Object.assign({ label: 'Max de pistols' }, PISTOL, { r: 4 }),
  Object.assign({ label: 'Max de pompes explosives' }, EXPLO, { r: 5 }),
  { ladder: ['Hollow Rock'], label: 'Hollow rock le plus long', t: 30 },
];

// Grand objectif (cap.js) : où ajouter son exercice quand il n'est pas déjà dans la séance.
const CAP_INJ = {
  explo: { types: ['legs', 'full'], slot: Object.assign({ sets: 3, r: 5 }, EXPLO) },
  force: { types: ['push'], slot: { ladder: ['Triceps Dip'], sets: 3, r: 6, w: 15 } },
  endu: { types: ['legs', 'dips'], slot: { ladder: ['Push Up'], sets: 2, r: 25 } },
  maitrise: { types: ['legs', 'dips', 'full'], slot: Object.assign({}, HAND, { sets: 3 }) },
};
const bigCap = () => (state.goals || []).find((g) => g.big && !g.big.off && !g.done && Date.now() < g.big.end + 14 * DAY) || null;

// ---------- Où tu en es ----------
const day0 = (ms) => { const d = new Date(ms); d.setHours(0, 0, 0, 0); return d.getTime(); };

export function prog() {
  if (!state.prog) { state.prog = { cycle: 1, start: day0(Date.now()) }; save(); }
  return state.prog;
}
// 0, 1, 2 = semaines d'entraînement ; 3 (ou plus) = re-test à faire.
export function weekIdx() { return Math.max(0, Math.floor(Math.round((day0(Date.now()) - prog().start) / DAY) / 7)); } // round : un jour d'heure d'été fait 23 h
// Programme complet (A/B) : plus de re-test imposé, il reste possible dans « Changer de séance ».
export function testDue() { return !isAB() && weekIdx() >= 3; }

const same = (a, b) => a === b || ALIAS[a] === b || ALIAS[b] === a || (ALIAS[a] && ALIAS[a] === ALIAS[b]);
function best(name) {
  let m = 0;
  for (const w of state.workouts) for (const e of w.exercises) if (same(e.name, name)) for (const s of e.sets) m = Math.max(m, s.r || s.t || 0);
  return m;
}
function done(name) { return state.workouts.some((w) => w.exercises.some((e) => same(e.name, name))); }

// Le bon échelon : on monte tant que le cap de l'échelon est atteint, ou si tu as déjà fait plus dur.
function pickLevel(slot) {
  const L = slot.ladder;
  let i = 0;
  for (let k = L.length - 1; k > 0; k--) if (done(L[k])) { i = k; break; }
  while (i < L.length - 1 && slot.up && best(L[i]) >= slot.up[i]) i++;
  return { name: L[i], fresh: i > 0 && !done(L[i]), next: L[i + 1] || null, cap: slot.up ? slot.up[i] : null };
}

// La prochaine séance de la rotation : celle qui suit la dernière faite dans le programme.
// Une fois par semaine (après 2 séances du programme), la séance « point faible » passe avant.
const lastRot = () => [...state.workouts].sort((a, b) => b.start - a.start).find((w) => w.prog && order().includes(w.prog.type));
function weekProg() { const m = monday0(Date.now()); return state.workouts.filter((w) => w.start >= m && w.prog); }
function faibleOk() { const W = weekProg(); return !isBeginner() && !isAB() && (state.settings.weekGoal || 4) >= 3 && !W.some((w) => w.prog.type === 'faible') && W.filter((w) => order().includes(w.prog.type)).length >= 2; }
export function nextType() {
  if (isAB()) return 'fb' + weekState().k;
  if (faibleOk()) return 'faible';
  const last = lastRot();
  const O = order();
  return last && O.includes(last.prog.type) ? O[(O.indexOf(last.prog.type) + 1) % O.length] : O[0];
}
// Les n prochaines séances (pour le plan de la semaine).
export function rotation(n) {
  if (isAB()) { const M = weekMenu().map((x) => x.type); return Array.from({ length: n }, (_, i) => M[Math.min(i, M.length - 1)]); }
  const O = order(), out = [];
  const last = lastRot();
  let i = last ? O.indexOf(last.prog.type) : -1;
  const W = weekProg();
  let nProg = W.filter((w) => order().includes(w.prog.type)).length;
  let weak = isBeginner() || isAB() || (state.settings.weekGoal || 4) < 3 || W.some((w) => w.prog.type === 'faible');
  if (testDue()) { out.push('test'); weak = true; }
  while (out.length < n) {
    if (!weak && nProg >= 2) { out.push('faible'); weak = true; continue; }
    i = (i + 1) % O.length; out.push(O[i]); nProg++;
  }
  return out.slice(0, n);
}

// Sans matériel (pas chez toi) : chaque exercice qui demande des barres, un banc ou des haltères est remplacé (null = retiré).
const MINI = { 'Triceps Dip': 'Diamond Push Up', 'Explosive Dip': 'Clap Push Up', 'Tuck L-Sit': 'Hollow Rock', 'L-Sit Hold': 'Hollow Rock', 'Hanging Leg Raise': 'Lying Leg Raise', 'Seated Overhead Press (Dumbbell)': 'Pike Pushup', 'Bent Over Row (Dumbbell)': 'Superman', 'Bent Over Row (Band)': 'Superman', 'Hammer Curl (Dumbbell)': null, 'Lateral Raise (Dumbbell)': null, 'Bicep Curl (Band)': null, 'Standing Calf Raise (Dumbbell)': 'Single Leg Standing Calf Raise' };
const FIGS = { 'Handstand Hold': HAND, 'Tuck L-Sit': LSIT, 'Crow Pose': CROW };
export const FIG_CHOICES = [['', 'Varier'], ['Handstand Hold', 'Équilibre'], ['Tuck L-Sit', 'L-sit'], ['Crow Pose', 'Corbeau']];
const lastReal = () => [...state.workouts].filter((w) => !w.quick && !w.boss).sort((a, b) => b.start - a.start)[0];
export function comeback() { const w = lastReal(); return !!w && Date.now() - w.start > 10 * DAY; }
export function vacation() { return (state.settings.vac || 0) > Date.now(); }

// Les exercices d'une séance. mode : '' (normale), 'court', 'gros' ou 'leger' (une série de moins partout).
// Pendant une semaine légère, la séance normale devient légère. Les douleurs signalées retirent ou remplacent des exercices.
export function plan(type, mode) {
  if (type === 'test') {
    return applyPains((isBeginner() ? TEST_DEB : TEST).map((s) => { const p = pickLevel(s); return { name: p.name, label: s.label, fresh: p.fresh, sets: [s.t ? { t: s.t } : { r: s.r }] }; }), true);
  }
  if (!mode && (lightWeek() || comeback())) mode = 'leger';
  if (!mode && vacation()) mode = 'court';
  if (mode === 'normal') mode = '';
  if (isAB()) return fbPlan(type, mode);
  const T = TYPES[type] || TYPES[order()[0]], wk = Math.min(2, weekIdx());
  let slots = T.slots.slice();
  // Figure choisie : elle remplace la figure prévue au début de la séance.
  const fc = state.settings.fig && FIGS[state.settings.fig];
  if (fc && slots[0] && slots[0].bloc === 'Habileté') slots[0] = fc;
  if (mode === 'gros') slots = slots.concat(T.bonus);
  // Grand objectif : son exercice revient dans plus de séances, au début (quand tu es frais).
  const big = bigCap();
  if (big && !isBeginner() && CAP_INJ[big.big.q] && CAP_INJ[big.big.q].types.includes(type) && !slots.some((s) => s.ladder.includes(big.name))) {
    const at = slots[0] && slots[0].bloc === 'Habileté' ? 1 : 0;
    slots.splice(at, 0, Object.assign({}, CAP_INJ[big.big.q].slot, big.w ? { w: big.w } : {}, { bloc: 'Objectif' }));
  }
  return applyPains(slots.map((s, i) => {
    let n = s.sets + (s.main && wk >= 1 ? 1 : 0) + (mode === 'gros' && i < 2 ? 1 : 0);
    if (mode === 'court') n = i < 4 ? 2 : 1;
    if (mode === 'dix') n = 2;
    if (mode === 'leger') n = Math.max(s.main ? 2 : 1, n - 1);
    const p = pickLevel(s);
    const one = s.t ? { t: s.t } : { r: s.r, w: s.w || 0 };
    return { name: p.name, fresh: p.fresh, main: !!s.main, bloc: big && p.name === big.name ? 'Objectif' : s.bloc || '', next: p.next, cap: p.cap, sets: Array.from({ length: n }, () => Object.assign({}, one)) };
  }).map((e) => {
    if (mode !== 'mini') return e;
    if (!(e.name in MINI)) return Object.assign(e, { sets: e.sets.map((x) => Object.assign({}, x, { w: 0 })) });
    const to = MINI[e.name];
    if (!to || !EXOS[to]) return null;
    const time = measureOf(to) === 'time';
    return Object.assign({}, e, { name: to, next: null, cap: null, alt: e.name, sets: e.sets.map(() => (time ? { t: 30 } : { r: 12, w: 0 })) });
  }).filter(Boolean).slice(0, mode === 'court' ? 5 : mode === 'dix' ? 3 : 99));
}

// La séance du jour (pour la forme de l'accueil).
export function todayList() { return plan(testDue() ? 'test' : nextType(), ''); }

const nSets = (list) => list.reduce((n, e) => n + e.sets.length, 0);
// Environ 2 minutes par série (effort + repos), plus l'installation.
export function minutes(list, test) {
  if (!test && isAB()) return Math.max(10, Math.round((pace() * modelMin(list, list[0] && list[0].cali ? 0 : list.length <= 2 ? 2 : 5)) / 5) * 5);
  return Math.round(((test ? 4 : 2.1) * nSets(list) + 6) / 5) * 5;
}
export function title(type) { return type === 'test' ? 'Re-test' : (TYPES[type] || TYPES[order()[0]]).label; }

// Ce qu'il faut pour démarrer la séance (lancée par startPlan dans seance.js).
export function progPlan(type, mode) {
  const list = plan(type, mode);
  const p = prog();
  const extra = mode === 'court' ? ' · courte' : mode === 'dix' ? ' · 10 minutes' : mode === 'mini' ? ' · sans matériel' : mode === 'gros' ? ' · grosse séance' : mode === 'leger' || (!mode && lightWeek() && type !== 'test') ? ' · allégée' : '';
  return {
    title: title(type), label: title(type) + extra, exercises: list,
    prog: Object.assign({ type, cycle: p.cycle, week: isAB() ? 1 : Math.min(3, weekIdx()) + 1 }, caliOn() && type !== 'test' ? { cali: caliK(isFB(type) ? fbAt(type) : 0) } : {}),
    test: type === 'test', express: mode === 'court' || mode === 'dix',
  };
}

// Appelé à la fin d'une séance du programme.
export function progDone(w) {
  const up = syncSteps(w);
  if (up.length) { save(); return up.map((k) => STEPS[k].label + ' : étape ' + (stepIdx(k) + 1) + ' notée, ' + stepDesc(k, curStep(k))).join('. '); }
  if (!w.prog || w.prog.type !== 'test') return '';
  const p = prog();
  p.cycle += 1;
  p.start = day0(Date.now()) + DAY;
  save();
  return 'Re-test fait : le cycle ' + p.cycle + ' commence demain.';
}

// ---------- Affichage ----------
const readyKeys = (list) => [...new Set(list.filter((e) => e.step && e.ready).map((e) => e.step))];
function weekLabel(type) {
  if (isAB()) { const S = weekMenu()[fbAt(type)]; return 'Séance ' + S.k + ' sur ' + S.n + (S.next ? ' · semaine prochaine' : ' de ta semaine'); }
  const wk = weekIdx();
  return 'Cycle ' + prog().cycle + ' · ' + (wk >= 3 ? 'semaine de re-test' : 'semaine ' + (wk + 1) + ' sur 4');
}
function weekNote(type) {
  if (type === 'test') return 'Une seule série par exercice, au maximum, avec 3 minutes de repos. Tes lettres se mettent à jour.';
  if (caliOn()) return 'Trois séances qui tournent : équilibre, planche, force et jambes. Pour changer un exercice : Menu, « Mes routines », « ' + title(type) + ' ».';
  if (isAB()) return 'Tes séances se complètent : c’est la semaine entière qui fait travailler tout le corps. Chaque exercice a une fourchette : monte d’une répétition à la fois. Quand toutes tes séries touchent le haut, l’app te propose l’étape suivante.';
  if (type === 'faible') { const q = weakQuality(); return 'Une fois par semaine : ta qualité la plus basse, ' + q.name.toLowerCase() + ' (' + q.letter + '). C’est elle qui fait monter ton rang le plus vite.'; }
  const wk = weekIdx();
  if (wk === 0) return 'Semaine 1 : le rythme de base. Bats ton chiffre de la dernière fois.';
  if (wk === 1) return 'Semaine 2 : une série de plus sur les exercices principaux.';
  return 'Semaine 3 : la plus dure. Dernière série des exercices principaux au maximum.';
}
function weeksBar() {
  if (isAB()) return '';
  const wk = Math.min(3, weekIdx());
  return '<div class="seg" aria-label="Semaine ' + (wk + 1) + ' sur 4">' + [0, 1, 2, 3].map((i) => '<i class="' + (i <= wk ? 'on' : '') + '"></i>').join('') + '</div>';
}

// La carte du programme (accueil et onglet Séance). main = grande carte dorée.
// Récupération des muscles que la séance va travailler (moyenne pondérée par les séries).
export function readiness(list) {
  const z = bodyStats();
  let sum = 0, wsum = 0;
  const tired = {};
  for (const e of list) {
    const m = musclesOf(e.name);
    for (const k of Object.keys(m)) {
      const wt = m[k] * e.sets.length;
      sum += z[k].rec * wt; wsum += wt;
      if (z[k].rec < 70 && m[k] >= 1) tired[k] = true;
    }
  }
  return { pct: wsum ? Math.round(sum / wsum) : 100, tired: Object.keys(tired).map((k) => ZONES[k].name.toLowerCase()) };
}

// noForme : la forme est déjà affichée au-dessus (accueil).
// Pourquoi cette séance : 2 à 4 raisons concrètes, tirées de tes données (cycle, rotation, forme, point faible, objectif).
export function whyList(type, list, f, auto) {
  const out = [];
  const wk = weekIdx();
  if (caliOn() && type !== 'test') {
    const K = caliK(isFB(type) ? fbAt(type) : 0);
    if (K === 'A') out.push('L’équilibre passe en premier : il faut être frais pour une figure.', 'Les pompes piquées préparent tes pompes en équilibre, et le rowing inversé équilibre toutes ces poussées.');
    else if (K === 'B') out.push('La planche passe en premier : il faut être frais pour une figure.', 'Les dips lestés construisent la force : peu de répétitions, mais lourdes. À 8 partout, l’app ajoute 2,5 kg.');
    else out.push('Les pompes en équilibre passent en premier : une par série, bien propre, puis de plus en plus de séries à deux. But : 5 d’affilée.', 'Ensuite de la force : à chaque fois que tu atteins le haut de la fourchette, l’app ajoute du poids.');
    if (f) out.push(auto ? (lightWeek() ? 'Semaine légère : une série de moins partout.' : 'Forme ' + f.score + ' % : une série de moins partout, pour progresser sans te cramer.') : 'Forme ' + f.score + ' %' + (f.est ? ' (estimée)' : '') + ' : séance normale.');
    if (list.some((e) => e.swap)) out.push('Des exercices sont remplacés à cause de la douleur que tu as signalée.');
    out.push('Chaque série vise un petit cran de plus que la dernière fois : une à cinq secondes, ou une répétition.');
    return out;
  }
  if (isAB() && type !== 'test') {
    const S = weekMenu()[fbAt(type)], W = weekState(), nm = (k) => STEPS[k].label.toLowerCase(), ks = S.items.map((x) => x[0]);
    const base = ks.filter((k) => BASE_Q[k]), plus = ks.filter((k) => !BASE_Q[k]);
    if (base.length) out.push('Ta base, celle qui revient chaque semaine et où tu progresses : ' + base.map(nm).join(', ') + '.');
    if (plus.length) out.push('Choisis pour compléter ta semaine : ' + plus.map((k) => { const l = lag(k, W.mon); return nm(k) + (W.done[k] ? '' : l >= 5 ? ' (pas fait depuis longtemps)' : l > 1 ? ' (pas fait depuis ' + l + ' semaines)' : ''); }).join(', ') + '.');
    if (list[0] && list[0].ss) out.push('Les deux premiers s’enchaînent : une série de chaque, puis le repos. L’un pousse, l’autre tire, donc tu gagnes du temps sans perdre de force.');
    if (ks[0] === 'pike') out.push('Les pompes piquées passent en premier : tes épaules sont fraîches, c’est là que tu peux progresser dessus. Les dips viennent après.');
    if (S.run) out.push('Jambes légères : ta course vient après.');
    if (!S.next && W.n - W.ws.length > W.left) out.push('Il reste moins de jours que de séances : le plus important passe en premier, sans allonger la séance.');
    const R = readyKeys(list);
    if (R.length) out.push('Prêt à monter : ' + R.map((k) => STEPS[k].label.toLowerCase()).join(', ') + '. Tu as touché le haut de la fourchette sur toutes tes séries : à toi de dire oui ou non (bouton sur l’exercice).');
    const St = [...new Set(list.filter((e) => e.stall).map((e) => e.step))];
    if (St.length) out.push('Bloqué depuis 3 séances : ' + St.map((k) => STEPS[k].label.toLowerCase()).join(', ') + '. Ralentis la descente (3 secondes) ou ajoute une série (4 au maximum) avant de changer quoi que ce soit.');
    if (f) out.push(auto ? (lightWeek() ? 'Semaine légère : une série de moins partout.' : 'Forme ' + f.score + ' % : une série de moins partout, pour progresser sans te cramer.') : f.mode === 'record' ? 'Forme ' + f.score + ' % : bon jour pour battre un record.' : 'Forme ' + f.score + ' %' + (f.est ? ' (estimée)' : '') + ' : séance normale.');
    if (list.some((e) => e.swap)) out.push('Des exercices sont remplacés à cause de la douleur que tu as signalée.');
    out.push('Chaque série vise ta dernière fois + 1 répétition, sans dépasser le haut de la fourchette.');
    return out;
  }
  if (type === 'test') out.push('Semaine 4 du cycle : on mesure tes progrès. Une série au maximum par exercice, tes lettres se mettent à jour.');
  else out.push('Semaine ' + (wk + 1) + ' sur 4 du cycle : ' + (wk === 0 ? 'on pose les bases, séries pas trop dures.' : wk === 1 ? 'une série de plus sur les exercices principaux.' : 'encore une série de plus, la dernière au maximum.'));
  const last = state.workouts.filter((w) => w.prog && w.prog.type !== 'test').sort((a, b) => b.start - a.start)[0];
  if (type === 'faible') { const q = weakQuality(); out.push('Ta qualité la plus basse est ' + q.name.toLowerCase() + ' (' + q.letter + ') : une séance par semaine lui est réservée, c’est elle qui fait monter ton rang le plus vite.'); }
  else if (last && type !== 'test') { const d = Math.max(1, Math.round((Date.now() - last.start) / 864e5)); out.push('Dernière séance : « ' + title(last.prog.type) + ' » il y a ' + plural(d, 'jour', 'jours') + '. Aujourd’hui d’autres muscles travaillent, les premiers récupèrent.'); }
  if (f) out.push(auto ? (lightWeek() ? 'Semaine légère : une série de moins partout pour que ton corps rattrape la fatigue accumulée.' : 'Forme ' + f.score + ' % : une série de moins partout, pour progresser sans te cramer.') : f.mode === 'record' ? 'Forme ' + f.score + ' % : c’est un bon jour pour battre un record.' : 'Forme ' + f.score + ' %' + (f.est ? ' (estimée, fais ton bilan du matin pour un vrai score)' : '') + ' : séance normale.');
  const obj = list.find((e) => e.bloc === 'Objectif');
  if (obj) out.push(exoName(obj.name) + ' ajouté au début : c’est l’exercice de ton grand objectif.');
  const fresh = list.find((e) => e.fresh);
  if (fresh) out.push('Nouveau : ' + exoName(fresh.name) + ', parce que tu as atteint le cap de l’exercice d’avant.');
  if (list.some((e) => e.swap)) out.push('Des exercices sont remplacés à cause de la douleur que tu as signalée.');
  out.push('Chaque série vise ta dernière fois + 1 répétition (ou + 5 secondes).');
  return out;
}
// La séance suivante, en court (pour l'accueil une fois la séance du jour faite).
export function nextInfo() {
  const type = testDue() ? 'test' : nextType();
  const list = plan(type, '');
  return { type, title: title(type), n: list.length, min: minutes(list, type === 'test') };
}
// Sa version : la séance du jour dans le décor de l'accueil.
export function progHero(doneToday) {
  const type = testDue() ? 'test' : nextType(), auto = type !== 'test' && forme(plan(type, '')).mode === 'leger' ? 'leger' : '', list = plan(type, auto);
  const star = list.find((e) => /Handstand/.test(e.name)) || list[0], b = (m, t, c) => '<button type="button" class="pill ' + c + ' big" data-act="prog-start" data-type="' + type + '" data-mode="' + m + '">' + t + '</button>';
  return '<section class="hero"><div class="tap" role="button" tabindex="0" data-act="prog">' + scene(doneToday ? 0.25 : 1, star ? '<span class="fg-fig">' + figure(star.name) + '</span>' : '')
    + '<div class="hero-tx"><h2>' + esc(title(type)) + '</h2><span>' + (doneToday ? 'Séance faite aujourd’hui. La prochaine : ' : '') + plural(list.length, 'exercice', 'exercices') + ', environ ' + minutes(list, type === 'test') + ' min' + (auto ? ', allégée' : '') + '</span></div></div>'
    + '<div class="hero-b">' + (type === 'test' ? '' : auto ? b('normal', 'Normale', 'glass') : b('court', 'Courte', 'glass')) + b(auto, doneToday ? 'La refaire' : 'Commencer', doneToday ? 'glass grow' : 'gold-btn grow') + '</div></section>';
}
export function progCard(main, doneToday, noForme) {
  const type = testDue() ? 'test' : nextType();
  const f = forme(plan(type, ''));
  const auto = type !== 'test' && f.mode === 'leger' ? 'leger' : '';
  const list = plan(type, auto);
  const fresh = list.find((e) => e.fresh);
  const swaps = list.filter((e) => e.swap).length;
  const names = list.slice(0, 4).map((e) => exoName(e.name)).join(' · ') + (list.length > 4 ? ' · +' + (list.length - 4) : '');
  const rec = f.mode === 'record' && !doneToday ? predictions().find((p) => list.some((e) => e.name === p.name)) : null;
  let tag = '';
  if (!doneToday && main) {
    if (auto) tag = '<button type="button" class="ready mid" data-act="forme"><i></i>' + (lightWeek() ? 'Semaine légère' : 'Forme ' + f.score + ' % · séance allégée') + '</button>';
    else if (rec) tag = '<button type="button" class="ready ok" data-act="forme"><i></i>Jour de record · ' + esc(exoName(rec.name)) + ' ' + esc(rec.text) + '</button>';
    else if (!noForme) tag = '<button type="button" class="ready ' + f.tone + '" data-act="forme"><i></i>Forme ' + f.score + ' % · ' + f.word.toLowerCase() + '</button>';
  }
  return '<section class="' + (main ? 'cta' : 'glass card') + ' hud tap" role="button" tabindex="0" data-act="prog" style="display:flex;flex-direction:column;gap:14px">'
    + (main && list.length ? '<div class="ctafig">' + figure(list[0].name) + '</div>' : '') + '<div class="col ctahead" style="gap:4px">'
    + '<span class="label violet">' + (doneToday ? 'Séance faite aujourd’hui · prochaine' : weekLabel(type)) + '</span>'
    + '<span class="h1">' + esc(title(type)) + '</span>'
    + '<span class="small" style="color:var(--soft)">' + plural(list.length, 'exercice', 'exercices') + ' · environ ' + minutes(list, type === 'test') + ' min</span>'
    + (main ? '' : '<span class="small mut">' + esc(names) + '</span>')
    + (fresh ? '<span class="small gold-text">Nouveau : ' + esc(exoName(fresh.name)) + '</span>' : '')
    + (readyKeys(list).length && !doneToday ? '<span class="small gold-text">' + plural(readyKeys(list).length, 'exercice prêt', 'exercices prêts') + ' à monter d’une étape</span>' : '')
    + (swaps ? '<span class="small" style="color:#FFB4BE">Adaptée à ta douleur</span>' : '')
    + tag + '</div>'
    + (main && list.length ? '<div class="ctaex">' + (() => { let k = 0, len = 0; while (k < list.length && (k === 0 || len + exoName(list[k].name).length <= 24)) len += exoName(list[k++].name).length; return list.slice(0, k).map((e) => '<span>' + esc(exoName(e.name)) + '</span>').join('') + (list.length > k ? '<span class="more">+ ' + (list.length - k) + '</span>' : ''); })() + '</div>' : '')
    + (main ? '<button type="button" class="whymore" data-act="prog">Détails ' + ICON.chev + '</button>' : '')
    + weeksBar()
    + '<div class="row">' + (type === 'test' ? '' : auto ? '<button type="button" class="pill glass" data-act="prog-start" data-type="' + type + '" data-mode="normal">Normale</button>' : '<button type="button" class="pill glass" data-act="prog-start" data-type="' + type + '" data-mode="court">Courte</button>')
    + '<button type="button" class="pill ' + (doneToday ? 'glass' : 'gold-btn') + ' grow" data-act="prog-start" data-type="' + type + '" data-mode="' + auto + '">' + (type === 'test' ? 'Faire le re-test' : doneToday ? 'La faire quand même' : 'Commencer') + '</button></div></section>';
}

const BLOC_C = { Dos: '#6FD3E8', 'Épaules': 'var(--violet-soft)', Jambes: 'var(--vert)', Pectoraux: 'var(--rouge)', Abdos: '#6FD3E8', Bras: 'var(--gold)', Finisher: 'var(--flamme)', Objectif: 'var(--gold)', 'Habileté': 'var(--violet-soft)', Force: 'var(--rouge)', 'Explosivité': 'var(--flamme)', Muscle: 'var(--gold)', Gainage: '#6FD3E8', Endurance: 'var(--vert)' };
// Une ligne d'exercice à étapes : « 3 × 8 à 12 · 15 kg » et la consigne.
export const stepLine = (e) => e.sets.length + ' × ' + (e.hi >= 99 ? 'au max' : e.lo === e.hi ? e.lo : e.lo + ' à ' + e.hi) + (measureOf(e.name) === 'time' ? ' s' : '') + (e.sets[0] && e.sets[0].w ? ' · ' + String(e.sets[0].w).replace('.', ',') + ' kg' : '') + (e.how ? ' · ' + e.how : '');
function planList(list) {
  return '<div class="list">' + list.map((e, i) => {
    let sub;
    if (e.step) sub = '<span class="small mut">' + esc(stepLine(e)) + (e.swap ? ' · remplace ' + esc(exoName(e.swap)) + ' (douleur)' : '') + '</span>' + (e.ready ? '<span class="small gold-text">Prêt pour l’étape suivante</span>' : e.stall ? '<span class="small" style="color:var(--flamme)">Bloqué depuis 3 séances</span>' : '');
    else sub = '<span class="small mut">' + esc(e.label ? exoName(e.name) : setsSummary(e.sets) + (e.main ? ' · principal' : '')) + (e.next && e.cap ? ' · ' + e.cap + (measureOf(e.name) === 'time' ? ' s' : ' rép.') + ' pour passer à ' + esc(exoName(e.next)) : '') + (e.swap ? ' · remplace ' + esc(exoName(e.swap)) + ' (douleur)' : '') + (e.alt ? ' · à la place de ' + esc(exoName(e.alt)) : '') + '</span>';
    return '<button type="button" class="item" data-act="exo" data-name="' + esc(e.name) + '"><span class="num dim" style="width:20px">' + (i + 1) + '</span><div class="col grow" style="gap:2px;min-width:0">'
      + (e.bloc ? '<span class="label" style="color:' + (BLOC_C[e.bloc] || 'var(--mut)') + ';font-size:12px">' + esc(e.bloc) + '</span>' : '')
      + '<span style="font-weight:600">' + esc(e.label || exoName(e.name)) + (e.fresh ? ' <span class="small gold-text">nouveau</span>' : '') + '</span>'
      + sub + (e.ss ? '<span class="small violet">Enchaîné avec le suivant, repos après les deux</span>' : '') + '</div>' + ICON.chev + '</button>';
  }).join('') + '</div>';
}

// Tes étapes : où tu en es sur chaque exercice du programme, et le bouton pour monter (ou redescendre).
function stepsBlock(t) {
  const keys = Object.keys(STEPS).filter((k) => !offStep(k));
  return '<div class="col" style="gap:8px"><span class="label">Tes étapes</span><div class="list">' + keys.map((k) => {
    const S = STEPS[k], st = curStep(k), nx = nextStep(k), i = stepIdx(k), rd = stepReady(k);
    return '<div class="item" style="flex-wrap:wrap;gap:8px"><div class="col grow" style="gap:2px;min-width:0"><span style="font-weight:600">' + esc(S.label) + ' <span class="small mut">· étape ' + (i + 1) + ' sur ' + S.steps.length + '</span></span>'
      + '<span class="small mut">' + esc(exoName(st.n) + (st.w ? ' · ' + st.w + ' kg' : '') + ' · ' + rangeText(st)) + '</span>'
      + (nx ? '<span class="small" style="color:var(--soft)">Ensuite : ' + esc(nx.n === st.n && (nx.w || 0) === (st.w || 0) && nx.how ? nx.how : exoName(nx.n) + (nx.w ? ' avec ' + nx.w + ' kg' : '') + (nx.how ? ' · ' + nx.how.replace(/\.$/, '') : '')) + '</span>' : '<span class="small" style="color:var(--soft)">Dernière étape : continue d’ajouter des répétitions.</span>') + '</div>'
      + '<div class="row" style="gap:6px">' + (i > 0 ? '<button type="button" class="pill sm glass" data-act="step-down" data-k="' + k + '" data-type="' + t + '">Revenir</button>' : '')
      + (nx ? '<button type="button" class="pill sm ' + (rd ? 'gold-btn' : 'glass') + '" data-act="step-up" data-k="' + k + '" data-type="' + t + '">' + (rd ? 'Passer à l’étape suivante' : 'Monter') + '</button>' : '') + '</div></div>';
  }).join('') + '</div><span class="small mut">L’app te propose de monter quand toutes tes séries touchent le haut de la fourchette. Rien ne change sans ton accord.</span>'
    + offBlock() + '</div>';
}
function offBlock() {
  const ks = Object.keys(STEPS).filter((k) => offStep(k));
  if (!ks.length) return '';
  return '<span class="label" style="margin-top:6px">Mis de côté</span><div class="list">' + ks.map((k) => {
    return '<div class="item" style="gap:8px"><div class="col grow" style="gap:2px;min-width:0"><span style="font-weight:600">' + esc(STEPS[k].label) + '</span><span class="small mut">Tu l’as retiré du programme.</span></div>'
      + '<button type="button" class="pill sm glass" data-act="step-on" data-k="' + k + '">Remettre</button></div>';
  }).join('') + '</div>';
}
Object.assign(ACTIONS, {
  'step-on': (el) => { const o = state.settings.offSteps || {}; delete o[el.dataset.k]; state.settings.offSteps = o; save(); toast(STEPS[el.dataset.k].label + ' : de retour dans le programme'); sheetProg(); },
});

// Fenêtre du programme : la séance du jour en détail, le cycle, et le choix d'une autre séance.
export function sheetProg(type) {
  const t = type || (testDue() ? 'test' : nextType());
  const auto = t !== 'test' && forme(plan(t, '')).mode === 'leger' ? 'leger' : '';
  const mode = ui.progMode === undefined || ui.progMode === null ? auto : ui.progMode;
  const list = plan(t, t === 'test' ? '' : mode || 'normal');
  let h = '<div class="col"><span class="label violet">' + weekLabel(t) + '</span><h1 class="h1">' + esc(title(t)) + '</h1>'
    + '<span class="small mut">' + esc(weekNote(t)) + '</span></div>' + weeksBar()
    + (isAB() ? '' : '<div class="cyclelab"><span>Base</span><span>+1 série</span><span>Au max</span><span>Re-test</span></div>');
  h += '<section class="glass card why"><span class="label violet">Pourquoi cette séance est faite pour toi</span>' + whyList(t, list, forme(list), mode === 'leger').map((x) => '<span class="whyl">' + esc(x) + '</span>').join('') + '</section>';
  if (t !== 'test') {
    h += '<div class="modes4">' + [['dix', '10 min'], ['court', 'Courte'], ['leger', 'Allégée'], ['', 'Normale'], ['gros', 'Grosse'], ['mini', 'Sans matériel']].map(([m, l]) => '<button type="button" class="pill sm ' + (m === mode ? 'gold-btn' : 'glass') + '" data-act="prog-mode" data-mode="' + m + '" data-type="' + t + '">' + l + '</button>').join('') + '</div>';
    if (mode === 'leger') h += '<span class="small mut">Allégée : une série de moins sur chaque exercice. ' + (comeback() ? 'Conseillée : plus de 10 jours sans séance, on reprend en douceur.' : auto ? 'Conseillée aujourd’hui d’après ta forme.' : '') + '</span>';
    if (mode === 'dix') h += '<span class="small mut">10 minutes : ' + (isAB() && !caliOn() ? 'les deux exercices principaux enchaînés, 2 séries chacun.' : 'les 3 premiers exercices, 2 séries chacun.') + ' Elle compte pour ta semaine et ta flamme.</span>';
    if (mode === 'mini') h += '<span class="small mut">Sans matériel : ce qui demande des barres, un banc ou des haltères est remplacé par un exercice au sol.</span>';
    if (!isAB()) h += '<div class="col" style="gap:6px"><span class="label">Figure du début de séance</span><div class="modes4">' + FIG_CHOICES.map(([k, l]) => '<button type="button" class="pill sm ' + ((state.settings.fig || '') === k ? 'gold-btn' : 'glass') + '" data-act="fig-pick" data-k="' + k + '" data-type="' + t + '">' + l + '</button>').join('') + '</div></div>';
  }
  h += '<span class="small" style="color:var(--soft)">' + plural(list.length, 'exercice', 'exercices') + ' · ' + plural(nSets(list), 'série', 'séries') + ' · environ ' + minutes(list, t === 'test') + ' min</span>'
    + planList(list);
  if (!state.active) h += '<button type="button" class="pill gold-btn wide big" data-act="prog-start" data-type="' + t + '" data-mode="' + (t === 'test' ? '' : mode || 'normal') + '">Commencer</button>';
  if (isAB() && t !== 'test' && !caliOn()) h += stepsBlock(t);
  h += '<div class="col" style="gap:8px"><span class="label">' + (isAB() ? 'Le reste de ta semaine' : 'Changer de séance') + '</span><div class="list">'
    + order().concat(isBeginner() || isAB() ? [] : ['faible'], 'test').filter((x) => x !== t).map((x) => '<button type="button" class="item" data-act="prog" data-type="' + x + '"><div class="col grow" style="gap:2px"><span style="font-weight:600">' + esc(title(x) + (isFB(x) ? ' · séance ' + x.slice(2) : '')) + '</span><span class="small mut">' + esc(x === 'test' ? 'Tes max, pour mettre à jour tes lettres' : TYPES[x].desc) + '</span></div>' + ICON.chev + '</button>').join('')
    + '</div><span class="small mut">' + (isBeginner() ? 'Le programme débutant tourne : haut du corps, bas du corps, tout le corps.' : caliOn() ? 'Ton programme : la calisthénie, et la course le dimanche. Le re-test reste ici si tu veux mesurer tes max.' : isAB() ? 'Ton programme : un Full Body qui change chaque semaine, et la course le dimanche. La base reste (dips, rowing, pistol, pompes piquées) pour que tu puisses progresser ; le reste est choisi selon ce qui manque. 45 minutes au plus, calculées sur ton vrai rythme. Le défi de 30 jours est un bonus : il ne change pas tes séances. Le re-test reste ici si tu veux mesurer tes max. Tu peux changer de niveau dans les Réglages.' : 'Pensé pour être fort partout, sur 4 séances et une course par semaine. Quatre séances tournent : pompes, jambes, dips, complet. Chacune commence par une figure (quand tu es frais), puis la force, l’explosivité, le muscle et le gainage. Une fois par semaine, la séance « point faible » cible ta qualité la plus basse, et la course du dimanche travaille la vitesse.') + (isAB() ? '' : ' Un cycle dure 4 semaines : 3 semaines où ça monte, puis le re-test. Tu peux changer de niveau dans les Réglages.') + '</span></div>'
    + '<button type="button" class="pill sm glass wide" data-act="close" style="color:var(--mut)">Fermer</button>';
  sheet(h);
}

Object.assign(ACTIONS, {
  prog: (el) => { if (!el.dataset.type) ui.progMode = null; sheetProg(el.dataset.type); },
  'prog-mode': (el) => { ui.progMode = el.dataset.mode; sheetProg(el.dataset.type); },
  'step-up': (el) => { const st = stepUp(el.dataset.k); if (st) toast(STEPS[el.dataset.k].label + ' : ' + stepDesc(el.dataset.k, st)); sheetProg(el.dataset.type); },
  'step-down': (el) => { const st = stepDown(el.dataset.k); if (st) toast(STEPS[el.dataset.k].label + ' : retour à ' + exoName(st.n) + (st.w ? ' avec ' + st.w + ' kg' : '')); sheetProg(el.dataset.type); },
  'fig-pick': (el) => { state.settings.fig = el.dataset.k; save(); sheetProg(el.dataset.type); },
});
