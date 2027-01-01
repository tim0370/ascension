// Souplesse : 30 jours, environ 10 minutes par jour (v95, sa demande du 21/12/2026). Tourne en même temps que le défi de 30 jours.
// Trois séances qui alternent : arrière des jambes et chevilles, hanches et cuisses, épaules et dos. Repos les jours 7, 14, 21, 28.
// Chaque étirement : étirer, contracter dans la position, puis aller un peu plus loin. Jamais de douleur.
// Quatre mesures au jour 1 et au jour 30. state.sou = { start, done: { jour: date }, m: { 1: {…}, 30: {…} } }, state.souend = anciens programmes.
import { state, save } from './store.js';
import { figure } from './anim.js';
import { demande, $, esc, toNum, ACTIONS, sheet, closeSheet, toast, burst } from './ui.js';
import { beep, wakeAudio } from './sound.js';

const d0 = (t) => { const d = new Date(t); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); };
const lendemain = (t) => { const d = new Date(d0(t)); d.setDate(d.getDate() + 1); return d.getTime(); };
const rerender = () => import('./app.js').then((a) => a.render());

// n = nom, f = dessin, s = un côté puis l'autre, e = comment se placer, c = quoi contracter.
const S = {
  A: { nom: 'Jambes et chevilles', L: [
    { n: 'Genou vers le mur', f: 'sou-genou', s: true, e: 'Un genou au sol, l’autre pied à plat devant. Avance le genou au-dessus des orteils, talon collé au sol.', c: 'Appuie la pointe du pied dans le sol.' },
    { n: 'Chien tête en bas', f: 'Downward Dog', e: 'Fesses en l’air, bras tendus. Descends les talons vers le sol, plie un peu les genoux si ça tire trop.', c: 'Pousse le sol avec l’avant des pieds.' },
    { n: 'Pince assise', f: 'Seated Forward Fold', e: 'Assis, jambes tendues. Penche-toi depuis les hanches, le dos long.', c: 'Écrase les talons dans le sol.' },
    { n: 'Squat bas tenu', f: 'sou-squat', e: 'Pieds un peu plus larges que les épaules. Descends tout en bas, talons au sol, dos droit.', c: 'Pousse les pieds dans le sol sans remonter.' },
  ] },
  B: { nom: 'Hanches et cuisses', L: [
    { n: 'Papillon', f: 'Butterfly Stretch', e: 'Assis, plantes de pieds collées. Grandis-toi et laisse descendre les genoux.', c: 'Pousse les genoux vers le haut contre tes mains.' },
    { n: 'Avant de la hanche', f: 'Hip Flexor Stretch', s: true, e: 'Un genou au sol, l’autre pied devant. Serre la fesse arrière et avance le bassin.', c: 'Tire le genou arrière vers l’avant, sans le bouger.' },
    { n: 'Pigeon', f: 'Pigeon Stretch', s: true, e: 'Une jambe pliée devant toi, l’autre tendue derrière. Bassin droit, penche-toi vers l’avant.', c: 'Écrase la jambe de devant dans le sol.' },
    { n: 'Fente sur le côté', f: 'Side Lunge Stretch', s: true, e: 'Jambes écartées, plie un genou et garde l’autre jambe tendue.', c: 'Appuie le pied de la jambe tendue dans le sol.' },
  ] },
  C: { nom: 'Épaules et dos', L: [
    { n: 'Chat et vache', f: 'Cat Cow', mou: true, e: 'À quatre pattes. Arrondis le dos en soufflant, puis creuse-le en inspirant. Lentement.' },
    { n: 'Ouverture de poitrine', f: 'Chest Stretch', e: 'Mains jointes dans le dos, bras tendus. Ouvre la poitrine et monte les mains.', c: 'Tire les mains l’une contre l’autre, sans les lâcher.' },
    { n: 'Triceps et épaule', f: 'Triceps Stretch', s: true, e: 'Une main derrière la tête, l’autre tire doucement le coude.', c: 'Pousse le coude contre ta main.' },
    { n: 'Posture de l’enfant', f: 'Child Pose', e: 'Fesses sur les talons, bras loin devant, laisse tomber la poitrine.', c: 'Appuie les mains dans le sol.' },
    { n: 'Torsion allongée', f: 'Lying Spinal Twist', s: true, e: 'Sur le dos, un genou vers le côté opposé. Garde les deux épaules au sol.', c: 'Pousse le genou contre ta main.' },
  ] },
};
const LETTRE = 'ABC';
const isRest = (d) => d % 7 === 0;
// Les jours de repos ne font pas sauter de séance : on compte seulement les jours travaillés.
const cle = (d) => LETTRE[(d - 1 - Math.floor((d - 1) / 7)) % 3];
export const souName = (d) => S[cle(d)].nom + ', ' + Math.round(duree(d) / 60) + ' min';
// Les temps montent chaque semaine : on tient un peu plus longtemps.
function temps(d) { const w = Math.min(3, Math.floor((d - 1) / 7)); return { et: [35, 40, 45, 50][w], co: [6, 8, 8, 10][w], lo: [20, 25, 30, 30][w] }; }
const PLACE = 7; // le temps de se mettre en place
// La liste des moments d'une séance : place, étire, contracte, plus loin (et l'autre côté).
function moments(d) {
  const t = temps(d), out = [];
  S[cle(d)].L.forEach((x, i) => {
    (x.s ? ['côté droit', 'côté gauche'] : ['']).forEach((cote) => {
      out.push({ i, k: 'p', t: PLACE, cote });
      if (x.mou) { out.push({ i, k: 'm', t: t.et + t.lo, cote }); return; }
      // Sans côté : deux tours, pour travailler autant qu'un étirement fait des deux côtés.
      for (let n = 0; n < (x.s ? 1 : 2); n++) out.push({ i, k: 'e', t: n ? t.lo : t.et, cote }, { i, k: 'c', t: t.co, cote }, { i, k: 'l', t: t.lo, cote });
    });
  });
  return out;
}
function duree(d) { return moments(d).reduce((n, x) => n + x.t, 0); }

