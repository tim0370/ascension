// Les séances de calisthénie du programme. v110 (02/01/2027, son go) : trois séances qui tournent, A équilibre, B planche, C force et jambes.
// Ce sont des routines normales (cali1, cali2, cali3) : modifiées dans « Mes routines », elles changent aussi ici ; une séance supprimée
// sort du tour ; les trois supprimées, le Full Body revient.
// how = la consigne écrite sous le nom de l'exercice, rest = repos en secondes, coach = la version plus facile, ss = enchaîné avec le suivant.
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

// ---------- v110 : les trois séances ----------
const TAPS = () => Object.assign({}, CALI.exercises[0], { how: 'Échauffement. 1 minute de cercles de poignets, puis à quatre pattes, mains à plat, avance doucement les épaules 10 fois. Ensuite 20 touchers : en position de pompe, une main va toucher l’épaule d’en face.' });
const ancien = (n, v) => Object.assign({}, CALI.exercises.find((e) => e.name === n), v);
const AUSTR = (n) => ({ name: 'Inverted Row', sets: x(n, { r: 10 }), rest: 75, how: 'Allongé sous les barres, mains dessus, corps droit comme une planche. Tire la poitrine vers les mains, serre les omoplates, redescends bras tendus.', coach: 'Trop dur ? Plie les genoux, pieds à plat. Si les barres bougent, prends l’élastique : trois points, Remplacer.' });
export const SEANCES = [
  { id: 'cali1', k: 'A', title: 'Équilibre', label: 'Équilibre', fixed: true, exercises: [
    TAPS(),
    ancien('Handstand Hold', { sets: x(5, { t: 20 }) }),
    ancien('Elevated Pike Push Up', { sets: x(4, { r: 6 }) }),
    AUSTR(3),
    { name: 'Pistol Squat', sets: x(3, { r: 5 }), rest: 90, how: 'Chaque jambe. Descends lentement, talon au sol, l’autre jambe tendue devant. Le nombre compte pour une jambe.', coach: 'Trop dur ? Tiens-toi d’une main au mur ou assieds-toi sur le banc.' },
    { name: 'Hollow Rock', sets: x(3, { t: 30 }), rest: 45, how: 'Sur le dos, bas du dos collé au sol, bras et jambes tendus décollés. C’est la même position que dans l’équilibre.', coach: 'Trop dur ? Plie les genoux.' },
  ] },
  { id: 'cali2', k: 'B', title: 'Planche', label: 'Planche', fixed: true, exercises: [
    TAPS(),
    ancien('Planche Hold (Tuck)', { sets: x(5, { t: 3 }), rest: 75 }),
    ancien('Planche Lean'),
    { name: 'Triceps Dip', sets: x(4, { r: 6, w: 20 }), rest: 120, how: 'Avec le gilet, et le reste du poids dans le sac. Descends jusqu’à avoir les bras à angle droit, remonte sans élan. Garde une répétition en réserve.', coach: 'Trop lourd ? Retire 5 kg : six propres valent mieux que huit tordues.' },
    { name: 'Bent Over Row (Dumbbell)', sets: x(3, { r: 10, w: 20 }), rest: 60, how: 'Une main sur le banc, dos plat. Tire le coude vers la hanche, redescends en 3 secondes. Le nombre compte pour un bras.', coach: 'Trop lourd ? Retire un disque de chaque côté.' },
    { name: 'Hanging Leg Raise', sets: x(3, { r: 10 }), rest: 60, how: 'En appui sur les barres, bras tendus. Monte les jambes sans te balancer, redescends lentement.', coach: 'Trop dur ? Monte les genoux au lieu des jambes.' },
  ] },
  { id: 'cali3', k: 'C', title: 'Force et jambes', label: 'Force et jambes', fixed: true, exercises: [
    TAPS(),
    { name: 'Wall Handstand Push Up', sets: x(6, { r: 1 }), rest: 120, how: 'Contre un mur droit et dégagé, pas la pente du toit. Un coussin sous la tête. Une seule pompe bien propre, puis redescends et repose-toi 2 minutes.', coach: 'Ça ne remonte pas ? Fais seulement la descente, en 5 secondes.' },
    { name: 'Wall Handstand Push Up Negative', sets: x(2, { r: 3 }), rest: 75, how: 'Même place. Descends en 5 secondes jusqu’au coussin, pose les pieds, remonte en équilibre et recommence.', coach: 'Trop dur ? Arrête-toi à mi-chemin.' },
    { name: 'Push Up', sets: x(3, { r: 10, w: 10 }), rest: 60, ss: true, how: 'Avec le gilet. Corps droit, poitrine près du sol, remonte vite.', coach: 'Trop dur ? Retire du poids dans le sac.' },
    Object.assign(AUSTR(3), { rest: 60 }),
    { name: 'Bulgarian Split Squat (Dumbbell)', sets: x(3, { r: 8, w: 20 }), rest: 60, how: 'Le pied arrière sur le step, un haltère dans chaque main. Descends droit. Le poids est celui des deux haltères ensemble, le nombre compte pour une jambe.', coach: 'Trop dur ? Un seul haltère, l’autre main au mur.' },
    { name: 'Single Leg Standing Calf Raise', sets: x(2, { r: 15 }), rest: 30, how: 'Sur le bord du step, une main au mur. Monte haut, tiens une seconde, redescends bas. Le nombre compte pour une jambe.', coach: '' },
  ] },
];
// Comment on progresse. Poids : de lo à hi répétitions, puis un cran de poids et on repart à lo. un : une série de plus passe à deux, jamais toutes d'un coup.
const REGLE = {
  'Triceps Dip': { lo: 6, hi: 8, up: 2.5 },
  'Push Up': { lo: 8, hi: 12, up: 2.5 },
  'Bulgarian Split Squat (Dumbbell)': { lo: 8, hi: 12, up: 10, avec: ' avec le gilet' },
  'Wall Handstand Push Up': { un: 2 },
  'Wall Handstand Push Up Negative': { max: 5 },
  'Shoulder Taps': { fixe: 1 }, // l'échauffement ne grimpe pas
};
const TITRES = [CALI.title].concat(SEANCES.map((r) => r.title));
// Une séance de calisthénie déjà faite (par le programme, ou lancée depuis « Mes routines »).
const isCali = (w) => !!(w.prog && w.prog.cali) || TITRES.includes(w.title);
const lettre = (w) => (w.prog && w.prog.cali) || (SEANCES.find((r) => r.title === w.title) || {}).k || '';
export const caliSeances = () => SEANCES.map((r) => (state.routines || []).find((q) => q.id === r.id && q.exercises.length)).filter(Boolean);
const clef = (r) => SEANCES.find((q) => q.id === r.id).k;
// La séance qui vient, puis la suivante (j = 1)… On part de la dernière faite. Après l'ancienne séance unique : C, la plus différente.
export function caliAt(j) {
  const L = caliSeances(); if (!L.length) return null;
  const w = sorted().find(isCali), l = w && lettre(w), T = 'ABC';
  let i = 0;
  if (w) { const from = l ? T.indexOf(l) + 1 : 2; for (let n = 0; n < 3; n++) { const q = L.findIndex((r) => clef(r) === T[(from + n) % 3]); if (q >= 0) { i = q; break; } } }
  return L[(i + Math.max(0, j || 0)) % L.length];
}
export const caliK = (j) => { const r = caliAt(j); return r ? clef(r) : ''; };
// Une seule fois : l'ancienne séance unique devient les trois. S'il l'avait changée, la sienne reste dans ses routines.
const V99 = CALI.exercises.map((e) => e.name).join('|');
export function maj110(list) {
  const at = list.findIndex((k) => k.id === CALI.id);
  if (state.settings.g110 || at < 0) return false;
  state.settings.g110 = 1;
  const old = list[at];
  const neuf = SEANCES.map((r) => { const c = JSON.parse(JSON.stringify(r)); delete c.k; return c; });
  if (old.exercises.map((e) => e.name).join('|') !== V99) neuf.push(Object.assign({}, old, { id: 'rt-cali-avant', title: 'Ancienne calisthénie', label: 'Ancienne calisthénie', fixed: false }));
  list.splice(at, 1, ...neuf);
  state.settings.weekGoal = 4; // trois séances et la course
  return true;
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

// Sa séance de calisthénie du jour, si elle remplace le Full Body (null sinon, et toujours null sans programme).
export function caliOn() {
  if (state.settings.noProg || state.settings.level === 'debutant') return null;
  return caliAt(0);
}
// La liste du jour dans le format du programme (j = la combientième à venir). Les formats courts gardent le début : c'est là que sont les figures.
export function caliList(mode, j) {
  let L = copy(caliAt(j).exercises).map(etape);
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
  // Jamais fait dans ces séances : on part de sa dernière fois ailleurs (deux mois au plus), seulement sans lest et avec des répétitions.
  const libre = !(REGLE[ex.name] || {}).un && e.sets.every((s) => !s.w && s.r), t0 = Date.now() - 60 * 864e5;
  const w = sorted().find((k) => isCali(k) && k.exercises.some((y) => y.name === ex.name))
    || (libre && sorted().find((k) => !k.quick && k.start > t0 && k.exercises.some((y) => y.name === ex.name && y.sets.some((s) => s.r) && y.sets.every((s) => !s.w && s.done !== false))));
  const S = w ? w.exercises.find((y) => y.name === ex.name).sets.filter((s) => s.r || s.t) : [];
  const time = measureOf(ex.name) === 'time', hard = ex.lastFeel === 'd', k = hard ? 0 : ex.lastFeel === 'f' ? 2 : 1;
  ex.coach = hard && S.length ? 'Tu avais trouvé ça très dur : refais pareil, mais plus propre.' : e.coach || '';
  if (!S.length || (REGLE[ex.name] || {}).fixe) { ex.sets = e.sets.map((s) => Object.assign({ r: 0, w: 0, t: 0 }, s, { done: false })); ex.goals = null; return ex; }
  const at = (i) => S[Math.min(i, S.length - 1)];
  ex.sets = e.sets.map((s, i) => ({ r: time ? 0 : at(i).r || s.r || 0, w: at(i).w || s.w || 0, t: time ? at(i).t || s.t || 0 : 0, done: false }));
  const R = REGLE[ex.name], F = ex.sets, pl = (v) => String(v).replace('.', ',');
  if (R && R.un) {
    // Pompes en équilibre : une série de plus passe au cran du dessus (deux si c'était facile), seulement si toutes ont été faites.
    const G = F.map((s) => s.r), full = S.length >= F.length;
    for (let n = 0; n < (full ? k : 0); n++) { const m = Math.min(...G); if (m < R.un) G[G.indexOf(m)] += 1; }
    ex.goals = G.map((g) => ({ r: g }));
    if (full && F.every((s) => s.r >= R.un)) ex.coach = 'Deux partout : commence par un test, le plus possible d’affilée, puis fais tes séries.';
    return ex;
  }
  if (R && F.every((s) => s.w > 0)) {
    const w = F[0].w;
    if (!hard && S.length >= F.length && F.every((s) => s.w === w && s.r >= R.hi)) {
      ex.sets = F.map((s) => Object.assign(s, { w: Math.round((w + R.up) * 10) / 10, r: R.lo }));
      ex.goals = ex.sets.map(() => ({ r: R.lo }));
      ex.coach = 'Tu as fait ' + R.hi + ' partout : on passe à ' + pl(ex.sets[0].w) + ' kg' + (R.avec || '') + ', et on repart de ' + R.lo + '.';
      return ex;
    }
    ex.goals = F.map((s) => ({ r: Math.max(s.r, Math.min(R.hi, s.r + k)) }));
    return ex;
  }
  ex.goals = ex.sets.map((s) => (time ? { t: s.t + k * (s.t < 10 ? 1 : s.t < 20 ? 2 : 5) } : { r: R && R.max ? Math.max(s.r, Math.min(R.max, s.r + k)) : s.r + k }));
  return ex;
}
