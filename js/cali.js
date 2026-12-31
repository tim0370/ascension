// La séance de calisthénie. v98 : une première séance à part. v99 : elle remplace le Full Body dans le programme complet
// (programme.js, fbPlan), donc l'accueil, la semaine, les rappels et le coach annoncent tous la même.
// C'est une routine normale : modifiée dans « Mes routines », elle change aussi ici ; supprimée, le Full Body revient.
// how = la consigne écrite sous le nom de l'exercice, rest = repos en secondes, coach = la version plus facile.
import { state, frenchName, measureOf, sorted } from './store.js';
import { EXOS } from './data.js';

const x = (n, v) => Array.from({ length: n }, () => Object.assign({ r: 0, w: 0, t: 0 }, v));
const ROW = { name: 'Bent Over Row (Band)', sets: x(3, { r: 12, w: 55 }), rest: 60, how: 'Debout sur l’élastique, buste penché, dos plat. Tire les coudes vers l’arrière et serre les omoplates. C’est ce qui équilibre toutes les poussées.', coach: 'Trop dur ? Écarte moins les pieds sur l’élastique.' };
export const CALI = { id: 'cali1', title: 'Calisthénie', label: 'Calisthénie', fixed: true, exercises: [
  { name: 'Shoulder Taps', sets: x(1, { r: 20 }), rest: 15, how: 'Échauffement. 1 minute de cercles de poignets, puis à quatre pattes, mains à plat, avance doucement les épaules 10 fois. Ensuite 20 touchers : en position de pompe, une main va toucher l’épaule d’en face.' },
  { name: 'Handstand Hold', sets: x(4, { t: 20 }), rest: 60, how: 'Deux mètres dégagés autour de toi. Monte jusqu’à poser les deux pieds contre la pente du toit. Bras tendus, doigts écartés, pousse le sol, corps droit. Redescends avant d’être à bout.', coach: 'Trop dur ? Pieds plus bas contre le mur, le corps en angle droit.' },
  { name: 'Planche Hold (Tuck)', sets: x(3, { t: 3 }), rest: 45, how: 'Accroupi, une main sur chaque petite barre, bras tendus. Penche-toi en avant et décolle les pieds, genoux contre la poitrine, sans les poser sur les bras. Une seconde, c’est déjà bien.', coach: 'Ça ne décolle pas ? Garde la pointe d’un pied au sol.' },
  { name: 'Planche Lean', sets: x(2, { t: 15 }), rest: 45, how: 'Position de pompe, bras tendus. Avance les épaules devant les mains, les pieds restent au sol, et tiens.', coach: 'Trop dur ? Avance moins les épaules.' },
  { name: 'Elevated Pike Push Up', sets: x(3, { r: 6 }), rest: 90, how: 'Pieds sur le step, calé pour qu’il ne glisse pas. Fesses en l’air, corps en V à l’envers. La tête descend vers le sol, un peu devant les mains, puis tu repousses.', coach: 'Trop dur ? Pareil, avec les pieds au sol.' },
  ROW,
] };
// L'équilibre avance tout seul : 30 s avec appui, puis un pied décollé 2 s, puis sans appui (v100).
const HAND = [
  { name: 'Handstand Hold', ok: 30 },
  { name: 'Handstand One Foot', ok: 2, t: 2, how: 'Pose les deux pieds contre le toit, stabilise-toi, puis décolle un seul pied. Change de pied à chaque série. Note seulement les secondes avec le pied décollé.', coach: 'Trop dur ? Effleure le toit avec la pointe du pied.' },
  { name: 'Freestanding Handstand Hold', t: 1, how: 'Pose les pieds contre le toit, puis décolle les deux. Rattrape-toi en appuyant fort les doigts dans le sol. Si ça part, sors sur le côté comme une roue. Note seulement les secondes sans appui.', coach: 'Pieds coincés contre le toit ? Avance un peu les mains vers le côté le plus haut.' },
];
const tenu = (name) => Math.max(0, ...state.workouts.flatMap((w) => w.exercises.filter((e) => e.name === name).flatMap((e) => e.sets.filter((s) => s.done !== false).map((s) => s.t || 0))));
function etape(e) {
  if (e.name !== HAND[0].name) return e;
  let i = HAND.length - 1;
  while (i > 0 && !tenu(HAND[i].name) && tenu(HAND[i - 1].name) < HAND[i - 1].ok) i--;
  const h = HAND[i];
  return i ? Object.assign(e, { name: h.name, how: h.how, coach: h.coach, sets: x(e.sets.length, { t: h.t }) }) : e;
}