export function souStatus() {
  const s = state.sou;
  if (!s) return null;
  const done = s.done || {}, today = d0(Date.now());
  let last = null, day = 1;
  for (; day <= 30; day++) {
    if (done[day]) { last = done[day]; continue; }
    if (isRest(day) && last) { const rd = lendemain(last); if (today > rd) { last = rd; continue; } }
    break;
  }
  return { day, doneToday: Object.values(done).some((t) => d0(t) === today), finished: day > 30, rest: day <= 30 && isRest(day) };
}

// ---------- Les 4 mesures ----------
// bas = en dessous de zéro quand il manque des centimètres. Un gain est toujours un chiffre qui monte.
const MES = [
  { k: 'sol', n: 'Doigts vers le sol', u: 'cm', signe: true, e: 'Debout, jambes tendues, penche-toi doucement. Mesure entre tes doigts et le sol. 0 si tu touches.' },
  { k: 'squat', n: 'Squat bas tenu', u: 's', e: 'Tout en bas, talons au sol, sans te tenir. Chronomètre, 120 secondes au plus.' },
  { k: 'mur', n: 'Genou au mur', u: 'cm', deux: true, e: 'Pied à plat face au mur, le genou touche le mur, talon collé. Mesure du gros orteil au mur, au plus loin.' },
  { k: 'dos', n: 'Mains dans le dos', u: 'cm', signe: true, deux: true, e: 'Une main par-dessus l’épaule, l’autre par en bas. Mesure entre les doigts. 0 si elles se touchent. Droite = bras droit en haut.' },
];
const clesDe = (m) => (m.deux ? [[m.k + 'D', 'Droite'], [m.k + 'G', 'Gauche']] : [[m.k, '']]);
const nb = (v) => String(Math.abs(Math.round(v * 10) / 10)).replace('.', ',');
const lire = (m, v) => (v === undefined ? 'pas mesuré' : m.signe && v < 0 ? 'manque ' + nb(v) + ' cm' : m.signe && v > 0 ? 'dépasse de ' + nb(v) + ' cm' : m.signe ? 'touche' : nb(v) + ' ' + m.u);

