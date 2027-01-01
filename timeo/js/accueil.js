// L'accueil « Couchant » (v95, son choix du 21/12/2026) : le soleil est le bouton « Commencer ».
// On garde le doigt dessus, la lame le traverse, il se tranche et la séance s'ouvre. Jour de repos ou séance faite :
// le soleil est couché et l'écran annonce la suite. Le ciel est dans #soir (index.html), derrière #app.
import { exoHistory, isBand, state, exoName, sorted, setText, measureOf, dur, fr, routines } from './store.js';
import { esc, plural, ACTIONS, ui } from './ui.js';
import { nextType, testDue, plan, minutes, title, progPlan, progOn } from './programme.js';
import { preview, nextRoutine, usualTime, startWorkout } from './seance.js';
import { weekPlan, dayK, soleils } from './semaine.js';
import { figure } from './anim.js';
import { render } from './app.js';
import { forme } from './forme.js';
import { hausses, top, serie } from './forces.js';

const JOURS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];
const jourDe = (ms) => JOURS[(new Date(ms).getDay() + 6) % 7];
const isRun = (w) => w.exercises.some((e) => e.name === 'Running');
const kg = (w) => String(Math.round(w * 10) / 10).replace('.', ',') + ' kg';

const ligne = (n, v, f) => '<span>' + (f ? '<span class="ac-fig">' + figure(f, 'still') + '</span>' : '') + '<span class="ell">' + esc(n) + '</span><span style="white-space:nowrap">' + v + '</span></span>';
function liste(rows, attr) { return '<button type="button" class="ac-liste" ' + attr + '>' + rows.join('') + '</button>'; }
// v108 : à droite, la série à battre aujourd'hui ; dessous, ce que tu avais fait. (« 4 × 18 à 31 s » ne se lisait pas.)
const seance = (type, mode) => preview(progPlan(type, mode)).map((e, k) => {
  const f = measureOf(e.name) === 'time' ? 't' : 'r', but = Math.max(0, ...e.sets.map((s, i) => (e.goals && e.goals[i] && e.goals[i][f]) || s[f] || 0));
  const h = exoHistory(e.name).list[0], avant = h && top(e.name, h.sets), w = isBand(e.name) ? 0 : Math.max(0, ...e.sets.map((s) => s.w || 0));
  return '<span><span class="ac-fig">' + figure(e.name, 'still') + '</span><span class="ell">' + esc(exoName(e.name)) + '<small>' + plural(e.sets.length, 'série', 'séries') + (type === 'test' ? ', ton maximum' : avant ? ', ' + serie(avant, e.name) + ' la dernière fois' : ', première fois') + '</small></span>'
    + '<span class="ac-but">' + (!k && type !== 'test' ? '<i>à viser</i>' : '') + '<b>' + (but && type !== 'test' ? but + (f === 't' ? ' s' : '') : 'max') + '</b>' + (w ? '<i>' + kg(w) + '</i>' : '') + '</span></span>';
});

const haut = (sub, t) => '<div class="ac-haut"><span>' + esc(sub) + '</span><h1' + (t.length > 16 ? ' class="long"' : t.length > 10 ? ' class="moyen"' : '') + '>' + esc(t) + '</h1></div>';
const disque = '<i class="dq"><i class="dm d1"></i><i class="dm d2"></i><i class="lame"></i></i>';
const soleil = (attr, big, small) => '<div class="ac-milieu"><button type="button" class="soleil" ' + attr + '>' + disque + '<span class="tx"><b>' + esc(big) + '</b><span>' + esc(small) + '</span></span></button></div>';
const dit = (a, b) => '<div class="ac-milieu"><div class="ac-dit" style="align-self:flex-start"><span>' + esc(a) + '</span><b>' + esc(b) + '</b></div></div>';

// Le reste de l'ancien onglet Séance, sous le programme du jour (v105 : accueil et séance ne font plus qu'un).
const auProgramme = (type, court) => '<div class="ac-t"><b>Au programme</b>' + (court && type !== 'test' ? '<button type="button" data-act="prog-start" data-type="' + type + '" data-mode="court">Version courte</button>' : '') + '</div>';
function autres() {
  const V = (act, fig, t) => '<button type="button" class="vgc" data-act="' + act + '"><span class="vg">' + figure(fig, 'still') + '</span><b>' + t + '</b></button>';
  return '<div class="ac-t"><b>Autre chose</b></div><div class="vgs">' + V('routines', 'Push Up', 'Mes routines') + V('quick', 'Archer Push Up', 'Pompes du jour') + V('cooldown', 'stretch-dog', 'Retour au calme') + '</div>';
}
// La prochaine séance prévue après aujourd'hui (cette semaine, sinon le premier jour possible de la suivante).
function prochaine(P) {
  const t = P.days.find((d) => d.today), n = P.days.find((d) => d.i > t.i && (d.kind === 'seance' || d.kind === 'course'));
  if (n) return { jour: n.i === t.i + 1 ? 'Demain' : n.name, course: n.kind === 'course', type: n.type };
  const mon = P.days[0].a;
  for (let k = 7; k < 21; k++) {
    const i = k % 7, d = new Date(mon); d.setDate(d.getDate() + k);
    if ((P.poss && !P.poss.includes(i)) || (state.noDays || {})[dayK(d.getTime())]) continue;
    return { jour: k === t.i + 1 ? 'Demain' : JOURS[i], course: false };
  }
  return null;
}