const V98 = 'Shoulder Taps|Handstand Hold|Crow Pose|Planche Lean|Planche Hold (Tuck)|Elevated Pike Push Up|Inverted Row|Tuck L-Sit';
const copy = (o) => JSON.parse(JSON.stringify(o));

// Une seule fois, et seulement chez lui : programme complet et historique fourni (pas sur le téléphone de sa sœur).
export function addCali(list) {
  if (state.settings.g98) return false;
  state.settings.g98 = 1;
  if (state.settings.noProg || state.settings.level === 'debutant' || state.workouts.length < 30) return true;
  if (!list.some((r) => r.id === CALI.id)) list.unshift(copy(CALI));
  return true;
}
// v99, une seule fois : la séance plus courte, sans le rowing inversé (sa station est trop haute). S'il l'a modifiée lui-même,
// on ne change que ce rowing. Et les exercices de l'historique dont le nom est maintenant connu sont rattachés.
export function maj99(list) {
  if (state.settings.g99) return false;
  state.settings.g99 = 1;
  const r = list.find((k) => k.id === CALI.id);
  if (r && r.exercises.map((e) => e.name).join('|') === V98) r.exercises = copy(CALI.exercises);
  else if (r) {
    const has = r.exercises.some((e) => e.name === ROW.name);
    r.exercises = r.exercises.map((e) => (e.name !== 'Inverted Row' ? e : has ? null : copy(ROW))).filter(Boolean);
  }
  for (const w of state.workouts) for (const e of w.exercises) if (!EXOS[e.name]) { const n = frenchName(e.name); if (n && EXOS[n]) e.name = n; }
  return true;
}

// v100, une seule fois : les nouvelles consignes (sa chambre, son step, ses petites barres). Ses séries et son ordre ne bougent pas.
export function maj100(list) {
  if (state.settings.g100) return false;
  state.settings.g100 = 1;
  const r = list.find((k) => k.id === CALI.id);
  if (r) for (const e of r.exercises) { const n = CALI.exercises.find((k) => k.name === e.name); if (n) { e.how = n.how; e.coach = n.coach; } }
  return true;
}

// Sa séance de calisthénie, si elle remplace le Full Body (null sinon, et toujours null sans programme).
export function caliOn() {
  if (state.settings.noProg || state.settings.level === 'debutant') return null;
  const r = (state.routines || []).find((k) => k.id === CALI.id);
  return r && r.exercises.length ? r : null;
}
// La liste du jour dans le format du programme. Les formats courts gardent le début de la séance : c'est là que sont les figures.
export function caliList(mode) {
  let L = copy(caliOn().exercises).map(etape);
  if (mode === 'dix') L = L.slice(0, 3);
  for (const e of L) {
    e.cali = true;
    const n = e.sets.length, k = mode === 'court' || mode === 'dix' ? Math.min(2, n) : mode === 'leger' ? Math.max(1, n - 1) : mode === 'gros' && n > 1 ? n + 1 : n;
    e.sets = Array.from({ length: k }, (_, i) => Object.assign({}, e.sets[Math.min(i, n - 1)]));
  }
  return L;
}
// Prépare l'exercice (ex, fait par buildExo) : la première fois les séries écrites, ensuite celles de sa dernière séance de calisthénie
// et un petit cran au-dessus (+1 s sous 10 s, +2 s sous 20 s, +5 s après ; +1 répétition). « Très dur » la dernière fois : pareil ; « Facile » : deux crans.
export function caliPrep(ex, e) {
  if (e.how) ex.how = e.how;
  if (e.rest) ex.rest = e.rest;
  const w = sorted().find((k) => k.title === CALI.title && k.exercises.some((y) => y.name === ex.name));
  const S = w ? w.exercises.find((y) => y.name === ex.name).sets.filter((s) => s.r || s.t) : [];
  const time = measureOf(ex.name) === 'time', hard = ex.lastFeel === 'd', k = hard ? 0 : ex.lastFeel === 'f' ? 2 : 1;
  ex.coach = hard && S.length ? 'Tu avais trouvé ça très dur : refais pareil, mais plus propre.' : e.coach || '';
  if (!S.length) { ex.sets = e.sets.map((s) => Object.assign({ r: 0, w: 0, t: 0 }, s, { done: false })); ex.goals = null; return ex; }
  const at = (i) => S[Math.min(i, S.length - 1)];
  ex.sets = e.sets.map((s, i) => ({ r: time ? 0 : at(i).r || s.r || 0, w: at(i).w || s.w || 0, t: time ? at(i).t || s.t || 0 : 0, done: false }));
  ex.goals = ex.sets.map((s) => (time ? { t: s.t + k * (s.t < 10 ? 1 : s.t < 20 ? 2 : 5) } : { r: s.r + k }));
  return ex;
}