function sheetMes(j) {
  const cur = ((state.sou || {}).m || {})[j] || {};
  let h = '<div class="col" style="gap:6px"><h1 class="h1">' + (j === 1 ? 'Tes 4 mesures de départ' : 'Tes 4 mesures d’arrivée') + '</h1><span class="small" style="color:var(--soft)">Fais-les ' + (j === 1 ? 'échauffé, avec un mètre et un chrono. Les mêmes au jour 30 te diront ce que tu as gagné.' : 'dans les mêmes conditions qu’au départ.') + '</span></div>';
  h += MES.map((m) => '<section class="glass card so-mes"><span class="h2">' + m.n + '</span><span class="small mut">' + m.e + '</span>'
    + clesDe(m).map(([k, cote]) => { const v = cur[k], plus = v > 0; return '<div class="row"><label class="field grow" style="height:50px"><input inputmode="decimal" placeholder="0" data-so="' + k + '" value="' + (v === undefined ? '' : nb(v)) + '" aria-label="' + m.n + ' ' + cote + '"><span class="unit">' + m.u + (cote ? ' ' + cote.toLowerCase() : '') + '</span></label>' + (m.signe ? '<button type="button" class="pill glass" style="min-width:118px" data-act="sou-signe" data-plus="' + (plus ? 1 : 0) + '">' + (plus ? 'dépassent' : 'il manque') + '</button>' : '') + '</div>'; }).join('') + '</section>').join('');
  h += '<button type="button" class="pill gold-btn wide big" data-act="sou-mes-ok" data-j="' + j + '">Enregistrer</button><button type="button" class="pill sm glass wide" data-act="souplesse">Plus tard</button>';
  sheet(h, 1, 'full');
}
function comparer(a, b) {
  return '<section class="glass card so-cmp">' + MES.flatMap((m) => clesDe(m).map(([k, cote]) => {
    const x = a[k], y = b && b[k], d = x !== undefined && y !== undefined ? Math.round((y - x) * 10) / 10 : null;
    return '<span style="font-weight:600">' + m.n + (cote ? '<span class="small mut"> ' + cote.toLowerCase() + '</span>' : '') + '</span><span class="small mut">' + lire(m, y === undefined ? x : y) + '</span><span class="gold-text" style="font-weight:700;text-align:right">' + (d === null ? '' : (d > 0 ? '+' : d < 0 ? '−' : '') + nb(d) + ' ' + m.u) + '</span>';
  })).join('') + '</section>';
}

// ---------- La fenêtre du programme ----------
function sheetSou() {
  const s = souStatus();
  if (!s) {
    sheet('<div class="col" style="gap:8px"><h1 class="h1">Souplesse, 30 jours</h1><span style="color:var(--soft)">Environ 10 minutes par jour, en plus de tes séances et de ton défi. Le but : bouger plus loin et mieux contrôler ton corps.</span></div>'
      + '<div class="list">' + Object.values(S).map((x) => '<div class="item"><div class="col grow" style="gap:2px"><span style="font-weight:600">' + x.nom + '</span><span class="small mut">' + x.L.map((e) => e.n).join(', ') + '</span></div></div>').join('') + '</div>'
      + '<span class="small" style="color:var(--soft)">Tu étires, tu contractes quelques secondes sans bouger, puis tu vas un peu plus loin. Ça doit tirer, jamais faire mal : si ça pince, reviens en arrière. Mieux vaut le faire après ta séance que juste avant.</span>'
      + '<button type="button" class="pill gold-btn wide big" data-act="sou-start">Commencer les 30 jours</button><button type="button" class="pill sm glass wide" data-act="close">Fermer</button>', 1, 'full');
    return;
  }
  const m = state.sou.m || {};
  let h = '<div class="col" style="gap:4px"><h1 class="h1">Souplesse</h1><span class="small mut">' + (s.finished ? 'Tes 30 jours sont finis.' : s.doneToday ? 'Jour ' + (s.day - 1) + ' sur 30, fait.' : 'Jour ' + s.day + ' sur 30' + (s.rest ? ' : repos.' : ' : ' + souName(s.day))) + '</span></div>';
  h += '<div class="p30grid">' + Array.from({ length: 30 }, (_, i) => { const d = i + 1; return '<span class="p30d' + (d < s.day ? ' ok' : '') + (d === s.day ? ' cur' : '') + (isRest(d) ? ' off' : '') + '">' + d + '</span>'; }).join('') + '</div><span class="small mut">Les jours pâles sont des jours de repos. Un jour raté ne casse rien : tu reprends où tu en étais.</span>';
  if (s.finished && !m[30]) h += '<button type="button" class="pill gold-btn wide big" data-act="sou-mes" data-j="30">Refaire tes 4 mesures</button>';
  if (!s.finished && !s.doneToday && !s.rest) h += '<div class="list">' + S[cle(s.day)].L.map((x) => '<div class="item"><div class="col grow" style="gap:2px"><span style="font-weight:600">' + x.n + '</span><span class="small mut">' + x.e + '</span></div></div>').join('') + '</div><button type="button" class="pill gold-btn wide big" data-act="sou-go">Commencer le jour ' + s.day + '</button>';
  h += '<div class="row between"><span class="h2">Tes mesures</span><button type="button" class="linkbtn small" data-act="sou-mes" data-j="' + (s.finished ? 30 : 1) + '" style="color:var(--gold)">' + (m[1] ? 'Modifier' : 'Les noter') + '</button></div>';
  h += m[1] ? comparer(m[1], m[30]) : '<span class="small mut">Sans mesure de départ, tu ne sauras pas ce que tu as gagné. Il faut un mètre et 5 minutes.</span>';
  h += s.finished ? '<button type="button" class="pill glass wide" data-act="sou-encore">Repartir pour 30 jours</button>' : '<button type="button" class="pill sm glass wide" data-act="sou-stop" style="color:var(--mut)">Arrêter ce programme</button>';
  sheet(h + '<button type="button" class="pill sm glass wide" data-act="close">Fermer</button>', 1, 'full');
}

