// L'accueil « Couchant » (v95, son choix du 21/12/2026) : le soleil est le bouton « Commencer ».
// On garde le doigt dessus, la lame le traverse, il se tranche et la séance s'ouvre. Jour de repos ou séance faite :
// le soleil est couché et l'écran annonce la suite. Le ciel est dans #soir (index.html), derrière #app.
import { state, exoName, sorted, setText, measureOf, dur, fr } from './store.js';
import { esc, plural, ACTIONS } from './ui.js';
import { nextType, testDue, plan, minutes, title, progPlan } from './programme.js';
import { preview } from './seance.js';
import { weekPlan, dayK } from './semaine.js';
import { forme } from './forme.js';
import { status as p30Status, dayPlan } from './prog30.js';
import { souStatus, souName } from './souplesse.js';
import { caliDue } from './cali.js';

const JOURS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];
const jourDe = (ms) => JOURS[(new Date(ms).getDay() + 6) % 7];
const isRun = (w) => w.exercises.some((e) => e.name === 'Running');
const kg = (w) => String(Math.round(w * 10) / 10).replace('.', ',') + ' kg';

// « 3 × 4 » et le lest à côté ; « 3 × 9 à 11 » si les séries ne visent pas toutes pareil.
function cible(name, sets, goals) {
  const t = measureOf(name) === 'time', f = t ? 't' : 'r';
  const V = sets.map((s, i) => (goals && goals[i] && goals[i][f]) || s[f] || 0), W = Math.max(0, ...sets.map((s) => s.w || 0));
  const lo = Math.min(...V), hi = Math.max(...V);
  return '<b>' + sets.length + ' × ' + (!hi ? 'max' : lo === hi ? hi : lo + ' à ' + hi) + (t && hi ? ' s' : '') + '</b>' + (W ? ' <i>' + kg(W) + '</i>' : '');
}
const ligne = (n, v) => '<span><span class="ell">' + esc(n) + '</span><span style="white-space:nowrap">' + v + '</span></span>';
function liste(rows, attr) { return '<button type="button" class="ac-liste" ' + attr + '>' + rows.join('') + '</button>'; }
const seance = (type, mode) => preview(progPlan(type, mode)).map((e) => ligne(exoName(e.name), cible(e.name, e.sets, e.goals)));

const haut = (sub, t) => '<div class="ac-haut"><span>' + esc(sub) + '</span><h1' + (t.length > 16 ? ' class="long"' : t.length > 10 ? ' class="moyen"' : '') + '>' + esc(t) + '</h1></div>';
const disque = '<i class="dq"><i class="dm d1"></i><i class="dm d2"></i><i class="lame"></i></i>';
const soleil = (attr, big, small) => '<div class="ac-milieu"><button type="button" class="soleil" ' + attr + '>' + disque + '<span class="tx"><b>' + esc(big) + '</b><span>' + esc(small) + '</span></span></button></div>';
const dit = (a, b) => '<div class="ac-milieu"><div class="ac-dit" style="align-self:flex-start"><span>' + esc(a) + '</span><b>' + esc(b) + '</b></div></div>';