// Sans programme (sa sœur) : ses routines. Celle du soleil est proposée à tour de rôle ; on en touche une autre pour la prendre.
function sansProgramme(auj, fin) {
  const R = routines(), P = weekPlan(), t0 = new Date().setHours(0, 0, 0, 0);
  for (const d of P.days) d.kind = d.done.length ? 'done' : 'repos'; // aucun jour imposé : on ne montre que ce qui est fait
  const w = sorted().find((x) => x.start >= t0 && !x.quick && !x.boss);
  const choix = R.find((r) => r.id === ui.rt), r = choix || nextRoutine();
  const semaine = soleils(P).replace('data-act="plan"', 'data-tab="history"').replace(/aria-label="[^"]*"/, 'aria-label="' + plural(P.doneN, 'séance', 'séances') + ' cette semaine, voir l’historique"');
  const rang = (x) => '<button type="button" class="rt' + (r && x.id === r.id ? ' on' : '') + '" data-act="rt-choix" data-id="' + esc(x.id) + '" aria-pressed="' + !!(r && x.id === r.id) + '"><span class="sl-fig">' + figure((x.exercises[0] || {}).name, 'still') + '</span><span class="sl-tx"><b>' + esc(x.label) + '</b><span class="small mut">' + plural(x.exercises.length, 'exercice', 'exercices') + (x.exercises.length ? ', ' + usualTime(x) : '') + '</span></span><i></i></button>';
  const liste2 = '<div class="ac-t"><b>Mes routines</b>' + (r ? '<button type="button" data-act="routine" data-id="' + esc(r.id) + '">Voir et modifier</button>' : '') + '</div>' + (R.length ? '<div class="rts">' + R.map(rang).join('') + '</div>' : '<span style="font-size:17px;line-height:1.45;color:var(--soft)">Une routine, c’est ta liste d’exercices. Tu la crées une fois, puis tu la refais quand tu veux.</span>')
    + '<div class="rt-b"><button type="button" class="pill glass" data-act="new-routine">Nouvelle routine</button><button type="button" class="pill glass" data-act="start" data-id="">Séance libre</button></div>';
  const plus = '<div class="ac-t"><b>Autre chose</b></div><div class="vgs deux">' + [['quick', 'Push Up', 'Pompes du jour'], ['cooldown', 'stretch-dog', 'Retour au calme']].map(([a, f, t]) => '<button type="button" class="vgc" data-act="' + a + '"><span class="vg">' + figure(f, 'still') + '</span><b>' + t + '</b></button>').join('') + '</div>';
  if (w && !choix) {
    const min = Math.round((w.end - w.start) / 60e3), recs = w.exercises.reduce((k, e) => k + e.sets.filter((s) => s.pr).length, 0);
    return { couche: true, html: '<div class="ac">' + haut(auj + (min ? ', ' + min + ' min' : ''), 'C’est fait') + dit(recs ? 'Aujourd’hui' : 'Cette semaine', recs ? plural(recs, 'record battu', 'records battus') : plural(P.doneN, 'séance', 'séances')) + semaine
      + '<button type="button" class="ac-plus" data-act="detail" data-id="' + esc(w.id) + '">Revoir ta séance du jour</button>' + liste2 + hausses() + plus + fin + '</div>' };
  }
  if (!r) return { couche: false, html: '<div class="ac">' + haut(auj, 'Ta première routine') + soleil('data-act="new-routine"', 'Créer', 'ta liste d’exercices') + liste2 + plus + fin + '</div>' };
  return { couche: false, html: '<div class="ac">' + haut(auj + (r.exercises.length ? ', ' + usualTime(r) : ''), r.label) + (r.exercises.length ? soleil('data-hold="soleil-go" data-id="' + esc(r.id) + '" aria-label="Commencer ' + esc(r.label) + ' (garde le doigt appuyé)"', 'Commencer', 'garde le doigt') : soleil('data-act="edit-routine" data-id="' + esc(r.id) + '"', 'Remplir', 'elle est encore vide'))
    + semaine + liste2 + hausses() + plus + fin + '</div>' };
}