// ---------- La séance guidée ----------
let g = null, verrou = null;
const MOT = { p: 'En place', m: 'Bouge lentement', e: 'Étire', c: 'Contracte', l: 'Un peu plus loin' };
function dire(t) { if (!t || state.settings.souMuet) return; try { const u = new SpeechSynthesisUtterance(t); u.lang = 'fr-FR'; window.speechSynthesis.cancel(); window.speechSynthesis.speak(u); } catch (e) { /* pas de voix */ } }
function arret() { if (g) clearInterval(g.timer); g = null; try { if (verrou) verrou.release(); } catch (e) { /* rien */ } verrou = null; try { window.speechSynthesis.cancel(); } catch (e) { /* rien */ } }
function veille() { try { if (navigator.wakeLock) navigator.wakeLock.request('screen').then((l) => { if (g) verrou = l; else l.release(); }).catch(() => {}); } catch (e) { /* rien */ } }
document.addEventListener('visibilitychange', () => { if (g && !document.hidden) veille(); });

function lancer() {
  const s = souStatus();
  if (!s || s.finished || s.rest || s.doneToday) return;
  if (state.active) { toast('Finis d’abord ta séance en cours'); return; }
  arret(); wakeAudio();
  g = { day: s.day, M: moments(s.day), n: 0, end: 0, pause: 0 };
  g.end = Date.now() + g.M[0].t * 1000;
  g.timer = setInterval(battre, 200);
  veille(); dessiner(); annoncer();
}
const exo = () => S[cle(g.day)].L[g.M[g.n].i];
function annoncer() {
  const m = g.M[g.n], x = exo();
  dire(m.k === 'p' ? x.n + (m.cote ? ', ' + m.cote : '') + '. ' + x.e : m.k === 'c' ? 'Contracte. ' + x.c : m.k === 'l' ? 'Relâche, et va un peu plus loin.' : m.k === 'e' ? 'Étire.' : '');
}
function battre() {
  if (!g || g.pause) return;
  if (!$('so-t')) { arret(); return; } // fenêtre fermée
  const r = (g.end - Date.now()) / 1000;
  if (r <= 0) { suivant(1); return; }
  $('so-t').textContent = Math.ceil(r);
}
// pas = 1 : moment suivant ; 'x' : étirement suivant.
function suivant(pas) {
  const i = g.M[g.n].i;
  do { g.n += 1; } while (pas === 'x' && g.n < g.M.length && g.M[g.n].i === i);
  if (g.n >= g.M.length) { finir(); return; }
  g.pause = 0; g.end = Date.now() + g.M[g.n].t * 1000;
  beep(); dessiner(); annoncer();
}
function dessiner() {
  const m = g.M[g.n], x = exo(), L = S[cle(g.day)].L;
  sheet('<div class="col" style="gap:2px"><span class="small mut">' + S[cle(g.day)].nom + ', ' + (m.i + 1) + ' sur ' + L.length + '</span><h1 class="h1">' + esc(x.n) + '</h1>' + (m.cote ? '<span style="font-weight:600;color:var(--gold)">' + m.cote[0].toUpperCase() + m.cote.slice(1) + '</span>' : '') + '</div>'
    + '<div class="seg">' + L.map((_, k) => '<i class="' + (k <= m.i ? 'on' : '') + '"></i>').join('') + '</div><div class="so-fig">' + figure(x.f) + '</div>'
    + '<div class="col center" style="gap:4px"><span class="so-phase' + (m.k === 'c' ? ' c' : '') + '">' + MOT[m.k] + '</span><span class="so-t" id="so-t">' + Math.max(0, Math.ceil((g.end - (g.pause || Date.now())) / 1000)) + '</span></div>'
    + '<span style="text-align:center;color:var(--soft);min-height:4.4em">' + esc(m.k === 'c' ? x.c : m.k === 'l' ? 'Relâche tout, souffle, et gagne quelques millimètres. Si ça pince, reviens en arrière.' : x.e) + '</span>'
    + '<div class="row"><button type="button" class="pill glass grow" data-act="sou-pause" id="so-pause">' + (g.pause ? 'Reprendre' : 'Pause') + '</button><button type="button" class="pill gold-btn grow" data-act="sou-next">' + (m.i < L.length - 1 ? 'Suivant' : 'Terminer') + '</button></div>'
    + '<button type="button" class="linkbtn small" data-act="sou-voix" style="align-self:center;color:var(--mut)">' + (state.settings.souMuet ? 'Remettre la voix' : 'Couper la voix') + '</button>', 1, 'full');
}
function finir() {
  const d = g.day; arret(); beep();
  state.sou.done = state.sou.done || {}; state.sou.done[d] = Date.now(); save();
  const s = souStatus();
  dire('C’est fini pour aujourd’hui.'); rerender();
  if (d === 30) { burst(); sheetMes(30); return; }
  sheet('<div class="col center" style="gap:8px;padding:70px 0 0;margin:0;width:100%;text-align:center"><span class="so-t">' + d + '</span><h1 class="h1">Jour ' + d + ' sur 30, fait</h1><span class="mut">' + (s.rest ? 'Demain, repos.' : 'Demain : ' + souName(s.day) + '.') + '</span></div>'
    + (d === 1 && !((state.sou.m || {})[1]) ? '<button type="button" class="pill gold-btn wide big" data-act="sou-mes" data-j="1">Noter mes mesures de départ</button><button type="button" class="pill glass wide" data-act="close">Plus tard</button>' : '<button type="button" class="pill gold-btn wide big" data-act="close">Fermer</button>'), 1, 'full');
}