function defi(nom, sous, act, go, etat, mot) {
  return '<div class="ac-defi"><button type="button" data-act="' + act + '">' + esc(nom) + (sous ? '<small>' + esc(sous) + '</small>' : '') + '</button>'
    + (go ? '<button type="button" class="faire" data-act="' + go + '" aria-label="Faire : ' + esc(nom) + '">' + (mot || 'Faire') + '</button>' : '<span class="fait">' + esc(etat || '') + '</span>') + '</div>';
}
export function defis() {
  let h = '';
  const s = p30Status();
  if (s) {
    const nom = s.p.name.split(/\s*:/)[0];
    if (s.finished) h += defi(nom + ', 30 jours finis', 'Voir le résultat', 'p30', '', 'Fini');
    else {
      const d = s.doneToday ? s.day - 1 : s.day, pl = dayPlan(s.p, s.day);
      h += s.doneToday ? defi(nom + ', jour ' + d + ' sur 30', '', 'p30', '', 'Fait')
        : pl.rest ? defi(nom + ', jour ' + d + ' sur 30', 'La suite demain', 'p30', '', 'Repos')
          : defi(nom + ', jour ' + d + ' sur 30', pl.test ? 'Test : une série au maximum' : pl.sets.map((x) => (s.p.t ? x.t + ' s' : x.r)).join(', '), 'p30', 'p30-go');
    }
  } else h += defi('Défi de 30 jours', 'Un but, 10 à 15 minutes par jour', 'p30', 'p30', '', 'Choisir');
  const o = souStatus();
  if (o && !o.finished) h += o.doneToday ? defi('Souplesse, jour ' + (o.day - 1) + ' sur 30', '', 'souplesse', '', 'Fait') : o.rest ? defi('Souplesse, jour ' + o.day + ' sur 30', 'La suite demain', 'souplesse', '', 'Repos') : defi('Souplesse, jour ' + o.day + ' sur 30', souName(o.day), 'souplesse', 'sou-go');
  else h += defi(o ? 'Souplesse, 30 jours finis' : 'Souplesse', o ? 'Voir ce que tu as gagné' : '30 jours, 10 minutes par jour', 'souplesse', o ? '' : 'souplesse', 'Fini', 'Commencer');
  return '<div class="ac-defis">' + h + '</div>';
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

// Rend { html, couche } : couche = soleil couché (repos ou séance faite).
export function accueil(alertes) {
  const auj = jourDe(Date.now()), a = state.active;
  const fin = '<div class="ac-alertes">' + (alertes || '') + '</div>';
  if (a) {
    const tot = a.exercises.reduce((n, e) => n + e.sets.length, 0), ok = a.exercises.reduce((n, e) => n + e.sets.filter((x) => x.done).length, 0);
    const rows = a.exercises.map((e) => { const n = e.sets.filter((x) => x.done).length; return ligne(exoName(e.name), n === e.sets.length && n ? '<i>fait</i>' : '<b>' + n + ' sur ' + e.sets.length + '</b>'); });
    return { couche: false, html: '<div class="ac">' + haut('Séance en cours', a.label || a.title) + soleil('data-tab="workout"', 'Reprendre', ok + ' sur ' + plural(tot, 'série', 'séries')) + liste(rows, 'data-tab="workout"') + fin + '</div>' };
  }
  const t0 = new Date().setHours(0, 0, 0, 0), P = weekPlan(), t = P.days.find((d) => d.today);
  const fait = sorted().filter((w) => w.start >= t0 && !w.quick && !w.boss), lift = fait.find((w) => !isRun(w)), run = fait.find(isRun);
  const type = testDue() ? 'test' : nextType();
  const mode = type !== 'test' && forme(plan(type, '')).mode === 'leger' ? 'leger' : '';
  const commencer = 'data-hold="soleil-go" data-type="' + type + '" data-mode="' + mode + '" aria-label="Commencer la séance (garde le doigt appuyé)"';

  // v98 : la première séance de calisthénie passe avant le programme, tant qu'elle n'a pas été faite.
  const cali = !lift && caliDue();
  if (cali) {
    return { couche: false, html: '<div class="ac">' + haut(auj + ', environ 40 min', cali.label) + soleil('data-hold="soleil-go" data-id="' + esc(cali.id) + '" aria-label="Commencer la séance (garde le doigt appuyé)"', 'Commencer', 'garde le doigt')
      + liste(cali.exercises.map((e) => ligne(exoName(e.name), cible(e.name, e.sets))), 'data-act="routine" data-id="' + esc(cali.id) + '" aria-label="Voir la séance en détail"') + defis() + fin + '</div>' };
  }
  if (t.kind === 'seance' && !lift) {
    return { couche: false, html: '<div class="ac">' + haut(auj + ', environ ' + minutes(plan(type, mode), type === 'test') + ' min' + (mode ? ', allégée' : '') + (t.run ? ', puis la course' : ''), title(type)) + soleil(commencer, 'Commencer', 'garde le doigt')
      + liste(seance(type, mode), 'data-act="prog" aria-label="Voir la séance en détail"') + defis() + fin + '</div>' };
  }
  // Dimanche, séance faite (ou jour de course seule) : il reste la course, que Strava enregistre.
  if (!run && ((t.kind === 'course') || (t.run && lift))) {
    return { couche: false, html: '<div class="ac">' + haut(auj + (lift ? ', séance faite' : ''), 'Course') + soleil('data-act="run"', 'Mes courses', 'lance Strava pour courir')
      + '<span style="font-size:17px;font-weight:500;color:var(--soft)">Ta course arrive ici toute seule après Strava.</span>' + (lift ? '<button type="button" class="ac-plus" data-act="detail" data-id="' + esc(lift.id) + '">Revoir ta séance du jour</button>' : '<button type="button" class="ac-plus" data-act="prog">Faire une séance à la place</button>') + defis() + fin + '</div>' };
  }
  const n = prochaine(P), suite = n ? (n.course ? 'Course ' : '') + n.jour.toLowerCase() : '';
  const w = lift || run;
  if (w) {
    const recs = w.exercises.reduce((k, e) => k + e.sets.filter((s) => s.pr).length, 0), min = Math.round((w.end - w.start) / 60e3);
    const r0 = isRun(w) && w.exercises[0].sets[0];
    const rows = r0 ? [ligne('Distance', '<b>' + fr(r0.d || 0) + ' km</b>'), ligne('Temps', '<b>' + dur(r0.t || 0) + '</b>')] : w.exercises.map((e) => ligne(exoName(e.name), e.sets.every((s) => s.r) ? '<b>' + e.sets.map((s) => s.r).join(', ') + '</b>' + (e.sets.some((s) => s.w) ? ' <i>' + kg(Math.max(...e.sets.map((s) => s.w || 0))) + '</i>' : '') : '<b>' + esc(e.sets.map((s) => setText(s, e.name)).join(', ')) + '</b>'));
    return { couche: true, html: '<div class="ac">' + haut(auj + (min ? ', ' + min + ' min' : ''), 'C’est fait') + (recs ? dit('Aujourd’hui', plural(recs, 'record battu', 'records battus')) : dit('Prochaine séance', suite || 'quand tu veux'))
      + liste(rows, 'data-act="detail" data-id="' + esc(w.id) + '"') + (recs && suite ? '<span style="font-size:16px;color:var(--mut);margin-top:8px">Prochaine séance ' + esc(suite) + '</span>' : '') + defis() + fin + '</div>' };
  }
  return { couche: true, html: '<div class="ac">' + haut(auj, 'Repos') + dit('Prochaine séance', suite || 'quand tu veux')
    + liste(seance(type, ''), 'data-act="prog" aria-label="Voir la prochaine séance"') + '<button type="button" class="ac-plus" data-act="prog">La faire aujourd’hui</button>' + defis() + fin + '</div>' };
}

Object.assign(ACTIONS, {
  // Le maintien est fini : les deux moitiés glissent, puis la séance s'ouvre.
  'soleil-go': (el) => {
    if (el.classList.contains('tranche')) return;
    el.classList.add('tranche');
    setTimeout(() => { el.classList.remove('tranche'); ACTIONS[el.dataset.id ? 'start' : 'prog-start'](el); }, 220);
  },
});