// Rend { html, couche } : couche = soleil couché (repos ou séance faite).
export function accueil(alertes) {
  const auj = jourDe(Date.now()), a = state.active;
  const fin = '<div class="ac-alertes">' + (alertes || '') + '</div>';
  if (a) {
    const tot = a.exercises.reduce((n, e) => n + e.sets.length, 0), ok = a.exercises.reduce((n, e) => n + e.sets.filter((x) => x.done).length, 0);
    const rows = a.exercises.map((e) => { const n = e.sets.filter((x) => x.done).length; return ligne(exoName(e.name), n === e.sets.length && n ? '<i>fait</i>' : '<b>' + n + ' sur ' + e.sets.length + '</b>', e.name); });
    return { couche: false, html: '<div class="ac">' + haut('Séance en cours', a.label || a.title) + soleil('data-tab="workout"', 'Reprendre', ok + ' sur ' + plural(tot, 'série', 'séries')) + liste(rows, 'data-tab="workout"') + fin + '</div>' };
  }
  if (!progOn()) return sansProgramme(auj, fin);
  const t0 = new Date().setHours(0, 0, 0, 0), P = weekPlan(), t = P.days.find((d) => d.today);
  const fait = sorted().filter((w) => w.start >= t0 && !w.quick && !w.boss), lift = fait.find((w) => !isRun(w)), run = fait.find(isRun);
  const type = testDue() ? 'test' : nextType();
  const mode = type !== 'test' && forme(plan(type, '')).mode === 'leger' ? 'leger' : '';
  const commencer = 'data-hold="soleil-go" data-type="' + type + '" data-mode="' + mode + '" aria-label="Commencer la séance (garde le doigt appuyé)"';

  if (t.kind === 'seance' && !lift) {
    return { couche: false, html: '<div class="ac">' + haut(auj + ', environ ' + minutes(plan(type, mode), type === 'test') + ' min' + (mode ? ', allégée' : '') + (t.run ? ', puis la course' : ''), title(type)) + soleil(commencer, 'Commencer', 'garde le doigt')
      + soleils(P) + auProgramme(type, 1) + liste(seance(type, mode), 'data-act="prog" aria-label="Voir la séance en détail"') + hausses() + autres() + fin + '</div>' };
  }
  // Dimanche, séance faite (ou jour de course seule) : il reste la course, que Strava enregistre.
  if (!run && ((t.kind === 'course') || (t.run && lift))) {
    return { couche: false, html: '<div class="ac">' + haut(auj + (lift ? ', séance faite' : ''), 'Course') + soleil('data-act="run"', 'Mes courses', 'lance Strava pour courir')
      + '<span style="font-size:17px;font-weight:500;color:var(--soft)">Ta course arrive ici toute seule après Strava.</span>' + (lift ? '<button type="button" class="ac-plus" data-act="detail" data-id="' + esc(lift.id) + '">Revoir ta séance du jour</button>' : '<button type="button" class="ac-plus" data-act="prog">Faire une séance à la place</button>') + autres() + fin + '</div>' };
  }
  const n = prochaine(P), suite = n ? (n.course ? 'Course ' : '') + n.jour.toLowerCase() : '';
  const w = lift || run;
  if (w) {
    const recs = w.exercises.reduce((k, e) => k + e.sets.filter((s) => s.pr).length, 0), min = Math.round((w.end - w.start) / 60e3);
    const r0 = isRun(w) && w.exercises[0].sets[0];
    const rows = r0 ? [ligne('Distance', '<b>' + fr(r0.d || 0) + ' km</b>'), ligne('Temps', '<b>' + dur(r0.t || 0) + '</b>')] : w.exercises.map((e) => ligne(exoName(e.name), e.sets.every((s) => s.r) ? '<b>' + e.sets.map((s) => s.r).join(', ') + '</b>' + (e.sets.some((s) => s.w) ? ' <i>' + kg(Math.max(...e.sets.map((s) => s.w || 0))) + '</i>' : '') : '<b>' + esc(e.sets.map((s) => setText(s, e.name)).join(', ')) + '</b>', e.name));
    return { couche: true, html: '<div class="ac">' + haut(auj + (min ? ', ' + min + ' min' : ''), 'C’est fait') + (recs ? dit('Aujourd’hui', plural(recs, 'record battu', 'records battus')) : dit('Prochaine séance', suite || 'quand tu veux'))
      + soleils(P) + liste(rows, 'data-act="detail" data-id="' + esc(w.id) + '"') + (recs && suite ? '<span style="font-size:16px;color:var(--mut);margin-top:8px">Prochaine séance ' + esc(suite) + '</span>' : '') + hausses() + autres() + fin + '</div>' };
  }
  return { couche: true, html: '<div class="ac">' + haut(auj, 'Repos') + dit('Prochaine séance', suite || 'quand tu veux')
    + soleils(P) + '<button type="button" class="pill glass wide ac-auj" data-act="prog-start" data-type="' + type + '" data-mode="">La faire aujourd’hui</button>' + auProgramme(type, 1) + liste(seance(type, ''), 'data-act="prog" aria-label="Voir la prochaine séance"') + hausses() + autres() + fin + '</div>' };
}

Object.assign(ACTIONS, {
  // Le maintien est fini : les deux moitiés glissent, puis la séance s'ouvre.
  'soleil-go': (el) => {
    if (el.classList.contains('tranche')) return;
    el.classList.add('tranche');
    setTimeout(() => { el.classList.remove('tranche'); if (el.dataset.id) { ui.rt = ''; startWorkout(el.dataset.id); } else ACTIONS['prog-start'](el); }, 220);
  },
  'rt-choix': (el) => { ui.rt = el.dataset.id; render(); scrollTo({ top: 0, behavior: 'smooth' }); },
});