Object.assign(ACTIONS, {
  souplesse: () => sheetSou(),
  'sou-start': () => { state.sou = { start: Date.now(), done: {}, m: {} }; save(); rerender(); sheetMes(1); },
  'sou-encore': () => { state.souend = (state.souend || []).concat([state.sou]); const m = (state.sou.m || {})[30]; state.sou = { start: Date.now(), done: {}, m: m ? { 1: m } : {} }; save(); rerender(); sheetSou(); },
  'sou-stop': async () => { if (!(await demande('Arrêter la souplesse ?', { texte: 'Tes mesures et tes jours faits seront retirés.', oui: 'Arrêter', danger: true }))) return; state.sou = null; save(); closeSheet(); rerender(); },
  'sou-mes': (el) => sheetMes(+el.dataset.j),
  'sou-signe': (el) => { const p = el.dataset.plus !== '1'; el.dataset.plus = p ? 1 : 0; el.textContent = p ? 'dépassent' : 'il manque'; },
  'sou-mes-ok': (el) => {
    const o = {};
    document.querySelectorAll('[data-so]').forEach((i) => {
      if (!i.value.trim()) return;
      const v = Math.abs(toNum(i.value)), b = i.closest('.row').querySelector('[data-act="sou-signe"]');
      if (isFinite(v)) o[i.dataset.so] = v && b && b.dataset.plus !== '1' ? -v : v;
    });
    if (!Object.keys(o).length) { toast('Note au moins une mesure'); return; }
    state.sou.m = state.sou.m || {}; state.sou.m[el.dataset.j] = o; save(); sheetSou();
  },
  'sou-go': () => lancer(),
  'sou-next': () => { if (g) suivant('x'); },
  'sou-pause': () => {
    if (!g) return;
    if (g.pause) { g.end += Date.now() - g.pause; g.pause = 0; } else g.pause = Date.now();
    const b = $('so-pause'); if (b) b.textContent = g.pause ? 'Reprendre' : 'Pause';
  },
  'sou-voix': (el) => { state.settings.souMuet = !state.settings.souMuet; save(); if (state.settings.souMuet) try { window.speechSynthesis.cancel(); } catch (e) { /* rien */ } el.textContent = state.settings.souMuet ? 'Remettre la voix' : 'Couper la voix'; },
});
